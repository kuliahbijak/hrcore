/* =====================================================================
 * HR-Core · Training & Kompetensi — kamus, matriks target, penilaian, gap,
 * rekomendasi, katalog, sesi (kuota dikunci), peserta, evaluasi, sertifikat, anggaran
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var A = CC.A, u = CC.u;
  var R = { SEMUA: ['SA', 'HR', 'MGR', 'KRY'], HR: ['SA', 'HR'], HRM: ['SA', 'HR', 'MGR'], SA: ['SA'] };
  function G(c, m, f) { return CC.galat(c, m, f); }
  function db() { return CC.env.db; }

  function kompAktif() { return db().all('Master_Kompetensi').filter(function (k) { return k.aktif !== 'TIDAK'; }); }
  function targetJabatan(jab) {
    var m = {}; db().all('Matriks_Target').forEach(function (t) { if (t.jabatan === jab) m[t.id_kompetensi] = u.n(t.level_target); }); return m;
  }
  /* Level aktual terakhir per kompetensi (Manager/Hasil Training; Self dipisah) */
  function aktualKaryawan(idK) {
    return CC.memo('Penilaian_Kompetensi|akt_' + idK, function () {
      var m = {}, self = {};
      db().all('Penilaian_Kompetensi').filter(function (p) { return p.id_karyawan === idK; }).sort(function (a, b) { return u.str(a.tgl_penilaian) < u.str(b.tgl_penilaian) ? -1 : 1; })
        .forEach(function (p) { if (p.sumber === 'Self') self[p.id_kompetensi] = u.n(p.level_aktual); else m[p.id_kompetensi] = u.n(p.level_aktual); });
      return { aktual: m, self: self };
    });
  }
  CC.kompetensiKaryawan = function (idK) {
    var k = CC.karyawan(idK) || {}, tgt = targetJabatan(k.jabatan), ak = aktualKaryawan(idK);
    return kompAktif().filter(function (c) { return tgt[c.id] || ak.aktual[c.id] || ak.self[c.id]; }).map(function (c) {
      var t = tgt[c.id] || 0, a = ak.aktual[c.id] || 0;
      return { id: c.id, kode: c.kode, nama: c.nama, kategori: c.kategori, target: t, aktual: a, self: ak.self[c.id] || 0, gap: t ? a - t : 0 };
    });
  };
  /* Skor kompetensi 1–5 untuk modul kinerja: rata-rata level aktual pada kompetensi target jabatan */
  CC.skorKompetensi = function (idK) {
    var l = CC.kompetensiKaryawan(idK).filter(function (x) { return x.aktual > 0; });
    if (!l.length) return 0;
    return u.bulat(u.jumlah(l, 'aktual') / l.length, 2);
  };
  function sesiTampil(s) {
    var t = db().get('Katalog_Training', s.id_training) || {};
    return Object.assign({}, s, { judul: t.judul, jenis: t.jenis, metode: t.metode, durasi: t.durasi, biaya: t.biaya, kompetensi: t.kompetensi, pemateri: t.pemateri });
  }
  function pesertaAktif(idSesi) { return db().all('Peserta_Training').filter(function (p) { return p.id_sesi === idSesi && ['Batal', 'Ditolak'].indexOf(p.status) < 0; }); }

  /* ---------- Data halaman ---------- */
  A['training.data'] = { roles: R.SEMUA, fn: function (ctx) {
    var me = ctx.me, hari = u.hariIni();
    var sesi = db().all('Sesi_Training').filter(function (s) { return s.status !== 'Batal'; }).map(sesiTampil).sort(function (a, b) { return u.str(a.tgl_mulai) < u.str(b.tgl_mulai) ? -1 : 1; });
    var peserta = CC.saring(me, db().all('Peserta_Training')).map(function (p) {
      var s = db().get('Sesi_Training', p.id_sesi) || {}, t = db().get('Katalog_Training', p.id_training || s.id_training) || {}, k = CC.karyawan(p.id_karyawan) || {};
      return Object.assign({}, p, { judul: t.judul, tgl_mulai: s.tgl_mulai, tgl_selesai: s.tgl_selesai, nama: k.nama, jabatan: k.jabatan, foto_url: k.foto_url, kompetensi: t.kompetensi,
        bisaSetujui: p.status === 'Diajukan' && (CC.isHR(me) || (me.peran === 'MGR' && k.id_atasan === me.id_karyawan)) });
    }).sort(function (a, b) { return u.str(a.tgl_mulai) < u.str(b.tgl_mulai) ? 1 : -1; });
    var sert = CC.saring(me, db().all('Sertifikat')).map(function (s) { var k = CC.karyawan(s.id_karyawan) || {}; return Object.assign({ nama: k.nama, sisaHari: s.tgl_kedaluwarsa ? u.selisihHari(hari, s.tgl_kedaluwarsa) : null }, s); });
    return { kompetensi: kompAktif(), katalog: db().all('Katalog_Training').filter(function (t) { return t.aktif !== 'TIDAK'; }), sesi: sesi, peserta: peserta, sertifikat: sert,
      matriks: CC.isHR(me) ? db().all('Matriks_Target') : [], anggaran: CC.isHR(me) ? anggaran(Number(hari.slice(0, 4))) : null };
  } };

  /* ---------- Analisis gap (heatmap + radar + rekomendasi) ---------- */
  A['training.gap'] = { roles: R.SEMUA, fn: function (ctx, p) {
    var me = ctx.me, ks = CC.saring(me, db().all('Karyawan'), 'id').filter(function (k) { return k.status_aktif !== 'Nonaktif'; });
    if (p.departemen) ks = ks.filter(function (k) { return k.departemen === p.departemen; });
    var komp = kompAktif(), kolom = komp.filter(function (c) { return !p.kategori || c.kategori === p.kategori; });
    var rows = ks.map(function (k) {
      var tgt = targetJabatan(k.jabatan), ak = aktualKaryawan(k.id).aktual, sel = {}, ada = false;
      kolom.forEach(function (c) { if (tgt[c.id] || ak[c.id]) { sel[c.id] = { t: tgt[c.id] || 0, a: ak[c.id] || 0 }; ada = true; } });
      return ada ? { id: k.id, nama: k.nama, jabatan: k.jabatan, departemen: k.departemen, foto_url: k.foto_url, sel: sel } : null;
    }).filter(Boolean).sort(function (a, b) { return a.nama.localeCompare(b.nama); });
    var gapPer = {}; rows.forEach(function (r) { Object.keys(r.sel).forEach(function (c) { var s = r.sel[c]; if (s.t && s.a < s.t) gapPer[c] = (gapPer[c] || 0) + 1; }); });
    var idPilih = p.id_karyawan || (me.id_karyawan && rows.some(function (r) { return r.id === me.id_karyawan; }) ? me.id_karyawan : rows[0] && rows[0].id);
    var profil = idPilih && CC.boleh(me, idPilih) ? CC.kompetensiKaryawan(idPilih) : [];
    var hari = u.hariIni();
    var gapProfil = profil.filter(function (x) { return x.target && x.aktual < x.target; }).map(function (x) { return x.id; });
    var dasarRek = gapProfil.length ? gapProfil : Object.keys(gapPer);
    var rekomendasi = db().all('Katalog_Training').filter(function (t) { return t.aktif !== 'TIDAK' && u.str(t.kompetensi).split(',').some(function (c) { return dasarRek.indexOf(c.trim()) > -1; }); })
      .map(function (t) {
        var s = db().all('Sesi_Training').filter(function (x) { return x.id_training === t.id && x.status === 'Dibuka' && u.str(x.tgl_mulai) >= hari; }).sort(function (a, b) { return a.tgl_mulai < b.tgl_mulai ? -1 : 1; })[0];
        return { training: t, sesi: s ? Object.assign({}, s, { terisi: pesertaAktif(s.id).length }) : null, kompetensi: u.str(t.kompetensi).split(',').map(function (c) { var m = komp.filter(function (x) { return x.id === c.trim(); })[0]; return m ? m.nama : ''; }).filter(Boolean) };
      }).slice(0, 8);
    return { kolom: kolom.map(function (c) { return u.pilih(c, ['id', 'kode', 'nama', 'kategori']); }), rows: rows, gapPer: gapPer, idPilih: idPilih, profil: profil, rekomendasi: rekomendasi };
  } };

  /* ---------- Kamus & matriks (HR) ---------- */
  A['kompetensi.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { kode: 'Kode', nama: 'Nama', kategori: 'Kategori' });
    if (['Inti', 'Teknis', 'Perilaku'].indexOf(p.kategori) < 0) throw G('VALIDATION', 'Kategori: Inti, Teknis, atau Perilaku.');
    var o = { kode: u.bersih(p.kode, 20).toUpperCase(), nama: u.bersih(p.nama, 80), kategori: p.kategori, deskripsi: u.bersih(p.deskripsi, 500), aktif: p.aktif === 'TIDAK' ? 'TIDAK' : 'YA' };
    for (var i = 1; i <= 5; i++) o['level_' + i] = u.bersih(p['level_' + i], 300);
    if (db().all('Master_Kompetensi').some(function (k) { return k.kode === o.kode && k.id !== p.id; })) throw G('VALIDATION', 'Kode kompetensi sudah ada.');
    var r = p.id ? CC.ubah('Master_Kompetensi', p.id, o, ctx.me) : CC.baru('Master_Kompetensi', o, ctx.me);
    ctx.pesan = 'Kompetensi disimpan.'; return r;
  } };
  A['matriks.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { jabatan: 'Jabatan' });
    db().all('Matriks_Target').filter(function (t) { return t.jabatan === p.jabatan; }).forEach(function (t) { CC.hapus('Matriks_Target', t.id); });
    (p.target || []).forEach(function (t) { var lv = Math.max(0, Math.min(5, u.int(t.level_target))); if (lv) CC.baru('Matriks_Target', { jabatan: p.jabatan, id_kompetensi: t.id_kompetensi, level_target: lv }, ctx.me); });
    ctx.audit('MATRIKS_SIMPAN', 'Training', p.jabatan, null, p.target); ctx.pesan = 'Matriks target ' + p.jabatan + ' disimpan.'; return true;
  } };
  /* Penilaian kompetensi: Manager untuk tim, karyawan self-assessment */
  A['kompetensi.nilai'] = { roles: R.SEMUA, tulis: true, fn: function (ctx, p) {
    var me = ctx.me, idK = p.id_karyawan || me.id_karyawan, self = idK === me.id_karyawan && !CC.isHR(me);
    if (!self) { CC.wajibBoleh(me, idK); if (me.peran === 'KRY') throw G('FORBIDDEN', 'Hanya atasan/HR yang dapat menilai karyawan lain.'); }
    var n = 0;
    (p.nilai || []).forEach(function (x) {
      var lv = u.int(x.level); if (lv < 1 || lv > 5) return;
      CC.baru('Penilaian_Kompetensi', { id_karyawan: idK, id_kompetensi: x.id_kompetensi, level_aktual: lv, id_penilai: me.id, tgl_penilaian: u.waktu().lokal, sumber: self ? 'Self' : 'Manager', catatan: u.bersih(x.catatan, 300) }, me); n++;
    });
    if (!n) throw G('VALIDATION', 'Isi minimal satu level 1–5.');
    ctx.pesan = n + ' penilaian kompetensi tersimpan.'; return true;
  } };

  /* ---------- Katalog & sesi ---------- */
  A['katalog.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { judul: 'Judul training', jenis: 'Jenis' });
    var o = { judul: u.bersih(p.judul, 120), kompetensi: [].concat(p.kompetensi || []).join(','), jenis: p.jenis === 'Eksternal' ? 'Eksternal' : 'Internal', metode: u.bersih(p.metode || 'Tatap Muka', 30),
      durasi: u.bersih(p.durasi, 30), pemateri: u.bersih(p.pemateri, 100), lokasi: u.bersih(p.lokasi, 150), biaya: u.n(p.biaya), kuota_default: u.int(p.kuota_default) || 20,
      deskripsi: u.bersih(p.deskripsi, 1500), aktif: p.aktif === 'TIDAK' ? 'TIDAK' : 'YA' };
    var r = p.id ? CC.ubah('Katalog_Training', p.id, o, ctx.me) : CC.baru('Katalog_Training', o, ctx.me);
    ctx.pesan = 'Training ' + r.judul + ' disimpan.'; return r;
  } };
  A['sesi.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { id_training: 'Training', tgl_mulai: 'Tanggal mulai' }); u.cekTgl(p, 'tgl_mulai');
    var t = CC.wajibAda('Katalog_Training', p.id_training, 'Training');
    var selesai = u.validTgl(p.tgl_selesai) ? p.tgl_selesai : p.tgl_mulai;
    if (selesai < p.tgl_mulai) throw G('VALIDATION', 'Tanggal selesai sebelum tanggal mulai.');
    var kuota = u.int(p.kuota) || u.int(t.kuota_default) || 20;
    if (p.id && pesertaAktif(p.id).length > kuota) throw G('VALIDATION', 'Kuota lebih kecil dari peserta terdaftar.');
    var o = { id_training: t.id, nama_sesi: u.bersih(p.nama_sesi || t.judul, 120), tgl_mulai: p.tgl_mulai, tgl_selesai: selesai, jam: u.bersih(p.jam, 30), lokasi: u.bersih(p.lokasi || t.lokasi, 150),
      kuota: kuota, status: ['Dibuka', 'Ditutup', 'Selesai', 'Batal'].indexOf(p.status) > -1 ? p.status : 'Dibuka' };
    var r = p.id ? CC.ubah('Sesi_Training', p.id, o, ctx.me) : CC.baru('Sesi_Training', Object.assign(o, { terisi: 0 }), ctx.me);
    ctx.pesan = 'Sesi disimpan.'; return r;
  } };

  /* ---------- Pendaftaran & penugasan (kuota dijaga di dalam kunci) ---------- */
  A['training.daftar'] = { roles: R.SEMUA, tulis: true, fn: function (ctx, p) {
    var me = ctx.me, s = CC.wajibAda('Sesi_Training', p.id_sesi, 'Sesi'), t = db().get('Katalog_Training', s.id_training) || {};
    if (s.status !== 'Dibuka') throw G('VALIDATION', 'Sesi tidak menerima peserta (status ' + s.status + ').');
    var ids = [].concat(p.id_karyawan || me.id_karyawan || []).filter(Boolean);
    if (!ids.length) throw G('VALIDATION', 'Pilih karyawan.');
    var tugaskan = ids.some(function (id) { return id !== me.id_karyawan; }) || CC.isHR(me);
    ids.forEach(function (id) { if (id !== me.id_karyawan) { CC.wajibBoleh(me, id); if (me.peran === 'KRY') throw G('FORBIDDEN', 'Karyawan hanya dapat mendaftarkan diri sendiri.'); } });
    var aktif = pesertaAktif(s.id), sudah = {}; aktif.forEach(function (x) { sudah[x.id_karyawan] = 1; });
    ids = ids.filter(function (id) { return !sudah[id]; });
    if (!ids.length) throw G('VALIDATION', 'Karyawan sudah terdaftar pada sesi ini.');
    if (aktif.length + ids.length > u.int(s.kuota)) throw G('VALIDATION', 'Kuota penuh (' + aktif.length + '/' + s.kuota + ').');
    var w = u.waktu().lokal;
    ids.forEach(function (id) {
      var k = CC.karyawan(id) || {}, diri = id === me.id_karyawan && !CC.isHR(me);
      var butuhAtasan = diri && k.id_atasan && CC.akunPerKaryawan()[k.id_atasan];
      var r = CC.baru('Peserta_Training', { id_sesi: s.id, id_training: s.id_training, id_karyawan: id, status: butuhAtasan ? 'Diajukan' : 'Disetujui', sumber: diri ? 'Mandiri' : 'Ditugaskan',
        id_pengaju: me.id, id_approver: butuhAtasan ? '' : me.id, tgl_approve: butuhAtasan ? '' : w }, me);
      if (butuhAtasan) CC.beriTahu([k.id_atasan], null, null, { judul: 'Pendaftaran training: ' + k.nama, pesan: t.judul + ' — perlu persetujuan', tautan: '#/training?tab=jadwal' });
      else CC.beriTahu([id], 'TRAINING_DITUGASKAN', { training: t.judul, jadwal: u.tglIndo(s.tgl_mulai) + (s.jam ? ' ' + s.jam : ''), status: 'Terdaftar' },
        { judul: 'Terdaftar training ' + t.judul, pesan: u.tglIndo(s.tgl_mulai), tautan: '#/training?tab=jadwal', ref: r.id });
    });
    CC.ubah('Sesi_Training', s.id, { terisi: aktif.length + ids.length }, me);
    ctx.pesan = tugaskan ? ids.length + ' peserta terdaftar.' : 'Pendaftaran dikirim. Menunggu persetujuan atasan.';
    return { terisi: aktif.length + ids.length, kuota: u.int(s.kuota) };
  } };
  A['training.setujui'] = { roles: R.HRM, tulis: true, fn: function (ctx, p) {
    var x = CC.wajibAda('Peserta_Training', p.id, 'Pendaftaran'), k = CC.karyawan(x.id_karyawan) || {};
    if (x.status !== 'Diajukan') throw G('VALIDATION', 'Pendaftaran sudah diproses.');
    if (!CC.isHR(ctx.me) && k.id_atasan !== ctx.me.id_karyawan) throw G('FORBIDDEN', 'Hanya atasan langsung/HR.');
    var t = db().get('Katalog_Training', x.id_training) || {}, s = db().get('Sesi_Training', x.id_sesi) || {};
    CC.ubah('Peserta_Training', x.id, { status: p.setuju ? 'Disetujui' : 'Ditolak', id_approver: ctx.me.id, tgl_approve: u.waktu().lokal }, ctx.me);
    if (!p.setuju) CC.ubah('Sesi_Training', s.id, { terisi: pesertaAktif(s.id).length }, ctx.me);
    CC.beriTahu([x.id_karyawan], p.setuju ? 'TRAINING_DITUGASKAN' : null, { training: t.judul, jadwal: u.tglIndo(s.tgl_mulai), status: 'Disetujui' },
      { judul: 'Pendaftaran ' + t.judul + (p.setuju ? ' disetujui' : ' ditolak'), pesan: u.str(p.catatan), tautan: '#/training?tab=jadwal' });
    ctx.pesan = 'Pendaftaran ' + (p.setuju ? 'disetujui.' : 'ditolak.'); return true;
  } };
  A['training.batal'] = { roles: R.SEMUA, tulis: true, fn: function (ctx, p) {
    var x = CC.wajibAda('Peserta_Training', p.id, 'Pendaftaran');
    if (x.id_karyawan !== ctx.me.id_karyawan) { CC.wajibBoleh(ctx.me, x.id_karyawan); if (ctx.me.peran === 'KRY') throw G('FORBIDDEN', 'Tidak diizinkan.'); }
    if (['Selesai', 'Hadir'].indexOf(x.status) > -1) throw G('VALIDATION', 'Peserta sudah mengikuti training.');
    CC.ubah('Peserta_Training', x.id, { status: 'Batal' }, ctx.me);
    CC.ubah('Sesi_Training', x.id_sesi, { terisi: pesertaAktif(x.id_sesi).length }, ctx.me);
    ctx.pesan = 'Pendaftaran dibatalkan.'; return true;
  } };
  /* Kehadiran, pre/post-test, kelulusan, usulan level */
  A['training.hasil'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var x = CC.wajibAda('Peserta_Training', p.id, 'Peserta');
    var lulus = p.lulus === true || p.lulus === 'YA';
    var o = { hadir: p.hadir === false || p.hadir === 'TIDAK' ? 'TIDAK' : 'YA', pre_test: p.pre_test === '' ? '' : u.n(p.pre_test), post_test: p.post_test === '' ? '' : u.n(p.post_test),
      lulus: lulus ? 'YA' : 'TIDAK', status: p.hadir === false || p.hadir === 'TIDAK' ? 'Tidak Hadir' : 'Selesai', level_diusulkan: u.int(p.level_diusulkan) || '', status_level: u.int(p.level_diusulkan) ? 'Menunggu' : '' };
    CC.ubah('Peserta_Training', x.id, o, ctx.me);
    ctx.pesan = 'Hasil training disimpan.'; return true;
  } };
  /* Evaluasi penerapan pasca-training oleh atasan + persetujuan pembaruan level (FR-TRN-08/09) */
  A['training.evaluasi'] = { roles: R.HRM, tulis: true, fn: function (ctx, p) {
    var x = CC.wajibAda('Peserta_Training', p.id, 'Peserta'); CC.wajibBoleh(ctx.me, x.id_karyawan);
    if (x.id_karyawan === ctx.me.id_karyawan && !CC.isHR(ctx.me)) throw G('FORBIDDEN', 'Evaluasi dilakukan atasan.');
    var patch = { evaluasi_penerapan: u.bersih(p.evaluasi_penerapan, 1000), skor_penerapan: Math.max(0, Math.min(5, u.n(p.skor_penerapan))), id_evaluator: ctx.me.id, tgl_evaluasi: u.waktu().lokal };
    if (p.setujuiLevel && x.level_diusulkan && x.status_level === 'Menunggu' && x.lulus === 'YA') {
      var t = db().get('Katalog_Training', x.id_training) || {}, komps = u.str(p.id_kompetensi || t.kompetensi).split(',').map(function (c) { return c.trim(); }).filter(Boolean);
      komps.forEach(function (c) { CC.baru('Penilaian_Kompetensi', { id_karyawan: x.id_karyawan, id_kompetensi: c, level_aktual: u.int(x.level_diusulkan), id_penilai: ctx.me.id, tgl_penilaian: u.waktu().lokal, sumber: 'Hasil Training', catatan: 'Hasil ' + (t.judul || 'training') }, ctx.me); });
      patch.status_level = 'Disetujui';
    }
    CC.ubah('Peserta_Training', x.id, patch, ctx.me);
    ctx.pesan = 'Evaluasi disimpan' + (patch.status_level === 'Disetujui' ? ' dan level kompetensi diperbarui.' : '.'); return true;
  } };

  /* ---------- Sertifikat ---------- */
  A['sertifikat.simpan'] = { roles: R.SEMUA, tulis: true, fn: function (ctx, p) {
    var idK = p.id_karyawan || ctx.me.id_karyawan; CC.wajibBoleh(ctx.me, idK);
    u.wajib(p, { nama_sertifikat: 'Nama sertifikat', file_id: 'Berkas sertifikat', tgl_terbit: 'Tanggal terbit' }); u.cekTgl(p, 'tgl_terbit'); u.cekTgl(p, 'tgl_kedaluwarsa');
    var r = CC.baru('Sertifikat', { id_karyawan: idK, id_training: u.bersih(p.id_training, 40), nama_sertifikat: u.bersih(p.nama_sertifikat, 150), penerbit: u.bersih(p.penerbit, 100),
      file_id: u.bersih(p.file_id, 80), tgl_terbit: p.tgl_terbit, tgl_kedaluwarsa: u.validTgl(p.tgl_kedaluwarsa) ? p.tgl_kedaluwarsa : '', status_verifikasi: CC.isHR(ctx.me) ? 'Terverifikasi' : 'Menunggu',
      id_verifikator: CC.isHR(ctx.me) ? ctx.me.id : '', tgl_verifikasi: CC.isHR(ctx.me) ? u.waktu().lokal : '' }, ctx.me);
    if (!CC.isHR(ctx.me)) CC.beriTahuHR(null, null, { judul: 'Sertifikat baru perlu verifikasi', pesan: CC.nama(idK) + ' · ' + r.nama_sertifikat, tautan: '#/training?tab=sertifikat' });
    ctx.pesan = 'Sertifikat diunggah' + (CC.isHR(ctx.me) ? '.' : ', menunggu verifikasi HR.'); return r;
  } };
  A['sertifikat.verifikasi'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var s = CC.wajibAda('Sertifikat', p.id, 'Sertifikat');
    CC.ubah('Sertifikat', s.id, { status_verifikasi: p.setuju ? 'Terverifikasi' : 'Ditolak', id_verifikator: ctx.me.id, tgl_verifikasi: u.waktu().lokal }, ctx.me);
    CC.beriTahu([s.id_karyawan], null, null, { judul: 'Sertifikat ' + (p.setuju ? 'terverifikasi' : 'ditolak'), pesan: s.nama_sertifikat + (p.catatan ? ' · ' + p.catatan : ''), tautan: '#/training?tab=sertifikat' });
    ctx.pesan = 'Sertifikat ' + (p.setuju ? 'diverifikasi.' : 'ditolak.'); return true;
  } };

  /* ---------- Anggaran vs realisasi (FR-TRN-11) ---------- */
  function anggaran(th) {
    var ang = u.jumlah(db().all('Anggaran_Training').filter(function (a) { return Number(a.tahun) === th; }), 'nominal');
    var real = 0, perTraining = {};
    db().all('Peserta_Training').forEach(function (p) {
      if (['Disetujui', 'Hadir', 'Selesai'].indexOf(p.status) < 0) return;
      var s = db().get('Sesi_Training', p.id_sesi) || {}; if (u.str(s.tgl_mulai).slice(0, 4) !== String(th)) return;
      var t = db().get('Katalog_Training', p.id_training || s.id_training) || {}; real += u.n(t.biaya); perTraining[t.judul] = (perTraining[t.judul] || 0) + u.n(t.biaya);
    });
    return { tahun: th, anggaran: ang, realisasi: real, sisa: ang - real, persen: ang ? Math.round(real / ang * 100) : 0, perTraining: perTraining };
  }
  CC.anggaranTraining = anggaran;
  A['anggaran.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { tahun: 'Tahun', nominal: 'Nominal' });
    var ada = db().all('Anggaran_Training').filter(function (a) { return Number(a.tahun) === u.int(p.tahun); })[0];
    var o = { tahun: u.int(p.tahun), nominal: u.n(p.nominal), keterangan: u.bersih(p.keterangan, 200) };
    if (ada) CC.ubah('Anggaran_Training', ada.id, o, ctx.me); else CC.baru('Anggaran_Training', o, ctx.me);
    ctx.audit('ANGGARAN_TRAINING', 'Training', String(o.tahun), ada ? { nominal: ada.nominal } : null, o);
    ctx.pesan = 'Anggaran ' + o.tahun + ' disimpan.'; return anggaran(o.tahun);
  } };

  /* ---------- Pengingat sertifikat kedaluwarsa (pemicu harian) ---------- */
  CC.ingatSertifikat = function () {
    var hari = u.hariIni(), batas = u.int(CC.set('SERTIFIKAT_PENGINGAT_HARI', '30')), n = 0;
    db().all('Sertifikat').forEach(function (s) {
      if (!s.tgl_kedaluwarsa || s.status_verifikasi === 'Ditolak') return;
      var sisa = u.selisihHari(hari, s.tgl_kedaluwarsa);
      if (sisa === batas || sisa === 7) { CC.beriTahu([s.id_karyawan], 'SERTIFIKAT_KEDALUWARSA', { sertifikat: s.nama_sertifikat, tanggal: u.tglIndo(s.tgl_kedaluwarsa) }, { judul: 'Sertifikat segera kedaluwarsa', pesan: s.nama_sertifikat + ' · ' + sisa + ' hari lagi', tautan: '#/training?tab=sertifikat' }); n++; }
    });
    return n;
  };
})(CC);
