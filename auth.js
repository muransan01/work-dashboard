// src/middleware/auth.js
const { pool } = require('./db');

/** Wajib sudah login (punya session valid) untuk mengakses route ini. */
function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ message: 'Sesi tidak valid. Silakan login kembali.' });
  }
  next();
}

/** Wajib role tertentu (mis. superadmin) untuk mengakses route ini. */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session || !req.session.user) {
      return res.status(401).json({ message: 'Sesi tidak valid. Silakan login kembali.' });
    }
    if (!roles.includes(req.session.user.role)) {
      return res.status(403).json({ message: 'Anda tidak memiliki akses untuk aksi ini.' });
    }
    next();
  };
}

/**
 * Memastikan user (jika role 'admin') hanya bisa mengakses project yang memang
 * ditugaskan kepadanya oleh Super Admin (lewat tabel user_projects).
 * Superadmin selalu lolos. Ini adalah penegakan di sisi SERVER — tidak cukup
 * hanya menyembunyikan tombol di UI, supaya tetap aman walau API dipanggil langsung.
 *
 * Pakai middleware ini untuk route yang punya :projectId di params.
 */
function requireProjectAccess(req, res, next) {
  const user = req.session.user;
  if (user.role === 'superadmin') return next();

  const projectId = Number(req.params.projectId || req.params.id);
  if (!projectId) return res.status(400).json({ message: 'Project tidak valid.' });

  pool.query('SELECT 1 FROM user_projects WHERE user_id = ? AND project_id = ? LIMIT 1', [user.id, projectId])
    .then(([rows]) => {
      if (!rows.length) return res.status(403).json({ message: 'Anda tidak ditugaskan ke project ini.' });
      next();
    })
    .catch(next);
}

/**
 * Sama seperti requireProjectAccess, tapi project ditentukan dari baris `employees`
 * (lewat employeeId di params), karena beberapa route hanya punya employeeId, bukan projectId.
 */
async function requireEmployeeProjectAccess(req, res, next) {
  try {
    const user = req.session.user;
    const employeeId = Number(req.params.id);
    if (!employeeId) return res.status(400).json({ message: 'Personil tidak valid.' });

    const [rows] = await pool.query('SELECT project_id FROM employees WHERE id = ? LIMIT 1', [employeeId]);
    if (!rows.length) return res.status(404).json({ message: 'Personil tidak ditemukan.' });

    if (user.role === 'superadmin') {
      req.employeeProjectId = rows[0].project_id;
      return next();
    }

    const projectId = rows[0].project_id;
    if (!projectId) return res.status(403).json({ message: 'Personil ini belum terhubung ke project manapun.' });

    const [access] = await pool.query('SELECT 1 FROM user_projects WHERE user_id = ? AND project_id = ? LIMIT 1', [user.id, projectId]);
    if (!access.length) return res.status(403).json({ message: 'Anda tidak ditugaskan ke project personil ini.' });

    req.employeeProjectId = projectId;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { requireAuth, requireRole, requireProjectAccess, requireEmployeeProjectAccess };