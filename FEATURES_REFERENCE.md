Panduan cepat: file & lokasi untuk mengedit fitur Charts (Overview) dan List Projects

Tujuan
- Bantu developer cepat menemukan file yang relevan saat menambah atau memodifikasi fitur Charts di halaman Overview (SuperAdmin & Admin/User), serta file yang terlibat dan aliran integrasi untuk fitur List Projects.

1) Charts — Overview (SuperAdmin & Admin/User)
- File utama (frontend): `index.html`
  - Cari fungsi/view: `viewSAOverview` (Super Admin) dan view untuk Admin seperti `admin-personal` / `admin-project`.
  - Periksa area render yang memanggil Chart.js: cari teks `new Chart` atau variabel chart di dalam fungsi overview tersebut.
  - Chart data biasanya dibentuk dari `STATE` (mis. `STATE.db`, `STATE.fulfillment`, `STATE.pkwt`) dan helper seperti `metricCard()` atau fungsi utilitas di bagian bawah file.
- Utility & helper (frontend): `utils.js`
  - Berisi helper rendering, format tanggal, escapeHtml, dan util lain yang dipakai oleh charts dan cards.
- Data fetching (frontend): `index.html` & `js/api.js` (jika ada)
  - `index.html` memanggil fungsi seperti `loadActiveProjectData()` dan `loadAllProjectsData()` untuk mendapatkan data yang menjadi sumber chart.
  - Jika ada `js/api.js` gunakan sebagai lapisan panggilan ke backend (fetch wrapper).
- Library chart: Chart.js di-include di head (`<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js"></script>`). Perlu dipertimbangkan versi ketika memperbarui opsi chart.
- Backend (jika perlu data agregat):
  - `server.js` — mounting route API (lihat `app.use('/api/projects', projectRoutes);`)
  - Endpoint terkait yang memberikan data ringkasan: periksa `projectRoutes.js` dan controller terkait (`projectController.js`) atau `employeeController.js` jika charts menampilkan personil/aktivitas.
  - `db.js` — koneksi pool MySQL (periksa query agregat jika Anda butuh menambah endpoint baru).

Langkah cepat untuk mengubah Charts
1. Di `index.html`, temukan `viewSAOverview` / view admin dan cari kode yang memanggil `new Chart`.
2. Lacak dari mana data berasal: biasanya `loadAllProjectsData()` atau `loadActiveProjectData()` yang mengisi `STATE`.
3. Jika data belum ada di backend, tambahkan endpoint di `projectRoutes.js` / `projectController.js` atau buat query di `employeeController.js`.
4. Uji di browser — buka halaman Overview dan lihat Console untuk error Chart / data.

2) List Projects — file yang berkaitan & integrasi
- Frontend (UI & behavior): `index.html`
  - View: `viewSAProjects` — markup tabel/tampilan daftar proyek untuk Super Admin.
  - State: `STATE.allProjects`, `STATE.projectMeta`, `STATE.projectNameToId` — memastikan data proyek tersedia untuk render dan aksi (edit/delete).
  - Fetching: fungsi `fetchProjectsFromServer()` memanggil `/api/projects`.
  - Aksi delete: ada panggilan `fetch(`/api/projects/${projectId}`, { method: 'DELETE' })` pada handler tombol hapus; juga ada logic untuk menghapus dari `STATE.allProjects` setelah sukses.
  - Penambahan proyek (wizard): fungsi yang menangani pembuatan proyek baru akan menambahkan ke `STATE.allProjects` dan memanggil API POST.
- Backend (API):
  - Routes: `projectRoutes.js`
    - `GET /api/projects` — list metadata semua proyek
    - `GET /api/projects/:id` — detail proyek (digunakan oleh frontend untuk loadAllProjectsData/loadActiveProjectData)
    - `POST /api/projects` — buat proyek baru
    - `PUT /api/projects/:id` — update proyek
    - `DELETE /api/projects/:id` — hapus proyek
  - Controller: `projectController.js`
    - Fungsi `listProjects`, `getProjectDetail`, `createProject`, `updateProject`, `deleteProject` (periksa implementasi untuk cleanup transaksi pada delete).
  - DB layer: `db.js` — pool/sql queries digunakan oleh controller. Untuk menambah query, edit controller dan gunakan `pool.query`.
- Relasi lain yang mungkin perlu diperiksa:
  - `userController.js` — mapping `user_projects` (jika mengubah penghapusan proyek, pastikan referensi ke `user_projects` dikelola dengan benar).
  - `uploadController.js` — jika fitur upload/template proyek terkait.
  - `auth.js` — middleware requireAuth dan pengecekan role; pastikan hanya Super Admin dapat menghapus/mengedit proyek.

Langkah cepat untuk mengubah List Projects
1. Frontend: cek `index.html` → `viewSAProjects` dan fungsi fetch (`fetchProjectsFromServer()`), serta handler tombol Hapus.
2. Backend: cek `projectRoutes.js` untuk rute terkait; cek `projectController.js` untuk perilaku CRUD (khususnya `deleteProject`).
3. DB: cek `db.js` untuk ketersediaan pool; jalankan query di controller.
4. Jika menambah validasi akses, perbarui `auth.js` atau middleware pada routes di `projectRoutes.js`.

3) Pencarian cepat (term yang bisa dicari di repo)
- `viewSAOverview`, `viewSAProjects`, `viewSAUsers`
- `loadAllProjectsData`, `loadActiveProjectData`, `fetchProjectsFromServer`
- `STATE.allProjects`, `STATE.projectMeta`, `STATE.projectNameToId`
- `new Chart` (Chart.js instantiation)
- `/api/projects` (route path)
- `projectController.js`, `projectRoutes.js`, `db.js`, `auth.js`

4) Tips & catatan
- Banyak logika UI berada di satu file besar `index.html`. Untuk perubahan signifikan, pertimbangkan memecah komponen frontend ke file JS terpisah (mis. `views/overview.js`, `views/projects.js`) agar lebih mudah diuji.
- Selalu cek `sessionStorage` / `STATE` saat debugging tampilan (sering masalah muncul karena state lokal belum ter-update).
- Saat menambahkan chart baru, perhatikan lifecycle: jika chart disimpan pada variabel global, panggil `.destroy()` sebelum membuat ulang chart untuk mencegah memory leaks.

File dibuat: `FEATURES_REFERENCE.md` (di root project).