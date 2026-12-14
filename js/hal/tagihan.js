/* HR-Core · Tagihan & Pembayaran: karyawan membayar via Midtrans Snap (QRIS/VA/e-wallet), HR menerbitkan & memantau */
(function (w) {
  'use strict';
  var H = w.HR, B = H.B, esc = H.esc, F = H.F, Q = H.Q, T = H.T, $ = H.$;
  var WARNA = { 'Belum Bayar': 'warn', Menunggu: 'info', Lunas: 'ok', Batal: '', Kedaluwarsa: 'bad', Gagal: 'bad' };

  function formTagihan(ctx, t) {
    Promise.all([UI.pilihanKaryawan(), Q('tagihan.list', { lingkup: 'semua' }), B.isHR() ? Q('kasbon.list', {}) : Promise.resolve([])]).then(function (h) {
      var pil = h[0], kat = h[1].kategori || ['Iuran', 'Cicilan Kasbon', 'Biaya Training', 'Denda', 'Lainnya'], kb = h[2].filter(function (k) { return k.status === 'Aktif'; });
      t = t || { jatuh_tempo: new Date(Date.now() + 7 * 3600e3 + 7 * 864e5).toISOString().slice(0, 10), kategori: 'Iuran' };
      var m = UI.formModal({ judul: t.id ? 'Ubah Tagihan' : 'Terbitkan Tagihan', sub: t.id ? esc(t.kode) : 'Karyawan menerima notifikasi dan dapat membayar lewat QRIS, transfer VA, atau e-wallet.', ukuran: 'lebar',
        def: { field: [{ k: 'kategori', l: 'Kategori', t: 'select', opsi: kat, wajib: true }, { k: 'nominal', l: 'Nominal', t: 'uang', wajib: true }, { k: 'deskripsi', l: 'Deskripsi', wajib: true, penuh: true }, { k: 'jatuh_tempo', l: 'Jatuh tempo', t: 'date', wajib: true },
          { k: 'id_kasbon', l: 'Terkait kasbon (lunas → sisa kasbon berkurang)', t: 'select', opsi: kb.map(function (k) { return { v: k.id, l: k.nama + ' · sisa ' + F.rp(k.sisa) }; }), kosong: '— Tidak —' }] },
        nilai: t, bawah: t.id ? '' : '<div class="f mt"><label>Penerima <span class="wajib">*</span></label><div class="baris mb-s"><button type="button" class="btn sm garis" id="tg-semua">Pilih semua</button><button type="button" class="btn sm garis" id="tg-kosong">Kosongkan</button><input type="search" id="tg-cari" placeholder="Cari…" style="max-width:220px"><span class="muted kecil" id="tg-n">0 dipilih</span></div>' +
          '<div id="tg-daftar" style="max-height:220px;overflow:auto;border:1px solid var(--line);border-radius:12px;padding:6px 12px">' + pil.map(function (k) { return '<label class="cek" style="display:flex;padding:6px 0" data-nm="' + esc((k.nama + ' ' + k.departemen).toLowerCase()) + '"><input type="checkbox" value="' + k.id + '"> ' + esc(k.nama) + ' <span class="muted kecil">· ' + esc(k.departemen) + '</span></label>'; }).join('') + '</div></div>',
        saatBuka: function (el) {
          if (t.id) return;
          var hit = function () { $('#tg-n', el).textContent = H.$$('#tg-daftar input:checked', el).length + ' dipilih'; };
          $('#tg-daftar', el).onchange = hit;
          $('#tg-semua', el).onclick = function () { H.$$('#tg-daftar label:not([hidden]) input', el).forEach(function (c) { c.checked = true; }); hit(); };
          $('#tg-kosong', el).onclick = function () { H.$$('#tg-daftar input', el).forEach(function (c) { c.checked = false; }); hit(); };
          $('#tg-cari', el).oninput = function () { var q = this.value.toLowerCase(); H.$$('#tg-daftar label', el).forEach(function (l) { l.hidden = q && l.dataset.nm.indexOf(q) < 0; }); };
          el.querySelector('[name=id_kasbon]').onchange = function () { var k = kb.filter(function (x) { return x.id === this.value; }, this)[0]; if (k) { H.$$('#tg-daftar input', el).forEach(function (c) { c.checked = c.value === k.id_karyawan; }); el.querySelector('[name=kategori]').value = 'Cicilan Kasbon'; el.querySelector('[name=nominal]').value = Math.min(k.sisa, k.cicilan_per_bulan); hit(); } };
        },
        olah: function (v, mm) { if (t.id) { v.id = t.id; return v; } v.id_karyawan = H.$$('#tg-daftar input:checked', mm.el).map(function (c) { return c.value; }); if (!v.id_karyawan.length) { UI.toast('Pilih minimal satu penerima.', 'warn'); return false; } if (!v.id_kasbon) delete v.id_kasbon; return v; },
        simpan: t.id ? 'Simpan' : 'Terbitkan', kirim: function (v) { return T('tagihan.simpan', v); }, selesai: function () { if (ctx) ctx.segarkan(); else B.keAtauMuat('#/tagihan'); } });
      return m;
    });
  }
  H.aksi.terbitkanTagihan = function () { formTagihan(null); };

  H.Router.daftar('tagihan', {
    judul: 'Tagihan & Pembayaran', kerangka: 'kartu',
    muat: function (q, me) { return [['tagihan.list', { lingkup: me && (me.peran === 'SA' || me.peran === 'HR') ? 'semua' : 'saya', status: '' }]]; },
    render: function (ctx) {
      var hr = B.isHR(), me = H.Sesi.me, items = [];
      if (me.id_karyawan) items.push(['saya', 'Tagihan Saya', 'user']);
      if (hr) items.push(['semua', 'Semua Tagihan', 'list']);
      var tab = B.tab(ctx, hr ? 'semua' : 'saya', items);
      if (ctx.q.cek) cekBayar(ctx.q.cek);
      var f = ctx.st['f_' + tab] || {};
      return Q('tagihan.list', { lingkup: tab, status: f.status || '' }).then(function (d) {
        if (ctx.basi()) return;
        var r = d.ringkas || {};
        ctx.el.innerHTML = B.ph('Tagihan & Pembayaran', 'Bayar iuran, cicilan kasbon, dan biaya lain secara online — status lunas tercatat otomatis.', hr ? '<button class="btn" data-cepat="terbitkanTagihan">' + ikon('plus', 's') + ' Terbitkan Tagihan</button>' : '') +
          (!d.aktif ? '<div class="pita ' + (hr ? 'warn' : 'info') + ' mb">' + ikon('info', 's') + ' ' + (hr ? 'Pembayaran online belum aktif. Atur kunci Midtrans di <a href="#/pengaturan?tab=bayar">Pengaturan → Pembayaran</a>. Sementara itu tagihan dapat ditandai lunas manual.' : 'Pembayaran online belum diaktifkan HR. Hubungi HR untuk cara pembayaran.') + '</div>' : d.mode === 'sandbox' && hr ? '<div class="pita warn mb">' + ikon('alert', 's') + ' Gateway dalam mode <b>Sandbox</b> (uji coba, bukan uang sungguhan).</div>' : '') +
          '<div class="grid g3 mb">' + B.kpi('Belum Dibayar', F.rp(r.belum || 0), 'hourglass', 'warn', (r.jumlahBelum || 0) + ' tagihan') + B.kpi('Lunas Bulan Ini', F.rp(r.lunasBulanIni || 0), 'check-circle', 'ok', 'Tercatat otomatis') + B.kpi('Metode', 'QRIS · VA · E-wallet', 'card', 'ungu', 'Via Midtrans Snap') + '</div>' +
          (items.length > 1 ? UI.tabsHtml(items, tab) : '') +
          '<div class="kartu mb pad-s"><div class="filter">' + B.cari('Cari kode, nama, deskripsi…') + B.select('status', ['Belum Bayar', 'Menunggu', 'Lunas', 'Kedaluwarsa', 'Batal'], f.status, 'Semua status') + (tab === 'semua' ? '<div class="baris" style="flex:0 0 auto"><button class="btn garis" data-aksi="ekspor">' + ikon('download', 's') + ' Ekspor</button></div>' : '') + '</div></div><div class="kartu pad-0" id="tg-tbl"></div>';
        var tbl = UI.tabel($('#tg-tbl', ctx.el), { per: 12, satuan: 'tagihan', cariDi: ['kode', 'nama', 'deskripsi', 'kategori'], kosong: 'Tidak ada tagihan', kosongIkon: 'receipt', kolom: [
          { k: 'kode', l: 'Tagihan', r: function (x) { return '<b>' + esc(x.deskripsi) + '</b><div class="muted kecil">' + esc(x.kode) + ' · ' + esc(x.kategori) + '</div>'; } }]
          .concat(tab === 'semua' ? [{ k: 'nama', l: 'Karyawan', r: function (x) { return esc(x.nama) + '<div class="muted kecil">' + esc(x.departemen) + '</div>'; } }] : [])
          .concat([{ k: 'nominal', l: 'Nominal', n: true, r: function (x) { return '<b>' + F.rp(x.nominal) + '</b>'; } },
            { k: 'jatuh_tempo', l: 'Jatuh Tempo', r: function (x) { var lewat = x.status === 'Belum Bayar' && x.jatuh_tempo < B.tglIni(); return F.tgl(x.jatuh_tempo) + (lewat ? ' ' + UI.bdg('Lewat', 'bad') : ''); } },
            { k: 'status', l: 'Status', r: function (x) { return UI.bdg(x.status, WARNA[x.status]) + (x.status === 'Lunas' ? '<div class="muted kecil">' + esc(x.metode || '') + ' · ' + F.tglJam(x.dibayar_pada) + '</div>' : ''); } },
            { l: '', aksi: true, urut: false, r: function (x) {
              var b = '';
              if (x.bisaBayar) b += '<button class="btn sm" data-aksi="bayar" data-id="' + x.id + '">' + ikon('card', 's') + (x.status === 'Menunggu' ? ' Lanjutkan' : ' Bayar') + '</button>';
              if (x.status === 'Menunggu') b += '<button class="btn sm garis" data-aksi="cek" data-id="' + x.id + '">Cek Status</button>';
              if (hr && tab === 'semua' && (x.status === 'Belum Bayar' || x.status === 'Menunggu' || x.status === 'Kedaluwarsa')) b += '<button class="ikon-btn" data-aksi="menu" data-id="' + x.id + '">' + ikon('more', 's') + '</button>';
              if (x.status === 'Lunas') b += '<button class="btn sm garis" data-aksi="kuitansi" data-id="' + x.id + '">' + ikon('printer', 's') + ' Kuitansi</button>';
              return '<div class="baris" style="flex-wrap:nowrap;justify-content:flex-end">' + b + '</div>';
            } }]) });
        tbl.set(d.rows);
        ctx.on('change', '[data-filter]', function () { ctx.st['f_' + tab] = B.ambilFilter(ctx.el); H.Router.tampilkan({ diam: true }); });
        ctx.on('input', '[data-cari]', H.debounce(function (e) { tbl.cari(e.target.value); }, 200));
        var cari = function (id) { return d.rows.filter(function (x) { return x.id === id; })[0]; };
        ctx.aksi('bayar', function (b) {
          UI.muatTombol(b, T('tagihan.bayar', { id: b.dataset.id }, { tanpaPesan: true })).then(function (r) {
            try { sessionStorage.setItem('hrcore_bayar', b.dataset.id); } catch (e) { }
            location.href = r.redirect_url;
          }, UI.galat);
        });
        ctx.aksi('cek', function (b) { UI.muatTombol(b, T('tagihan.cek', { id: b.dataset.id }, { tanpaPesan: true })).then(function (t) { UI.toast('Status: ' + t.status, t.status === 'Lunas' ? 'ok' : 'warn'); ctx.segarkan(); }, UI.galat); });
        ctx.aksi('kuitansi', function (b) { kuitansi(cari(b.dataset.id)); });
        ctx.aksi('ekspor', function () { B.ekspor('Tagihan', 'Daftar Tagihan', [['kode', 'Kode'], ['nama', 'Karyawan'], ['departemen', 'Departemen'], ['kategori', 'Kategori'], ['deskripsi', 'Deskripsi'], ['nominal', 'Nominal'], ['jatuh_tempo', 'Jatuh Tempo'], ['status', 'Status'], ['metode', 'Metode'], ['dibayar_pada', 'Dibayar']], tbl.tampil, ['nominal']); });
        ctx.aksi('menu', function (b) {
          var x = cari(b.dataset.id);
          var pop = UI.popover(b, '<button class="it" data-tutup-pop data-m="ubah">' + ikon('pencil', 's') + ' Ubah</button><button class="it" data-tutup-pop data-m="lunas">' + ikon('check-circle', 's') + ' Tandai lunas (manual)</button><button class="it" data-tutup-pop data-m="batal" style="color:var(--bad)">' + ikon('ban', 's') + ' Batalkan</button>');
          pop.onclick = function (e) {
            var m = e.target.closest('[data-m]'); if (!m) return;
            if (m.dataset.m === 'ubah') formTagihan(ctx, x);
            if (m.dataset.m === 'lunas') UI.formModal({ judul: 'Tandai Lunas Manual', sub: esc(x.kode) + ' · ' + F.rp(x.nominal), ukuran: 'sempit', def: { field: [{ k: 'metode', l: 'Metode', t: 'select', opsi: ['Tunai', 'Transfer manual', 'Potong gaji'], wajib: true }, { k: 'catatan', l: 'Catatan', t: 'textarea', baris: 2, penuh: true }] }, kirim: function (v) { v.id = x.id; return T('tagihan.tandaiLunas', v); }, selesai: function () { ctx.segarkan(); } });
            if (m.dataset.m === 'batal') UI.tanya('Batalkan tagihan', 'Alasan pembatalan', { wajib: true, bahaya: true, ya: 'Batalkan' }).then(function (a) { if (a) T('tagihan.batal', { id: x.id, alasan: a }).then(function () { ctx.segarkan(); }, UI.galat); });
          };
        });
      });
    }
  });
  function cekBayar(id) {
    T('tagihan.cek', { id: id }, { tanpaPesan: true }).then(function (t) {
      UI.modal({ judul: t.status === 'Lunas' ? 'Pembayaran berhasil 🎉' : 'Status pembayaran', ukuran: 'sempit', tombol: [{ label: 'Oke' }],
        isi: '<div style="text-align:center"><div class="ikon-bulat" style="margin:0 auto 12px;width:64px;height:64px;' + (t.status === 'Lunas' ? 'background:var(--ok-l);color:var(--ok)' : '') + '">' + ikon(t.status === 'Lunas' ? 'check-circle' : 'hourglass', 'l') + '</div><b>' + esc(t.deskripsi) + '</b><p class="muted">' + esc(t.kode) + ' · ' + F.rp(t.nominal) + '</p>' + UI.bdg(t.status, WARNA[t.status]) +
          (t.status !== 'Lunas' ? '<p class="kecil muted mt-s">Bila sudah membayar, status diperbarui otomatis dalam 1–2 menit.</p>' : '') + '</div>' });
      location.hash = '#/tagihan';
    }).catch(function (e) { UI.galat(e); location.hash = '#/tagihan'; });
  }
  function kuitansi(x) {
    var nama = B.set('NAMA_PERUSAHAAN', 'Perusahaan');
    H.cetakHtml('<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;padding:32px;color:#1F2D3D}h1{font-size:20px;margin:0}table{width:100%;border-collapse:collapse;margin-top:18px}td{padding:8px;border-bottom:1px solid #e3e9ef}.lunas{display:inline-block;border:3px solid #22A06B;color:#22A06B;font-weight:700;padding:6px 16px;border-radius:8px;transform:rotate(-6deg);margin-top:18px}</style></head><body>' +
      '<h1>' + esc(nama) + '</h1><div style="color:#6B7A8C">' + esc(B.set('ALAMAT_PERUSAHAAN', '')) + '</div><h2 style="margin-top:24px">KUITANSI PEMBAYARAN</h2><table>' +
      [['No. Tagihan', x.kode], ['Diterima dari', x.nama + ' (' + x.nip + ')'], ['Untuk pembayaran', x.kategori + ' — ' + x.deskripsi], ['Jumlah', F.rp(x.nominal)], ['Metode', x.metode || '–'], ['Tanggal bayar', F.tglJam(x.dibayar_pada)]].map(function (r) { return '<tr><td style="width:200px;color:#6B7A8C">' + r[0] + '</td><td><b>' + esc(r[1]) + '</b></td></tr>'; }).join('') +
      '</table><div class="lunas">LUNAS</div><p style="color:#6B7A8C;font-size:12px;margin-top:28px">Dokumen ini dibuat otomatis oleh HR-Core dan sah tanpa tanda tangan.</p></body></html>', 'Kuitansi ' + x.kode);
  }
})(window);
