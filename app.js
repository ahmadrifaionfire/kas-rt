import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY, NAMA_RT, LAPORAN_PUBLIK, IURAN_DEFAULT, KATEGORI_MASUK, KATEGORI_KELUAR } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = (s) => document.querySelector(s);
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const state = { publik: false, tab: 'ringkasan', warga: [], masuk: [], keluar: [], tahun: new Date().getFullYear(),
  filterBulanMasuk: '', filterBulanKeluar: '', cariWarga: '', hanyaBelum: false };

// ---------- helper ----------
const rp = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(n) || 0);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const monthKey = (d) => (d ? String(d).slice(0, 7) : '');
const nowKey = () => todayISO().slice(0, 7);
const addMonths = (key, n) => { const [y, m] = key.split('-').map(Number); const t = y * 12 + (m - 1) + n; return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`; };
const labelBulan = (key) => { const [y, m] = key.split('-').map(Number); return `${BULAN[m - 1]} ${y}`; };
const labelBulanPanjang = (key) => { const [y, m] = key.split('-').map(Number); return `${BULAN_PANJANG[m - 1]} ${y}`; };
const tglID = (iso) => { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${Number(d)} ${BULAN[Number(m) - 1]} ${y}`; };
const sum = (arr, f = (x) => x) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
const ICON = {
  wallet: '<svg viewBox="0 0 24 24"><path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3"/><path d="M21 11h-5a2 2 0 0 0 0 4h5z"/></svg>',
  users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 11.5l2 2 4-4"/></svg>',
  alert: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5M12 16.2v.3"/></svg>',
  piggy: '<svg viewBox="0 0 24 24"><path d="M19 10c0-3.3-3.1-6-7-6S5 6.7 5 10c0 1.9 1 3.6 2.6 4.7V19h3v-2h3v2h3v-4.3c.8-.6 1.5-1.3 1.9-2.2H21v-3h-2"/><circle cx="15" cy="9" r=".6"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  dl: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
};
const inisial = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
const hue = (n) => [...String(n)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
const avatar = (n) => `<div class="avatar" style="--h:${hue(n)}">${esc(inisial(n))}</div>`;
const person = (w, sub) => `<div class="person">${avatar(w.nama)}<div><b>${esc(w.nama)}</b><small>${sub ?? esc(w.no_rumah || '')}</small></div></div>`;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), 2800); }
function gagal(error, konteks) { console.error(konteks, error); toast(`Gagal ${konteks}: ${error.message || error}`); }

// ---------- data ----------
async function fetchAll(table, order) {
  const out = []; const size = 1000;
  for (let from = 0; ; from += size) {
    const { data, error } = await sb.from(table).select('*').order(order, { ascending: true }).range(from, from + size - 1);
    if (error) throw error;
    out.push(...data);
    if (data.length < size) return out;
  }
}
async function muatData() {
  try {
    if (state.publik) {
      const { data, error } = await sb.rpc('laporan_publik');
      if (error) throw error;
      Object.assign(state, { warga: data.warga || [], masuk: data.kas_masuk || [], keluar: data.kas_keluar || [] });
      return render();
    }
    const [warga, masuk, keluar] = await Promise.all([fetchAll('warga', 'nama'), fetchAll('kas_masuk', 'tanggal'), fetchAll('kas_keluar', 'tanggal')]);
    Object.assign(state, { warga, masuk, keluar });
  } catch (e) { gagal(e, 'memuat data'); }
  render();
}

