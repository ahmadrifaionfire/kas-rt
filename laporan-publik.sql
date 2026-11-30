-- =====================================================================
--  LAPORAN PUBLIK — supaya warga bisa melihat laporan kas TANPA login
--  (Sudah termasuk di schema.sql. Jalankan file ini saja jika database
--   Anda dibuat dengan schema.sql versi lama.)
--
--  Yang dibuka ke publik  : nama, no. rumah, iuran, status bayar,
--                           hutang/deposito, kas masuk & kas keluar.
--  Yang TETAP rahasia     : no. HP, catatan pribadi warga, warga nonaktif,
--                           data pengurus. Publik tidak bisa mengubah apa pun.
-- =====================================================================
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
