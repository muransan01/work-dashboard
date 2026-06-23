// src/db.js
// Koneksi MySQL terpusat menggunakan connection pool (mysql2/promise).
// Semua query di seluruh aplikasi WAJIB lewat pool ini dan WAJIB pakai
// parameterized query ("?") — jangan pernah menyambung string SQL manual
// dari input user, supaya aman dari SQL Injection.

require('dotenv').config();
const fs = require('fs');
const mysql = require('mysql2/promise');

function buildDbSslConfig() {
  const mode = (process.env.DB_SSL_MODE || 'DISABLED').toUpperCase();
  if (mode !== 'REQUIRED') return undefined;

  if (process.env.DB_SSL_CA_PATH) {
    try {
      return { ca: fs.readFileSync(process.env.DB_SSL_CA_PATH) };
    } catch (err) {
      console.warn('DB_SSL_CA_PATH tidak dapat dibaca:', process.env.DB_SSL_CA_PATH, err.message);
      return { rejectUnauthorized: false };
    }
  }

  return { rejectUnauthorized: false };
}

const poolConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'work_dashboard',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true, // biar tanggal balik sebagai string "YYYY-MM-DD", bukan objek Date bertimezone
};

const sslConfig = buildDbSslConfig();
if (sslConfig) poolConfig.ssl = sslConfig;

const pool = mysql.createPool(poolConfig);

async function pingDatabase() {
  const conn = await pool.getConnection();
  try {
    await conn.query('SELECT 1');
  } finally {
    conn.release();
  }
}

module.exports = { pool, pingDatabase };