// Hitung status iuran satu warga: bulan belum lunas (hutang) & kelebihan / bayar di muka (deposito)
function hitungWarga(w) {
  const iuran = Number(w.iuran_bulanan) || 0;
  const mulai = monthKey(w.mulai_iuran) || nowKey();
  const kini = nowKey();
  const bayar = {};
  for (const m of state.masuk) if (m.warga_id === w.id && m.kategori === 'Iuran' && m.periode) {
    const k = monthKey(m.periode); bayar[k] = (bayar[k] || 0) + Number(m.jumlah);
  }
  // kredit = kelebihan bayar bulan lalu + deposito lama; dipakai otomatis menutup tunggakan
  let hutangBulan = 0, kredit = 0, prabayar = 0; const bulanBelum = [];
  if (iuran > 0) for (let k = mulai; k <= kini; k = addMonths(k, 1)) {
    const p = bayar[k] || 0;
    if (p < iuran) { hutangBulan += iuran - p; bulanBelum.push(k); } else kredit += p - iuran;
  }
  let bayarDimukaSampai = '';
  for (const [k, p] of Object.entries(bayar)) {
    if (k > kini) { prabayar += p; if (p >= iuran && k > bayarDimukaSampai) bayarDimukaSampai = k; }
    else if (k < mulai) kredit += p;
  }
  const sa = Number(w.saldo_awal) || 0;
  const hutangLama = sa < 0 ? -sa : 0; if (sa > 0) kredit += sa;
  const totalTunggakan = hutangBulan + hutangLama;
  const dipakai = Math.min(kredit, totalTunggakan);
  const hutang = totalTunggakan - dipakai, deposito = kredit - dipakai + prabayar;
  const lunasBulanIni = kini < mulai || iuran === 0 || (bayar[kini] || 0) >= iuran || hutang === 0;
  return { iuran, mulai, bayar, hutang, deposito, bulanBelum, lunasBulanIni, bayarDimukaSampai, hutangLama, dipakai };
}

function catatanBadges(w, h) {
  const b = [];
  if (h.hutang > 0) {
    const bln = h.bulanBelum.length ? ` · ${h.bulanBelum.length} bln (${h.bulanBelum.slice(0, 4).map(labelBulan).join(', ')}${h.bulanBelum.length > 4 ? ', …' : ''})` : '';
    const lama = h.hutangLama ? ` · termasuk hutang lama ${rp(h.hutangLama)}` : '';
    b.push(`<span class="badge bad">Hutang kas ${rp(h.hutang)}${esc(bln)}${lama}</span>`);
  }
  if (h.deposito > 0) b.push(`<span class="badge info">Deposito ${rp(h.deposito)}${h.bayarDimukaSampai ? ` · lunas s.d. ${labelBulan(h.bayarDimukaSampai)}` : ''}</span>`);
  if (h.dipakai > 0) b.push(`<span class="badge warn">Deposito ${rp(h.dipakai)} dipakai menutup tunggakan</span>`);
  if (!h.hutang && !h.deposito) b.push('<span class="badge ok">Lunas</span>');
  if (w.catatan) b.push(`<div class="note">📝 ${esc(w.catatan)}</div>`);
  return b.join(' ');
}

// ---------- render ----------
function render() {
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === state.tab));
  const judul = { ringkasan: ['Dashboard', 'Ringkasan Kas'], status: [`Tahun ${state.tahun}`, 'Status Iuran'], warga: [`${state.warga.length} kepala keluarga`, 'Data Warga'],
    masuk: ['Pemasukan', 'Kas Masuk'], keluar: ['Pengeluaran', 'Kas Keluar'] }[state.tab];
  $('#pageEyebrow').textContent = judul[0]; $('#pageTitle').textContent = judul[1];
  $('#today').textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const views = { ringkasan: viewRingkasan, status: viewStatus, warga: viewWarga, masuk: viewMasuk, keluar: viewKeluar };
  $('#main').innerHTML = views[state.tab]();
}

