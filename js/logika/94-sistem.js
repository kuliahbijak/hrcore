/* =====================================================================
 * HR-Core · Pengaturan sistem, audit log, info sistem
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var A = CC.A, u = CC.u, K = CC.K;
  var R = { SEMUA: ['SA', 'HR', 'MGR', 'KRY'], HR: ['SA', 'HR'], HRM: ['SA', 'HR', 'MGR'], SA: ['SA'] };
  function G(c, m, f) { return CC.galat(c, m, f); }
  function db() { return CC.env.db; }
  var DIKELOLA_LAIN = ['NOTIF_MATRIKS'];                 // diatur lewat menu WhatsApp & Notifikasi

  A['pengaturan.list'] = { roles: R.HR, fn: function () {
    return K.PENGATURAN.filter(function (x) { return DIKELOLA_LAIN.indexOf(x[0]) < 0; }).map(function (x) { return { kunci: x[0], nilai: CC.set(x[0]), bawaan: x[1], keterangan: x[2] }; });
  } };
  A['pengaturan.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var data = p.nilai || {}, ubah = {}, sebelum = {};
    Object.keys(data).forEach(function (k) {
      var def = K.PENGATURAN.filter(function (x) { return x[0] === k; })[0];
      if (!def || DIKELOLA_LAIN.indexOf(k) > -1) throw G('VALIDATION', 'Pengaturan ' + k + ' tidak dapat diubah di sini.');
      var v = u.str(data[k]).trim();
      if (k === 'TEMPLAT_SLIP') v = u.str(data[k]).slice(0, 48000);
      else v = u.bersih(v, 500);
      if (/^(ZONA_OFFSET|CUTI_|LEMBUR_|ESKALASI_|PAYROLL_|PELAMAR_|PORTAL_MAKS|SESI_JAM|WA_BATCH|CRM_SYNC|BAYAR_KEDALUWARSA|SERTIFIKAT_)/.test(k) && v !== '' && !isFinite(Number(v))) throw G('VALIDATION', def[2] + ': harus angka.');
      if (k === 'ZONA_OFFSET' && [7, 8, 9].indexOf(Number(v)) < 0) throw G('VALIDATION', 'Zona waktu: 7 (WIB), 8 (WITA), atau 9 (WIT).');
      if (k === 'MIDTRANS_MODE' && ['sandbox', 'production'].indexOf(v) < 0) throw G('VALIDATION', 'Mode Midtrans: sandbox atau production.');
      if (CC.set(k) !== v) { sebelum[k] = CC.set(k); ubah[k] = v; }
    });
    Object.keys(ubah).forEach(function (k) { CC.setSimpan(k, ubah[k]); });
    if (ubah.ZONA_OFFSET) CC.setSimpan('ZONA_LABEL', { 7: 'WIB', 8: 'WITA', 9: 'WIT' }[ubah.ZONA_OFFSET]);
    if (Object.keys(ubah).length) ctx.audit('PENGATURAN_UBAH', 'Pengaturan', Object.keys(ubah).join(','), sebelum, ubah);
    ctx.pesan = Object.keys(ubah).length ? Object.keys(ubah).length + ' pengaturan disimpan.' : 'Tidak ada perubahan.';
    return { diubah: Object.keys(ubah) };
  } };
  A['slip.templat'] = { roles: R.HR, fn: function () { return { aktif: CC.set('TEMPLAT_SLIP', '') || CC.TEMPLAT_SLIP_BAWAAN, bawaan: CC.TEMPLAT_SLIP_BAWAAN, kustom: !!CC.set('TEMPLAT_SLIP', '') }; } };

  /* Audit log (FR-SET-04): n baris terakhir, disaring */
  A['audit.list'] = { roles: R.HR, fn: function (ctx, p) {
    var rows = db().tail('Audit_Log', Math.min(3000, u.int(p.batas) || 1000));
    if (p.modul) rows = rows.filter(function (r) { return r.modul === p.modul; });
    if (p.pengguna) { var q = u.str(p.pengguna).toLowerCase(); rows = rows.filter(function (r) { return u.str(r.nama).toLowerCase().indexOf(q) > -1; }); }
    if (u.validTgl(p.dari)) rows = rows.filter(function (r) { return u.str(r.waktu).slice(0, 10) >= p.dari; });
    if (u.validTgl(p.sampai)) rows = rows.filter(function (r) { return u.str(r.waktu).slice(0, 10) <= p.sampai; });
    var modul = {}; rows.forEach(function (r) { modul[r.modul] = 1; });
    return { rows: rows.slice(0, 500), modul: Object.keys(modul).sort() };
  } };

  A['sistem.info'] = { roles: R.SA, fn: function () {
    var dbs = {}; Object.keys(K.DBS).forEach(function (k) { var id = CC.env.prop('SS_' + k); dbs[K.DBS[k]] = id ? 'https://docs.google.com/spreadsheets/d/' + id + '/edit' : ''; });
    var root = CC.env.prop('DRIVE_ROOT_FOLDER_ID');
    return { mode: CC.env.mode, database: dbs, folder: root ? 'https://drive.google.com/drive/folders/' + root : '',
      jumlah: { karyawan: db().all('Karyawan').length, akun: db().all('Akun_Pengguna').length, pengajuan: db().all('Pengajuan').length, pelamar: db().all('Pelamar').length },
      antrean: { job: db().all('Antrean_Job').filter(function (j) { return j.status === 'Antri'; }).length }, versiData: CC.K.VERSI_SKEMA || '1' };
  } };
  /* Setelah HR mengedit data langsung di Google Sheets: paksa baca ulang */
  A['sistem.segarkan'] = { roles: R.HR, tulis: 'manual', fn: function (ctx) {
    CC.env.cacheDel('vers');
    ctx.kunci(function () { ctx.audit('CACHE_DISEGARKAN', 'Pengaturan', ''); });
    ctx.pesan = 'Cache dibersihkan. Data dibaca ulang dari Google Sheets.'; return true;
  } };
})(CC);
