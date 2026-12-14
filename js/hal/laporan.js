/* HR-Core · Laporan (9 jenis: grafik + tabel, ekspor Excel/PDF) & Pengumuman/Kebijakan */
(function (w) {
  'use strict';
  var H = w.HR, B = H.B, esc = H.esc, F = H.F, Q = H.Q, T = H.T, $ = H.$, G = w.Grafik;
  var JENIS = [['absensi', 'Rekap Absensi', 'clock'], ['cuti', 'Rekap Cuti & Lembur', 'calendar-check'], ['karyawan', 'Daftar & Mutasi Karyawan', 'users'], ['kontrak', 'Kontrak Berakhir', 'hourglass'], ['kompetensi', 'Gap Kompetensi', 'target'], ['training', 'Realisasi Training', 'cap'], ['kinerja', 'Rekap Penilaian Kinerja', 'trend'], ['payroll', 'Rekap Payroll', 'wallet'], ['rekrutmen', 'Rekrutmen per Lowongan', 'user-search']];
  var UANG = /gaji|bruto|bersih|potongan|pph|bpjs|biaya|nominal|anggaran|realisasi|pendapatan/;

  function payload(st) {
    var h = H.hariIni(), dari = st.dari || h.slice(0, 7) + '-01';
    return { jenis: st.jenis || 'absensi', dari: dari, sampai: st.sampai || h, departemen: st.departemen || '' };
  }
  function fmt(k, v) { if (typeof v === 'number') return UANG.test(k) ? F.rp(v) : /persen/.test(k) ? F.persen(v) : F.angka(v, v % 1 ? 1 : 0); if (/^\d{4}-\d{2}-\d{2}/.test(String(v))) return F.tgl(v); return esc(v == null || v === '' ? '–' : v); }

  H.Router.daftar('laporan', {
    judul: 'Laporan', kerangka: 'kartu', roles: ['SA', 'HR', 'MGR'],
    muat: function () { return [['laporan.data', payload({})]]; },
    render: function (ctx) {
      var st = ctx.st, p = payload(st), jenisBoleh = JENIS.filter(function (j) { return j[0] !== 'payroll' || B.isHR(); });
      if (p.jenis === 'payroll' && !B.isHR()) p.jenis = st.jenis = 'absensi';
      return Q('laporan.data', p).then(function (d) {
        if (ctx.basi()) return;
        var g = d.grafik || {}, judul = d.judul || '', sub = F.tgl(d.dari) + ' – ' + F.tgl(d.sampai) + (p.departemen ? ' · ' + esc(p.departemen) : '');
        var grafik = '';
        if (g.data && g.data.length) {
          if (g.tipe === 'donut') { var dd = g.data.map(function (x) { return { label: x.label, nilai: x.a }; }); grafik = '<div class="donut-wrap">' + G.donut(dd, { atas: F.angka(dd.reduce(function (s, x) { return s + x.nilai; }, 0)), bawah: 'Total' }) + '<div style="flex:1;min-width:220px">' + G.legenda(dd) + '</div></div>'; }
          else grafik = '<div class="grafik">' + G.batang(g.data, { tinggi: 260, seri: g.seri, fmt: g.uang ? F.rpRingkas : null, label: judul }) + '</div>' + (g.seri && g.seri.length > 1 ? '<div class="baris kecil mt-s" style="gap:16px">' + g.seri.map(function (s, i) { return '<span class="baris" style="gap:6px"><i style="width:10px;height:10px;border-radius:3px;display:inline-block;background:' + [G.PALET[0], G.PALET[2]][i] + '"></i>' + esc(s) + '</span>'; }).join('') + '</div>' : '');
        }
        ctx.el.innerHTML = B.ph('Laporan', 'Laporan siap cetak dengan grafik dan tabel. Ekspor ke Excel atau PDF.', '<button class="btn garis" data-aksi="xlsx">' + ikon('sheet', 's') + ' Excel</button><button class="btn" data-aksi="pdf">' + ikon('download', 's') + ' PDF</button>') +
          '<div class="grid" style="grid-template-columns:minmax(220px,260px) minmax(0,1fr);align-items:start" id="lp-grid"><div class="kartu pad-s"><div class="lap-menu">' + jenisBoleh.map(function (j) { return '<button data-jenis="' + j[0] + '" class="' + (j[0] === p.jenis ? 'aktif' : '') + '">' + ikon(j[2], 's') + ' ' + esc(j[1]) + '</button>'; }).join('') + '</div></div>' +
          '<div><div class="kartu mb pad-s"><div class="filter"><label class="f"><span class="kecil muted">Dari</span><input type="date" data-filter="dari" value="' + p.dari + '"></label><label class="f"><span class="kecil muted">Sampai</span><input type="date" data-filter="sampai" value="' + p.sampai + '"></label>' +
          '<label class="f"><span class="kecil muted">Departemen</span>' + B.select('departemen', B.master().departemen, p.departemen, 'Semua departemen') + '</label>' +
          '<div class="baris" style="flex:0 0 auto;align-self:flex-end">' + [['bln', 'Bulan ini'], ['3bln', '3 bulan'], ['th', 'Tahun ini']].map(function (x) { return '<button class="chip" data-cepat-rentang="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div></div></div>' +
          (grafik ? B.kartu(judul, grafik, { sub: sub, kelas: 'mb' }) : '') +
          B.kartu(grafik ? 'Data' : judul, '<div id="lp-tbl"></div>', { sub: (grafik ? '' : sub + ' · ') + d.rows.length + ' baris', kelas: 'pad-0" style="padding-top:22px' }) +
          (d.tambahan ? B.kartu(d.tambahan.judul, '<div id="lp-tbl2"></div>', { kelas: 'mt pad-0" style="padding-top:22px' }) : '') + '</div></div>';
        var kol = function (k) { return k.map(function (c) { return { k: c[0], l: c[1], n: d.rows[0] && typeof d.rows[0][c[0]] === 'number', r: function (r) { return fmt(c[0], r[c[0]]); } }; }); };
        UI.tabel($('#lp-tbl', ctx.el), { per: 15, kolom: kol(d.kolom), kosong: 'Tidak ada data pada rentang ini' }).set(d.rows);
        if (d.tambahan) UI.tabel($('#lp-tbl2', ctx.el), { per: 10, kolom: kol(d.tambahan.kolom) }).set(d.tambahan.rows);
        ctx.on('click', '[data-jenis]', function (e, b) { st.jenis = b.dataset.jenis; H.Router.tampilkan({ diam: true }); });
        ctx.on('change', '[data-filter]', function () { Object.assign(st, B.ambilFilter(ctx.el)); H.Router.tampilkan({ diam: true }); });
        ctx.on('click', '[data-cepat-rentang]', function (e, b) { var h = H.hariIni(), r = b.dataset.cepatRentang; st.sampai = h; st.dari = r === 'bln' ? h.slice(0, 7) + '-01' : r === '3bln' ? B.geserBulan(h.slice(0, 7), -2) + '-01' : h.slice(0, 4) + '-01-01'; H.Router.tampilkan({ diam: true }); });
        ctx.aksi('xlsx', function () {
          var lembar = [{ nama: judul.slice(0, 31), judul: judul, sub: B.set('NAMA_PERUSAHAAN', '') + ' · ' + F.tgl(d.dari) + ' – ' + F.tgl(d.sampai), kolom: d.kolom, rows: d.rows, uang: d.kolom.map(function (c) { return c[0]; }).filter(function (k) { return UANG.test(k); }) }];
          if (d.tambahan) lembar.push({ nama: 'Tambahan', judul: d.tambahan.judul, kolom: d.tambahan.kolom, rows: d.tambahan.rows });
          w.XLSX.tulis(lembar, 'Laporan-' + p.jenis + '-' + d.dari + '_' + d.sampai + '.xlsx');
        });
        ctx.aksi('pdf', function (b) {
          var svg = (ctx.el.querySelector('.grafik svg, .donut-wrap') || {}).outerHTML || '';
          var html = laporanHtml(judul, sub, svg, d);
          UI.muatTombol(b, T('laporan.pdf', { html: html, nama: judul + ' ' + d.dari + ' sd ' + d.sampai }, { tanpaPesan: true })).then(function (r) { if (r.base64) H.unduhBase64(r.base64, r.nama, 'application/pdf'); else H.cetakHtml(r.html || html, judul); }, function () { H.cetakHtml(html, judul); });
        });
        if (w.innerWidth < 900) $('#lp-grid', ctx.el).style.gridTemplateColumns = '1fr';
      });
    }
  });
  function laporanHtml(judul, sub, svg, d) {
    var tabel = function (kolom, rows) { return '<table><thead><tr>' + kolom.map(function (c) { return '<th>' + esc(c[1]) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + kolom.map(function (c) { return '<td class="' + (typeof r[c[0]] === 'number' ? 'n' : '') + '">' + fmt(c[0], r[c[0]]) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>'; };
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><style>@page{size:A4 landscape;margin:14mm}body{font-family:Arial,sans-serif;color:#1F2D3D;font-size:11px}h1{font-size:18px;margin:0}.kop{display:flex;justify-content:space-between;border-bottom:3px solid #0E7C86;padding-bottom:8px;margin-bottom:12px}table{width:100%;border-collapse:collapse;margin-top:10px}th{background:#E3F4F5;text-align:left;padding:6px;font-size:10.5px}td{padding:5px 6px;border-bottom:1px solid #e3e9ef}td.n{text-align:right}svg{max-width:100%;height:auto}svg text{font-family:Arial;font-size:11px;fill:#6B7A8C}.legenda{display:none}</style></head><body>' +
      '<div class="kop"><div><h1>' + esc(B.set('NAMA_PERUSAHAAN', '')) + '</h1><div>' + esc(B.set('ALAMAT_PERUSAHAAN', '')) + '</div></div><div style="text-align:right"><b>' + esc(judul) + '</b><div>' + sub + '</div><div>Dicetak ' + F.tglJam(new Date(Date.now() + 7 * 3600e3).toISOString().replace('T', ' ')) + '</div></div></div>' +
      (svg ? '<div style="max-width:760px">' + svg + '</div>' : '') + tabel(d.kolom, d.rows) + (d.tambahan ? '<h3>' + esc(d.tambahan.judul) + '</h3>' + tabel(d.tambahan.kolom, d.tambahan.rows) : '') + '</body></html>';
  }

  /* ================= Pengumuman & Kebijakan ================= */
  function formPengumuman(ctx, x) {
    x = x || { kategori: 'Umum', tgl_terbit: B.tglIni(), target: 'Semua', penting: 'TIDAK' };
    UI.formModal({ judul: x.id ? 'Ubah Pengumuman' : 'Buat Pengumuman', ukuran: 'lebar', def: { field: [{ k: 'judul', l: 'Judul', wajib: true, penuh: true }, { k: 'kategori', l: 'Kategori', t: 'select', opsi: ['Umum', 'Operasional', 'Kebijakan', 'Acara', 'Sistem'] },
      { k: 'target', l: 'Ditujukan ke', t: 'select', opsi: ['Semua'].concat(B.master().departemen || []), bantu: 'Semua karyawan atau satu departemen.' }, { k: 'tgl_terbit', l: 'Tanggal tayang', t: 'date', wajib: true }, { k: 'tgl_berakhir', l: 'Tayang sampai', t: 'date' },
      { k: 'isi', l: 'Isi pengumuman', t: 'textarea', baris: 6, wajib: true, penuh: true }, { k: 'lampiran_id', l: 'Lampiran (opsional)', t: 'berkas', tujuan: 'pengumuman', penuh: true }, { k: 'penting', l: 'Tandai penting (kirim notifikasi)', t: 'saklar', penuh: true }] },
      nilai: x, olah: function (v) { v.penting = v.penting ? 'YA' : 'TIDAK'; v.id = x.id; return v; }, simpan: x.id ? 'Simpan' : 'Terbitkan', kirim: function (v) { return T('pengumuman.simpan', v); }, selesai: function () { if (ctx) ctx.segarkan(); else B.keAtauMuat('#/info'); } });
  }
  H.aksi.buatPengumuman = function () { formPengumuman(null); };

  H.Router.daftar('info', {
    judul: 'Pengumuman & Kebijakan', kerangka: 'kartu',
    muat: function () { return [['info.list', {}]]; },
    render: function (ctx) {
      var tab = B.tab(ctx, 'pengumuman', [['pengumuman'], ['kebijakan'], ['libur']]);
      return Q('info.list', {}).then(function (d) {
        if (ctx.basi()) return;
        var hr = d.bisaKelola, belum = d.kebijakan.filter(function (k) { return k.wajib_konfirmasi === 'YA' && !k.dikonfirmasi; }).length;
        ctx.el.innerHTML = B.ph('Pengumuman & Kebijakan', 'Informasi perusahaan, SOP, dan peraturan yang wajib dibaca.', hr ? '<button class="btn garis" data-aksi="kebijakanBaru">' + ikon('book', 's') + ' Unggah Kebijakan</button><button class="btn" data-cepat="buatPengumuman">' + ikon('plus', 's') + ' Pengumuman</button>' : '') +
          (belum && H.Sesi.me.id_karyawan ? '<div class="pita warn mb">' + ikon('alert', 's') + ' Ada ' + belum + ' dokumen kebijakan yang wajib Anda baca dan konfirmasi.</div>' : '') +
          UI.tabsHtml([['pengumuman', 'Pengumuman', 'megaphone', d.pengumuman.length], ['kebijakan', 'Pustaka Kebijakan & SOP', 'book', belum || ''], ['libur', 'Kalender Libur', 'calendar']], tab) + '<div id="in-isi"></div>';
        var isi = $('#in-isi', ctx.el);
        if (tab === 'pengumuman') {
          isi.innerHTML = d.pengumuman.length ? '<div class="grid g2">' + d.pengumuman.map(function (x) {
            return '<div class="kartu"><div class="baris mb-s">' + UI.bdg(x.kategori, 'teal') + (x.penting === 'YA' ? UI.bdg('Penting', 'bad') : '') + (x.target && x.target !== 'Semua' ? UI.bdg(x.target, 'info') : '') + (!x.tayang ? UI.bdg('Tidak tayang') : '') + '<small class="muted ml-auto">' + F.tgl(x.tgl_terbit) + '</small></div>' +
              '<h3 style="font-size:18px;margin:0 0 8px">' + esc(x.judul) + '</h3><p style="white-space:pre-wrap;margin:0 0 10px;color:var(--ink-2)">' + esc(x.isi) + '</p>' + (x.lampiran_id ? B.berkasHtml(x.lampiran_id, 'Lampiran', '') : '') +
              '<div class="baris mt-s"><small class="muted">oleh ' + esc(x.pembuat || 'HR') + (x.tgl_berakhir ? ' · s.d. ' + F.tgl(x.tgl_berakhir) : '') + '</small>' + (hr ? '<button class="ikon-btn ml-auto" data-aksi="ubahPg" data-id="' + x.id + '">' + ikon('pencil', 's') + '</button><button class="ikon-btn" data-aksi="hapusPg" data-id="' + x.id + '">' + ikon('trash', 's') + '</button>' : '') + '</div></div>';
          }).join('') + '</div>' : B.kartu('', UI.kosongHtml('megaphone', 'Belum ada pengumuman', ''));
        } else if (tab === 'kebijakan') {
          isi.innerHTML = d.kebijakan.length ? '<div class="grid g3">' + d.kebijakan.map(function (k) {
            return '<div class="kartu"><div class="baris jauh mb-s">' + UI.bdg(k.kategori, 'teal') + '<small class="muted">v' + esc(k.versi) + ' · ' + F.tgl(k.tgl_berlaku) + '</small></div><h3 style="font-size:17px;margin:0 0 6px">' + esc(k.judul) + '</h3><p class="muted kecil" style="margin:0 0 12px">' + esc(k.ringkasan || '') + '</p>' +
              (k.file_id ? B.berkasHtml(k.file_id, k.judul, 'Dokumen PDF') : '') + '<div class="baris mt">' +
              (k.wajib_konfirmasi === 'YA' && H.Sesi.me.id_karyawan ? (k.dikonfirmasi ? UI.bdg('✓ Dibaca ' + F.tgl(k.dikonfirmasi), 'ok') : '<button class="btn sm" data-aksi="konfirmasi" data-id="' + k.id + '">' + ikon('check', 's') + ' Saya sudah membaca & memahami</button>') : '') +
              (hr ? '<button class="ikon-btn ml-auto" data-aksi="rekapBaca" data-id="' + k.id + '" title="Rekap baca">' + ikon('list-checks', 's') + '</button><button class="ikon-btn" data-aksi="ubahKb" data-id="' + k.id + '">' + ikon('pencil', 's') + '</button>' : '') + '</div></div>';
          }).join('') + '</div>' : B.kartu('', UI.kosongHtml('book', 'Belum ada dokumen kebijakan', ''));
        } else {
          var th = B.tglIni().slice(0, 4);
          isi.innerHTML = B.kartu('Hari Libur ' + th, '<div class="daftar-orang">' + d.libur.filter(function (l) { return l.tanggal >= th + '-01-01'; }).sort(function (a, b) { return a.tanggal < b.tanggal ? -1 : 1; }).map(function (l) { return '<div class="it' + (l.tanggal < B.tglIni() ? ' redup' : '') + '"><span class="kpi-ikon ' + (l.jenis === 'Cuti Bersama' ? 'ungu' : 'info') + '" style="width:40px;height:40px">' + ikon('calendar', 's') + '</span><div class="orang"><div><b>' + esc(l.keterangan) + '</b><small>' + F.tglPanjang(l.tanggal) + '</small></div></div><span class="kanan">' + UI.bdg(l.jenis) + '</span></div>'; }).join('') + '</div>');
        }
        var cari = function (list, id) { return list.filter(function (x) { return x.id === id; })[0]; };
        ctx.aksi('ubahPg', function (b) { formPengumuman(ctx, cari(d.pengumuman, b.dataset.id)); });
        ctx.aksi('hapusPg', function (b) { UI.konfirmasi('Hapus pengumuman?', '', { bahaya: true, ya: 'Hapus' }).then(function (y) { if (y) T('pengumuman.hapus', { id: b.dataset.id }).then(function () { ctx.segarkan(); }, UI.galat); }); });
        ctx.aksi('konfirmasi', function (b) { UI.muatTombol(b, T('kebijakan.konfirmasi', { id: b.dataset.id })).then(function () { ctx.segarkan(); }, UI.galat); });
        ctx.aksi('kebijakanBaru', function () { formKebijakan(ctx); });
        ctx.aksi('ubahKb', function (b) { formKebijakan(ctx, cari(d.kebijakan, b.dataset.id)); });
        ctx.aksi('rekapBaca', function (b) {
          var k = cari(d.kebijakan, b.dataset.id);
          Q('kebijakan.rekapBaca', { id: k.id }).then(function (rows) {
            var sudah = rows.filter(function (r) { return r.waktu; }).length;
            UI.modal({ judul: 'Rekap Baca · ' + k.judul, sub: sudah + ' dari ' + rows.length + ' karyawan sudah konfirmasi (versi ' + esc(k.versi) + ')', isi: '<div class="prog mb"><i style="width:' + (rows.length ? sudah / rows.length * 100 : 0) + '%"></i></div><div class="tbl-wrap" style="max-height:380px;overflow:auto"><table class="tbl"><tbody>' + rows.map(function (r) { return '<tr><td>' + esc(r.nama) + '<div class="muted kecil">' + esc(r.departemen) + '</div></td><td>' + (r.waktu ? UI.bdg('✓ ' + F.tglJam(r.waktu), 'ok') : UI.bdg('Belum', 'warn')) + '</td></tr>'; }).join('') + '</tbody></table></div>', tombol: [{ label: 'Tutup' }] });
          });
        });
      });
    }
  });
  function formKebijakan(ctx, k) {
    k = k || { kategori: 'SOP', versi: '1.0', tgl_berlaku: B.tglIni(), wajib_konfirmasi: 'YA', aktif: 'YA' };
    UI.formModal({ judul: k.id ? 'Ubah Dokumen Kebijakan' : 'Unggah Kebijakan / SOP', sub: 'Menaikkan versi meminta semua karyawan mengonfirmasi ulang.', def: { field: [{ k: 'judul', l: 'Judul', wajib: true, penuh: true }, { k: 'kategori', l: 'Kategori', t: 'select', opsi: ['Peraturan Perusahaan', 'SOP', 'Panduan', 'Kode Etik', 'Lainnya'] }, { k: 'versi', l: 'Versi', wajib: true },
      { k: 'tgl_berlaku', l: 'Berlaku mulai', t: 'date', wajib: true }, { k: 'wajib_konfirmasi', l: 'Wajib konfirmasi baca', t: 'saklar' }, { k: 'ringkasan', l: 'Ringkasan', t: 'textarea', baris: 2, penuh: true }, { k: 'file_id', l: 'Dokumen (PDF)', t: 'berkas', tujuan: 'kebijakan', penuh: true }, { k: 'aktif', l: 'Aktif', t: 'saklar' }] },
      nilai: k, olah: function (v) { v.wajib_konfirmasi = v.wajib_konfirmasi ? 'YA' : 'TIDAK'; v.aktif = v.aktif ? 'YA' : 'TIDAK'; v.id = k.id; return v; }, kirim: function (v) { return T('kebijakan.simpan', v); }, selesai: function () { ctx.st.tab = 'kebijakan'; ctx.segarkan(); } });
  }
})(window);
