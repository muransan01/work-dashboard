// src/controllers/userController.js
const bcrypt = require('bcryptjs');
const { pool } = require('./db');

// GET /api/users
// Semua user yang sudah login boleh memanggil ini (admin perlu tahu daftar project
// miliknya sendiri yang live, lihat getAssignedProjects() di index.html), tapi
// kolom password hanya disertakan untuk requester yang superadmin.
async function listUsers(req, res, next) {
  try {
    const requester = req.session.user;
    const [users] = await pool.query(
      'SELECT id, name, username, password_plain, email, role, is_active FROM users ORDER BY role DESC, name ASC'
    );
    const [assignments] = await pool.query(
      `SELECT up.user_id, p.name AS project_name FROM user_projects up JOIN projects p ON p.id = up.project_id`
    );
    const projectsByUser = {};
    assignments.forEach(a => {
      if (!projectsByUser[a.user_id]) projectsByUser[a.user_id] = [];
      projectsByUser[a.user_id].push(a.project_name);
    });

    const out = users.map(u => {
      const base = {
        id: u.id, name: u.name, username: u.username, email: u.email, role: u.role,
        is_active: Boolean(u.is_active), projects: projectsByUser[u.id] || [],
      };
      if (requester.role === 'superadmin') base.password = u.password_plain || '';
      return base;
    });
    res.json({ users: out });
  } catch (err) { next(err); }
}

async function resolveProjectIds(names) {
  if (!Array.isArray(names) || !names.length) return [];
  const [rows] = await pool.query('SELECT id, name FROM projects WHERE name IN (?)', [names]);
  return rows.map(r => r.id);
}

// POST /api/users  (superadmin only) — buat akun Admin baru, langsung bisa login.
async function createUser(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const { name, username, email, password, projects } = req.body;
    if (!name || !username || !email || !password) {
      return res.status(400).json({ message: 'Nama, username, email, dan password wajib diisi.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password minimal 6 karakter.' });
    }

    const [dupe] = await conn.query('SELECT id FROM users WHERE username = ? LIMIT 1', [String(username).trim()]);
    if (dupe.length) return res.status(409).json({ message: 'Username sudah digunakan akun lain.' });

    const hash = await bcrypt.hash(String(password), 10);

    await conn.beginTransaction();
    const [result] = await conn.query(
      `INSERT INTO users (name, username, password_hash, password_plain, email, role, is_active)
       VALUES (?, ?, ?, ?, ?, 'admin', 1)`,
      [String(name).trim(), String(username).trim(), hash, String(password), String(email).trim()]
    );
    const userId = result.insertId;

    const projectIds = await resolveProjectIds(projects);
    if (projectIds.length) {
      const values = projectIds.map(pid => [userId, pid]);
      await conn.query('INSERT INTO user_projects (user_id, project_id) VALUES ?', [values]);
    }
    await conn.commit();

    res.status(201).json({ user: { id: userId, name, username, email, role: 'admin', projects: projects || [] } });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

// PUT /api/users/:id  (superadmin only) — update profil, opsional ganti password,
// dan REPLACE seluruh penugasan project (inilah yang membuat reassignment langsung
// terlihat di akun Admin tanpa perlu re-login, karena index.html selalu fetch ulang
// /api/users di refreshUsers()).
async function updateUser(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const userId = Number(req.params.id);
    const { name, username, email, password, projects } = req.body;

    const [existingRows] = await conn.query('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
    if (!existingRows.length) return res.status(404).json({ message: 'User tidak ditemukan.' });

    if (username) {
      const [dupe] = await conn.query('SELECT id FROM users WHERE username = ? AND id <> ? LIMIT 1', [String(username).trim(), userId]);
      if (dupe.length) return res.status(409).json({ message: 'Username sudah digunakan akun lain.' });
    }

    const fields = [];
    const values = [];
    if (name) { fields.push('name = ?'); values.push(String(name).trim()); }
    if (username) { fields.push('username = ?'); values.push(String(username).trim()); }
    if (email) { fields.push('email = ?'); values.push(String(email).trim()); }
    if (password) {
      if (String(password).length < 6) return res.status(400).json({ message: 'Password minimal 6 karakter.' });
      fields.push('password_hash = ?'); values.push(await bcrypt.hash(String(password), 10));
      fields.push('password_plain = ?'); values.push(String(password));
    }

    await conn.beginTransaction();
    if (fields.length) {
      await conn.query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, [...values, userId]);
    }
    if (Array.isArray(projects)) {
      await conn.query('DELETE FROM user_projects WHERE user_id = ?', [userId]);
      const projectIds = await resolveProjectIds(projects);
      if (projectIds.length) {
        const rows = projectIds.map(pid => [userId, pid]);
        await conn.query('INSERT INTO user_projects (user_id, project_id) VALUES ?', [rows]);
      }
    }
    await conn.commit();

    res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

// DELETE /api/users/:id (superadmin only)
async function deleteUser(req, res, next) {
  try {
    const userId = Number(req.params.id);
    if (userId === req.session.user.id) {
      return res.status(400).json({ message: 'Tidak bisa menghapus akun yang sedang login.' });
    }
    const [rows] = await pool.query('SELECT role FROM users WHERE id = ? LIMIT 1', [userId]);
    if (!rows.length) return res.status(404).json({ message: 'User tidak ditemukan.' });
    if (rows[0].role === 'superadmin') {
      const [[{ cnt }]] = await pool.query("SELECT COUNT(*) AS cnt FROM users WHERE role = 'superadmin'");
      if (cnt <= 1) return res.status(400).json({ message: 'Tidak bisa menghapus satu-satunya akun Super Admin.' });
    }
    await pool.query('DELETE FROM users WHERE id = ?', [userId]); // user_projects ikut terhapus (ON DELETE CASCADE)
    res.json({ ok: true });
  } catch (err) { next(err); }
}

module.exports = { listUsers, createUser, updateUser, deleteUser };