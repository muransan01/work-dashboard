// src/controllers/projectController.js
const { pool } = require('./db');

// GET /api/projects — metadata semua project (tanpa data personil/PII), aman ditampilkan
// ke siapa pun yang sudah login supaya UI bisa menyusun daftar nama project.
async function listProjects(req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM projects ORDER BY id ASC');
    res.json({ projects: rows });
  } catch (err) { next(err); }
}

// POST /api/projects (superadmin only)
async function createProject(req, res, next) {
  try {
    const { name, client, regional, contract_period, mode, created_label } = req.body;
    if (!name || !String(name).trim()) return res.status(400).json({ message: 'Nama proyek wajib diisi.' });

    const [dupe] = await pool.query('SELECT id FROM projects WHERE name = ? LIMIT 1', [String(name).trim()]);
    if (dupe.length) return res.status(409).json({ message: 'Nama proyek sudah terdaftar.' });

    const [result] = await pool.query(
      `INSERT INTO projects (name, client, regional, contract_period, mode, created_label)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [String(name).trim(), client || null, regional || null, contract_period || '3 Bulan', mode || 'ongoing', created_label || null]
    );
    const [rows] = await pool.query('SELECT * FROM projects WHERE id = ?', [result.insertId]);
    res.status(201).json({ project: rows[0] });
  } catch (err) { next(err); }
}

// GET /api/projects/:id — detail penuh (employees aktif/nonaktif, fulfillment, closing locks).
// Dilindungi requireProjectAccess di route, jadi di sini cukup query saja.
async function getProjectDetail(req, res, next) {
  try {
    const projectId = Number(req.params.id);
    const [projectRows] = await pool.query('SELECT * FROM projects WHERE id = ? LIMIT 1', [projectId]);
    if (!projectRows.length) return res.status(404).json({ message: 'Proyek tidak ditemukan.' });

    const [aktif] = await pool.query(
      `SELECT * FROM employees WHERE project_id = ? AND status_keaktifan = 'aktif' ORDER BY no_urut ASC, id ASC`,
      [projectId]
    );
    const [nonaktif] = await pool.query(
      `SELECT * FROM employees WHERE project_id = ? AND status_keaktifan = 'nonaktif' ORDER BY no_urut ASC, id ASC`,
      [projectId]
    );
    const [fulfillment] = await pool.query('SELECT * FROM fulfillment_plans WHERE project_id = ? ORDER BY id ASC', [projectId]);
    const [closingLocks] = await pool.query('SELECT * FROM closing_locks WHERE project_id = ?', [projectId]);
    const [pkwt] = await pool.query(
      `SELECT pr.* FROM pkwt_returns pr JOIN employees e ON e.id = pr.employee_id WHERE e.project_id = ?`,
      [projectId]
    );

    res.json({ project: projectRows[0], aktif, nonaktif, fulfillment, closingLocks, pkwt });
  } catch (err) { next(err); }
}

// PUT /api/projects/:id (superadmin only) — partial update (client, regional, contract_period,
// mode, *_enabled flags). Whitelist kolom supaya tidak bisa menyuntik kolom sembarang.
const PROJECT_EDITABLE_COLUMNS = new Set([
  'client', 'regional', 'contract_period', 'mode', 'created_label',
  'report_enabled', 'bpjs_enabled', 'petty_cash_enabled', 'insentif_enabled',
]);
async function updateProject(req, res, next) {
  try {
    const projectId = Number(req.params.id);
    const fields = [];
    const values = [];
    Object.entries(req.body || {}).forEach(([key, val]) => {
      if (!PROJECT_EDITABLE_COLUMNS.has(key)) return;
      fields.push(`${key} = ?`);
      if (key.endsWith('_enabled')) values.push(val ? 1 : 0);
      else values.push(val);
    });
    if (!fields.length) return res.status(400).json({ message: 'Tidak ada field valid untuk diperbarui.' });

    const [result] = await pool.query(`UPDATE projects SET ${fields.join(', ')} WHERE id = ?`, [...values, projectId]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Proyek tidak ditemukan.' });

    const [rows] = await pool.query('SELECT * FROM projects WHERE id = ?', [projectId]);
    res.json({ project: rows[0] });
  } catch (err) { next(err); }
}

// DELETE /api/projects/:id (superadmin only)
async function deleteProject(req, res, next) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const projectId = Number(req.params.id);
    const [projectRows] = await conn.query('SELECT id FROM projects WHERE id = ? LIMIT 1', [projectId]);
    if (!projectRows.length) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ message: 'Proyek tidak ditemukan.' });
    }

    await conn.query('DELETE FROM pkwt_returns WHERE employee_id IN (SELECT id FROM employees WHERE project_id = ?)', [projectId]);
    await conn.query('DELETE FROM closing_locks WHERE project_id = ?', [projectId]);
    await conn.query('DELETE FROM fulfillment_plans WHERE project_id = ?', [projectId]);
    await conn.query('DELETE FROM user_projects WHERE project_id = ?', [projectId]);
    await conn.query('DELETE FROM employees WHERE project_id = ?', [projectId]);
    await conn.query('DELETE FROM projects WHERE id = ?', [projectId]);

    await conn.commit();
    res.json({ ok: true });
  } catch (err) {
    await conn.rollback().catch(() => {});
    next(err);
  } finally {
    conn.release();
  }
}

// ---------- Fulfillment plans ----------

// POST /api/projects/:id/fulfillment (superadmin only)
async function addFulfillment(req, res, next) {
  try {
    const projectId = Number(req.params.id);
    const { area, jabatan, plan_count, regional, pic, grsm } = req.body;
    if (!area || !jabatan) return res.status(400).json({ message: 'Area dan Jabatan wajib diisi.' });

    const [result] = await pool.query(
      `INSERT INTO fulfillment_plans (project_id, grsm, regional, pic, jabatan, area, plan_count)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [projectId, grsm || '-', regional || null, pic || null, String(jabatan).trim(), String(area).trim(), Number(plan_count) || 0]
    );
    const [rows] = await pool.query('SELECT * FROM fulfillment_plans WHERE id = ?', [result.insertId]);
    res.status(201).json({ fulfillment: rows[0] });
  } catch (err) { next(err); }
}