function viewRingkasan() {
  const kini = nowKey();
  const aktif = state.warga.filter((w) => w.aktif);
  const hasil = aktif.map((w) => ({ w, h: hitungWarga(w) }));
  const totalMasuk = sum(state.masuk, (x) => x.jumlah), totalKeluar = sum(state.keluar, (x) => x.jumlah);
  const masukBln = sum(state.masuk.filter((x) => monthKey(x.tanggal) === kini), (x) => x.jumlah);
  const keluarBln = sum(state.keluar.filter((x) => monthKey(x.tanggal) === kini), (x) => x.jumlah);
  const lunas = hasil.filter((r) => r.h.lunasBulanIni).length;
  const belum = hasil.filter((r) => !r.h.lunasBulanIni);
  const berhutang = hasil.filter((r) => r.h.hutang > 0).sort((a, b) => b.h.hutang - a.h.hutang);
  const deposit = hasil.filter((r) => r.h.deposito > 0).sort((a, b) => b.h.deposito - a.h.deposito);
  const baris = (list, kolom) => list.length ? list.map(({ w, h }) => `<tr><td>${person(w)}</td><td class="num">${kolom(h)}</td><td>${catatanBadges(w, h)}</td>
      <td class="num adm"><button class="btn sm primary" data-action="bayar" data-id="${w.id}">Catat bayar</button></td></tr>`).join('') : '<tr><td colspan="4" class="empty">🎉 Tidak ada</td></tr>';
  const saldo = totalMasuk - totalKeluar, persen = aktif.length ? Math.round((lunas / aktif.length) * 100) : 0;
  const blok = (judul, n, kolom, list, tombol = '') => `<div class="section"><div class="section-head"><h2>${judul} <span class="count">${n}</span></h2>${tombol}</div>
    <div class="table-wrap"><table><thead><tr><th>Warga</th><th class="num">${kolom[0]}</th><th>Catatan</th><th class="adm"></th></tr></thead><tbody>${baris(list, kolom[1])}</tbody></table></div></div>`;
  return `
  <div class="dash">
    <div class="card hero"><div><div class="label">Saldo kas ${esc(NAMA_RT)}</div><div class="val">${rp(saldo)}</div></div>
      <div class="flows"><div class="flow"><small>↓ Masuk ${labelBulan(kini)}</small><b>${rp(masukBln)}</b></div><div class="flow"><small>↑ Keluar ${labelBulan(kini)}</small><b>${rp(keluarBln)}</b></div></div></div>
    <div class="card kpi ok"><div class="top"><span class="label">Sudah bayar ${labelBulan(kini)}</span><span class="ic">${ICON.users}</span></div>
      <div class="val">${lunas}<span class="muted" style="font-size:15px;font-weight:600"> / ${aktif.length} warga</span></div><div class="progress"><i style="width:${persen}%"></i></div></div>
    <div class="card kpi ${belum.length ? 'bad' : 'ok'}"><div class="top"><span class="label">Belum bayar</span><span class="ic">${ICON.alert}</span></div>
      <div class="val">${belum.length}<span class="muted" style="font-size:15px;font-weight:600"> warga</span></div><div class="small muted">${persen}% warga sudah lunas bulan ini</div></div>
    <div class="card kpi bad"><div class="top"><span class="label">Total hutang kas</span><span class="ic">${ICON.wallet}</span></div><div class="val">${rp(sum(hasil, (r) => r.h.hutang))}</div><div class="small muted">${berhutang.length} warga menunggak</div></div>
    <div class="card kpi info"><div class="top"><span class="label">Total deposito</span><span class="ic">${ICON.piggy}</span></div><div class="val">${rp(sum(hasil, (r) => r.h.deposito))}</div><div class="small muted">${deposit.length} warga bayar di muka</div></div>
  </div>
  ${blok(`Belum bayar ${labelBulanPanjang(kini)}`, belum.length, ['Iuran', (h) => rp(h.iuran)], belum,
    `<button class="btn sm adm" data-action="salin-belum" ${belum.length ? '' : 'disabled'}>${ICON.copy} Salin untuk WhatsApp</button>`)}
  ${blok('Warga dengan hutang kas', berhutang.length, ['Hutang', (h) => rp(h.hutang)], berhutang)}
  ${blok('Warga dengan deposito', deposit.length, ['Deposito', (h) => rp(h.deposito)], deposit)}`;
}

