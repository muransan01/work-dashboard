// src/controllers/employeeController.js
const { pool } = require('./db');
const { EMPLOYEE_EDITABLE_DB_COLUMNS } = require('./fieldMap');

// PUT /api/employees/:id — body berisi pasangan {db_column: value}, sudah dipetakan
// di frontend dari UI_TO_DB_FIELD. Di server kita WHITELIST ulang kolomnya supaya
// tidak ada cara request custom menulis ke kolom yang tidak seharusnya (mis. project_id, id).
async function updateEmployee(req, res, next) {
  try {
    const employeeId = Number(req.params.id);
    const fields = [];
    const values = [];
    Object.entries(req.body || {}).forEach(([key, val]) => {
      if (!EMPLOYEE_EDITABLE_DB_COLUMNS.has(key)) return;
      fields.push(`${key} = ?`);
      values.push(val === '' ? null : val);
    });
    if (!fields.length) return res.status(400).json({ message: 'Tidak ada field valid untuk diperbarui.' });

    const [result] = await pool.query(`UPDATE employees SET ${fields.join(', ')} WHERE id = ?`, [...values, employeeId]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Personil tidak ditemukan.' });

    const [rows] = await pool.query('SELECT * FROM employees WHERE id = ?', [employeeId]);
    res.json({ employee: rows[0] });
  } catch (err) { next(err); }
}

// POST /api/employees/:id/resign — pindahkan dari Database Aktif ke Non-Aktif.
async function resignEmployee(req, res, next) {
  try {
    const employeeId = Number(req.params.id);
    const { tanggal_resign, alasan_resign, mpp_pengganti } = req.body;
    if (!tanggal_resign) return res.status(400).json({ message: 'Tanggal resign wajib diisi.' });

    const [result] = await pool.query(
      `UPDATE employees
       SET status_keaktifan = 'nonaktif', tanggal_resign = ?, alasan_resign = ?, mpp_pengganti = ?
       WHERE id = ?`,
      [tanggal_resign, alasan_resign || null, mpp_pengganti || null, employeeId]
    );
    if (!result.affectedRows) return res.status(404).json({ message: 'Personil tidak ditemukan.' });

    const [rows] = await pool.query('SELECT * FROM employees WHERE id = ?', [employeeId]);
    res.json({ employee: rows[0] });
  } catch (err) { next(err); }
}

// DELETE /api/employees/:id
async function deleteEmployee(req, res, next) {
  try {
    const employeeId = Number(req.params.id);
    const [result] = await pool.query('DELETE FROM employees WHERE id = ?', [employeeId]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Personil tidak ditemukan.' });
    res.json({ ok: true });
  } catch (err) { next(err); }
}

// PUT /api/employees/:id/pkwt — upsert status pengembalian dokumen PKWT.
async function togglePkwt(req, res, next) {
  try {
    const employeeId = Number(req.params.id);
    const { periode, sudah_dikembalikan } = req.body;
    if (!periode) return res.status(400).json({ message: 'Periode wajib diisi.' });

    const [empRows] = await pool.query('SELECT nip FROM employees WHERE id = ? LIMIT 1', [employeeId]);
    if (!empRows.length) return res.status(404).json({ message: 'Personil tidak ditemukan.' });
    const { nip } = empRows[0];

    await pool.query(
      `INSERT INTO pkwt_returns (employee_id, nip, periode, sudah_dikembalikan, returned_at)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         sudah_dikembalikan = VALUES(sudah_dikembalikan),
         returned_at = VALUES(returned_at),
         employee_id = VALUES(employee_id)`,
      [employeeId, nip, String(periode), sudah_dikembalikan ? 1 : 0, sudah_dikembalikan ? new Date() : null]
    );
    res.json({ ok: true });
  } catch (err) { next(err); }
}

module.exports = { updateEmployee, resignEmployee, deleteEmployee, togglePkwt };