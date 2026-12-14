/* =====================================================================
 * HR-Core · Cuti, Izin, Sakit & Lembur — persetujuan berjenjang Atasan → HR
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var A = CC.A, u = CC.u;
  var R = { SEMUA: ['SA', 'HR', 'MGR', 'KRY'], HR: ['SA', 'HR'], HRM: ['SA', 'HR', 'MGR'], SA: ['SA'] };
  function G(c, m, f) { return CC.galat(c, m, f); }
  function db() { return CC.env.db; }

  /* ---------- Saldo cuti ---------- */
  function jatahAwal(k, tahun) {
    var jatah = u.int(CC.set('CUTI_JATAH_DEFAULT', '12')), minBl = u.int(CC.set('CUTI_MIN_MASA_KERJA_BULAN', '12'));
    if (!k || !k.tgl_masuk) return jatah;
    var layak = u.tambahBulan(k.tgl_masuk, minBl);                  // tanggal mulai berhak cuti
    if (layak <= tahun + '-01-01') return jatah;
    if (layak > tahun + '-12-31') return 0;
    return Math.floor(jatah * (12 - Number(layak.slice(5, 7)) + 1) / 12);   // proporsional sisa bulan
  }
  CC.saldoCutiBaca = function (idK, tahun) {
    var s = db().all('Saldo_Cuti').filter(function (x) { return x.id_karyawan === idK && Number(x.tahun) === tahun; })[0];
    if (s) return { id: s.id, tahun: tahun, jatah: u.n(s.jatah), carry_over: u.n(s.carry_over), terpakai: u.n(s.terpakai), sisa: u.n(s.jatah) + u.n(s.carry_over) - u.n(s.terpakai) };
    var j = jatahAwal(CC.karyawan(idK), tahun);
    return { id: '', tahun: tahun, jatah: j, carry_over: 0, terpakai: 0, sisa: j };
  };
  CC.pastikanSaldo = function (idK, tahun, me) {
    var s = db().all('Saldo_Cuti').filter(function (x) { return x.id_karyawan === idK && Number(x.tahun) === tahun; })[0];
    if (s) return s;
    var lalu = CC.saldoCutiBaca(idK, tahun - 1), co = 0;
    if (lalu.id) co = Math.max(0, Math.min(u.int(CC.set('CUTI_CARRY_OVER_MAKS', '5')), lalu.sisa));
    var j = jatahAwal(CC.karyawan(idK), tahun);
    return CC.baru('Saldo_Cuti', { id_karyawan: idK, tahun: tahun, jatah: j, carry_over: co, terpakai: 0, sisa: j + co }, me);
  };
  function ubahTerpakai(idK, tahun, delta, me) {
    var s = CC.pastikanSaldo(idK, tahun, me), t = Math.max(0, u.n(s.terpakai) + delta);
    CC.ubah('Saldo_Cuti', s.id, { terpakai: t, sisa: u.n(s.jatah) + u.n(s.carry_over) - t }, me);
  }

  /* ---------- Bantu ---------- */
  function jenisBy(kode) { return db().all('Master_Jenis_Cuti').filter(function (j) { return j.kode === kode || j.id === kode; })[0] || null; }
  function periodeTeks(p) {
    if (p.kategori === 'Lembur') return u.tglIndo(p.tgl_mulai) + ' ' + p.jam_mulai + '–' + p.jam_selesai + ' (' + p.durasi_jam + ' jam)';
    return p.tgl_mulai === p.tgl_selesai ? u.tglIndo(p.tgl_mulai) + ' (' + p.durasi_hari + ' hari)' : u.tglIndo(p.tgl_mulai) + ' – ' + u.tglIndo(p.tgl_selesai) + ' (' + p.durasi_hari + ' hari)';
  }
  function bisaSetujui(me, p) {
    if (p.status === 'Menunggu HR') return CC.isHR(me);
    if (p.status === 'Menunggu Atasan') {
      var k = CC.karyawan(p.id_karyawan);
      if (CC.isHR(me)) return true;                                    // HR boleh mengambil alih tahap atasan
      return me.peran === 'MGR' && k && k.id_atasan === me.id_karyawan;
    }
    return false;
  }
  function tampil(p, me) {
    var k = CC.karyawan(p.id_karyawan) || {};
    return Object.assign({}, p, { nama: k.nama, jabatan: k.jabatan, departemen: k.departemen, foto_url: k.foto_url, periode: periodeTeks(p),
      bisaSetujui: bisaSetujui(me, p), bisaBatal: (p.id_karyawan === me.id_karyawan && /^Menunggu/.test(p.status)) || (CC.isHR(me) && p.status !== 'Dibatalkan' && p.status !== 'Ditolak'),
      nama_approver_1: p.id_approver_1 ? (db().get('Akun_Pengguna', p.id_approver_1) || {}).nama || '' : '', nama_approver_2: p.id_approver_2 ? (db().get('Akun_Pengguna', p.id_approver_2) || {}).nama || '' : '' });
  }
  function akunAtasan(k) { if (!k.id_atasan) return null; var a = CC.akunPerKaryawan()[k.id_atasan]; return a && a.status_aktif === 'Aktif' ? a : null; }
  function lemburMinggu(idK, tgl, kecuali) {
    var h = u.hari(tgl), senin = u.tambahHari(tgl, -((h + 6) % 7)), minggu = u.tambahHari(senin, 6);
    return u.jumlah(db().all('Pengajuan').filter(function (p) { return p.id_karyawan === idK && p.kategori === 'Lembur' && p.id !== kecuali && p.tgl_mulai >= senin && p.tgl_mulai <= minggu && ['Ditolak', 'Dibatalkan'].indexOf(p.status) < 0; }), 'durasi_jam');
  }

  /* ---------- Ringkasan untuk kartu KPI ---------- */
  A['cuti.ringkas'] = { roles: R.SEMUA, fn: function (ctx) {
    var me = ctx.me, th = Number(u.hariIni().slice(0, 4)), bl = u.hariIni().slice(0, 7), all = db().all('Pengajuan');
    var lingkup = CC.lingkup(me), mine = all.filter(function (p) { return !lingkup || lingkup[p.id_karyawan]; });
    return {
      saldo: me.id_karyawan ? CC.saldoCutiBaca(me.id_karyawan, th) : null,
      menunggu: all.filter(function (p) { return bisaSetujui(me, p); }).length,
      menungguSaya: me.id_karyawan ? all.filter(function (p) { return p.id_karyawan === me.id_karyawan && /^Menunggu/.test(p.status); }).length : 0,
      disetujuiBulanIni: mine.filter(function (p) { return p.status === 'Disetujui' && u.str(p.tgl_approver_2 || p.updated_at).slice(0, 7) === bl; }).length,
      disetujuiBulanLalu: mine.filter(function (p) { return p.status === 'Disetujui' && u.str(p.tgl_approver_2 || p.updated_at).slice(0, 7) === u.tambahBulan(bl + '-01', -1).slice(0, 7); }).length
    };
  } };

  /* ---------- Daftar (lingkup: saya | tim | semua) ---------- */
  A['cuti.list'] = { roles: R.SEMUA, fn: function (ctx, p) {
    var me = ctx.me, all = db().all('Pengajuan'), lk = p.lingkup || (CC.isHR(me) ? 'semua' : me.peran === 'MGR' ? 'tim' : 'saya');
    var rows;
    if (lk === 'saya') rows = all.filter(function (x) { return x.id_karyawan === me.id_karyawan; });
    else if (lk === 'perlu') rows = all.filter(function (x) { return bisaSetujui(me, x); });
    else rows = CC.saring(me, all);
    if (p.status) rows = rows.filter(function (x) { return p.status === 'Menunggu' ? /^Menunggu/.test(x.status) : x.status === p.status; });
    if (p.kategori) rows = rows.filter(function (x) { return x.kategori === p.kategori; });
    rows.sort(function (a, b) { return u.str(a.created_at) < u.str(b.created_at) ? 1 : -1; });
    return { rows: rows.slice(0, p.batas || 300).map(function (x) { return tampil(x, me); }), total: rows.length };
  } };

  /* ---------- Kalender cuti tim ---------- */
  A['cuti.kalender'] = { roles: R.SEMUA, fn: function (ctx, p) {
    var dari = u.validTgl(p.dari) ? p.dari : u.hariIni(), sampai = u.validTgl(p.sampai) ? p.sampai : u.tambahHari(dari, 30), me = ctx.me;
    var k = me.id_karyawan ? CC.karyawan(me.id_karyawan) : null;
    var lingkup = CC.isHR(me) ? null : (function () {                 // karyawan melihat rekan satu atasan + tim sendiri
      var s = {}; db().all('Karyawan').forEach(function (x) { if (k && (x.id_atasan === k.id_atasan || x.id_atasan === k.id || x.id === k.id)) s[x.id] = 1; }); return s;
    })();
    return db().all('Pengajuan').filter(function (x) { return x.status === 'Disetujui' && x.kategori !== 'Lembur' && x.tgl_selesai >= dari && x.tgl_mulai <= sampai && (!lingkup || lingkup[x.id_karyawan]); })
      .sort(function (a, b) { return a.tgl_mulai < b.tgl_mulai ? -1 : 1; })
      .map(function (x) { var kk = CC.karyawan(x.id_karyawan) || {}; return { id: x.id, nama: kk.nama, departemen: kk.departemen, foto_url: kk.foto_url, jenis: x.jenis, tgl_mulai: x.tgl_mulai, tgl_selesai: x.tgl_selesai, durasi_hari: x.durasi_hari }; });
  } };

  /* ---------- Ajukan ---------- */
  A['cuti.ajukan'] = { roles: R.SEMUA, tulis: true, fn: function (ctx, p) {
    var me = ctx.me, idK = p.id_karyawan && CC.isHR(me) ? p.id_karyawan : me.id_karyawan;
    var k = idK ? CC.wajibAda('Karyawan', idK, 'Karyawan') : CC.wajibKaryawan(me);
    u.wajib(p, { jenis: 'Jenis pengajuan', tgl_mulai: 'Tanggal mulai', alasan: 'Alasan' }); u.cekTgl(p, 'tgl_mulai');
    var j = jenisBy(p.jenis); if (!j || j.aktif === 'TIDAK') throw G('VALIDATION', 'Jenis pengajuan tidak dikenal.');
    var o = { kode: '', jenis: j.nama, kategori: j.kategori, id_karyawan: k.id, alasan: u.bersih(p.alasan, 500), lampiran_id: u.bersih(p.lampiran_id, 80) };
    var semua = db().all('Pengajuan').filter(function (x) { return x.id_karyawan === k.id && ['Ditolak', 'Dibatalkan'].indexOf(x.status) < 0; });
    if (j.kategori === 'Lembur') {
      if (!u.validJam(p.jam_mulai) || !u.validJam(p.jam_selesai)) throw G('VALIDATION', 'Jam mulai & selesai lembur wajib (HH:MM).', { jam_mulai: 'Wajib' });
      var dur = (u.menit(p.jam_selesai) - u.menit(p.jam_mulai)) / 60; if (dur <= 0) dur += 24;
      dur = u.bulat(dur, 2);
      var maksH = u.n(CC.set('LEMBUR_MAKS_JAM_HARI', '4')), maksM = u.n(CC.set('LEMBUR_MAKS_JAM_MINGGU', '18'));
      if (maksH && dur > maksH) throw G('VALIDATION', 'Lembur maksimal ' + maksH + ' jam per hari.', { jam_selesai: 'Melebihi ' + maksH + ' jam' });
      if (maksM && lemburMinggu(k.id, p.tgl_mulai) + dur > maksM) throw G('VALIDATION', 'Total lembur minggu ini melebihi ' + maksM + ' jam.');
      if (semua.some(function (x) { return x.kategori === 'Lembur' && x.tgl_mulai === p.tgl_mulai; })) throw G('VALIDATION', 'Sudah ada pengajuan lembur pada tanggal itu.');
      Object.assign(o, { tgl_mulai: p.tgl_mulai, tgl_selesai: p.tgl_mulai, jam_mulai: p.jam_mulai.slice(0, 5), jam_selesai: p.jam_selesai.slice(0, 5), durasi_jam: dur, durasi_hari: 0 });
    } else {
      var selesai = u.validTgl(p.tgl_selesai) ? p.tgl_selesai : p.tgl_mulai;
      if (selesai < p.tgl_mulai) throw G('VALIDATION', 'Tanggal selesai tidak boleh sebelum tanggal mulai.', { tgl_selesai: 'Sebelum tanggal mulai' });
      if (u.selisihHari(p.tgl_mulai, selesai) > 120) throw G('VALIDATION', 'Rentang pengajuan terlalu panjang.');
      var sh = CC.shiftKaryawan(k.id, p.tgl_mulai), durH = CC.hitungHariKerja(p.tgl_mulai, selesai, sh);
      if (durH <= 0) throw G('VALIDATION', 'Rentang tanggal tidak mengandung hari kerja (akhir pekan/libur).');
      if (u.n(j.maks_hari) && durH > u.n(j.maks_hari)) throw G('VALIDATION', j.nama + ' maksimal ' + j.maks_hari + ' hari per pengajuan.');
      var tumpang = semua.filter(function (x) { return x.kategori !== 'Lembur' && x.tgl_mulai <= selesai && x.tgl_selesai >= p.tgl_mulai; })[0];
      if (tumpang) throw G('VALIDATION', 'Tanggal bertumpang tindih dengan ' + tumpang.jenis + ' ' + periodeTeks(tumpang) + '.', { tgl_mulai: 'Tumpang tindih' });
      if (u.ya(j.butuh_lampiran) && durH > u.n(j.batas_tanpa_lampiran) && !o.lampiran_id) throw G('VALIDATION', j.nama + ' lebih dari ' + j.batas_tanpa_lampiran + ' hari wajib melampirkan bukti (mis. surat dokter).', { lampiran_id: 'Lampiran wajib' });
      if (u.ya(j.potong_saldo)) {
        var th = Number(p.tgl_mulai.slice(0, 4)), sal = CC.saldoCutiBaca(k.id, th);
        var tertahan = u.jumlah(semua.filter(function (x) { return /^Menunggu/.test(x.status) && x.jenis === j.nama && x.tgl_mulai.slice(0, 4) === String(th); }), 'durasi_hari');
        if (durH > sal.sisa - tertahan) throw G('VALIDATION', 'Sisa cuti ' + th + ' tidak cukup (sisa ' + sal.sisa + ' hari' + (tertahan ? ', ' + tertahan + ' hari sedang diajukan' : '') + ').', { tgl_selesai: 'Saldo tidak cukup' });
      }
      Object.assign(o, { tgl_mulai: p.tgl_mulai, tgl_selesai: selesai, durasi_hari: durH, durasi_jam: 0, jam_mulai: '', jam_selesai: '' });
    }
    var atasan = akunAtasan(k);
    o.status = atasan ? 'Menunggu Atasan' : 'Menunggu HR';
    o.kode = u.kodeUrut(j.kategori === 'Lembur' ? 'LB' : j.kategori === 'Sakit' ? 'SK' : j.kategori === 'Izin' ? 'IZ' : 'CT');
    var r = CC.baru('Pengajuan', o, me);
    var vars = { pemohon: k.nama, jenis: j.nama, periode: periodeTeks(r), alasan: r.alasan };
    if (atasan) CC.beriTahu([atasan.id_karyawan], 'PENGAJUAN_BARU', vars, { judul: j.nama + ': ' + k.nama, pesan: periodeTeks(r) + ' — perlu persetujuan Anda', tautan: '#/cuti?lingkup=perlu', ref: r.id });
    else CC.beriTahuHR('PENGAJUAN_BARU', vars, { judul: j.nama + ': ' + k.nama, pesan: periodeTeks(r) + ' — perlu persetujuan HR', tautan: '#/cuti?lingkup=perlu' });
    ctx.audit('PENGAJUAN_BUAT', 'Cuti', r.id, null, { kode: r.kode, jenis: r.jenis, periode: periodeTeks(r) });
    ctx.pesan = j.nama + ' ' + r.kode + ' diajukan. Menunggu ' + (atasan ? 'persetujuan atasan.' : 'persetujuan HR.');
    return tampil(r, me);
  } };

  /* ---------- Setujui / tolak ---------- */
  A['cuti.setujui'] = { roles: R.HRM, tulis: true, fn: function (ctx, p) {
    var me = ctx.me, r = CC.wajibAda('Pengajuan', p.id, 'Pengajuan');
    if (!bisaSetujui(me, r)) throw G('FORBIDDEN', 'Anda tidak dapat memproses pengajuan ini (status: ' + r.status + ').');
    var setuju = p.setuju === true, catatan = u.bersih(p.catatan, 300), w = u.waktu().lokal, patch = {};
    if (!setuju && !catatan) throw G('VALIDATION', 'Alasan penolakan wajib diisi.', { catatan: 'Wajib diisi' });
    var tahap1 = r.status === 'Menunggu Atasan';
    if (tahap1) { patch.id_approver_1 = me.id; patch.tgl_approver_1 = w; patch.catatan_1 = catatan; }
    else { patch.id_approver_2 = me.id; patch.tgl_approver_2 = w; patch.catatan_2 = catatan; }
    var k = CC.karyawan(r.id_karyawan) || {};
    if (!setuju) { patch.status = 'Ditolak'; patch.catatan_penolakan = catatan; }
    else if (tahap1 && !CC.isHR(me)) patch.status = 'Menunggu HR';
    else {
      patch.status = 'Disetujui';
      if (tahap1) { patch.id_approver_2 = me.id; patch.tgl_approver_2 = w; patch.catatan_2 = catatan || 'Disetujui langsung oleh HR'; }
      var j = jenisBy(r.jenis) || db().all('Master_Jenis_Cuti').filter(function (x) { return x.nama === r.jenis; })[0];
      if (j && u.ya(j.potong_saldo)) ubahTerpakai(r.id_karyawan, Number(r.tgl_mulai.slice(0, 4)), u.n(r.durasi_hari), me);
    }
    var b = CC.ubah('Pengajuan', r.id, patch, me);
    if (patch.status === 'Menunggu HR') {
      CC.beriTahuHR('PENGAJUAN_BARU', { pemohon: k.nama, jenis: r.jenis, periode: periodeTeks(r), alasan: r.alasan }, { judul: r.jenis + ': ' + k.nama, pesan: 'Disetujui atasan — perlu persetujuan HR', tautan: '#/cuti?lingkup=perlu' });
      CC.beriTahu([r.id_karyawan], null, null, { judul: r.jenis + ' disetujui atasan', pesan: periodeTeks(r) + ' — menunggu HR', tautan: '#/cuti' });
    } else {
      CC.beriTahu([r.id_karyawan], 'PENGAJUAN_STATUS', { jenis: r.jenis, periode: periodeTeks(r), status: patch.status, catatan: catatan ? 'Catatan: ' + catatan : '' },
        { judul: r.jenis + ' ' + patch.status.toLowerCase(), pesan: periodeTeks(r) + (catatan ? ' · ' + catatan : ''), tautan: '#/cuti', ref: r.id });
    }
    ctx.audit(setuju ? 'PENGAJUAN_SETUJU' : 'PENGAJUAN_TOLAK', 'Cuti', r.id, { status: r.status }, { status: patch.status, catatan: catatan });
    ctx.pesan = r.kode + ' ' + (patch.status === 'Menunggu HR' ? 'diteruskan ke HR.' : patch.status.toLowerCase() + '.');
    return tampil(b, me);
  } };

  /* ---------- Batalkan ---------- */
  A['cuti.batal'] = { roles: R.SEMUA, tulis: true, fn: function (ctx, p) {
    var me = ctx.me, r = CC.wajibAda('Pengajuan', p.id, 'Pengajuan');
    var milik = r.id_karyawan === me.id_karyawan;
    if (milik && /^Menunggu/.test(r.status)) { /* boleh */ }
    else if (CC.isHR(me) && ['Ditolak', 'Dibatalkan'].indexOf(r.status) < 0) { /* HR boleh membatalkan termasuk yang disetujui */ }
    else throw G('FORBIDDEN', 'Pengajuan yang sudah diproses hanya dapat dibatalkan HR.');
    if (r.status === 'Disetujui') {
      var j = db().all('Master_Jenis_Cuti').filter(function (x) { return x.nama === r.jenis; })[0];
      if (j && u.ya(j.potong_saldo)) ubahTerpakai(r.id_karyawan, Number(r.tgl_mulai.slice(0, 4)), -u.n(r.durasi_hari), me);
    }
    CC.ubah('Pengajuan', r.id, { status: 'Dibatalkan', catatan_penolakan: u.bersih(p.alasan || 'Dibatalkan', 300) }, me);
    if (!milik) CC.beriTahu([r.id_karyawan], 'PENGAJUAN_STATUS', { jenis: r.jenis, periode: periodeTeks(r), status: 'Dibatalkan', catatan: p.alasan || '' }, { judul: r.jenis + ' dibatalkan HR', pesan: periodeTeks(r), tautan: '#/cuti' });
    ctx.audit('PENGAJUAN_BATAL', 'Cuti', r.id, { status: r.status }, { status: 'Dibatalkan' });
    ctx.pesan = r.kode + ' dibatalkan.';
    return true;
  } };

  /* ---------- Saldo & jenis (HR) ---------- */
  A['saldo.list'] = { roles: R.HR, fn: function (ctx, p) {
    var th = u.int(p.tahun) || Number(u.hariIni().slice(0, 4));
    return db().all('Karyawan').filter(function (k) { return k.status_aktif !== 'Nonaktif'; }).map(function (k) {
      var s = CC.saldoCutiBaca(k.id, th); return Object.assign({ id_karyawan: k.id, nama: k.nama, nip: k.nip, departemen: k.departemen }, s);
    }).sort(function (a, b) { return a.nama.localeCompare(b.nama); });
  } };
  A['saldo.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { id_karyawan: 'Karyawan', tahun: 'Tahun' });
    var s = CC.pastikanSaldo(p.id_karyawan, u.int(p.tahun), ctx.me), sebelum = u.pilih(s, ['jatah', 'carry_over', 'terpakai']);
    var patch = { jatah: u.n(p.jatah), carry_over: u.n(p.carry_over), terpakai: u.n(p.terpakai) };
    patch.sisa = patch.jatah + patch.carry_over - patch.terpakai;
    CC.ubah('Saldo_Cuti', s.id, patch, ctx.me);
    ctx.audit('SALDO_CUTI_UBAH', 'Cuti', s.id, sebelum, patch); ctx.pesan = 'Saldo cuti diperbarui.'; return true;
  } };
  /* Pembentukan saldo tahun baru (pemicu tahunan / tombol HR) */
  CC.bentukSaldoTahun = function (tahun, me) {
    var n = 0; db().all('Karyawan').forEach(function (k) {
      if (k.status_aktif === 'Nonaktif') return;
      if (!db().all('Saldo_Cuti').some(function (s) { return s.id_karyawan === k.id && Number(s.tahun) === tahun; })) { CC.pastikanSaldo(k.id, tahun, me); n++; }
    });
    return n;
  };
  A['saldo.bentuk'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var n = CC.bentukSaldoTahun(u.int(p.tahun) || Number(u.hariIni().slice(0, 4)), ctx.me);
    ctx.pesan = n + ' saldo cuti dibentuk.'; return n;
  } };
  A['jenisCuti.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { kode: 'Kode', nama: 'Nama', kategori: 'Kategori' });
    if (['Cuti', 'Izin', 'Sakit', 'Lembur'].indexOf(p.kategori) < 0) throw G('VALIDATION', 'Kategori tidak valid.');
    var o = { kode: u.bersih(p.kode, 10).toUpperCase(), nama: u.bersih(p.nama, 60), kategori: p.kategori, jatah_default: u.n(p.jatah_default),
      potong_saldo: u.ya(p.potong_saldo) ? 'YA' : 'TIDAK', butuh_lampiran: u.ya(p.butuh_lampiran) ? 'YA' : 'TIDAK', batas_tanpa_lampiran: u.n(p.batas_tanpa_lampiran),
      maks_hari: u.n(p.maks_hari), aktif: p.aktif === 'TIDAK' ? 'TIDAK' : 'YA' };
    if (db().all('Master_Jenis_Cuti').some(function (j) { return j.kode === o.kode && j.id !== p.id; })) throw G('VALIDATION', 'Kode sudah dipakai.');
    var r = p.id ? CC.ubah('Master_Jenis_Cuti', p.id, o, ctx.me) : CC.baru('Master_Jenis_Cuti', o, ctx.me);
    ctx.pesan = 'Jenis pengajuan disimpan.'; return r;
  } };

  /* ---------- Eskalasi pengingat (pemicu) ---------- */
  CC.eskalasiPengajuan = function (me) {
    var jam = u.n(CC.set('ESKALASI_JAM', '24')); if (!jam) return 0;
    var now = CC.env.now().getTime(), off = u.offset() * 3600e3, per = {}, ids = [];
    db().all('Pengajuan').forEach(function (p) {
      if (!/^Menunggu/.test(p.status) || p.eskalasi_at) return;
      var t = new Date(u.str(p.created_at).replace(' ', 'T') + 'Z').getTime() - off;
      if (!(now - t > jam * 3600e3)) return;
      var tujuan = p.status === 'Menunggu Atasan' ? ((CC.karyawan(p.id_karyawan) || {}).id_atasan || 'HR') : 'HR';
      per[tujuan] = (per[tujuan] || 0) + 1; ids.push(p.id);
    });
    ids.forEach(function (id) { CC.ubah('Pengajuan', id, { eskalasi_at: u.waktu().lokal }, me); });
    Object.keys(per).forEach(function (t) {
      var app = { judul: 'Pengingat: ' + per[t] + ' pengajuan menunggu', pesan: 'Lebih dari ' + jam + ' jam', tautan: '#/cuti?lingkup=perlu' };
      if (t === 'HR') CC.beriTahuHR('PENGAJUAN_ESKALASI', { jumlah: per[t], jam: jam }, app);
      else CC.beriTahu([t], 'PENGAJUAN_ESKALASI', { jumlah: per[t], jam: jam }, app);
    });
    return ids.length;
  };
  CC.periodePengajuan = periodeTeks;
})(CC);