function viewStatus() {
  const th = state.tahun, kini = nowKey();
  let list = state.warga.filter((w) => w.aktif).map((w) => ({ w, h: hitungWarga(w) }));
  if (state.hanyaBelum) list = list.filter((r) => r.h.hutang > 0);
  const rows = list.map(({ w, h }) => {
    const cells = BULAN.map((_, i) => {
      const k = `${th}-${pad(i + 1)}`, p = h.bayar[k] || 0, title = `${labelBulanPanjang(k)}: dibayar ${rp(p)} dari ${rp(h.iuran)}`;
      if (k < h.mulai) return `<td><span class="cell na" title="Belum wajib iuran">–</span></td>`;
      if (p >= h.iuran && h.iuran > 0) return `<td><span class="cell ${k > kini ? 'dep' : 'ok'}" title="${title}${k > kini ? ' (bayar di muka)' : ''}">✓</span></td>`;
      if (p > 0) return `<td><button class="cell part" title="${title}" data-action="bayar" data-id="${w.id}" data-bulan="${k}">½</button></td>`;
      if (k > kini) return `<td><button class="cell future" title="${title}" data-action="bayar" data-id="${w.id}" data-bulan="${k}">·</button></td>`;
      return `<td><button class="cell bad" title="${title} — klik untuk catat bayar" data-action="bayar" data-id="${w.id}" data-bulan="${k}">✗</button></td>`;
    }).join('');
    return `<tr><td>${person(w, `${esc(w.no_rumah || '')}${w.no_rumah ? ' · ' : ''}${rp(h.iuran)}/bln`)}</td>${cells}<td style="text-align:left;min-width:240px">${catatanBadges(w, h)}</td></tr>`;
  }).join('');
  return `
  <div class="toolbar">
    <div class="row"><div class="yearpick"><button class="btn sm" data-action="tahun" data-delta="-1">‹</button><strong>${th}</strong><button class="btn sm" data-action="tahun" data-delta="1">›</button></div>
      <label class="switch"><input type="checkbox" id="hanyaBelum" ${state.hanyaBelum ? 'checked' : ''}> Hanya yang punya hutang</label></div>
    <button class="btn primary adm" data-action="bayar">${ICON.plus} Catat bayar iuran</button>
  </div>
  <div class="legend"><span><span class="cell ok">✓</span> Lunas</span><span><span class="cell bad">✗</span> Belum bayar</span><span><span class="cell part">½</span> Kurang bayar</span>
    <span><span class="cell dep">✓</span> Bayar di muka</span><span><span class="cell na">–</span> Belum wajib</span><span class="adm">· Klik ✗ / ½ untuk mencatat pembayaran</span></div>
  <div class="table-wrap section"><table class="status-table"><thead><tr><th>Warga</th>${BULAN.map((b) => `<th>${b}</th>`).join('')}<th style="text-align:left">Catatan</th></tr></thead>
  <tbody>${rows || '<tr><td colspan="14" class="empty">Belum ada data warga</td></tr>'}</tbody></table></div>`;
}

function viewWarga() {
  const q = state.cariWarga.toLowerCase();
  const list = state.warga.filter((w) => !q || `${w.nama} ${w.no_rumah} ${w.no_hp}`.toLowerCase().includes(q));
  const rows = list.map((w) => { const h = hitungWarga(w); return `<tr>
    <td>${person(w, w.aktif ? 'Aktif' : '<span class="badge mute">Nonaktif</span>')}</td><td>${esc(w.no_rumah || '')}</td><td>${esc(w.no_hp || '')}</td>
    <td class="num">${rp(w.iuran_bulanan)}</td><td>${labelBulan(monthKey(w.mulai_iuran))}</td><td>${catatanBadges(w, h)}</td>
    <td class="num"><button class="btn sm" data-action="edit-warga" data-id="${w.id}">${ICON.edit} Ubah</button></td></tr>`; }).join('');
  return `
  <div class="toolbar"><div class="search">${ICON.search}<input type="search" id="cariWarga" placeholder="Cari nama, no. rumah, atau HP" value="${esc(state.cariWarga)}"></div>
    <button class="btn primary" data-action="tambah-warga">${ICON.plus} Tambah warga</button></div>
  <div class="table-wrap section"><table><thead><tr><th>Nama</th><th>No. rumah</th><th>No. HP</th><th class="num">Iuran/bln</th><th>Mulai iuran</th><th>Catatan (deposito / hutang)</th><th></th></tr></thead>
  <tbody>${rows || '<tr><td colspan="7" class="empty">Belum ada data warga</td></tr>'}</tbody></table></div>`;
}