// PUT /api/projects/fulfillment/:id (superadmin only)
const FULFILLMENT_EDITABLE_COLUMNS = new Set(['plan_count', 'pic', 'regional', 'area', 'jabatan', 'grsm']);
async function updateFulfillment(req, res, next) {
  try {
    const fulfillmentId = Number(req.params.id);
    const fields = [];
    const values = [];
    Object.entries(req.body || {}).forEach(([key, val]) => {
      if (!FULFILLMENT_EDITABLE_COLUMNS.has(key)) return;
      fields.push(`${key} = ?`);
      values.push(key === 'plan_count' ? (Number(val) || 0) : val);
    });
    if (!fields.length) return res.status(400).json({ message: 'Tidak ada field valid untuk diperbarui.' });

    const [result] = await pool.query(`UPDATE fulfillment_plans SET ${fields.join(', ')} WHERE id = ?`, [...values, fulfillmentId]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Baris fulfillment tidak ditemukan.' });

    const [rows] = await pool.query('SELECT * FROM fulfillment_plans WHERE id = ?', [fulfillmentId]);
    res.json({ fulfillment: rows[0] });
  } catch (err) { next(err); }
}

// DELETE /api/projects/fulfillment/:id (superadmin only)
async function deleteFulfillment(req, res, next) {
  try {
    const fulfillmentId = Number(req.params.id);
    const [result] = await pool.query('DELETE FROM fulfillment_plans WHERE id = ?', [fulfillmentId]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Baris fulfillment tidak ditemukan.' });
    res.json({ ok: true });
  } catch (err) { next(err); }
}

// ---------- Closing locks ----------

// PUT /api/projects/:id/closing — superadmin ATAU admin yang ditugaskan ke project ini.
async function toggleClosing(req, res, next) {
  try {
    const projectId = Number(req.params.id);
    const { period_label, lock_key, is_locked } = req.body;
    if (!period_label || !lock_key) return res.status(400).json({ message: 'period_label dan lock_key wajib diisi.' });

    await pool.query(
      `INSERT INTO closing_locks (project_id, period_label, lock_key, is_locked)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE is_locked = VALUES(is_locked)`,
      [projectId, String(period_label), String(lock_key), is_locked ? 1 : 0]
    );
    res.json({ ok: true });
  } catch (err) { next(err); }
}

module.exports = {
  listProjects, createProject, getProjectDetail, updateProject,
  addFulfillment, updateFulfillment, deleteFulfillment, toggleClosing,
};