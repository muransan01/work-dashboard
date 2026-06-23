// scripts/migrate.js
// Jalankan: npm run migrate
// Mengimpor sql/work_dashboard.sql ke database yang sudah dikonfigurasi di .env.
// Aman dijalankan berkali-kali untuk skema awal (pakai CREATE TABLE biasa — kalau
// tabel sudah ada, akan gagal dengan pesan jelas, bukan menghapus data diam-diam).
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function main() {
  const sqlPath = path.join(__dirname, '..', 'sql', 'work_dashboard.sql');
  if (!fs.existsSync(sqlPath)) {
    console.error('File sql/work_dashboard.sql tidak ditemukan.');
    process.exit(1);
  }
  const sql = fs.readFileSync(sqlPath, 'utf8');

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

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
    ssl: buildDbSslConfig(),
  });

  const dbName = process.env.DB_NAME || 'work_dashboard';
  console.log(`Membuat database "${dbName}" jika belum ada...`);
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
  await connection.changeUser({ database: dbName });

  console.log('Mengimpor skema dari sql/work_dashboard.sql ...');
  await connection.query(sql);
  console.log('Migrasi selesai. Tabel berhasil dibuat di database:', dbName);

  await connection.end();
}

main().catch((err) => {
  console.error('Migrasi gagal:', err.message);
  process.exit(1);
});