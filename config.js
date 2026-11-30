// =============================================================
//  KONFIGURASI — isi dengan data project Supabase Anda
//  (Supabase → Project Settings → API)
//  Anon key memang aman ditaruh di sini; data dilindungi oleh
//  Row Level Security + daftar email pengurus di database.
// =============================================================
export const SUPABASE_URL = 'https://ISI-PROJECT-ANDA.supabase.co';
export const SUPABASE_ANON_KEY = 'ISI_ANON_PUBLIC_KEY_ANDA';

// true  = siapa pun bisa melihat laporan kas tanpa login (lihat saja, tanpa no. HP & catatan pribadi)
// false = semua harus login
export const LAPORAN_PUBLIK = true;

export const NAMA_RT = 'RT 001 / RW 001';
export const IURAN_DEFAULT = 50000;

export const KATEGORI_MASUK = ['Donasi', 'Sumbangan', 'Sewa fasilitas', 'Lainnya'];
export const KATEGORI_KELUAR = ['Kebersihan', 'Keamanan', 'Sosial / duka', 'Perbaikan', 'Kegiatan', 'Administrasi', 'Lainnya'];