function viewTransaksi(jenis) {
  const isMasuk = jenis === 'masuk';
  const f = isMasuk ? state.filterBulanMasuk : state.filterBulanKeluar;
  const data = (isMasuk ? state.masuk : state.keluar).filter((x) => !f || monthKey(x.tanggal) === f).slice().sort((a, b) => (b.tanggal + b.id).localeCompare(a.tanggal + a.id));
  const namaWarga = (id) => state.warga.find((w) => w.id === id)?.nama || '';
  const rows = data.map((x) => `<tr><td style="white-space:nowrap;font-weight:600">${tglID(x.tanggal)}</td><td><span class="badge mute">${esc(x.kategori)}</span>${x.periode ? ` <span class="badge mute">${labelBulan(monthKey(x.periode))}</span>` : ''}</td>
    ${isMasuk ? `<td>${x.warga_id ? `<div class="person">${avatar(namaWarga(x.warga_id))}<b>${esc(namaWarga(x.warga_id))}</b></div>` : '<span class="muted">—</span>'}</td>` : ''}<td>${esc(x.keterangan || '')}</td><td class="num" style="color:var(--${isMasuk ? 'ok' : 'bad'})">${isMasuk ? '+' : '−'} ${rp(x.jumlah)}</td>
    <td class="num adm"><button class="btn sm danger" data-action="hapus" data-jenis="${jenis}" data-id="${x.id}" title="Hapus">${ICON.trash}</button></td></tr>`).join('');
  return `
  <div class="toolbar"><div class="row"><input type="month" id="filterBulan" value="${f}" title="Filter bulan">
    ${f ? '<button class="btn sm" data-action="semua-bulan">Semua</button>' : ''}<span class="badge ${isMasuk ? 'ok' : 'bad'}" style="font-size:13px;padding:6px 12px">Total ${rp(sum(data, (x) => x.jumlah))}</span><span class="muted small">${data.length} transaksi</span></div>
    <div class="row"><span class="row adm">${isMasuk ? `<button class="btn primary" data-action="bayar">${ICON.plus} Iuran warga</button><button class="btn" data-action="tambah-masuk">${ICON.plus} Pemasukan lain</button>` : `<button class="btn primary" data-action="tambah-keluar">${ICON.plus} Pengeluaran</button>`}</span>
    <button class="btn" data-action="csv" data-jenis="${jenis}">${ICON.dl} CSV</button></div></div>
  <div class="table-wrap section"><table><thead><tr><th>Tanggal</th><th>Kategori</th>${isMasuk ? '<th>Warga</th>' : ''}<th>Keterangan</th><th class="num">Jumlah</th><th class="adm"></th></tr></thead>
  <tbody>${rows || `<tr><td colspan="6" class="empty">Belum ada transaksi</td></tr>`}</tbody></table></div>`;
}
const viewMasuk = () => viewTransaksi('masuk');
const viewKeluar = () => viewTransaksi('keluar');

// ---------- modal / form ----------
function bukaModal(html, onSubmit) {
  const form = $('#modalForm');
  form.innerHTML = `${html}<div class="modal-actions"><button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn primary">Simpan</button></div>`;
  form.querySelector('[data-close]').addEventListener('click', () => $('#modal').close());
  form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Menyimpan…';
    const ok = await onSubmit(Object.fromEntries(new FormData(form)));
    btn.disabled = false; btn.textContent = 'Simpan';
    if (ok !== false) { $('#modal').close(); await muatData(); }
  };
  $('#modal').showModal();
}

