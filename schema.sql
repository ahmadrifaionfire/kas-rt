-- =====================================================================
--  KAS RT — Skema database Supabase
--  Jalankan seluruh file ini di Supabase: SQL Editor → New query → Run
-- =====================================================================

-- 1) Daftar email pengurus yang boleh membuka aplikasi
create table if not exists public.pengurus (
  email      text primary key,
  nama       text,
  created_at timestamptz not null default now()
);

-- 2) Data warga
create table if not exists public.warga (
  id            bigint generated always as identity primary key,
  nama          text not null,
  no_rumah      text,
  no_hp         text,
  iuran_bulanan numeric(14,0) not null default 50000 check (iuran_bulanan >= 0),
  mulai_iuran   date not null default date_trunc('month', current_date)::date,
  -- saldo_awal: sisa dari pembukuan lama. Positif = deposito, negatif = hutang
  saldo_awal    numeric(14,0) not null default 0,
  aktif         boolean not null default true,
  catatan       text,
  created_at    timestamptz not null default now()
);

-- 3) Kas masuk (iuran per bulan, donasi, dll)
create table if not exists public.kas_masuk (
  id         bigint generated always as identity primary key,
  tanggal    date not null default current_date,
  warga_id   bigint references public.warga(id) on delete set null,
  kategori   text not null default 'Iuran',
  periode    date,                       -- bulan iuran (tanggal 1), khusus kategori Iuran
  jumlah     numeric(14,0) not null check (jumlah > 0),
  keterangan text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  constraint iuran_wajib_periode check (kategori <> 'Iuran' or (periode is not null and warga_id is not null))
);
create index if not exists kas_masuk_warga_idx   on public.kas_masuk (warga_id, periode);
create index if not exists kas_masuk_tanggal_idx on public.kas_masuk (tanggal);

-- 4) Kas keluar
create table if not exists public.kas_keluar (
  id         bigint generated always as identity primary key,
  tanggal    date not null default current_date,
  kategori   text not null default 'Lainnya',
  jumlah     numeric(14,0) not null check (jumlah > 0),
  keterangan text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists kas_keluar_tanggal_idx on public.kas_keluar (tanggal);

-- 5) Fungsi cek: apakah user yang login terdaftar sebagai pengurus?
create or replace function public.is_pengurus()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.pengurus
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
grant execute on function public.is_pengurus() to authenticated;

-- 6) Keamanan (Row Level Security): hanya pengurus yang bisa baca/tulis
alter table public.pengurus   enable row level security;
alter table public.warga      enable row level security;
alter table public.kas_masuk  enable row level security;
alter table public.kas_keluar enable row level security;

drop policy if exists pengurus_baca on public.pengurus;
create policy pengurus_baca on public.pengurus for select to authenticated using (public.is_pengurus());

drop policy if exists warga_pengurus on public.warga;
create policy warga_pengurus on public.warga for all to authenticated
  using (public.is_pengurus()) with check (public.is_pengurus());

drop policy if exists kas_masuk_pengurus on public.kas_masuk;
create policy kas_masuk_pengurus on public.kas_masuk for all to authenticated
  using (public.is_pengurus()) with check (public.is_pengurus());

drop policy if exists kas_keluar_pengurus on public.kas_keluar;
create policy kas_keluar_pengurus on public.kas_keluar for all to authenticated
  using (public.is_pengurus()) with check (public.is_pengurus());

-- 7) LAPORAN PUBLIK (lihat tanpa login; no. HP & catatan tetap rahasia)
create or replace function public.laporan_publik()
returns json
language sql stable security definer set search_path = public
as $$
  select json_build_object(
    'warga', coalesce((
      select json_agg(json_build_object(
        'id', id, 'nama', nama, 'no_rumah', no_rumah, 'iuran_bulanan', iuran_bulanan,
        'mulai_iuran', mulai_iuran, 'saldo_awal', saldo_awal, 'aktif', aktif) order by nama)
      from public.warga where aktif), '[]'::json),
    'kas_masuk', coalesce((
      select json_agg(json_build_object(
        'id', m.id, 'tanggal', m.tanggal, 'warga_id', case when w.aktif then m.warga_id end,
        'kategori', m.kategori, 'periode', m.periode, 'jumlah', m.jumlah, 'keterangan', m.keterangan) order by m.tanggal)
      from public.kas_masuk m left join public.warga w on w.id = m.warga_id), '[]'::json),
    'kas_keluar', coalesce((
      select json_agg(json_build_object(
        'id', id, 'tanggal', tanggal, 'kategori', kategori, 'jumlah', jumlah, 'keterangan', keterangan) order by tanggal)
      from public.kas_keluar), '[]'::json)
  );
$$;
grant execute on function public.laporan_publik() to anon, authenticated;

-- Untuk MENUTUP lagi akses publik, jalankan:
-- revoke execute on function public.laporan_publik() from anon, public;

-- 8) DAFTARKAN EMAIL PENGURUS (ganti dengan email Anda, boleh lebih dari satu)
-- insert into public.pengurus (email, nama) values
--   ('ketua.rt@gmail.com', 'Ketua RT'),
--   ('bendahara.rt@gmail.com', 'Bendahara');
