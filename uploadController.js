// src/controllers/uploadController.js
// Menerima file Excel (Database Aktif / Non-Aktif) dari wizard "Tambah Proyek Baru",
// lalu memetakan setiap baris ke kolom tabel `employees` dan menyimpannya ke MySQL
// (insert baru / update jika NIP sudah ada — NIP unik secara global, lihat uq_employees_nip).

const XLSX = require('xlsx');
const { pool } = require('./db');
const { UI_TO_DB_FIELD, NONAKTIF_ONLY_HEADERS } = require('./fieldMap');

const ALL_MAPPED_DB_COLUMNS = Array.from(new Set(Object.values(UI_TO_DB_FIELD)));

function normalizeHeader(h) {
  return String(h || '').replace(/\s+/g, '').toUpperCase();
}

// Cari value di baris row berdasarkan nama kolom UI, tanpa peduli spasi/huruf besar-kecil
// (mengikuti perilaku getCI() di frontend, supaya template yang sedikit beda format tetap terbaca).
function getCI(row, key) {
  const target = normalizeHeader(key);
  const found = Object.keys(row).find(k => normalizeHeader(k) === target);
  return found !== undefined ? row[found] : undefined;
}

function detectTemplateType(firstRow) {
  if (!firstRow) return 'aktif';
  const headers = Object.keys(firstRow).map(normalizeHeader);
  const isNonaktif = NONAKTIF_ONLY_HEADERS.some(h => headers.includes(normalizeHeader(h)));
  return isNonaktif ? 'nonaktif' : 'aktif';
}

async function findProjectIdByName(name) {
  if (!name) return null;
  const [rows] = await pool.query('SELECT id FROM projects WHERE name = ? LIMIT 1', [String(name).trim()]);
  return rows.length ? rows[0].id : null;
}

function buildRowValues(row, templateType, projectId) {
  const nip = String(getCI(row, 'NIP') ?? '').trim();
  const values = {
    project_id: projectId,
    nip,
    status_keaktifan: templateType === 'nonaktif' ? 'nonaktif' : 'aktif',
    no_urut: Number(getCI(row, 'NO')) || null,
    pic_admin: String(getCI(row, 'PIC/ADMIN') ?? '').trim() || null,
  };
  ALL_MAPPED_DB_COLUMNS.forEach(dbCol => {
    const uiKey = Object.keys(UI_TO_DB_FIELD).find(k => UI_TO_DB_FIELD[k] === dbCol);
    const raw = getCI(row, uiKey);
    values[dbCol] = raw === undefined || raw === '' ? null : String(raw).trim();
  });
  values.raw_data = JSON.stringify(row);
  return values;
}

async function upsertEmployeeRow(conn, values) {
  const columns = Object.keys(values);
  const placeholders = columns.map(() => '?').join(', ');
  const updates = columns
    .filter(c => c !== 'nip') // jangan ikut di-update via VALUES() untuk kolom unique key itu sendiri
    .map(c => `${c} = VALUES(${c})`)
    .join(', ');
  const sql = `INSERT INTO employees (${columns.join(', ')}) VALUES (${placeholders})
               ON DUPLICATE KEY UPDATE ${updates}`;
  await conn.query(sql, columns.map(c => values[c]));
}

// POST /api/projects/upload-template?commit=true|false  (superadmin only, multipart 'file')
async function uploadTemplate(req, res, next) {
  const conn = await pool.getConnection();
  try {
    if (!req.file) return res.status(400).json({ message: 'File tidak ditemukan. Unggah file .xlsx atau .xls.' });

    const commit = String(req.query.commit ?? 'true') === 'true';

    let workbook;
    try {
      workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    } catch (e) {
      return res.status(400).json({ message: 'Gagal membaca file. Pastikan format .xlsx/.xls valid.' });
    }
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    if (!rows.length) return res.status(400).json({ message: 'File kosong / tidak ada baris data.' });

    const templateType = detectTemplateType(rows[0]);
    const errors = [];
    const validRows = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 2; // +2 karena baris 1 = header, dan index dari 0
      const nip = String(getCI(row, 'NIP') ?? '').trim();
      const projectName = String(getCI(row, 'PROJECT') ?? '').trim();

      if (!nip) { errors.push(`Baris ${rowNum}: NIP kosong, baris dilewati.`); continue; }
      if (!projectName) { errors.push(`Baris ${rowNum}: kolom PROJECT kosong, baris dilewati.`); continue; }

      const projectId = await findProjectIdByName(projectName);
      if (!projectId) {
        errors.push(`Baris ${rowNum}: project "${projectName}" belum terdaftar di database, baris dilewati.`);
        continue;
      }
      validRows.push({ rowNum, values: buildRowValues(row, templateType, projectId) });
    }

    if (!commit) {
      return res.json({
        preview: true, templateType, totalRows: rows.length,
        validCount: validRows.length, errorCount: errors.length, errors,
      });
    }

    await conn.beginTransaction();
    for (const r of validRows) {
      await upsertEmployeeRow(conn, r.values);
    }
    await conn.commit();

    res.json({
      ok: true, templateType, totalRows: rows.length,
      savedCount: validRows.length, errorCount: errors.length, errors,
    });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

module.exports = { uploadTemplate };