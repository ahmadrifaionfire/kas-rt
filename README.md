# Kas RT — Aplikasi Kas & Iuran Warga

Aplikasi web untuk pengurus RT: **kas masuk, kas keluar, data warga, status iuran
(sudah/belum bayar)**, serta **catatan deposito & hutang kas** per warga.

- Database & login: **Supabase** (gratis)
- Hosting: **GitHub Pages** (gratis), tanpa proses build — cukup upload file.

## Siapa bisa melihat apa
| | Warga (tanpa login) | Pengurus (login) |
|---|---|---|
| Ringkasan, status iuran, hutang/deposito, kas masuk & keluar | ✅ lihat saja | ✅ lihat & ubah |
| Unduh CSV | ✅ | ✅ |
| No. HP warga, catatan pribadi, menu Data Warga | ❌ | ✅ |
| Catat bayar, tambah/hapus transaksi, ubah warga | ❌ | ✅ |

Cukup bagikan alamat aplikasi (mis. di grup WhatsApp RT) — warga langsung melihat laporan
tanpa login. Pengurus klik **Masuk Pengurus** di pojok kanan atas.
Ingin ditutup lagi? Ubah `LAPORAN_PUBLIK = false` di `js/config.js` **dan** jalankan perintah
`revoke` yang ada di bagian bawah `supabase/laporan-publik.sql`.

## Fitur
| Menu | Isi |
|---|---|
| Ringkasan | Saldo kas, masuk/keluar bulan ini, jumlah warga sudah bayar, total hutang & deposito, daftar belum bayar + tombol **Salin untuk WhatsApp** |
| Status Iuran | Tabel warga × 12 bulan: ✓ lunas, ✗ belum, ½ kurang bayar, ✓ biru = bayar di muka. Klik ✗ untuk langsung catat bayar |
| Data Warga | Tambah/ubah warga, iuran per bulan, bulan mulai iuran, saldo awal (deposito/hutang lama), catatan |
| Kas Masuk | Iuran (bisa bayar beberapa bulan sekaligus) & pemasukan lain, filter bulan, unduh CSV |
| Kas Keluar | Pengeluaran per kategori, filter bulan, unduh CSV |

**Cara hitung catatan:**
- **Hutang kas** = bulan yang belum/kurang dibayar sejak "mulai iuran" s.d. bulan ini + hutang lama (saldo awal negatif).
- **Deposito** = bayar di muka untuk bulan mendatang + kelebihan bayar + deposito lama (saldo awal positif).
  Kelebihan bayar & deposito lama otomatis dipakai menutup tunggakan.

---

## Langkah 1 — Siapkan Supabase
1. Daftar di https://supabase.com → **New project** (pilih region Singapore).
2. Buka **SQL Editor → New query**, tempel isi `supabase/schema.sql`, klik **Run**.
3. Daftarkan email pengurus (masih di SQL Editor):
   ```sql
   insert into public.pengurus (email, nama) values ('emailanda@gmail.com', 'Bendahara');
   ```
4. Buat akun login: **Authentication → Users → Add user → Create new user**
   (isi email yang sama + kata sandi, centang *Auto Confirm User*).
5. Disarankan: **Authentication → Sign In / Providers → Email** → matikan *Allow new users to sign up*.
6. Salin **Project URL** dan **anon public key** dari **Project Settings → API**.

## Langkah 2 — Isi konfigurasi
Buka `js/config.js`, isi `SUPABASE_URL`, `SUPABASE_ANON_KEY`, dan `NAMA_RT`.
Anon key memang boleh publik; data dilindungi Row Level Security — hanya email di tabel
`pengurus` yang bisa membaca/menulis. **Jangan pernah** menaruh `service_role` key di sini.

## Langkah 3 — Upload ke GitHub & aktifkan GitHub Pages
1. Buat repository baru di https://github.com/new (mis. `kas-rt`).
2. **Add file → Upload files** → seret semua isi folder ini (index.html, folder css, js, supabase, README.md) → **Commit**.
3. **Settings → Pages** → Source: *Deploy from a branch*, Branch: `main` / `(root)` → **Save**.
4. Setelah ±1 menit aplikasi bisa dibuka di `https://<username>.github.io/kas-rt/`.
5. Di Supabase: **Authentication → URL Configuration → Site URL** isi alamat GitHub Pages tadi.

Mau coba di komputer sendiri dulu? Jalankan `npx serve .` (atau `python -m http.server`) di folder ini
lalu buka http://localhost:3000 (atau :8000). Membuka `index.html` langsung dengan klik dua kali tidak akan jalan.

## Sudah memasang versi lama?
Jalankan `supabase/laporan-publik.sql` di SQL Editor Supabase, lalu upload ulang file aplikasi ke GitHub.

## Menambah pengurus
Ulangi Langkah 1 nomor 3 & 4 untuk setiap email pengurus baru.

## Pemakaian awal (pindah dari buku kas lama)
1. Masukkan saldo kas lama sebagai **Kas Masuk → Pemasukan lain**, kategori *Lainnya*, keterangan "Saldo awal".
2. Untuk tiap warga isi **Saldo awal**: positif jika punya deposito, negatif jika punya tunggakan
   (mis. `-150000`), dan **Mulai wajib iuran** = bulan pertama yang dicatat di aplikasi.
