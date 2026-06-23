// src/controllers/authController.js
const bcrypt = require('bcryptjs');
const { pool } = require('./db');

// Auto-"naik kelas" password lama (password_plain) ke bcrypt hash begitu user
// berhasil login pertama kali setelah migrasi — supaya database tidak pernah
// menyimpan password kredensial aktif yang aktif dipakai cuma dalam bentuk plain text
// untuk proses VERIFIKASI (password_plain tetap kita simpan apa adanya hanya untuk
// ditampilkan di panel Super Admin, sesuai desain asli aplikasi ini).
async function verifyAndUpgradePassword(user, plainPassword) {
  if (user.password_hash) {
    return bcrypt.compare(plainPassword, user.password_hash);
  }
  // Belum punya hash (data lama/baru migrasi) → fallback cocokkan ke password_plain.
  if (user.password_plain && plainPassword === user.password_plain) {
    const newHash = await bcrypt.hash(plainPassword, 10);
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, user.id]);
    return true;
  }
  return false;
}

async function login(req, res, next) {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    if (!username || !password) {
      return res.status(400).json({ message: 'Username dan password wajib diisi.' });
    }

    const [rows] = await pool.query(
      'SELECT id, name, username, password_hash, password_plain, role, is_active FROM users WHERE username = ? LIMIT 1',
      [username]
    );
    const user = rows[0];

    // Pesan error sengaja digeneralisasi ("salah") supaya tidak membocorkan
    // apakah username ada di database atau tidak (mencegah username enumeration).
    if (!user || !user.is_active) {
      return res.status(401).json({ message: 'Username atau password salah.' });
    }

    const valid = await verifyAndUpgradePassword(user, password);
    if (!valid) {
      return res.status(401).json({ message: 'Username atau password salah.' });
    }

    let projects = 'all';
    if (user.role !== 'superadmin') {
      const [projRows] = await pool.query(
        `SELECT p.name FROM user_projects up JOIN projects p ON p.id = up.project_id WHERE up.user_id = ?`,
        [user.id]
      );
      projects = projRows.map(r => r.name);
    }

    req.session.user = { id: user.id, name: user.name, username: user.username, role: user.role };
    req.session.save(() => {
      res.json({ role: user.role, id: user.id, name: user.name, username: user.username, projects });
    });
  } catch (err) { next(err); }
}

function logout(req, res) {
  req.session.destroy(() => {
    res.clearCookie('wd.sid');
    res.json({ ok: true });
  });
}

function me(req, res) {
  if (!req.session || !req.session.user) return res.status(401).json({ message: 'Belum login.' });
  res.json({ user: req.session.user });
}

// Endpoint publik (tanpa auth) untuk menampilkan daftar USERNAME saja di halaman login
// (TIDAK menyertakan password) — pengganti yang aman dari fitur "klik akun demo" lama
// yang sebelumnya membocorkan semua password di localStorage.
async function accountsHint(req, res, next) {
  try {
    const [rows] = await pool.query(
      'SELECT name, username, role FROM users WHERE is_active = 1 ORDER BY role DESC, name ASC'
    );
    res.json({ accounts: rows });
  } catch (err) { next(err); }
}

module.exports = { login, logout, me, accountsHint };