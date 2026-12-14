/* HR-Core · Training & Kompetensi: katalog & jadwal, pendaftaran & persetujuan, gap kompetensi, sertifikat, anggaran, matriks */
(function (w) {
  'use strict';
  var H = w.HR, B = H.B, esc = H.esc, F = H.F, Q = H.Q, T = H.T, $ = H.$, G = w.Grafik;

  H.Router.daftar('training', {
    judul: 'Training & Kompetensi', kerangka: 'kartu',
    muat: function () { return [['training.data', {}]]; },
    render: function (ctx) {
      var hr = B.isHR(), p = B.peran(), items = [['jadwal', 'Katalog & Jadwal', 'calendar'], ['peserta', p === 'KRY' ? 'Training Saya' : 'Peserta & Persetujuan', 'users'], ['gap', 'Gap Kompetensi', 'target'], ['sertifikat', 'Sertifikat', 'award']];
      if (hr) items.push(['kelola', 'Kompetensi & Matriks', 'sliders']);
      var tab = B.tab(ctx, 'jadwal', items);
      return Q('training.data', {}).then(function (d) {
        if (ctx.basi()) return;
        var kmp = {}; d.kompetensi.forEach(function (k) { kmp[k.id] = k; });
        var a = d.anggaran || {}, menunggu = d.peserta.filter(function (x) { return x.status === 'Menunggu' && x.bisaSetujui; }).length;
        var akanDatang = d.sesi.filter(function (s) { return s.tgl_mulai >= B.tglIni() && s.status !== 'Dibatalkan'; }).length;
        var kedaluwarsa = d.sertifikat.filter(function (s) { return s.sisaHari != null && s.sisaHari <= 60; }).length;
        ctx.el.innerHTML = B.ph('Training & Kompetensi', 'Rencanakan pengembangan karyawan berdasarkan gap kompetensi, kelola jadwal, sertifikat, dan anggaran.',
          '<button class="btn garis" data-aksi="unggahSert">' + ikon('upload', 's') + ' Unggah Sertifikat</button>' + (hr ? '<button class="btn" data-aksi="sesiBaru">' + ikon('plus', 's') + ' Jadwalkan Training</button>' : '')) +
          '<div class="grid g4 mb">' + B.kpi('Training Akan Datang', akanDatang, 'calendar', '', d.sesi.length + ' sesi total') + B.kpi('Menunggu Persetujuan', menunggu, 'hourglass', 'warn', p === 'KRY' ? 'Pendaftaran Anda' : 'Perlu tindakan', menunggu ? 'warn' : '') +
          B.kpi('Sertifikat ≤ 60 Hari', kedaluwarsa, 'award', 'bad', 'Segera perpanjang', kedaluwarsa ? 'turun' : '') +
          (hr ? B.kpi('Anggaran ' + (a.tahun || ''), F.rpRingkas(a.anggaran || 0), 'coins', 'ungu', 'Terpakai ' + (a.persen || 0) + '% · sisa ' + F.rpRingkas(a.sisa || 0), (a.persen || 0) > 90 ? 'turun' : '') : B.kpi('Kompetensi Dinilai', d.kompetensi.length, 'target', 'ungu', 'Lihat gap Anda')) + '</div>' +
          UI.tabsHtml(items, tab) + '<div id="tr-isi"></div>';
        var isi = $('#tr-isi', ctx.el);
        if (tab === 'jadwal') jadwal(ctx, isi, d, kmp, hr);
        else if (tab === 'peserta') peserta(ctx, isi, d, hr);
        else if (tab === 'gap') return gap(ctx, isi, d);
        else if (tab === 'sertifikat') sertifikat(ctx, isi, d, hr);
        else kelola(ctx, isi, d, hr);
        ctx.aksi('unggahSert', function () { formSertifikat(ctx, d); });
        ctx.aksi('sesiBaru', function () { formSesi(ctx, d); });
        if (ctx.q.unggah) setTimeout(function () { formSertifikat(ctx, d); }, 50);
      });
    }
  });

  function jadwal(ctx, isi, d, kmp, hr) {
    var sesi = d.sesi.slice().sort(function (a, b) { return a.tgl_mulai < b.tgl_mulai ? 1 : -1; }), saya = {};
    d.peserta.forEach(function (x) { if (x.id_karyawan === H.Sesi.me.id_karyawan) saya[x.id_sesi] = x; });
    isi.innerHTML = '<div class="grid g-2-1"><div>' + B.kartu('Jadwal Training', sesi.length ? '<div class="daftar-orang">' + sesi.map(function (s) {
      var penuh = s.terisi >= s.kuota, ikut = saya[s.id], lalu = s.tgl_selesai < B.tglIni();
      return '<div class="it" style="align-items:flex-start"><span class="kpi-ikon ' + (s.jenis === 'Eksternal' ? 'ungu' : '') + '" style="width:44px;height:44px">' + ikon('cap', 's') + '</span><div style="flex:1;min-width:0"><b>' + esc(s.judul) + '</b> ' + UI.bdg(s.status) + ' ' + UI.bdg(s.jenis, s.jenis === 'Eksternal' ? 'ungu' : 'teal') +
        '<div class="muted kecil">' + esc(s.nama_sesi || '') + ' · ' + F.tgl(s.tgl_mulai) + (s.tgl_selesai !== s.tgl_mulai ? ' – ' + F.tgl(s.tgl_selesai) : '') + ' · ' + esc(s.jam || '') + ' · ' + esc(s.lokasi || s.metode) + '</div>' +
        '<div class="muted kecil">' + esc(s.pemateri || '') + ' · ' + esc(s.durasi || '') + (s.biaya ? ' · ' + F.rp(s.biaya) : ' · Gratis') + ' · Kompetensi: ' + String(s.kompetensi || '').split(',').map(function (k) { return esc((kmp[k] || {}).nama || ''); }).filter(Boolean).join(', ') + '</div>' +
        '<div class="baris mt-s"><div class="prog" style="width:120px"><i style="width:' + Math.min(100, s.terisi / Math.max(1, s.kuota) * 100) + '%"></i></div><small class="muted">' + s.terisi + '/' + s.kuota + ' peserta</small>' +
        (ikut ? UI.bdg('Anda: ' + ikut.status, 'teal') : !lalu && !penuh && H.Sesi.me.id_karyawan && s.status !== 'Selesai' ? '<button class="btn sm ml-auto" data-aksi="daftar" data-id="' + s.id + '">Daftar</button>' : penuh && !lalu ? '<span class="bdg bad ml-auto">Kuota penuh</span>' : '') +
        (hr || B.peran() === 'MGR' ? '<button class="btn sm garis" data-aksi="tugaskan" data-id="' + s.id + '">' + ikon('user-plus', 's') + ' Tugaskan</button>' : '') + (hr ? '<button class="ikon-btn" data-aksi="ubahSesi" data-id="' + s.id + '">' + ikon('pencil', 's') + '</button>' : '') + '</div></div></div>';
    }).join('') + '</div>' : UI.kosongHtml('calendar', 'Belum ada jadwal training', '')) + '</div>' +
      '<div>' + B.kartu('Katalog Program', '<div class="daftar-orang">' + d.katalog.map(function (k) { return '<div class="it"><div class="orang"><div><b>' + esc(k.judul) + '</b><small>' + esc(k.jenis) + ' · ' + esc(k.metode) + ' · ' + esc(k.durasi) + (k.aktif === 'YA' ? '' : ' · nonaktif') + '</small></div></div>' + (hr ? '<button class="ikon-btn kanan" data-aksi="ubahKatalog" data-id="' + k.id + '">' + ikon('pencil', 's') + '</button>' : '') + '</div>'; }).join('') + '</div>', { kanan: hr ? '<button class="btn sm garis" data-aksi="ubahKatalog">' + ikon('plus', 's') + '</button>' : '' }) +
      (hr && d.anggaran ? B.kartu('Anggaran ' + d.anggaran.tahun, '<div class="baris jauh"><span class="muted">Realisasi</span><b>' + F.rp(d.anggaran.realisasi) + '</b></div><div class="prog mt-s mb ' + (d.anggaran.persen > 90 ? 'warn' : '') + '"><i style="width:' + Math.min(100, d.anggaran.persen) + '%"></i></div><div class="rincian">' + Object.keys(d.anggaran.perTraining || {}).map(function (k) { return '<div><span>' + esc(k) + '</span><b>' + F.rpRingkas(d.anggaran.perTraining[k]) + '</b><em></em></div>'; }).join('') + '</div>', { kelas: 'mt', kanan: '<button class="btn sm garis" data-aksi="anggaran">' + ikon('pencil', 's') + '</button>' }) : '') + '</div></div>';
    ctx.aksi('daftar', function (b) { UI.konfirmasi('Daftar training?', 'Pendaftaran perlu disetujui atasan Anda.', { ya: 'Daftar' }).then(function (y) { if (y) T('training.daftar', { id_sesi: b.dataset.id }).then(function () { ctx.segarkan(); }, UI.galat); }); });
    ctx.aksi('tugaskan', function (b) { UI.pilihanKaryawan().then(function (pil) { UI.formModal({ judul: 'Tugaskan Peserta', ukuran: 'sempit', def: { field: [{ k: 'id_karyawan', l: 'Karyawan', t: 'select', opsi: B.opsiKaryawan(pil), wajib: true, penuh: true }] }, kirim: function (v) { v.id_sesi = b.dataset.id; return T('training.daftar', v); }, selesai: function () { ctx.segarkan(); } }); }); });
    ctx.aksi('ubahSesi', function (b) { formSesi(ctx, d, d.sesi.filter(function (s) { return s.id === b.dataset.id; })[0]); });
    ctx.aksi('ubahKatalog', function (b) { formKatalog(ctx, d, d.katalog.filter(function (s) { return s.id === b.dataset.id; })[0]); });
    ctx.aksi('anggaran', function () { UI.formModal({ judul: 'Anggaran Training', ukuran: 'sempit', def: { field: [{ k: 'tahun', l: 'Tahun', t: 'number', wajib: true }, { k: 'nominal', l: 'Nominal anggaran', t: 'uang', wajib: true }, { k: 'keterangan', l: 'Keterangan', penuh: true }] }, nilai: { tahun: d.anggaran.tahun, nominal: d.anggaran.anggaran }, kirim: function (v) { return T('anggaran.simpan', v); }, selesai: function () { ctx.segarkan(); } }); });
  }
  function formKatalog(ctx, d, k) {
    k = k || { jenis: 'Internal', metode: 'Tatap Muka', aktif: 'YA', kuota_default: 20 };
    UI.formModal({ judul: k.id ? 'Ubah Program' : 'Program Training Baru', ukuran: 'lebar', def: { field: [{ k: 'judul', l: 'Judul', wajib: true, penuh: true }, { k: 'jenis', l: 'Jenis', t: 'select', opsi: ['Internal', 'Eksternal'] }, { k: 'metode', l: 'Metode', t: 'select', opsi: ['Tatap Muka', 'Online', 'Blended'] },
      { k: 'durasi', l: 'Durasi', ph: 'mis. 2 Hari / 12 Jam' }, { k: 'pemateri', l: 'Pemateri/Vendor' }, { k: 'lokasi', l: 'Lokasi' }, { k: 'biaya', l: 'Biaya per peserta', t: 'uang' }, { k: 'kuota_default', l: 'Kuota default', t: 'number', min: 1 }, { k: 'aktif', l: 'Aktif', t: 'saklar' },
      { k: 'deskripsi', l: 'Deskripsi', t: 'textarea', baris: 3, penuh: true }] }, nilai: k,
      bawah: '<div class="f mt-s"><label>Kompetensi yang dikembangkan</label><div class="baris" id="kt-kmp">' + d.kompetensi.map(function (c) { return '<label class="cek chip"><input type="checkbox" value="' + c.id + '"' + (String(k.kompetensi || '').split(',').indexOf(c.id) > -1 ? ' checked' : '') + '> ' + esc(c.nama) + '</label>'; }).join('') + '</div></div>',
      olah: function (v, m) { v.kompetensi = H.$$('#kt-kmp input:checked', m.el).map(function (x) { return x.value; }).join(','); v.aktif = v.aktif ? 'YA' : 'TIDAK'; v.id = k.id; return v; },
      kirim: function (v) { return T('katalog.simpan', v); }, selesai: function () { ctx.segarkan(); } });
  }
  function formSesi(ctx, d, s) {
    s = s || { status: 'Dibuka' };
    UI.formModal({ judul: s.id ? 'Ubah Sesi' : 'Jadwalkan Training', def: { field: [{ k: 'id_training', l: 'Program', t: 'select', opsi: d.katalog.filter(function (k) { return k.aktif === 'YA' || k.id === s.id_training; }).map(function (k) { return { v: k.id, l: k.judul }; }), wajib: true, penuh: true },
      { k: 'nama_sesi', l: 'Nama sesi/angkatan', ph: 'Batch 1' }, { k: 'kuota', l: 'Kuota', t: 'number', min: 1 }, { k: 'tgl_mulai', l: 'Mulai', t: 'date', wajib: true }, { k: 'tgl_selesai', l: 'Selesai', t: 'date', wajib: true },
      { k: 'jam', l: 'Jam', ph: '09:00–16:00' }, { k: 'lokasi', l: 'Lokasi / link' }, { k: 'status', l: 'Status', t: 'select', opsi: ['Dibuka', 'Ditutup', 'Berlangsung', 'Selesai', 'Dibatalkan'] }] },
      nilai: s, olah: function (v) { v.id = s.id; return v; }, kirim: function (v) { return T('sesi.simpan', v); }, selesai: function () { ctx.segarkan(); } });
  }

  function peserta(ctx, isi, d, hr) {
    isi.innerHTML = '<div class="kartu mb pad-s"><div class="filter">' + B.cari('Cari nama/training…') + B.select('status', ['Menunggu', 'Disetujui', 'Ditolak', 'Dibatalkan', 'Selesai'], ctx.st.stPes, 'Semua status') + '</div></div><div class="kartu pad-0" id="tr-tbl"></div>';
    var tbl = UI.tabel($('#tr-tbl', isi), { per: 12, satuan: 'peserta', cariDi: ['nama', 'judul', 'jabatan'], kolom: [
      { k: 'nama', l: 'Peserta', r: function (r) { return '<b>' + esc(r.nama) + '</b><div class="muted kecil">' + esc(r.jabatan) + '</div>'; } },
      { k: 'judul', l: 'Training', r: function (r) { return esc(r.judul) + '<div class="muted kecil">' + F.tgl(r.tgl_mulai) + ' · ' + esc(r.sumber || '') + '</div>'; } },
      { k: 'status', l: 'Status', r: function (r) { return UI.bdg(r.status) + (r.lulus ? ' ' + UI.bdg(r.lulus === 'YA' ? 'Lulus' : 'Tidak lulus', r.lulus === 'YA' ? 'ok' : 'bad') : ''); } },
      { k: 'post_test', l: 'Nilai', r: function (r) { return r.post_test !== '' && r.post_test != null ? (r.pre_test || '–') + ' → <b>' + r.post_test + '</b>' : '–'; } },
      { l: '', aksi: true, urut: false, r: function (r) {
        if (r.bisaSetujui && r.status === 'Menunggu') return '<div class="baris" style="flex-wrap:nowrap"><button class="btn sm bahaya-garis" data-aksi="tolakP" data-id="' + r.id + '">Tolak</button><button class="btn sm" data-aksi="setujuP" data-id="' + r.id + '">Setujui</button></div>';
        if (hr && r.status === 'Disetujui' && r.tgl_selesai <= B.tglIni() && !r.lulus) return '<button class="btn sm" data-aksi="hasil" data-id="' + r.id + '">Input Hasil</button>';
        if ((hr || B.peran() === 'MGR') && r.lulus === 'YA' && r.status_level !== 'Disetujui') return '<button class="btn sm garis" data-aksi="evaluasi" data-id="' + r.id + '">Evaluasi</button>';
        if (r.id_karyawan === H.Sesi.me.id_karyawan && ['Menunggu', 'Disetujui'].indexOf(r.status) > -1 && r.tgl_mulai > B.tglIni()) return '<button class="btn sm garis" data-aksi="batalP" data-id="' + r.id + '">Batal</button>';
        return '';
      } }] });
    function saring() { var f = B.ambilFilter(isi); ctx.st.stPes = f.status; tbl.set(d.peserta.filter(function (r) { return !f.status || r.status === f.status; })); }
    saring();
    ctx.on('change', '[data-filter]', saring);
    ctx.on('input', '[data-cari]', H.debounce(function (e) { tbl.cari(e.target.value); }, 200));
    var cari = function (id) { return d.peserta.filter(function (x) { return x.id === id; })[0]; }, segar = function () { ctx.segarkan(); };
    ctx.aksi('setujuP', function (b) { UI.muatTombol(b, T('training.setujui', { id: b.dataset.id, setuju: true })).then(segar, UI.galat); });
    ctx.aksi('tolakP', function (b) { UI.tanya('Tolak pendaftaran', 'Alasan', { wajib: true, bahaya: true, ya: 'Tolak' }).then(function (a) { if (a) T('training.setujui', { id: b.dataset.id, setuju: false, catatan: a }).then(segar, UI.galat); }); });
    ctx.aksi('batalP', function (b) { UI.konfirmasi('Batalkan pendaftaran?', '', { bahaya: true }).then(function (y) { if (y) T('training.batal', { id: b.dataset.id }).then(segar, UI.galat); }); });
    ctx.aksi('hasil', function (b) { var r = cari(b.dataset.id); UI.formModal({ judul: 'Hasil Training', sub: esc(r.nama) + ' · ' + esc(r.judul), ukuran: 'sempit', def: { field: [{ k: 'hadir', l: 'Hadir', t: 'saklar', def: 'YA' }, { k: 'lulus', l: 'Lulus', t: 'saklar', def: 'YA' }, { k: 'pre_test', l: 'Pre-test', t: 'number', min: 0, max: 100 }, { k: 'post_test', l: 'Post-test', t: 'number', min: 0, max: 100 }, { k: 'level_diusulkan', l: 'Usulan level kompetensi (1–5)', t: 'number', min: 1, max: 5, bantu: 'Level naik setelah atasan mengevaluasi penerapan.' }] }, kirim: function (v) { v.id = r.id; return T('training.hasil', v); }, selesai: segar }); });
    ctx.aksi('evaluasi', function (b) { var r = cari(b.dataset.id); UI.formModal({ judul: 'Evaluasi Penerapan (Level 3)', sub: esc(r.nama) + ' · ' + esc(r.judul), def: { field: [{ k: 'skor_penerapan', l: 'Skor penerapan (1–5)', t: 'number', min: 1, max: 5, wajib: true }, { k: 'setujuiLevel', l: 'Setujui kenaikan level ke ' + (r.level_diusulkan || '–'), t: 'saklar', def: 'YA' }, { k: 'evaluasi_penerapan', l: 'Catatan penerapan di pekerjaan', t: 'textarea', baris: 3, penuh: true }] }, kirim: function (v) { v.id = r.id; return T('training.evaluasi', v); }, selesai: segar }); });
  }

  function gap(ctx, isi, d) {
    var f = ctx.st.gapF || {};
    return Q('training.gap', f).then(function (g) {
      if (ctx.basi()) return;
      var kls = function (s) { if (!s || !s.t) return 's-n'; var df = s.a - s.t; return df >= 0 ? 's-ok' : df === -1 ? 's-r' : 's-b'; };
      var nama = {}; g.rows.forEach(function (r) { nama[r.id] = r; });
      var pilih = nama[g.idPilih] || {};
      isi.innerHTML = (B.peran() !== 'KRY' ? '<div class="kartu mb pad-s"><div class="filter">' + B.select('departemen', B.master().departemen, f.departemen, 'Semua departemen') + B.select('kategori', ['Teknis', 'Perilaku', 'Manajerial'], f.kategori, 'Semua kategori') + '</div></div>' +
        B.kartu('Heatmap Gap Kompetensi', '<div class="tbl-wrap"><table class="tbl hm"><thead><tr><th>Karyawan</th>' + g.kolom.map(function (c) { return '<th class="c" title="' + esc(c.nama) + '">' + esc(c.kode) + '<div class="muted kecil" style="font-weight:400">' + (g.gapPer[c.id] || 0) + ' gap</div></th>'; }).join('') + '</tr></thead><tbody>' +
          g.rows.map(function (r) { return '<tr class="klik" data-k="' + r.id + '" style="' + (r.id === g.idPilih ? 'background:var(--teal-ll)' : '') + '"><td><b style="font-weight:600">' + esc(r.nama) + '</b><div class="muted kecil">' + esc(r.jabatan) + '</div></td>' + g.kolom.map(function (c) { var s = r.sel[c.id]; return '<td class="c"><span class="sel ' + kls(s) + '">' + (s && s.t ? s.a + '/' + s.t : '–') + '</span></td>'; }).join('') + '</tr>'; }).join('') +
          '</tbody></table></div><div class="baris mt-s kecil" style="gap:14px"><span><span class="sel s-ok" style="padding:2px 8px;border-radius:6px">≥ target</span></span><span><span class="sel s-r" style="padding:2px 8px;border-radius:6px">−1</span></span><span><span class="sel s-b" style="padding:2px 8px;border-radius:6px">≤ −2</span></span><span class="muted">aktual/target · klik baris untuk profil</span></div>', { kelas: 'hm mb', sub: 'Level aktual vs target jabatan (skala 1–5)' }) : '') +
        '<div class="grid g2">' + B.kartu('Profil: ' + (pilih.nama || H.Sesi.me.nama), g.profil.length ? '<div class="grafik" style="display:flex;justify-content:center">' + G.radar(g.profil.map(function (c) { return { label: c.nama, target: c.target, aktual: c.aktual }; })) + '</div>' : UI.kosongHtml('target', 'Belum ada matriks kompetensi untuk jabatan ini', ''), { sub: esc(pilih.jabatan || ''), kanan: '<button class="btn sm garis" data-aksi="nilaiKmp">' + ikon('pencil', 's') + ' ' + (B.peran() === 'KRY' ? 'Self-assessment' : 'Nilai') + '</button>' }) +
        B.kartu('Rekomendasi Training', g.rekomendasi.length ? '<div class="daftar-orang">' + g.rekomendasi.map(function (r) { return '<div class="it"><span class="kpi-ikon" style="width:40px;height:40px">' + ikon('sparkles', 's') + '</span><div class="orang"><div><b>' + esc(r.training.judul) + '</b><small>Menutup gap: ' + esc(r.kompetensi.join(', ')) + (r.sesi ? ' · sesi ' + F.tgl(r.sesi.tgl_mulai) + ' (' + r.sesi.terisi + '/' + r.sesi.kuota + ')' : ' · belum ada jadwal') + '</small></div></div>' + (r.sesi ? '<button class="btn sm kanan" data-aksi="daftarRek" data-id="' + r.sesi.id + '">' + (B.peran() === 'KRY' ? 'Daftar' : 'Tugaskan') + '</button>' : '') + '</div>'; }).join('') + '</div>' : UI.kosongHtml('check-circle', 'Tidak ada gap kompetensi', 'Semua kompetensi memenuhi target jabatan.')) + '</div>';
      ctx.on('change', '[data-filter]', function () { ctx.st.gapF = Object.assign({}, B.ambilFilter(isi)); H.Router.tampilkan({ diam: true }); });
      ctx.on('click', 'tr[data-k]', function (e, tr) { ctx.st.gapF = Object.assign({}, ctx.st.gapF || {}, { id_karyawan: tr.dataset.k }); H.Router.tampilkan({ diam: true }); });
      ctx.aksi('daftarRek', function (b) { var p = { id_sesi: b.dataset.id }; if (B.peran() !== 'KRY') p.id_karyawan = g.idPilih; T('training.daftar', p).then(function () { ctx.segarkan(); }, UI.galat); });
      ctx.aksi('nilaiKmp', function () {
        UI.modal({ judul: 'Penilaian Kompetensi', sub: esc(pilih.nama || H.Sesi.me.nama) + ' — pilih level 1–5', isi: '<form id="nk">' + g.profil.map(function (c) { return '<div class="baris jauh" style="padding:10px 0;border-bottom:1px solid var(--line)"><div><b>' + esc(c.nama) + '</b><div class="muted kecil">Target ' + c.target + ' · aktual ' + c.aktual + (c.self ? ' · self ' + c.self : '') + '</div></div><select name="' + c.id + '" style="width:auto">' + UI.opsiHtml(['1', '2', '3', '4', '5'], String(B.peran() === 'KRY' ? (c.self || c.aktual || '') : (c.aktual || '')), '–') + '</select></div>'; }).join('') + '</form>',
          tombol: [{ label: 'Batal', kelas: 'garis' }, { label: 'Simpan', aksi: function (m) { var v = UI.ambilForm(m.el.querySelector('#nk')), nilai = {}; Object.keys(v).forEach(function (k) { if (v[k]) nilai[k] = Number(v[k]); }); return T('kompetensi.nilai', { id_karyawan: g.idPilih, nilai: nilai }).then(function () { ctx.segarkan(); }); } }] });
      });
    });
  }

  function sertifikat(ctx, isi, d, hr) {
    isi.innerHTML = '<div class="kartu pad-0" id="sr-tbl"></div>';
    var tbl = UI.tabel($('#sr-tbl', isi), { per: 12, satuan: 'sertifikat', urut: 'tgl_kedaluwarsa', kosong: 'Belum ada sertifikat', kolom: [
      { k: 'nama_sertifikat', l: 'Sertifikat', r: function (r) { return '<b>' + esc(r.nama_sertifikat) + '</b><div class="muted kecil">' + esc(r.penerbit) + '</div>'; } },
      { k: 'nama', l: 'Karyawan' }, { k: 'tgl_terbit', l: 'Terbit', r: function (r) { return F.tgl(r.tgl_terbit); } },
      { k: 'tgl_kedaluwarsa', l: 'Kedaluwarsa', r: function (r) { return r.tgl_kedaluwarsa ? F.tgl(r.tgl_kedaluwarsa) + (r.sisaHari != null && r.sisaHari <= 60 ? ' ' + UI.bdg(r.sisaHari < 0 ? 'Lewat' : r.sisaHari + ' hari', r.sisaHari < 30 ? 'bad' : 'warn') : '') : 'Seumur hidup'; } },
      { k: 'status_verifikasi', l: 'Verifikasi', r: function (r) { return UI.bdg(r.status_verifikasi); } },
      { l: '', aksi: true, urut: false, r: function (r) { return (r.file_id ? '<button class="ikon-btn" data-buka-berkas="' + esc(r.file_id) + '">' + ikon('eye', 's') + '</button>' : '') + (hr && r.status_verifikasi === 'Menunggu' ? '<button class="btn sm" data-aksi="verif" data-id="' + r.id + '">Verifikasi</button>' : ''); } }] });
    tbl.set(d.sertifikat);
    ctx.aksi('verif', function (b) { UI.modal({ judul: 'Verifikasi Sertifikat', ukuran: 'sempit', isi: '<p>Pastikan berkas sertifikat asli dan sesuai data.</p>', tombol: [{ label: 'Tolak', kelas: 'bahaya-garis', aksi: function () { return T('sertifikat.verifikasi', { id: b.dataset.id, setuju: false }).then(function () { ctx.segarkan(); }); } }, { label: 'Terverifikasi', aksi: function () { return T('sertifikat.verifikasi', { id: b.dataset.id, setuju: true }).then(function () { ctx.segarkan(); }); } }] }); });
  }
  function formSertifikat(ctx, d) {
    var hr = B.isHR();
    (hr ? UI.pilihanKaryawan() : Promise.resolve([])).then(function (pil) {
      UI.formModal({ judul: 'Unggah Sertifikat', def: { field: (hr ? [{ k: 'id_karyawan', l: 'Karyawan', t: 'select', opsi: B.opsiKaryawan(pil), kosong: '— Diri saya —', penuh: true }] : []).concat([
        { k: 'nama_sertifikat', l: 'Nama sertifikat', wajib: true, penuh: true }, { k: 'penerbit', l: 'Penerbit', wajib: true }, { k: 'id_training', l: 'Terkait training', t: 'select', opsi: d.katalog.map(function (k) { return { v: k.id, l: k.judul }; }), kosong: '— Tidak terkait —' },
        { k: 'tgl_terbit', l: 'Tanggal terbit', t: 'date', wajib: true }, { k: 'tgl_kedaluwarsa', l: 'Kedaluwarsa', t: 'date', bantu: 'Kosongkan bila berlaku seumur hidup.' },
        { k: 'file_id', l: 'Berkas sertifikat', t: 'berkas', tujuan: 'sertifikat', wajib: true, penuh: true }]) },
        olah: function (v) { if (!v.id_karyawan) delete v.id_karyawan; return v; }, kirim: function (v) { return T('sertifikat.simpan', v); }, selesai: function () { ctx.st.tab = 'sertifikat'; if (ctx.q.unggah) location.hash = '#/training'; else ctx.segarkan(); } });
    });
  }

  function kelola(ctx, isi, d) {
    var jabatan = B.master().jabatan || [], jb = ctx.st.jabMatriks || jabatan[0] || '', tgt = {};
    d.matriks.forEach(function (m) { if (m.jabatan === jb) tgt[m.id_kompetensi] = m.level_target; });
    isi.innerHTML = '<div class="grid g2">' + B.kartu('Kamus Kompetensi', '<div class="daftar-orang">' + d.kompetensi.map(function (c) { return '<div class="it"><span class="kode">' + esc(c.kode) + '</span><div class="orang"><div><b>' + esc(c.nama) + '</b><small>' + esc(c.kategori) + (c.aktif === 'YA' ? '' : ' · nonaktif') + '</small></div></div><button class="ikon-btn kanan" data-aksi="ubahKmp" data-id="' + c.id + '">' + ikon('pencil', 's') + '</button></div>'; }).join('') + '</div>', { kanan: '<button class="btn sm" data-aksi="ubahKmp">' + ikon('plus', 's') + ' Kompetensi</button>' }) +
      B.kartu('Matriks Target per Jabatan', '<select data-filter="jab" class="mb">' + UI.opsiHtml(jabatan, jb, false) + '</select><form id="mx">' + d.kompetensi.filter(function (c) { return c.aktif === 'YA'; }).map(function (c) { return '<div class="baris jauh" style="padding:8px 0;border-bottom:1px solid var(--line)"><span>' + esc(c.nama) + '</span><select name="' + c.id + '" style="width:auto">' + UI.opsiHtml(['1', '2', '3', '4', '5'], String(tgt[c.id] || ''), '— Tidak dinilai —') + '</select></div>'; }).join('') + '</form><div class="baris mt-s"><button class="btn ml-auto" data-aksi="simpanMx">Simpan Matriks</button></div>', { sub: 'Level target 1–5 yang dibutuhkan jabatan' }) + '</div>';
    ctx.on('change', '[data-filter="jab"]', function (e, s) { ctx.st.jabMatriks = s.value; H.Router.tampilkan({ diam: true }); });
    ctx.aksi('simpanMx', function (b) { var v = UI.ambilForm($('#mx', isi)), target = {}; Object.keys(v).forEach(function (k) { if (v[k]) target[k] = Number(v[k]); }); UI.muatTombol(b, T('matriks.simpan', { jabatan: jb, target: target })).catch(UI.galat); });
    ctx.aksi('ubahKmp', function (b) {
      var c = d.kompetensi.filter(function (x) { return x.id === b.dataset.id; })[0] || { kategori: 'Teknis', aktif: 'YA' };
      UI.formModal({ judul: c.id ? 'Ubah Kompetensi' : 'Kompetensi Baru', ukuran: 'lebar', def: { field: [{ k: 'kode', l: 'Kode', wajib: true }, { k: 'nama', l: 'Nama', wajib: true }, { k: 'kategori', l: 'Kategori', t: 'select', opsi: ['Inti', 'Teknis', 'Perilaku'] }, { k: 'aktif', l: 'Aktif', t: 'saklar' }, { k: 'deskripsi', l: 'Deskripsi', t: 'textarea', baris: 2, penuh: true }]
        .concat([1, 2, 3, 4, 5].map(function (i) { return { k: 'level_' + i, l: 'Indikator level ' + i, penuh: true }; })) }, nilai: c,
        olah: function (v) { v.aktif = v.aktif ? 'YA' : 'TIDAK'; v.id = c.id; return v; }, kirim: function (v) { return T('kompetensi.simpan', v); }, selesai: function () { ctx.segarkan(); } });
    });
  }
})(window);
