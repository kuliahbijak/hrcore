/* HR-Core · Kinerja: periode, self-review → manager → finalisasi HR, KPI detail, 1-on-1 */
(function (w) {
  'use strict';
  var H = w.HR, B = H.B, esc = H.esc, F = H.F, Q = H.Q, T = H.T, $ = H.$;
  var REKOM = ['Pertahankan', 'Tetap', 'Perpanjang', 'Promosi', 'Penyesuaian'], KEPUTUSAN = REKOM.concat(['Tidak Dilanjutkan']);

  function formFeedback(ctx, f) {
    UI.pilihanKaryawan().then(function (pil) {
      f = f || {};
      UI.formModal({ judul: f.id ? 'Ubah Catatan 1-on-1' : 'Catat 1-on-1', def: { field: [{ k: 'id_karyawan', l: 'Karyawan', t: 'select', opsi: B.opsiKaryawan(pil.filter(function (k) { return B.isHR() || k.id_atasan === H.Sesi.me.id_karyawan; })), wajib: true, penuh: true },
        { k: 'tanggal', l: 'Tanggal', t: 'date', def: B.tglIni() }, { k: 'status', l: 'Status', t: 'select', opsi: ['Terbuka', 'Selesai'] },
        { k: 'catatan', l: 'Catatan diskusi', t: 'textarea', baris: 4, wajib: true, penuh: true }, { k: 'tindak_lanjut', l: 'Tindak lanjut', t: 'textarea', baris: 2, penuh: true }] },
        nilai: f, olah: function (v) { v.id = f.id; return v; }, kirim: function (v) { return T('feedback.simpan', v); }, selesai: function () { if (ctx) ctx.segarkan(); else if (/^#\/kinerja/.test(location.hash)) H.Router.muatUlang(); } });
    });
  }
  H.aksi.catat1on1 = function () { formFeedback(null); };

  H.Router.daftar('kinerja', {
    judul: 'Kinerja', kerangka: 'kartu',
    muat: function () { return [['kinerja.list', {}]]; },
    render: function (ctx) {
      var hr = B.isHR(), p = B.peran(), items = [['penilaian', p === 'KRY' ? 'Penilaian Saya' : 'Penilaian', 'trend'], ['feedback', 'Catatan 1-on-1', 'chat']];
      if (hr) items.push(['periode', 'Periode', 'calendar-days']);
      var tab = B.tab(ctx, 'penilaian', items), idP = ctx.st.periode || '';
      return Q('kinerja.list', idP ? { id_periode: idP } : {}).then(function (d) {
        if (ctx.basi()) return;
        var r = d.ringkas || {}, a = d.aktif;
        ctx.el.innerHTML = B.ph('Kinerja & Evaluasi', a ? esc(a.nama) + ' · ' + F.tgl(a.tgl_mulai) + ' – ' + F.tgl(a.tgl_selesai) + ' · bobot KPI ' + a.bobot_kpi + '% / perilaku ' + a.bobot_perilaku + '% / kompetensi ' + a.bobot_kompetensi + '%' : 'Belum ada periode penilaian.',
          (d.periode.length > 1 ? '<select data-filter="periode" style="width:auto">' + UI.opsiHtml(d.periode.map(function (x) { return { v: x.id, l: x.nama + ' (' + x.status + ')' }; }), a && a.id, false) + '</select>' : '') +
          (p !== 'KRY' ? '<button class="btn garis" data-cepat="catat1on1">' + ikon('chat', 's') + ' Catat 1-on-1</button>' : '') + (hr ? '<button class="btn" data-aksi="periodeBaru">' + ikon('plus', 's') + ' Periode Baru</button>' : '')) +
          (r.total ? '<div class="grid g4 mb">' + B.kpi('Progres Penilaian', F.persen(r.total ? r.selesai / r.total * 100 : 0), 'trend', '', r.selesai + ' dari ' + r.total + ' selesai') + B.kpi('Sedang Berjalan', r.berjalan, 'hourglass', 'warn', 'Self/manager/review HR') +
            B.kpi('Rata-rata Skor', r.rata ? F.angka(r.rata, 2) : '–', 'star', 'ok', r.rataLalu ? 'Periode lalu ' + F.angka(r.rataLalu, 2) : 'Skala 1–5', r.rata && r.rataLalu ? (r.rata >= r.rataLalu ? 'naik' : 'turun') : '') +
            B.kpi('Predikat Terbanyak', Object.keys(r.predikat || {}).sort(function (x, y) { return r.predikat[y] - r.predikat[x]; })[0] || '–', 'award', 'ungu', Object.keys(r.predikat || {}).map(function (k) { return k + ' ' + r.predikat[k]; }).join(' · ')) + '</div>' : '') +
          UI.tabsHtml(items, tab) + '<div id="kn-isi"></div>';
        var isi = $('#kn-isi', ctx.el);
        ctx.on('change', '[data-filter="periode"]', function (e, s) { ctx.st.periode = s.value; H.Router.tampilkan({ diam: true }); });
        ctx.aksi('periodeBaru', function () { formPeriode(ctx); });
        if (tab === 'feedback') return feedback(ctx, isi);
        if (tab === 'periode') return daftarPeriode(ctx, isi, d);
        penilaian(ctx, isi, d);
      });
    }
  });

  function penilaian(ctx, isi, d) {
    if (!d.rows.length) { isi.innerHTML = B.kartu('', UI.kosongHtml('trend', 'Belum ada penilaian pada periode ini', B.isHR() ? 'Buat periode baru — baris penilaian dibuat otomatis untuk karyawan aktif.' : '')); return; }
    isi.innerHTML = '<div class="kartu mb pad-s"><div class="filter">' + B.cari('Cari nama…') + B.select('status', ['Self Review', 'Penilaian Manager', 'Review HR', 'Selesai'], ctx.st.stKn, 'Semua tahap') + '</div></div><div class="kartu pad-0" id="kn-tbl"></div>';
    var tbl = UI.tabel($('#kn-tbl', isi), { per: 12, satuan: 'penilaian', cariDi: ['nama', 'jabatan', 'departemen'], urut: 'nama', klik: function (r) { buka(r, ctx); }, kolom: [
      { k: 'nama', l: 'Karyawan', r: function (r) { return '<div class="orang">' + H.avatar(r.nama, '', 's') + '<div><b>' + esc(r.nama) + '</b><small>' + esc(r.jabatan) + ' · ' + esc(r.departemen) + '</small></div></div>'; } },
      { k: 'nama_penilai', l: 'Penilai' },
      { k: 'status', l: 'Tahap', r: function (r) { return UI.bdg(r.status); } },
      { k: 'skor_akhir', l: 'Skor', n: true, r: function (r) { return r.skor_akhir ? '<b>' + F.angka(r.skor_akhir, 2) + '</b>' : r.self_kpi ? '<span class="muted">self ' + F.angka((Number(r.self_kpi) + Number(r.self_perilaku)) / 2, 1) + '</span>' : '–'; } },
      { k: 'predikat', l: 'Predikat', r: function (r) { return r.predikat ? UI.bdg(r.predikat) : '–'; } },
      { l: '', aksi: true, urut: false, r: function (r) { var t = r.bisaSelf ? 'Isi Self-Review' : r.bisaManager ? 'Nilai' : r.bisaFinal ? 'Finalisasi' : ''; return t ? '<button class="btn sm" data-aksi="buka" data-id="' + r.id + '">' + t + '</button>' : ''; } }] });
    function saring() { var f = B.ambilFilter(isi); ctx.st.stKn = f.status; tbl.set(d.rows.filter(function (r) { return !f.status || r.status === f.status; })); }
    saring();
    ctx.on('change', '[data-filter="status"]', saring);
    ctx.on('input', '[data-cari]', H.debounce(function (e) { tbl.cari(e.target.value); }, 200));
    ctx.aksi('buka', function (b) { buka(d.rows.filter(function (x) { return x.id === b.dataset.id; })[0], ctx); });
  }
  function kpiTabel(rows, bisa) {
    rows = rows && rows.length ? rows : [{ indikator: '', target: '', realisasi: '', skor: '' }];
    return '<div class="tbl-wrap"><table class="tbl" id="kpi-t"><thead><tr><th>Indikator KPI</th><th>Target</th><th>Realisasi</th><th class="n">Skor 1–5</th></tr></thead><tbody>' + rows.map(function (k) {
      return '<tr>' + ['indikator', 'target', 'realisasi'].map(function (c) { return '<td><input data-c="' + c + '" value="' + esc(k[c] || '') + '"' + (bisa ? '' : ' readonly') + '></td>'; }).join('') + '<td class="n"><input data-c="skor" type="number" min="1" max="5" step="0.5" style="width:80px" value="' + esc(k.skor || '') + '"' + (bisa ? '' : ' readonly') + '></td></tr>';
    }).join('') + '</tbody></table></div>' + (bisa ? '<button type="button" class="tautan kecil mt-s" id="kpi-tambah">+ Tambah indikator</button>' : '');
  }
  function ambilKpi(el) { return H.$$('#kpi-t tbody tr', el).map(function (tr) { var o = {}; H.$$('input', tr).forEach(function (i) { o[i.dataset.c] = i.value; }); return o; }).filter(function (o) { return o.indikator; }); }
  function rataKpi(rows) { var s = rows.filter(function (r) { return Number(r.skor) > 0; }); return s.length ? Math.round(s.reduce(function (a, r) { return a + Number(r.skor); }, 0) / s.length * 100) / 100 : ''; }

  function buka(r, ctx) {
    var mode = r.bisaSelf ? 'self' : r.bisaManager ? 'manager' : r.bisaFinal ? 'final' : 'lihat', kpi = Array.isArray(r.detail_kpi) ? r.detail_kpi : [];
    var info = '<div class="grid g3 mb">' + [['Self KPI', r.self_kpi], ['Self perilaku', r.self_perilaku], ['Kompetensi (otomatis)', r.skor_kompetensi || r.skorKompetensiKini], ['Manager KPI', r.skor_kpi], ['Manager perilaku', r.skor_perilaku], ['Skor akhir', r.skor_akhir ? F.angka(r.skor_akhir, 2) + ' · ' + r.predikat : '']].map(function (x) { return '<div class="kartu pad-s" style="box-shadow:none;background:#F6F8FB"><small class="muted">' + x[0] + '</small><div style="font-weight:700;font-size:18px">' + esc(x[1] === '' || x[1] == null ? '–' : x[1]) + '</div></div>'; }).join('') + '</div>' +
      (r.self_catatan ? '<p class="kecil"><b>Catatan karyawan:</b> ' + esc(r.self_catatan) + '</p>' : '') + (r.catatan_manager ? '<p class="kecil"><b>Catatan manager:</b> ' + esc(r.catatan_manager) + (r.rekomendasi ? ' · rekomendasi <b>' + esc(r.rekomendasi) + '</b>' : '') + '</p>' : '') + (r.catatan_hr ? '<p class="kecil"><b>Keputusan HR:</b> ' + esc(r.keputusan_hr) + ' · ' + esc(r.catatan_hr) + '</p>' : '');
    var form = '';
    if (mode === 'self') form = '<h4 class="mb-s">Capaian KPI</h4>' + kpiTabel(kpi, true) + '<div class="fg mt"><div class="f"><label>Skor KPI diri (1–5)</label><input type="number" name="self_kpi" min="1" max="5" step="0.1" value="' + esc(r.self_kpi || '') + '"></div><div class="f"><label>Skor perilaku diri (1–5)</label><input type="number" name="self_perilaku" min="1" max="5" step="0.1" value="' + esc(r.self_perilaku || '') + '"></div><div class="f penuh"><label>Refleksi & pencapaian</label><textarea name="self_catatan" rows="3">' + esc(r.self_catatan || '') + '</textarea></div></div>';
    if (mode === 'manager') form = '<h4 class="mb-s">Penilaian KPI</h4>' + kpiTabel(kpi, true) + '<div class="fg mt"><div class="f" data-f="skor_kpi"><label>Skor KPI (1–5) <span class="wajib">*</span></label><input type="number" name="skor_kpi" min="1" max="5" step="0.1" required value="' + esc(r.skor_kpi || '') + '"><span class="galat" hidden></span></div><div class="f" data-f="skor_perilaku"><label>Skor perilaku (1–5) <span class="wajib">*</span></label><input type="number" name="skor_perilaku" min="1" max="5" step="0.1" required><span class="galat" hidden></span></div>' +
      '<div class="f"><label>Rekomendasi</label><select name="rekomendasi">' + UI.opsiHtml(REKOM, /Probation/.test(r.jenis_periode || '') ? 'Tetap' : 'Pertahankan', false) + '</select></div><div class="f penuh"><label>Catatan untuk karyawan</label><textarea name="catatan_manager" rows="3"></textarea></div></div>';
    if (mode === 'final') form = '<div class="fg"><div class="f"><label>Keputusan HR</label><select name="keputusan_hr">' + UI.opsiHtml(KEPUTUSAN, r.rekomendasi || 'Pertahankan', false) + '</select></div><div class="f"><label>Status baru (khusus probation)</label><select name="statusBaru">' + UI.opsiHtml(['Tetap', 'Kontrak'], 'Tetap', '— Tidak berubah —') + '</select></div><div class="f"><label>Kontrak berakhir (bila Kontrak)</label><input type="date" name="tgl_kontrak_berakhir"></div><div class="f penuh"><label>Catatan HR</label><textarea name="catatan_hr" rows="2"></textarea></div></div>';
    if (mode === 'lihat' && kpi.length) form = '<h4 class="mb-s">KPI</h4>' + kpiTabel(kpi, false);
    var m = UI.modal({ judul: 'Penilaian · ' + r.nama, sub: esc(r.jabatan) + ' · ' + UI.bdg(r.status), ukuran: 'lebar', isi: info + '<form>' + form + '</form>',
      tombol: [{ label: 'Tutup', kelas: 'garis' }].concat(mode === 'lihat' ? [] : [{ label: mode === 'self' ? 'Kirim ke Atasan' : mode === 'manager' ? 'Kirim ke HR' : 'Finalisasi', aksi: function (mm) {
        var f = mm.el.querySelector('form'), v = UI.ambilForm(f), kp = ambilKpi(mm.el);
        if (mode === 'manager' && !v.skor_kpi && rataKpi(kp)) v.skor_kpi = rataKpi(kp);
        if (mode !== 'final' && !UI.cekWajib(f)) return false;
        var aksi = mode === 'self' ? 'penilaian.self' : mode === 'manager' ? 'penilaian.manager' : 'penilaian.final';
        v.id = r.id; if (mode !== 'final') v.detail_kpi = kp;
        return T(aksi, v).then(function () { ctx.segarkan(); }, function (e) { if (e.fields) UI.galatForm(f, e.fields); throw e; });
      } }]) });
    var tb = m.el.querySelector('#kpi-tambah');
    if (tb) tb.onclick = function () { var tr = m.el.querySelector('#kpi-t tbody tr').cloneNode(true); H.$$('input', tr).forEach(function (i) { i.value = ''; }); m.el.querySelector('#kpi-t tbody').appendChild(tr); };
    m.el.addEventListener('input', function (e) { if (e.target.dataset.c === 'skor' && mode !== 'final') { var rt = rataKpi(ambilKpi(m.el)), t = m.el.querySelector(mode === 'self' ? '[name=self_kpi]' : '[name=skor_kpi]'); if (rt && t && !t.dataset.manual) t.value = rt; } else if (e.target.name === 'skor_kpi' || e.target.name === 'self_kpi') e.target.dataset.manual = 1; });
  }

  function feedback(ctx, isi) {
    return Q('feedback.list', {}).then(function (rows) {
      if (ctx.basi()) return;
      isi.innerHTML = rows.length ? '<div class="grid g2">' + rows.map(function (f) {
        return '<div class="kartu"><div class="baris jauh mb-s"><div class="orang">' + H.avatar(f.nama, '', 's') + '<div><b>' + esc(f.nama) + '</b><small>dengan ' + esc(f.nama_manager) + ' · ' + F.tgl(f.tanggal) + '</small></div></div>' + UI.bdg(f.status, f.status === 'Selesai' ? 'ok' : 'warn') + '</div>' +
          '<p style="white-space:pre-wrap;margin:0 0 8px">' + esc(f.catatan) + '</p>' + (f.tindak_lanjut ? '<div class="pita info kecil">' + ikon('arrow-right', 's') + ' ' + esc(f.tindak_lanjut) + '</div>' : '') +
          (B.peran() !== 'KRY' ? '<div class="baris mt-s"><button class="btn sm garis ml-auto" data-aksi="ubahFb" data-id="' + f.id + '">' + ikon('pencil', 's') + ' Ubah</button></div>' : '') + '</div>';
      }).join('') + '</div>' : B.kartu('', UI.kosongHtml('chat', 'Belum ada catatan 1-on-1', B.peran() !== 'KRY' ? 'Catat diskusi rutin dengan anggota tim sebagai bahan evaluasi.' : ''));
      ctx.aksi('ubahFb', function (b) { formFeedback(ctx, rows.filter(function (x) { return x.id === b.dataset.id; })[0]); });
    });
  }
  function daftarPeriode(ctx, isi, d) {
    isi.innerHTML = B.kartu('Periode Penilaian', '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Nama</th><th>Jenis</th><th>Periode</th><th>Bobot</th><th>Status</th><th></th></tr></thead><tbody>' + d.periode.map(function (p) {
      return '<tr><td><b>' + esc(p.nama) + '</b></td><td>' + esc(p.jenis) + '</td><td>' + F.tgl(p.tgl_mulai) + ' – ' + F.tgl(p.tgl_selesai) + '</td><td class="kecil">' + p.bobot_kpi + '/' + p.bobot_perilaku + '/' + p.bobot_kompetensi + '</td><td>' + UI.bdg(p.status) + '</td><td class="aksi"><button class="ikon-btn" data-aksi="ubahPer" data-id="' + p.id + '">' + ikon('pencil', 's') + '</button></td></tr>';
    }).join('') + '</tbody></table></div>');
    ctx.aksi('ubahPer', function (b) { formPeriode(ctx, d.periode.filter(function (x) { return x.id === b.dataset.id; })[0]); });
  }
  function formPeriode(ctx, p) {
    p = p || { jenis: 'Berkala', bobot_kpi: 50, bobot_perilaku: 30, bobot_kompetensi: 20, status: 'Berjalan' };
    UI.pilihanKaryawan().then(function (pil) {
      UI.formModal({ judul: p.id ? 'Ubah Periode' : 'Periode Penilaian Baru', sub: p.id ? '' : 'Baris penilaian dibuat otomatis untuk semua karyawan aktif (atau satu karyawan untuk evaluasi probation).', def: { field: [
        { k: 'nama', l: 'Nama periode', wajib: true, ph: 'Q1 2027', penuh: true }, { k: 'jenis', l: 'Jenis', t: 'select', opsi: ['Berkala', 'Probation 3 Bulan', 'Probation 6 Bulan'] }, { k: 'status', l: 'Status', t: 'select', opsi: ['Draft', 'Berjalan', 'Ditutup'] },
        { k: 'tgl_mulai', l: 'Mulai', t: 'date', wajib: true }, { k: 'tgl_selesai', l: 'Selesai', t: 'date', wajib: true },
        { k: 'bobot_kpi', l: 'Bobot KPI (%)', t: 'number', min: 0, max: 100 }, { k: 'bobot_perilaku', l: 'Bobot perilaku (%)', t: 'number', min: 0, max: 100 }, { k: 'bobot_kompetensi', l: 'Bobot kompetensi (%)', t: 'number', min: 0, max: 100 }]
        .concat(p.id ? [] : [{ k: 'id_karyawan', l: 'Khusus karyawan (probation)', t: 'select', opsi: B.opsiKaryawan(pil), kosong: '— Semua karyawan aktif —', penuh: true }]) },
        nilai: p, olah: function (v) { v.id = p.id; if (!v.id_karyawan) delete v.id_karyawan; return v; }, kirim: function (v) { return T('periode.simpan', v); }, selesai: function () { ctx.segarkan(); } });
    });
  }
})(window);
