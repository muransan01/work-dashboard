## File yang Perlu Dilampirkan ke Claude untuk Edit/Tambah Fitur Charts

### Ketika mau edit/tambah fitur charts pada Overview (SuperAdmin & Admin/User)

**Wajib dilampirkan:**
1. `index.html` — Seluruh file (ukuran ~350KB tapi penting karena semua view & chart logic ada di sini)
2. `utils.js` — Helper & utility functions yang digunakan chart rendering
3. `db.js` — Pool MySQL & query helpers (jika perlu menambah aggregate data dari backend)

**Opsional (tapi rekomendasian):**
4. `projectController.js` — Jika perlu menambah endpoint `/api/projects/*` baru untuk data chart
5. `employeeController.js` — Jika perlu query dari tabel `employees` untuk data agregat

### Ketika mau edit/tambah fitur List Projects

**Wajib dilampirkan:**
1. `index.html` — Utamanya bagian `viewSAProjects()` + event handler (line ~1000+)
2. `projectRoutes.js` — Route definition untuk CRUD projects
3. `projectController.js` — Logic CRUD projects di backend

**Opsional:**
4. `auth.js` — Jika perlu ubah validasi akses/permission
5. `db.js` — Jika perlu ubah query atau tambah table

---

## Contoh Prompt Siap Pakai: Tambah Fitur Periode pada Charts

Gunakan prompt berikut saat klien Claude untuk menambahkan fitur periode:

```
Saya ingin menambahkan fitur pilihan periode pada bagian charts di halaman Overview. 

Kebutuhan:
1. Tambahkan dropdown selector "Periode" di bagian metric cards/charts pada halaman Overview SuperAdmin dan Admin.
2. Periode yang tersedia: "Bulan Ini", "Bulan Lalu", "3 Bulan Terakhir", "6 Bulan Terakhir", "1 Tahun", "Kustom (Range)".
3. Saat periode berubah, data chart dan metric cards harus ter-update (refetch data dari backend dengan filter periode).
4. Simpan pilihan periode terakhir di sessionStorage agar tidak reset saat halaman di-reload.

Data yang perlu difilter berdasarkan periode:
- Database aktif/nonaktif: filter by tanggal masuk/resign
- MPP Plan & Actual: aggregat berdasarkan periode
- Closing/PKWT: filter by tanggal sesuai periode

File yang saya lampirkan:
- index.html (full file)
- utils.js
- projectController.js
- db.js

Instruksi implementasi:
- Tambahkan state baru: STATE.periodFilter = 'month' dan STATE.periodStart/End (date range)
- Buat fungsi filterDataByPeriod(data, periodType, customStart?, customEnd?) di utils.js
- Tambahkan UI dropdown periode di viewSAOverview() dan view admin lainnya
- Update data loading: saat periode berubah, panggil loadAllProjectsData() dengan param periode, atau filter di frontend kalau data sudah lengkap
- Jika filter di backend: update endpoint /api/projects/:id agar accept query param ?period=MONTH_LAST&start=2026-01-01&end=2026-01-31

Jangan ubah struktur STATE.allProjects, STATE.projectMeta, STATE.projectNameToId (sudah stabil).
```

### Template Alternatif (Lebih Singkat):

```
Tambahkan fitur filter periode pada charts Overview. 

Opsi periode: "Bulan Ini", "Bulan Lalu", "3 Bulan", "6 Bulan", "1 Tahun", "Kustom".

Ketika periode dipilih:
- Metric cards & chart harus refetch/refilter data
- Simpan pilihan di sessionStorage
- Update label chart sesuai periode

File lampiran: index.html, utils.js, projectController.js, db.js

Letakkan dropdown periode di sebelah kanan metrik cards, styling konsisten dengan select field yang ada.
```

---

## Checklist Sebelum Mengirim Prompt ke Claude

✅ Sudah baca `FEATURES_REFERENCE.md`?  
✅ Sudah tentukan:
   - Opsi periode apa saja yang mau? (bulan, kuartal, custom range?)
   - Data mana saja yang perlu difilter? (aktif/nonaktif, fulfillment, PKWT, closing?)
   - Filter di frontend atau backend?
✅ Lampirkan file dengan jelas (copy-paste atau upload)  
✅ Berikan contoh tampilan yang diharapkan (screenshot / deskripsi)  
✅ Sebutkan struktur data yang sudah ada (STATE, endpoint API)

---

## Trik Efektif Memberi Instruksi

1. **Jelaskan user flow**: "Admin pilih periode → chart ter-update → periode disimpan"
2. **Sebutkan error handling**: "Kalau data kosong untuk periode tertentu, tampilkan pesan 'Tidak ada data untuk periode ini'"
3. **Spesifik styling**: "Dropdown harus match dengan select field eksisting, pakai class `select-field`"
4. **Testing**: "Test di Chrome DevTools → lihat request `/api/projects/1?period=...` → verify respons data"
5. **Jangan lupa edge case**: "Kalau end date lebih awal dari start date, tampilkan warning"

---

## Tips Debugging Jika Fitur Periode Sudah Ditambah

- Buka DevTools → Console, cek apakah `STATE.periodFilter` ter-update saat dropdown diubah
- Network tab → lihat apakah request ke backend menyertakan `?period=...` param
- Cek sessionStorage: `sessionStorage.getItem('wd_period')` harus ada nilai
- Console log: `console.log('Data filtered:', filterDataByPeriod(...))` di utils.js untuk debug

