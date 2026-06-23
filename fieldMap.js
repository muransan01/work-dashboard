// src/utils/fieldMap.js
// Pemetaan kolom UI (huruf besar, sesuai template Excel & modal edit di index.html)
// ke kolom tabel `employees` (snake_case). HARUS selalu sinkron dengan
// UI_TO_DB_FIELD di public/index.html — jika menambah kolom baru, ubah di DUA tempat.

const UI_TO_DB_FIELD = {
  'TANGGAL MASUK': 'tanggal_masuk', 'NAMA SESUAI KTP': 'nama_ktp', 'NOMOR KTP (NIK)': 'nik',
  'TEMPAT LAHIR': 'tempat_lahir', 'TANGGAL LAHIR': 'tanggal_lahir', 'EMAIL': 'email',
  'NOMOR TELEPON': 'nomor_telepon', 'ALAMAT SESUAI KTP': 'alamat_ktp', 'ALAMAT DOMISILI': 'alamat_domisili',
  'KOTA DOMISILI': 'kota_domisili', 'GENDER': 'gender', 'TB/BB': 'tb_bb', 'LULUSAN': 'lulusan',
  'NOMOR SIM': 'nomor_sim', 'NOMOR KK': 'nomor_kk', 'NAMA IBU KANDUNG': 'nama_ibu_kandung',
  'PENGALAMAN KERJA': 'pengalaman_kerja', 'REGIONAL': 'regional', 'AREA': 'area', 'JABATAN': 'jabatan',
  'NOMOR NPWP': 'nomor_npwp', 'NAMA SESUAI NPWP': 'nama_npwp', 'BANK': 'bank', 'NOMOR REKENING': 'nomor_rekening',
  'NAMA SESUAI REKENING': 'nama_rekening', 'AGAMA': 'agama', 'NOMOR BPJSTK': 'nomor_bpjstk',
  'NOMOR BPJS KESEHATAN': 'nomor_bpjs_kesehatan', 'PKWT': 'pkwt', 'FOTO DIRI': 'foto_diri', 'FOTO KTP': 'foto_ktp',
  'FOTO KK': 'foto_kk', 'FOTO SKCK': 'foto_skck', 'FOTO SIM': 'foto_sim', 'FOTO BUKU TABUNGAN': 'foto_buku_tabungan',
  'NAMA TOKO': 'nama_toko', 'JENIS': 'jenis', 'BPJS': 'bpjs', 'ID MIXMOBILE': 'id_mixmobile',
  'TEAM LEADER': 'team_leader', 'GRSM': 'grsm', 'KELENGKAPAN BERKAS': 'kelengkapan_berkas',
  'PENGAJUAN BPJSTK': 'pengajuan_bpjstk', 'TANGGAL RESIGN': 'tanggal_resign', 'ALASAN RESIGN': 'alasan_resign',
  'MPP PENGGANTI': 'mpp_pengganti',
};

// Kolom employees yang BOLEH di-update lewat PUT /api/employees/:id (whitelist keamanan —
// mencegah orang mengirim field sembarangan seperti "id" atau "project_id" lewat body JSON).
const EMPLOYEE_EDITABLE_DB_COLUMNS = new Set(Object.values(UI_TO_DB_FIELD));

// Kolom khusus di luar UI_TO_DB_FIELD (ditangani manual saat import Excel).
const SPECIAL_UI_FIELDS = ['NO', 'NIP', 'PIC/ADMIN', 'PROJECT', 'STATUS'];

// Header yang HANYA ada di template Database Non-Aktif — dipakai untuk mendeteksi
// jenis file yang diunggah (aktif vs non-aktif) tanpa user perlu memilih manual.
const NONAKTIF_ONLY_HEADERS = ['TANGGAL RESIGN', 'ALASAN RESIGN', 'KELENGKAPAN BERKAS', 'PENGAJUAN BPJSTK', 'MPP PENGGANTI'];

module.exports = { UI_TO_DB_FIELD, EMPLOYEE_EDITABLE_DB_COLUMNS, SPECIAL_UI_FIELDS, NONAKTIF_ONLY_HEADERS };