/* =====================================================================
 * HR-Core · Absensi & Jadwal (GPS radius, selfie opsional, shift, koreksi HR)
 * Tab absensi dipartisi per bulan: Absensi_YYYYMM
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var A = CC.A, u = CC.u;
  var R = { SEMUA: ['SA', 'HR', 'MGR', 'KRY'], HR: ['SA', 'HR'], HRM: ['SA', 'HR', 'MGR'], SA: ['SA'] };
  function G(c, m, f) { return CC.galat(c, m, f); }
  function db() { return CC.env.db; }

  /* ---------- Bantu ---------- */
  CC.absenBulan = function (ym) { return CC.memo(CC.tabAbsen(ym + '-01') + '|rows', function () { return db().all(CC.tabAbsen(ym + '-01')); }); };
  CC.absenPeta = function (ym) { return CC.memo(CC.tabAbsen(ym + '-01') + '|peta', function () { var m = {}; CC.absenBulan(ym).forEach(function (r) { m[r.id_karyawan + '|' + r.tanggal] = r; }); return m; }); };
  /* Pengajuan disetujui (selain lembur) per karyawan */
  CC.cutiDisetujui = function () {
    return CC.memo('Pengajuan|disetujui', function () {
      var m = {}; db().all('Pengajuan').forEach(function (p) { if (p.status === 'Disetujui' && p.kategori !== 'Lembur') (m[p.id_karyawan] = m[p.id_karyawan] || []).push(p); }); return m;
    });
  };
  CC.lemburDisetujui = function (idK, tgl) { return db().all('Pengajuan').some(function (p) { return p.id_karyawan === idK && p.kategori === 'Lembur' && p.status === 'Disetujui' && p.tgl_mulai === tgl; }); };
  CC.cutiPada = function (idK, tgl) { var l = CC.cutiDisetujui()[idK] || []; for (var i = 0; i < l.length; i++) if (l[i].tgl_mulai <= tgl && l[i].tgl_selesai >= tgl) return l[i]; return null; };
  /* Status satu hari: Hadir|Terlambat|Alpa|Cuti|Izin|Sakit|Libur|Belum|- */
  CC.statusHarian = function (k, tgl, hariIni) {
    if (!k || (k.tgl_masuk && tgl < k.tgl_masuk) || (k.tgl_keluar && tgl > k.tgl_keluar)) return { s: '-' };
    var r = CC.absenPeta(tgl.slice(0, 7))[k.id + '|' + tgl];
    if (r && r.status && r.status !== 'Alpa') return { s: r.status, r: r };
    var c = CC.cutiPada(k.id, tgl);
    if (c) return { s: c.kategori === 'Sakit' ? 'Sakit' : c.kategori === 'Izin' ? 'Izin' : 'Cuti', c: c };
    if (r) return { s: r.status, r: r };
    var sh = CC.shiftKaryawan(k.id, tgl);
    if (!CC.hariKerja(tgl, sh)) return { s: 'Libur', libur: CC.libur()[tgl] };
    hariIni = hariIni || u.hariIni();
    return { s: tgl >= hariIni ? 'Belum' : 'Alpa' };
  };
  var KODE = { Hadir: 'H', Terlambat: 'T', Alpa: 'A', Cuti: 'C', Izin: 'I', Sakit: 'S', Libur: 'L', Belum: '.', '-': '-' };
  CC.kodeStatus = KODE;
  function lokasiAktif() { return db().all('Lokasi_Kantor').filter(function (l) { return u.ya(l.aktif); }); }
  function wajibGps(k) { return CC.set('ABSEN_GPS_WAJIB') === 'YA' && u.str(k.wajib_lokasi).toUpperCase() !== 'TIDAK'; }
  function wajibSelfie(k) { return CC.set('ABSEN_SELFIE') === 'YA' || u.ya(k.wajib_selfie); }
  function terdekat(k, lat, lng) {
    var lok = lokasiAktif(); if (k.id_lokasi) { var x = lok.filter(function (l) { return l.id === k.id_lokasi; }); if (x.length) lok = x; }
    var best = null;
    lok.forEach(function (l) { var d = u.jarak(u.n(lat), u.n(lng), u.n(l.lat), u.n(l.lng)); if (!best || d < best.jarak) best = { lokasi: l, jarak: d, radius: u.n(l.radius_meter) || 100 }; });
    return best;
  }

  /* ---------- Layar absensi karyawan ---------- */
  A['absensi.saya'] = { roles: R.SEMUA, fn: function (ctx, p) {
    var k = CC.wajibKaryawan(ctx.me), w = u.waktu(), ym = /^\d{4}-\d{2}$/.test(p.bulan || '') ? p.bulan : w.tgl.slice(0, 7);
    var th = Number(ym.slice(0, 4)), bl = Number(ym.slice(5, 7)), n = u.hariBulan(th, bl), hari = [], jml = {};
    for (var d = 1; d <= n; d++) {
      var tgl = ym + '-' + ('0' + d).slice(-2), st = CC.statusHarian(k, tgl, w.tgl);
      hari.push({ tgl: tgl, s: st.s, masuk: st.r ? st.r.jam_masuk : '', pulang: st.r ? st.r.jam_pulang : '', telat: st.r ? u.n(st.r.menit_terlambat) : 0, ket: st.libur ? st.libur.keterangan : st.c ? st.c.jenis : '' });
      jml[st.s] = (jml[st.s] || 0) + 1;
    }
    var hariIni = CC.absenPeta(w.tgl.slice(0, 7))[k.id + '|' + w.tgl] || null;
    var sh = CC.shiftKaryawan(k.id, w.tgl);
    return { serverTs: w.ts, tgl: w.tgl, zona: CC.set('ZONA_LABEL', 'WIB'), offset: u.offset(), hariIni: hariIni,
      shift: u.pilih(sh, ['id', 'nama', 'jam_masuk', 'jam_pulang', 'toleransi_menit']), hariKerja: CC.hariKerja(w.tgl, sh) || CC.lemburDisetujui(k.id, w.tgl),
      cuti: CC.cutiPada(k.id, w.tgl), libur: CC.libur()[w.tgl] || null,
      lokasi: lokasiAktif().map(function (l) { return u.pilih(l, ['id', 'nama', 'lat', 'lng', 'radius_meter']); }),
      gpsWajib: wajibGps(k), selfieWajib: wajibSelfie(k), bulan: ym, hari: hari, jumlah: jml };
  } };

  /* ---------- Clock-in / Clock-out (jam server, bukan jam perangkat) ---------- */
  A['absensi.clock'] = { roles: R.SEMUA, tulis: true, fn: function (ctx, p) {
    var k = CC.wajibKaryawan(ctx.me), w = u.waktu(), tgl = w.tgl, tab = CC.tabAbsen(tgl);
    if (k.status_aktif === 'Nonaktif') throw G('FORBIDDEN', 'Akun karyawan nonaktif.');
    var tipe = p.tipe === 'pulang' ? 'pulang' : 'masuk';
    var sh = CC.shiftKaryawan(k.id, tgl), lembur = CC.lemburDisetujui(k.id, tgl);
    if (!CC.hariKerja(tgl, sh) && !lembur) throw G('VALIDATION', CC.libur()[tgl] ? 'Hari ini libur (' + CC.libur()[tgl].keterangan + '). Absen hanya bila ada lembur disetujui.' : 'Hari ini bukan hari kerja Anda. Absen hanya bila ada lembur disetujui.');
    var cuti = CC.cutiPada(k.id, tgl);
    if (cuti && !lembur) throw G('VALIDATION', 'Anda tercatat ' + cuti.jenis + ' hari ini.');
    var gps = null;
    if (wajibGps(k)) {
      if (p.lat === undefined || p.lat === null || p.lat === '') throw G('VALIDATION', 'Lokasi GPS diperlukan. Izinkan akses lokasi di browser lalu coba lagi.', { gps: 'Lokasi belum didapat.' });
      gps = terdekat(k, p.lat, p.lng);
      if (!gps) throw G('VALIDATION', 'Lokasi kantor belum diatur HR.');
      if (gps.jarak > gps.radius + Math.min(u.n(p.akurasi), 50)) throw G('VALIDATION', 'Anda berada ' + gps.jarak + ' m dari ' + gps.lokasi.nama + ' (batas ' + gps.radius + ' m). Absen hanya bisa di area kantor.', { gps: gps.jarak + ' m' });
    } else if (p.lat) gps = terdekat(k, p.lat, p.lng);
    if (tipe === 'masuk' && wajibSelfie(k) && !p.foto_id) throw G('VALIDATION', 'Foto selfie wajib untuk absen masuk.', { foto: 'Ambil foto selfie.' });
    var ada = db().all(tab).filter(function (r) { return r.id_karyawan === k.id && r.tanggal === tgl; })[0];
    if (tipe === 'masuk') {
      if (ada && ada.jam_masuk) throw G('VALIDATION', 'Anda sudah absen masuk pukul ' + ada.jam_masuk + '.');
      var telat = Math.max(0, Math.floor(u.menit(w.jam) - u.menit(sh.jam_masuk) - u.n(sh.toleransi_menit)));
      if (!CC.hariKerja(tgl, sh)) telat = 0;
      var rec = { tanggal: tgl, id_karyawan: k.id, jam_masuk: w.jam, status: telat > 0 ? 'Terlambat' : 'Hadir', id_shift: sh.id || '',
        lat_masuk: gps ? u.bulat(p.lat, 6) : '', lng_masuk: gps ? u.bulat(p.lng, 6) : '', jarak_masuk: gps ? gps.jarak : '', foto_masuk_id: u.bersih(p.foto_id, 80),
        menit_terlambat: telat, sumber: 'Mobile' };
      var r = ada ? CC.ubah(tab, ada.id, rec, ctx.me) : CC.baru(tab, rec, ctx.me);
      ctx.pesan = telat > 0 ? 'Absen masuk tercatat pukul ' + w.hm + ' — terlambat ' + telat + ' menit.' : 'Absen masuk tercatat pukul ' + w.hm + '. Selamat bekerja!';
      return r;
    }
    if (!ada || !ada.jam_masuk) throw G('VALIDATION', 'Anda belum absen masuk hari ini.');
    if (ada.jam_pulang) throw G('VALIDATION', 'Anda sudah absen pulang pukul ' + ada.jam_pulang + '.');
    var cepat = Math.max(0, Math.floor(u.menit(sh.jam_pulang) - u.menit(w.jam)));
    var r2 = CC.ubah(tab, ada.id, { jam_pulang: w.jam, lat_pulang: gps ? u.bulat(p.lat, 6) : '', lng_pulang: gps ? u.bulat(p.lng, 6) : '', jarak_pulang: gps ? gps.jarak : '',
      foto_pulang_id: u.bersih(p.foto_id, 80), menit_pulang_cepat: CC.hariKerja(tgl, sh) ? cepat : 0 }, ctx.me);
    ctx.pesan = 'Absen pulang tercatat pukul ' + w.hm + '. Terima kasih!';
    return r2;
  } };

  /* ---------- Rekap bulanan (HR: semua, Manager: tim) ---------- */
  A['absensi.rekap'] = { roles: R.HRM, fn: function (ctx, p) {
    var w = u.waktu(), ym = /^\d{4}-\d{2}$/.test(p.bulan || '') ? p.bulan : w.tgl.slice(0, 7);
    var th = Number(ym.slice(0, 4)), bl = Number(ym.slice(5, 7)), n = u.hariBulan(th, bl), awal = ym + '-01', akhir = ym + '-' + ('0' + n).slice(-2);
    var ks = CC.saring(ctx.me, db().all('Karyawan'), 'id').filter(function (k) { return (!k.tgl_keluar || k.tgl_keluar >= awal) && (!k.tgl_masuk || k.tgl_masuk <= akhir); });
    if (p.departemen) ks = ks.filter(function (k) { return k.departemen === p.departemen; });
    var hari = []; for (var d = 1; d <= n; d++) hari.push(ym + '-' + ('0' + d).slice(-2));
    var rows = ks.map(function (k) {
      var kode = '', j = { Hadir: 0, Terlambat: 0, Alpa: 0, Cuti: 0, Izin: 0, Sakit: 0, menit: 0 };
      hari.forEach(function (tgl) { var st = CC.statusHarian(k, tgl, w.tgl); kode += KODE[st.s] || '?'; if (j[st.s] !== undefined) j[st.s]++; if (st.r) j.menit += u.n(st.r.menit_terlambat); });
      return { id: k.id, nama: k.nama, nip: k.nip, departemen: k.departemen, foto_url: k.foto_url, kode: kode, jumlah: j };
    }).sort(function (a, b) { return a.nama.localeCompare(b.nama); });
    return { bulan: ym, hari: hari, rows: rows };
  } };
  /* ---------- Kehadiran per tanggal ---------- */
  A['absensi.harian'] = { roles: R.HRM, fn: function (ctx, p) {
    var tgl = u.validTgl(p.tanggal) ? p.tanggal : u.hariIni(), hariIni = u.hariIni();
    var ks = CC.saring(ctx.me, db().all('Karyawan'), 'id').filter(function (k) { return k.status_aktif !== 'Nonaktif'; });
    var jml = {};
    var rows = ks.map(function (k) {
      var st = CC.statusHarian(k, tgl, hariIni), r = st.r || {};
      jml[st.s] = (jml[st.s] || 0) + 1;
      return { id: k.id, nama: k.nama, nip: k.nip, departemen: k.departemen, foto_url: k.foto_url, status: st.s, jam_masuk: r.jam_masuk || '', jam_pulang: r.jam_pulang || '',
        menit_terlambat: u.n(r.menit_terlambat), jarak_masuk: r.jarak_masuk, foto_masuk_id: r.foto_masuk_id || '', sumber: r.sumber || '', catatan: r.catatan || (st.c ? st.c.jenis : st.libur ? st.libur.keterangan : ''), id_absen: r.id || '' };
    }).sort(function (a, b) { return a.nama.localeCompare(b.nama); });
    return { tanggal: tgl, rows: rows, jumlah: jml };
  } };

  /* ---------- Koreksi HR (alasan wajib, tercatat di Audit_Log) ---------- */
  A['absensi.koreksi'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { id_karyawan: 'Karyawan', tanggal: 'Tanggal', status: 'Status', alasan: 'Alasan koreksi' }); u.cekTgl(p, 'tanggal');
    if (['Hadir', 'Terlambat', 'Alpa', 'Izin', 'Sakit', 'Cuti'].indexOf(p.status) < 0) throw G('VALIDATION', 'Status tidak valid.');
    if (p.jam_masuk && !u.validJam(p.jam_masuk)) throw G('VALIDATION', 'Jam masuk tidak valid (HH:MM).');
    if (p.jam_pulang && !u.validJam(p.jam_pulang)) throw G('VALIDATION', 'Jam pulang tidak valid (HH:MM).');
    var k = CC.wajibAda('Karyawan', p.id_karyawan, 'Karyawan'), tab = CC.tabAbsen(p.tanggal);
    var ada = db().all(tab).filter(function (r) { return r.id_karyawan === k.id && r.tanggal === p.tanggal; })[0];
    var sh = CC.shiftKaryawan(k.id, p.tanggal);
    var masuk = p.jam_masuk ? (p.jam_masuk.length === 5 ? p.jam_masuk + ':00' : p.jam_masuk) : '', pulang = p.jam_pulang ? (p.jam_pulang.length === 5 ? p.jam_pulang + ':00' : p.jam_pulang) : '';
    var telat = masuk && (p.status === 'Hadir' || p.status === 'Terlambat') ? Math.max(0, Math.floor(u.menit(masuk) - u.menit(sh.jam_masuk) - u.n(sh.toleransi_menit))) : 0;
    var rec = { tanggal: p.tanggal, id_karyawan: k.id, jam_masuk: masuk, jam_pulang: pulang, status: p.status === 'Hadir' && telat > 0 ? 'Terlambat' : p.status,
      menit_terlambat: p.status === 'Hadir' || p.status === 'Terlambat' ? telat : 0, id_shift: sh.id || '', sumber: 'Koreksi HR', catatan: u.bersih(p.alasan, 300) };
    var sebelum = ada ? u.pilih(ada, ['jam_masuk', 'jam_pulang', 'status', 'menit_terlambat']) : null;
    var r = ada ? CC.ubah(tab, ada.id, rec, ctx.me) : CC.baru(tab, rec, ctx.me);
    ctx.audit('ABSENSI_KOREKSI', 'Absensi', r.id, sebelum, Object.assign({ karyawan: k.nama, tanggal: p.tanggal }, u.pilih(rec, ['jam_masuk', 'jam_pulang', 'status', 'catatan'])));
    CC.beriTahu([k.id], null, null, { judul: 'Absensi ' + u.tglIndo(p.tanggal) + ' dikoreksi HR', pesan: rec.status + ' · ' + rec.catatan, tautan: '#/absensi' });
    ctx.pesan = 'Absensi ' + k.nama + ' tanggal ' + u.tglIndo(p.tanggal) + ' dikoreksi.';
    return r;
  } };

  /* ---------- Penandaan Alpa otomatis (pemicu harian) ---------- */
  CC.tandaiAlpa = function (tgl, me) {
    var tab = CC.tabAbsen(tgl), peta = CC.absenPeta(tgl.slice(0, 7)), n = 0, ids = [];
    db().all('Karyawan').forEach(function (k) {
      if (k.status_aktif === 'Nonaktif' || (k.tgl_masuk && tgl < k.tgl_masuk)) return;
      if (peta[k.id + '|' + tgl] || CC.cutiPada(k.id, tgl)) return;
      if (!CC.hariKerja(tgl, CC.shiftKaryawan(k.id, tgl))) return;
      CC.baru(tab, { tanggal: tgl, id_karyawan: k.id, status: 'Alpa', menit_terlambat: 0, sumber: 'Otomatis', catatan: 'Tidak ada absensi/izin' }, me); n++; ids.push(k.id);
    });
    if (ids.length) CC.beriTahu(ids, 'ABSEN_ALPA', { tanggal: u.tglIndo(tgl) }, null);
    return n;
  };

  /* ---------- Shift, penugasan, lokasi kantor, hari libur ---------- */
  A['jadwal.data'] = { roles: R.HR, fn: function () {
    return { shift: db().all('Jadwal_Shift'), lokasi: db().all('Lokasi_Kantor'), libur: db().all('Hari_Libur').sort(function (a, b) { return a.tanggal < b.tanggal ? -1 : 1; }),
      penugasan: db().all('Penugasan_Shift').map(function (x) { return Object.assign({ nama: CC.nama(x.id_karyawan) }, x); }) };
  } };
  A['shift.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { nama: 'Nama shift', jam_masuk: 'Jam masuk', jam_pulang: 'Jam pulang' });
    if (!u.validJam(p.jam_masuk) || !u.validJam(p.jam_pulang)) throw G('VALIDATION', 'Format jam HH:MM.');
    var hk = u.str(p.hari_kerja || '1,2,3,4,5').split(',').map(function (x) { return Number(x); }).filter(function (x) { return x >= 0 && x <= 6; });
    var o = { nama: u.bersih(p.nama, 60), jam_masuk: p.jam_masuk.slice(0, 5), jam_pulang: p.jam_pulang.slice(0, 5), toleransi_menit: u.int(p.toleransi_menit), hari_kerja: hk.join(','), aktif: p.aktif === 'TIDAK' ? 'TIDAK' : 'YA' };
    var r = p.id ? CC.ubah('Jadwal_Shift', p.id, o, ctx.me) : CC.baru('Jadwal_Shift', o, ctx.me);
    ctx.audit('SHIFT_SIMPAN', 'Absensi', r.id, null, o); ctx.pesan = 'Shift disimpan.'; return r;
  } };
  A['shift.tugaskan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { id_shift: 'Shift', tgl_mulai: 'Mulai' }); CC.wajibAda('Jadwal_Shift', p.id_shift, 'Shift');
    var ids = [].concat(p.id_karyawan || []); if (!ids.length) throw G('VALIDATION', 'Pilih minimal satu karyawan.');
    ids.forEach(function (id) { CC.baru('Penugasan_Shift', { id_karyawan: id, id_shift: p.id_shift, tgl_mulai: p.tgl_mulai, tgl_selesai: u.validTgl(p.tgl_selesai) ? p.tgl_selesai : '' }, ctx.me); });
    ctx.pesan = ids.length + ' karyawan ditugaskan ke shift.'; return true;
  } };
  A['shift.hapusTugas'] = { roles: R.HR, tulis: true, fn: function (ctx, p) { CC.hapus('Penugasan_Shift', p.id); return true; } };
  A['lokasi.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { nama: 'Nama lokasi', lat: 'Latitude', lng: 'Longitude' });
    if (Math.abs(u.n(p.lat)) > 90 || Math.abs(u.n(p.lng)) > 180) throw G('VALIDATION', 'Koordinat tidak valid.');
    var o = { nama: u.bersih(p.nama, 80), lat: u.bulat(p.lat, 6), lng: u.bulat(p.lng, 6), radius_meter: Math.max(20, u.int(p.radius_meter) || 100), aktif: p.aktif === 'TIDAK' ? 'TIDAK' : 'YA' };
    var r = p.id ? CC.ubah('Lokasi_Kantor', p.id, o, ctx.me) : CC.baru('Lokasi_Kantor', o, ctx.me);
    ctx.audit('LOKASI_SIMPAN', 'Absensi', r.id, null, o); ctx.pesan = 'Lokasi disimpan.'; return r;
  } };
  A['libur.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { tanggal: 'Tanggal', keterangan: 'Keterangan' }); u.cekTgl(p, 'tanggal');
    var dobel = db().all('Hari_Libur').filter(function (l) { return l.tanggal === p.tanggal && l.id !== p.id; })[0];
    if (dobel) throw G('VALIDATION', 'Tanggal itu sudah tercatat: ' + dobel.keterangan);
    var o = { tanggal: p.tanggal, keterangan: u.bersih(p.keterangan, 100), jenis: ['Nasional', 'Cuti Bersama', 'Internal'].indexOf(p.jenis) > -1 ? p.jenis : 'Nasional' };
    var r = p.id ? CC.ubah('Hari_Libur', p.id, o, ctx.me) : CC.baru('Hari_Libur', o, ctx.me);
    ctx.pesan = 'Hari libur disimpan.'; return r;
  } };
  A['libur.hapus'] = { roles: R.HR, tulis: true, fn: function (ctx, p) { CC.hapus('Hari_Libur', p.id); ctx.pesan = 'Dihapus.'; return true; } };
  A['lokasi.hapus'] = { roles: R.HR, tulis: true, fn: function (ctx, p) { CC.hapus('Lokasi_Kantor', p.id); ctx.pesan = 'Dihapus.'; return true; } };
})(CC);