function formBayar(wargaId, bulan) {
  const aktif = state.warga.filter((w) => w.aktif);
  if (!aktif.length) return toast('Tambahkan data warga dulu');
  const pilih = aktif.find((w) => w.id === Number(wargaId)) || aktif[0];
  const saranBulan = (w) => bulan || hitungWarga(w).bulanBelum[0] || nowKey();
  bukaModal(`<h3>Catat bayar iuran</h3>
    <label>Warga<select name="warga_id" id="fWarga">${aktif.map((w) => `<option value="${w.id}" ${w.id === pilih.id ? 'selected' : ''}>${esc(w.nama)}${w.no_rumah ? ` (${esc(w.no_rumah)})` : ''}</option>`).join('')}</select></label>
    <div class="two"><label>Mulai bulan<input type="month" name="mulai" id="fMulai" required value="${saranBulan(pilih)}"></label>
      <label>Berapa bulan<input type="number" name="n" id="fN" min="1" max="24" value="1" required></label></div>
    <div class="two"><label>Tanggal bayar<input type="date" name="tanggal" required value="${todayISO()}"></label>
      <label>Iuran per bulan (Rp)<input type="number" name="iuran" id="fIuran" min="1" required value="${Number(pilih.iuran_bulanan)}"></label></div>
    <label>Keterangan<input name="keterangan" placeholder="mis. tunai / transfer"></label>
    <div class="summary" id="fRingkas"></div>`, async (v) => {
    const n = Number(v.n), iuran = Number(v.iuran);
    const rows = Array.from({ length: n }, (_, i) => ({ tanggal: v.tanggal, warga_id: Number(v.warga_id), kategori: 'Iuran',
      periode: `${addMonths(v.mulai, i)}-01`, jumlah: iuran, keterangan: v.keterangan || null }));
    const { error } = await sb.from('kas_masuk').insert(rows);
    if (error) { gagal(error, 'menyimpan'); return false; }
    toast(`Tersimpan: ${n} bulan, total ${rp(n * iuran)}`);
  });
  const upd = () => {
    const w = state.warga.find((x) => x.id === Number($('#fWarga').value)); const h = hitungWarga(w);
    const n = Number($('#fN').value) || 0, iu = Number($('#fIuran').value) || 0, m = $('#fMulai').value;
    $('#fRingkas').innerHTML = `Total bayar<br><strong>${rp(n * iu)}</strong>${m && n ? ` untuk ${labelBulan(m)}${n > 1 ? ` s.d. ${labelBulan(addMonths(m, n - 1))}` : ''}` : ''}<div style="margin-top:6px">${catatanBadges(w, h)}</div>`;
  };
  $('#fWarga').addEventListener('change', () => { const w = state.warga.find((x) => x.id === Number($('#fWarga').value));
    $('#fIuran').value = Number(w.iuran_bulanan); $('#fMulai').value = hitungWarga(w).bulanBelum[0] || nowKey(); upd(); });
  ['#fN', '#fIuran', '#fMulai'].forEach((s) => $(s).addEventListener('input', upd)); upd();
}

function formWarga(id) {
  const w = state.warga.find((x) => x.id === Number(id)) || { nama: '', no_rumah: '', no_hp: '', iuran_bulanan: IURAN_DEFAULT, mulai_iuran: `${nowKey()}-01`, saldo_awal: 0, aktif: true, catatan: '' };
  bukaModal(`<h3>${id ? 'Ubah' : 'Tambah'} warga</h3>
    <label>Nama kepala keluarga<input name="nama" required value="${esc(w.nama)}"></label>
    <div class="two"><label>No. rumah / blok<input name="no_rumah" value="${esc(w.no_rumah || '')}"></label><label>No. HP / WA<input name="no_hp" value="${esc(w.no_hp || '')}"></label></div>
    <div class="two"><label>Iuran per bulan (Rp)<input type="number" name="iuran_bulanan" min="0" required value="${Number(w.iuran_bulanan)}"></label>
      <label>Mulai wajib iuran<input type="month" name="mulai_iuran" required value="${monthKey(w.mulai_iuran)}"></label></div>
    <label>Saldo awal dari pembukuan lama (Rp)<input type="number" name="saldo_awal" value="${Number(w.saldo_awal) || 0}">
      <span class="hint">Isi <b>positif</b> jika warga punya deposito, <b>negatif</b> (mis. -150000) jika punya hutang kas sebelum aplikasi dipakai.</span></label>
    <label>Catatan<textarea name="catatan" rows="2" placeholder="mis. janji lunasi hutang akhir bulan">${esc(w.catatan || '')}</textarea></label>
    <label class="switch"><input type="checkbox" name="aktif" ${w.aktif ? 'checked' : ''}> Warga aktif (wajib iuran)</label>
    ${id ? '<button type="button" class="btn danger sm" id="hapusWarga" style="align-self:flex-start">Hapus warga</button>' : ''}`, async (v) => {
    const row = { nama: v.nama.trim(), no_rumah: v.no_rumah || null, no_hp: v.no_hp || null, iuran_bulanan: Number(v.iuran_bulanan),
      mulai_iuran: `${v.mulai_iuran}-01`, saldo_awal: Number(v.saldo_awal) || 0, catatan: v.catatan || null, aktif: v.aktif === 'on' };
    const { error } = id ? await sb.from('warga').update(row).eq('id', Number(id)) : await sb.from('warga').insert(row);
    if (error) { gagal(error, 'menyimpan warga'); return false; }
    toast('Data warga tersimpan');
  });
  $('#hapusWarga')?.addEventListener('click', async () => {
    if (!confirm(`Hapus ${w.nama}? Riwayat kas tetap ada tapi tidak terhubung ke warga ini.\nSaran: cukup hilangkan centang "Warga aktif".`)) return;
    const { error } = await sb.from('warga').delete().eq('id', Number(id));
    if (error) return gagal(error, 'menghapus');
    $('#modal').close(); toast('Warga dihapus'); muatData();
  });
}

