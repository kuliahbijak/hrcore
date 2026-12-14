/* =====================================================================
 * HR-Core · Pengumuman & Pustaka Kebijakan (konfirmasi baca) + kalender libur
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var A = CC.A, u = CC.u;
  var R = { SEMUA: ['SA', 'HR', 'MGR', 'KRY'], HR: ['SA', 'HR'], HRM: ['SA', 'HR', 'MGR'], SA: ['SA'] };
  function G(c, m, f) { return CC.galat(c, m, f); }
  function db() { return CC.env.db; }

  function tayang(p, hari) { return (!p.tgl_terbit || p.tgl_terbit <= hari) && (!p.tgl_berakhir || p.tgl_berakhir >= hari); }
  function untukSaya(p, me) {
    if (!p.target || p.target === 'Semua' || CC.isHR(me)) return true;
    var k = me.id_karyawan ? CC.karyawan(me.id_karyawan) : null;
    return !!k && (p.target === k.departemen || p.target === k.divisi);
  }
  A['info.list'] = { roles: R.SEMUA, fn: function (ctx) {
    var me = ctx.me, hari = u.hariIni(), hr = CC.isHR(me);
    var konf = {}; db().all('Konfirmasi_Baca').forEach(function (c) { if (c.id_karyawan === me.id_karyawan) konf[c.id_dokumen + '|' + c.versi] = c.waktu; });
    var peng = db().all('Pengumuman').filter(function (p) { return (hr || tayang(p, hari)) && untukSaya(p, me); })
      .map(function (p) { return Object.assign({ tayang: tayang(p, hari), pembuat: CC.nama(p.id_pembuat) || '' }, p); })
      .sort(function (a, b) { return (b.penting === 'YA') - (a.penting === 'YA') || (u.str(a.tgl_terbit) < u.str(b.tgl_terbit) ? 1 : -1); });
    var keb = db().all('Pustaka_Kebijakan').filter(function (k) { return hr || k.aktif !== 'TIDAK'; }).map(function (k) {
      var o = Object.assign({}, k, { dikonfirmasi: konf[k.id + '|' + k.versi] || '' });
      if (hr) { var aktif = db().all('Karyawan').filter(function (x) { return x.status_aktif !== 'Nonaktif'; }).length; o.jumlahKonfirmasi = db().all('Konfirmasi_Baca').filter(function (c) { return c.id_dokumen === k.id && c.versi === k.versi; }).length; o.totalKaryawan = aktif; }
      return o;
    }).sort(function (a, b) { return u.str(a.kategori).localeCompare(u.str(b.kategori)) || u.str(a.judul).localeCompare(u.str(b.judul)); });
    var th = hari.slice(0, 4);
    var libur = db().all('Hari_Libur').filter(function (l) { return u.str(l.tanggal).slice(0, 4) >= th; }).sort(function (a, b) { return a.tanggal < b.tanggal ? -1 : 1; });
    return { pengumuman: peng, kebijakan: keb, libur: libur, bisaKelola: hr };
  } };
  A['pengumuman.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { judul: 'Judul', isi: 'Isi pengumuman', tgl_terbit: 'Tanggal tayang' }); u.cekTgl(p, 'tgl_terbit'); u.cekTgl(p, 'tgl_berakhir');
    if (p.tgl_berakhir && p.tgl_berakhir < p.tgl_terbit) throw G('VALIDATION', 'Tanggal berakhir sebelum tanggal tayang.');
    var o = { judul: u.bersih(p.judul, 150), isi: u.bersih(p.isi, 5000), kategori: u.bersih(p.kategori || 'Umum', 40), tgl_terbit: p.tgl_terbit, tgl_berakhir: u.validTgl(p.tgl_berakhir) ? p.tgl_berakhir : '',
      lampiran_id: u.bersih(p.lampiran_id, 80), penting: u.ya(p.penting) ? 'YA' : 'TIDAK', target: u.bersih(p.target || 'Semua', 60), id_pembuat: ctx.me.id_karyawan || '' };
    var baru = !p.id, r = baru ? CC.baru('Pengumuman', o, ctx.me) : CC.ubah('Pengumuman', p.id, o, ctx.me);
    if (baru && o.penting === 'YA' && o.tgl_terbit <= u.hariIni()) {
      var ids = db().all('Karyawan').filter(function (k) { return k.status_aktif !== 'Nonaktif' && (o.target === 'Semua' || k.departemen === o.target || k.divisi === o.target); }).map(function (k) { return k.id; });
      CC.beriTahu(ids, 'PENGUMUMAN_PENTING', { judul: o.judul, ringkas: o.isi.slice(0, 160) }, { judul: '📢 ' + o.judul, pesan: o.isi.slice(0, 120), tautan: '#/info' });
    }
    ctx.audit(baru ? 'PENGUMUMAN_BUAT' : 'PENGUMUMAN_UBAH', 'Pengumuman', r.id, null, { judul: o.judul });
    ctx.pesan = 'Pengumuman disimpan.'; return r;
  } };
  A['pengumuman.hapus'] = { roles: R.HR, tulis: true, fn: function (ctx, p) { var r = CC.wajibAda('Pengumuman', p.id, 'Pengumuman'); CC.hapus('Pengumuman', r.id); ctx.audit('PENGUMUMAN_HAPUS', 'Pengumuman', r.id, { judul: r.judul }, null); ctx.pesan = 'Pengumuman dihapus.'; return true; } };
  A['kebijakan.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { judul: 'Judul', kategori: 'Kategori', versi: 'Versi' });
    if (!p.id && !p.file_id) throw G('VALIDATION', 'Unggah berkas dokumen.', { file_id: 'Wajib' });
    var o = { judul: u.bersih(p.judul, 150), kategori: ['SOP', 'Peraturan', 'Panduan', 'Formulir'].indexOf(p.kategori) > -1 ? p.kategori : 'Panduan', ringkasan: u.bersih(p.ringkasan, 1000),
      versi: u.bersih(p.versi, 20), tgl_berlaku: u.validTgl(p.tgl_berlaku) ? p.tgl_berlaku : u.hariIni(), wajib_konfirmasi: u.ya(p.wajib_konfirmasi) ? 'YA' : 'TIDAK', aktif: p.aktif === 'TIDAK' ? 'TIDAK' : 'YA' };
    if (p.file_id) o.file_id = u.bersih(p.file_id, 80);
    var r = p.id ? CC.ubah('Pustaka_Kebijakan', p.id, o, ctx.me) : CC.baru('Pustaka_Kebijakan', o, ctx.me);
    if (o.wajib_konfirmasi === 'YA') {
      var ids = db().all('Karyawan').filter(function (k) { return k.status_aktif !== 'Nonaktif'; }).map(function (k) { return k.id; });
      CC.beriTahu(ids, null, null, { judul: 'Kebijakan perlu dibaca: ' + o.judul, pesan: 'Versi ' + o.versi + ' — mohon konfirmasi telah membaca', tautan: '#/info?tab=kebijakan' });
    }
    ctx.audit(p.id ? 'KEBIJAKAN_UBAH' : 'KEBIJAKAN_BUAT', 'Kebijakan', r.id, null, { judul: o.judul, versi: o.versi });
    ctx.pesan = 'Dokumen kebijakan disimpan.'; return r;
  } };
  A['kebijakan.konfirmasi'] = { roles: R.SEMUA, tulis: true, fn: function (ctx, p) {
    var k = CC.wajibKaryawan(ctx.me), d = CC.wajibAda('Pustaka_Kebijakan', p.id, 'Dokumen');
    if (db().all('Konfirmasi_Baca').some(function (c) { return c.id_dokumen === d.id && c.versi === d.versi && c.id_karyawan === k.id; })) return true;
    db().append('Konfirmasi_Baca', [{ id: u.id('Konfirmasi_Baca'), id_dokumen: d.id, id_karyawan: k.id, versi: d.versi, waktu: u.waktu().lokal }]);
    ctx.pesan = 'Terima kasih, konfirmasi baca tercatat.'; return true;
  } };
  A['kebijakan.rekapBaca'] = { roles: R.HR, fn: function (ctx, p) {
    var d = CC.wajibAda('Pustaka_Kebijakan', p.id, 'Dokumen'), sudah = {};
    db().all('Konfirmasi_Baca').forEach(function (c) { if (c.id_dokumen === d.id && c.versi === d.versi) sudah[c.id_karyawan] = c.waktu; });
    return db().all('Karyawan').filter(function (k) { return k.status_aktif !== 'Nonaktif'; }).map(function (k) { return { id: k.id, nama: k.nama, departemen: k.departemen, waktu: sudah[k.id] || '' }; })
      .sort(function (a, b) { return (a.waktu ? 1 : 0) - (b.waktu ? 1 : 0) || a.nama.localeCompare(b.nama); });
  } };
})(CC);
