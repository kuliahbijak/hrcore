/* =====================================================================
 * HR-Core · Kinerja & Evaluasi — periode, self-review → manager → HR → final,
 * skor kompetensi otomatis dari modul Training, rekomendasi, 1-on-1
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var A = CC.A, u = CC.u;
  var R = { SEMUA: ['SA', 'HR', 'MGR', 'KRY'], HR: ['SA', 'HR'], HRM: ['SA', 'HR', 'MGR'], SA: ['SA'] };
  var STATUS = ['Self Review', 'Penilaian Manager', 'Review HR', 'Selesai'];
  function G(c, m, f) { return CC.galat(c, m, f); }
  function db() { return CC.env.db; }

  CC.predikat = function (s) { s = u.n(s); return s >= 4.5 ? 'Sangat Baik' : s >= 3.5 ? 'Baik' : s >= 2.5 ? 'Cukup' : s >= 1.5 ? 'Kurang' : s > 0 ? 'Sangat Kurang' : ''; };
  function skor(v) { var n = u.n(v); return Math.max(0, Math.min(5, u.bulat(n, 2))); }
  function hitungAkhir(pr, x) {
    var bk = u.n(pr.bobot_kpi) || 50, bp = u.n(pr.bobot_perilaku) || 30, bc = u.n(pr.bobot_kompetensi) || 20, tot = bk + bp + bc;
    var sk = u.n(x.skor_kompetensi), parts = [[u.n(x.skor_kpi), bk], [u.n(x.skor_perilaku), bp]];
    if (sk > 0) parts.push([sk, bc]); else tot = bk + bp;
    return u.bulat(parts.reduce(function (a, p) { return a + p[0] * p[1]; }, 0) / tot, 2);
  }
  function tampil(x, me) {
    var k = CC.karyawan(x.id_karyawan) || {}, pen = x.id_penilai ? CC.karyawan(x.id_penilai) : null;
    var diri = x.id_karyawan === me.id_karyawan, atasan = me.peran === 'MGR' && k.id_atasan === me.id_karyawan;
    return Object.assign({}, x, { nama: k.nama, jabatan: k.jabatan, departemen: k.departemen, foto_url: k.foto_url, nama_penilai: pen ? pen.nama : '', detail_kpi: u.json(x.detail_kpi, []),
      bisaSelf: diri && x.status === 'Self Review', bisaManager: (atasan || CC.isHR(me)) && (x.status === 'Penilaian Manager' || (x.status === 'Self Review' && CC.isHR(me))),
      bisaFinal: CC.isHR(me) && x.status === 'Review HR', skorKompetensiKini: CC.skorKompetensi ? CC.skorKompetensi(x.id_karyawan) : 0 });
  }

  A['kinerja.list'] = { roles: R.SEMUA, fn: function (ctx, p) {
    var me = ctx.me, periode = db().all('Periode_Penilaian').sort(function (a, b) { return u.str(a.tgl_mulai) < u.str(b.tgl_mulai) ? 1 : -1; });
    var aktif = p.id_periode ? periode.filter(function (x) { return x.id === p.id_periode; })[0] : periode.filter(function (x) { return x.status === 'Berjalan'; })[0] || periode[0];
    if (!aktif) return { periode: [], aktif: null, rows: [], ringkas: null };
    var semua = db().all('Penilaian').filter(function (x) { return x.id_periode === aktif.id; });
    var rows = CC.saring(me, semua).map(function (x) { return tampil(x, me); }).sort(function (a, b) { return u.str(a.nama).localeCompare(u.str(b.nama)); });
    var lingkup = rows, selesai = lingkup.filter(function (x) { return x.status === 'Selesai'; });
    var lalu = periode.filter(function (x) { return x.id !== aktif.id && u.str(x.tgl_mulai) < u.str(aktif.tgl_mulai); })[0];
    var rataLalu = 0;
    if (lalu) { var sl = CC.saring(me, db().all('Penilaian').filter(function (x) { return x.id_periode === lalu.id && x.status === 'Selesai'; })); rataLalu = sl.length ? u.jumlah(sl, 'skor_akhir') / sl.length : 0; }
    var dinilai = lingkup.filter(function (x) { return u.n(x.skor_akhir) > 0; });
    var rata = dinilai.length ? u.bulat(u.jumlah(dinilai, 'skor_akhir') / dinilai.length, 2) : 0;
    var rek = {}; lingkup.forEach(function (x) { var r = x.keputusan_hr || x.rekomendasi; if (r) rek[r] = (rek[r] || 0) + 1; });
    var prd = {}; selesai.forEach(function (x) { if (x.predikat) prd[x.predikat] = (prd[x.predikat] || 0) + 1; });
    return { periode: periode, aktif: aktif, rows: rows, ringkas: {
      total: lingkup.length, selesai: selesai.length, berjalan: lingkup.filter(function (x) { return x.status === 'Penilaian Manager' || x.status === 'Review HR'; }).length,
      menunggu: lingkup.filter(function (x) { return x.status === 'Self Review'; }).length, rata: rata, rataLalu: u.bulat(rataLalu, 2), namaLalu: lalu ? lalu.nama : '',
      rekomendasi: rek, predikat: prd } };
  } };

  A['periode.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { nama: 'Nama periode', jenis: 'Jenis', tgl_mulai: 'Mulai', tgl_selesai: 'Selesai' }); u.cekTgl(p, 'tgl_mulai'); u.cekTgl(p, 'tgl_selesai');
    if (p.tgl_selesai < p.tgl_mulai) throw G('VALIDATION', 'Tanggal selesai sebelum tanggal mulai.');
    var jenis = ['Berkala', 'Probation 3 Bulan', 'Probation 6 Bulan'].indexOf(p.jenis) > -1 ? p.jenis : 'Berkala';
    var o = { nama: u.bersih(p.nama, 80), jenis: jenis, tgl_mulai: p.tgl_mulai, tgl_selesai: p.tgl_selesai, bobot_kpi: u.n(p.bobot_kpi) || 50, bobot_perilaku: u.n(p.bobot_perilaku) || 30,
      bobot_kompetensi: u.n(p.bobot_kompetensi) || 20, status: ['Draft', 'Berjalan', 'Ditutup'].indexOf(p.status) > -1 ? p.status : 'Berjalan' };
    if (o.bobot_kpi + o.bobot_perilaku + o.bobot_kompetensi !== 100) throw G('VALIDATION', 'Total bobot KPI + perilaku + kompetensi harus 100%.');
    if (p.id) { var r0 = CC.ubah('Periode_Penilaian', p.id, o, ctx.me); ctx.pesan = 'Periode diperbarui.'; return r0; }
    var r = CC.baru('Periode_Penilaian', o, ctx.me);
    var peserta = db().all('Karyawan').filter(function (k) {
      if (k.status_aktif === 'Nonaktif') return false;
      if (jenis === 'Berkala') return true;
      return k.status_kepegawaian === 'Probation';
    });
    if (p.id_karyawan && [].concat(p.id_karyawan).length) { var pil = {}; [].concat(p.id_karyawan).forEach(function (i) { pil[i] = 1; }); peserta = peserta.filter(function (k) { return pil[k.id]; }); }
    peserta.forEach(function (k) { CC.baru('Penilaian', { id_periode: r.id, id_karyawan: k.id, id_penilai: k.id_atasan || '', status: 'Self Review' }, ctx.me); });
    CC.beriTahu(peserta.map(function (k) { return k.id; }), 'PENILAIAN_DIBUKA', { periode: r.nama, tanggal: u.tglIndo(r.tgl_selesai) }, { judul: 'Penilaian ' + r.nama + ' dibuka', pesan: 'Isi self-review Anda', tautan: '#/kinerja' });
    ctx.audit('PERIODE_KINERJA_BUAT', 'Kinerja', r.id, null, { nama: r.nama, peserta: peserta.length });
    ctx.pesan = 'Periode ' + r.nama + ' dibuat untuk ' + peserta.length + ' karyawan.';
    return r;
  } };

  A['penilaian.self'] = { roles: R.SEMUA, tulis: true, fn: function (ctx, p) {
    var x = CC.wajibAda('Penilaian', p.id, 'Penilaian');
    if (x.id_karyawan !== ctx.me.id_karyawan) throw G('FORBIDDEN', 'Self-review hanya oleh karyawan bersangkutan.');
    if (x.status !== 'Self Review') throw G('VALIDATION', 'Self-review sudah dikirim.');
    u.wajib(p, { self_kpi: 'Skor KPI (self)', self_perilaku: 'Skor perilaku (self)' });
    var b = CC.ubah('Penilaian', x.id, { self_kpi: skor(p.self_kpi), self_perilaku: skor(p.self_perilaku), self_catatan: u.bersih(p.self_catatan, 1500), tgl_self: u.waktu().lokal,
      detail_kpi: p.detail_kpi ? JSON.stringify(p.detail_kpi).slice(0, 4000) : x.detail_kpi, status: 'Penilaian Manager' }, ctx.me);
    var k = CC.karyawan(x.id_karyawan) || {};
    if (k.id_atasan) CC.beriTahu([k.id_atasan], null, null, { judul: 'Self-review masuk: ' + k.nama, pesan: 'Lanjutkan penilaian manager', tautan: '#/kinerja' });
    else CC.beriTahuHR(null, null, { judul: 'Self-review masuk: ' + k.nama, pesan: 'Belum ada atasan — dinilai HR', tautan: '#/kinerja' });
    ctx.pesan = 'Self-review terkirim ke atasan.'; return tampil(b, ctx.me);
  } };

  A['penilaian.manager'] = { roles: R.HRM, tulis: true, fn: function (ctx, p) {
    var x = CC.wajibAda('Penilaian', p.id, 'Penilaian'), k = CC.karyawan(x.id_karyawan) || {}, pr = CC.wajibAda('Periode_Penilaian', x.id_periode, 'Periode');
    if (!CC.isHR(ctx.me) && k.id_atasan !== ctx.me.id_karyawan) throw G('FORBIDDEN', 'Hanya atasan langsung atau HR.');
    if (['Penilaian Manager', 'Self Review'].indexOf(x.status) < 0 || (x.status === 'Self Review' && !CC.isHR(ctx.me))) throw G('VALIDATION', 'Penilaian tidak dalam tahap manager (status: ' + x.status + ').');
    u.wajib(p, { skor_kpi: 'Skor KPI', skor_perilaku: 'Skor perilaku', rekomendasi: 'Rekomendasi' });
    var o = { skor_kpi: skor(p.skor_kpi), skor_perilaku: skor(p.skor_perilaku), skor_kompetensi: CC.skorKompetensi ? CC.skorKompetensi(x.id_karyawan) : 0,
      catatan_manager: u.bersih(p.catatan_manager, 1500), rekomendasi: ['Tetap', 'Perpanjang', 'Promosi', 'Penyesuaian', 'Pertahankan'].indexOf(p.rekomendasi) > -1 ? p.rekomendasi : 'Pertahankan',
      detail_kpi: p.detail_kpi ? JSON.stringify(p.detail_kpi).slice(0, 4000) : x.detail_kpi, id_penilai: ctx.me.id_karyawan || x.id_penilai, tgl_manager: u.waktu().lokal, status: 'Review HR' };
    o.skor_akhir = hitungAkhir(pr, o); o.predikat = CC.predikat(o.skor_akhir);
    var b = CC.ubah('Penilaian', x.id, o, ctx.me);
    CC.beriTahuHR(null, null, { judul: 'Penilaian siap ditinjau: ' + k.nama, pesan: 'Skor ' + o.skor_akhir + ' · ' + o.predikat, tautan: '#/kinerja' });
    ctx.pesan = 'Penilaian ' + k.nama + ' dikirim ke HR (skor ' + o.skor_akhir + ').'; return tampil(b, ctx.me);
  } };

  A['penilaian.final'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var x = CC.wajibAda('Penilaian', p.id, 'Penilaian'), k = CC.wajibAda('Karyawan', x.id_karyawan, 'Karyawan'), pr = db().get('Periode_Penilaian', x.id_periode) || {};
    if (x.status !== 'Review HR') throw G('VALIDATION', 'Penilaian belum siap difinalisasi.');
    u.wajib(p, { keputusan_hr: 'Keputusan HR' });
    var kep = ['Tetap', 'Perpanjang', 'Promosi', 'Penyesuaian', 'Pertahankan', 'Tidak Dilanjutkan'].indexOf(p.keputusan_hr) > -1 ? p.keputusan_hr : 'Pertahankan';
    var b = CC.ubah('Penilaian', x.id, { keputusan_hr: kep, catatan_hr: u.bersih(p.catatan_hr, 1500), tgl_final: u.waktu().lokal, status: 'Selesai' }, ctx.me);
    /* FR-PRF-06: probation disetujui → status kepegawaian berubah */
    if (/Probation/.test(pr.jenis || '') && k.status_kepegawaian === 'Probation') {
      if (kep === 'Tetap') {
        CC.ubah('Karyawan', k.id, { status_kepegawaian: p.statusBaru === 'Kontrak' ? 'Kontrak' : 'Tetap', tgl_akhir_probation: '', tgl_kontrak_berakhir: p.statusBaru === 'Kontrak' ? u.str(p.tgl_kontrak_berakhir) : '' }, ctx.me);
        CC.baru('Riwayat_Jabatan', { id_karyawan: k.id, jenis: 'Pengangkatan', dari: 'Probation', ke: p.statusBaru === 'Kontrak' ? 'Kontrak' : 'Tetap', tgl_efektif: u.hariIni(), keterangan: 'Hasil ' + pr.nama }, ctx.me);
      } else if (kep === 'Perpanjang') {
        var baru = u.tambahBulan(k.tgl_akhir_probation || u.hariIni(), 3);
        CC.ubah('Karyawan', k.id, { tgl_akhir_probation: baru }, ctx.me);
        CC.baru('Riwayat_Jabatan', { id_karyawan: k.id, jenis: 'Perpanjangan Probation', dari: k.tgl_akhir_probation, ke: baru, tgl_efektif: u.hariIni(), keterangan: 'Hasil ' + pr.nama }, ctx.me);
      }
    }
    CC.beriTahu([k.id], null, null, { judul: 'Hasil penilaian ' + (pr.nama || ''), pesan: 'Predikat ' + x.predikat + ' · ' + kep, tautan: '#/kinerja' });
    ctx.audit('PENILAIAN_FINAL', 'Kinerja', x.id, null, { karyawan: k.nama, skor: x.skor_akhir, keputusan: kep });
    ctx.pesan = 'Penilaian ' + k.nama + ' selesai: ' + kep + '.'; return tampil(b, ctx.me);
  } };

  A['feedback.list'] = { roles: R.SEMUA, fn: function (ctx, p) {
    var rows = CC.saring(ctx.me, db().all('Feedback_1on1')).filter(function (f) { return !p.id_karyawan || f.id_karyawan === p.id_karyawan; });
    return rows.sort(function (a, b) { return a.tanggal < b.tanggal ? 1 : -1; }).map(function (f) { return Object.assign({ nama: CC.nama(f.id_karyawan), nama_manager: CC.nama(f.id_manager) }, f); });
  } };
  A['feedback.simpan'] = { roles: R.HRM, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { id_karyawan: 'Karyawan', catatan: 'Catatan' }); CC.wajibBoleh(ctx.me, p.id_karyawan);
    var o = { id_karyawan: p.id_karyawan, id_manager: ctx.me.id_karyawan, tanggal: u.validTgl(p.tanggal) ? p.tanggal : u.hariIni(), catatan: u.bersih(p.catatan, 2000),
      tindak_lanjut: u.bersih(p.tindak_lanjut, 1000), status: p.status === 'Selesai' ? 'Selesai' : 'Terbuka' };
    var r = p.id ? CC.ubah('Feedback_1on1', p.id, o, ctx.me) : CC.baru('Feedback_1on1', o, ctx.me);
    ctx.pesan = 'Catatan 1-on-1 disimpan.'; return r;
  } };

  /* Pengingat menjelang batas periode (pemicu harian, H-3) */
  CC.ingatPenilaian = function () {
    var hari = u.hariIni(), n = 0;
    db().all('Periode_Penilaian').forEach(function (pr) {
      if (pr.status !== 'Berjalan' || u.selisihHari(hari, pr.tgl_selesai) !== 3) return;
      var belum = db().all('Penilaian').filter(function (x) { return x.id_periode === pr.id && x.status === 'Self Review'; }).map(function (x) { return x.id_karyawan; });
      if (belum.length) { CC.beriTahu(belum, null, null, { judul: 'Penilaian ' + pr.nama + ' berakhir 3 hari lagi', pesan: 'Segera isi self-review', tautan: '#/kinerja' }); n += belum.length; }
    });
    return n;
  };
})(CC);