function formTransaksi(jenis) {
  const isMasuk = jenis === 'masuk', kat = isMasuk ? KATEGORI_MASUK : KATEGORI_KELUAR;
  bukaModal(`<h3>${isMasuk ? 'Pemasukan lain' : 'Pengeluaran kas'}</h3>
    <div class="two"><label>Tanggal<input type="date" name="tanggal" required value="${todayISO()}"></label>
      <label>Kategori<select name="kategori">${kat.map((k) => `<option>${esc(k)}</option>`).join('')}</select></label></div>
    ${isMasuk ? `<label>Dari warga (opsional)<select name="warga_id"><option value="">—</option>${state.warga.map((w) => `<option value="${w.id}">${esc(w.nama)}</option>`).join('')}</select></label>` : ''}
    <label>Jumlah (Rp)<input type="number" name="jumlah" min="1" required></label>
    <label>Keterangan<input name="keterangan" ${isMasuk ? '' : 'required'} placeholder="${isMasuk ? 'mis. donasi 17-an' : 'mis. gaji satpam November'}"></label>`, async (v) => {
    const row = { tanggal: v.tanggal, kategori: v.kategori, jumlah: Number(v.jumlah), keterangan: v.keterangan || null };
    if (isMasuk) row.warga_id = v.warga_id ? Number(v.warga_id) : null;
    const { error } = await sb.from(isMasuk ? 'kas_masuk' : 'kas_keluar').insert(row);
    if (error) { gagal(error, 'menyimpan'); return false; }
    toast('Transaksi tersimpan');
  });
}

function unduhCSV(jenis) {
  const isMasuk = jenis === 'masuk', f = isMasuk ? state.filterBulanMasuk : state.filterBulanKeluar;
  const data = (isMasuk ? state.masuk : state.keluar).filter((x) => !f || monthKey(x.tanggal) === f);
  const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const head = ['Tanggal', 'Kategori', 'Periode', ...(isMasuk ? ['Warga'] : []), 'Keterangan', 'Jumlah'];
  const lines = data.map((x) => [x.tanggal, x.kategori, x.periode ? monthKey(x.periode) : '', ...(isMasuk ? [state.warga.find((w) => w.id === x.warga_id)?.nama] : []), x.keterangan, x.jumlah].map(q).join(','));
  const blob = new Blob(['\ufeff' + [head.join(','), ...lines].join('\n')], { type: 'text/csv' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `kas-${jenis}${f ? '-' + f : ''}.csv` });
  a.click(); URL.revokeObjectURL(a.href);
}

async function salinBelum() {
  const kini = nowKey();
  const list = state.warga.filter((w) => w.aktif).map((w) => ({ w, h: hitungWarga(w) })).filter((r) => !r.h.lunasBulanIni);
  const teks = `*Info Kas ${NAMA_RT}*\nWarga yang belum membayar iuran ${labelBulanPanjang(kini)}:\n` +
    list.map(({ w, h }, i) => `${i + 1}. ${w.nama}${w.no_rumah ? ` (${w.no_rumah})` : ''} — total tunggakan ${rp(h.hutang)}`).join('\n') +
    `\n\nTerima kasih 🙏`;
  try { await navigator.clipboard.writeText(teks); toast('Teks disalin, tinggal tempel di WhatsApp'); }
  catch { prompt('Salin teks berikut:', teks); }
}

// ---------- events ----------
document.addEventListener('click', async (e) => {
  const tab = e.target.closest('#tabs button');
  if (tab) { state.tab = tab.dataset.tab; return render(); }
  const el = e.target.closest('[data-action]'); if (!el) return;
  const { action, id, jenis } = el.dataset;
  if (state.publik && !['tahun', 'semua-bulan', 'csv'].includes(action)) return;
  if (action === 'bayar') formBayar(id, el.dataset.bulan);
  else if (action === 'tambah-warga') formWarga();
  else if (action === 'edit-warga') formWarga(id);
  else if (action === 'tambah-masuk') formTransaksi('masuk');
  else if (action === 'tambah-keluar') formTransaksi('keluar');
  else if (action === 'tahun') { state.tahun += Number(el.dataset.delta); render(); }
  else if (action === 'semua-bulan') { state[state.tab === 'masuk' ? 'filterBulanMasuk' : 'filterBulanKeluar'] = ''; render(); }
  else if (action === 'csv') unduhCSV(jenis);
  else if (action === 'salin-belum') salinBelum();
  else if (action === 'hapus') {
    if (!confirm('Hapus transaksi ini?')) return;
    const { error } = await sb.from(jenis === 'masuk' ? 'kas_masuk' : 'kas_keluar').delete().eq('id', Number(id));
    if (error) return gagal(error, 'menghapus');
    toast('Transaksi dihapus'); muatData();
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'cariWarga') { state.cariWarga = e.target.value; render(); const i = $('#cariWarga'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'filterBulan') { state[state.tab === 'masuk' ? 'filterBulanMasuk' : 'filterBulanKeluar'] = e.target.value; render(); }
  if (e.target.id === 'hanyaBelum') { state.hanyaBelum = e.target.checked; render(); }
});

// ---------- auth ----------
$('#namaRt').textContent = NAMA_RT;
$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target); $('#loginError').hidden = true;
  const { error } = await sb.auth.signInWithPassword({ email: f.get('email'), password: f.get('password') });
  if (error) { $('#loginError').textContent = 'Login gagal: ' + error.message; $('#loginError').hidden = false; }
});
$('#btnLogout').addEventListener('click', () => sb.auth.signOut());

function tampilkanLogin() { $('#loginView').hidden = false; $('#appView').hidden = true; $('#btnPublik').hidden = !LAPORAN_PUBLIK; }
function bukaPublik() {
  state.publik = true; document.body.classList.add('publik');
  if (state.tab === 'warga') state.tab = 'ringkasan';
  $('#loginView').hidden = true; $('#appView').hidden = false;
  muatData();
}
$('#btnMasuk').addEventListener('click', tampilkanLogin);
$('#btnPublik').addEventListener('click', bukaPublik);

async function setSession(session) {
  if (!session) return LAPORAN_PUBLIK ? bukaPublik() : tampilkanLogin();
  state.publik = false; document.body.classList.remove('publik');
  $('#loginView').hidden = true; $('#appView').hidden = false;
  $('#userEmail').textContent = session.user.email; $('#userAvatar').textContent = session.user.email[0].toUpperCase();
  const { data: ok, error } = await sb.rpc('is_pengurus');
  if (error || !ok) {
    $('#main').innerHTML = `<div class="card empty"><h2>Akses belum diberikan</h2><p>Email <b>${esc(session.user.email)}</b> belum terdaftar sebagai pengurus.<br>
      Tambahkan di Supabase → SQL Editor:<br><code>insert into public.pengurus (email) values ('${esc(session.user.email)}');</code></p></div>`;
    return;
  }
  muatData();
}
if (SUPABASE_URL.includes('ISI-PROJECT')) {
  $('#loginView').hidden = false;
  $('#loginForm').innerHTML = '<h1>Belum dikonfigurasi</h1><p>Isi <code>SUPABASE_URL</code> dan <code>SUPABASE_ANON_KEY</code> di file <code>js/config.js</code>. Lihat README.md.</p>';
} else {
  sb.auth.onAuthStateChange((evt, session) => { if (evt === 'TOKEN_REFRESHED') return; setTimeout(() => setSession(session), 0); });
}
