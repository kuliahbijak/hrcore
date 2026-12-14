/* =====================================================================
 * HR-Core · Notifikasi WhatsApp (Fonnte) + Email + CRM Kontak
 *  - Semua pengiriman lewat antrean (AntrianNotif) — diproses pemicu tiap menit
 *  - Saklar utama per kanal + matriks per event · blast per batch 10/20/50
 *  - Token Fonnte di Script Properties (diisi Superadmin lewat rahasia.simpan)
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var A = CC.A, u = CC.u, K = CC.K;
  var R = { SEMUA: ['SA', 'HR', 'MGR', 'KRY'], HR: ['SA', 'HR'], HRM: ['SA', 'HR', 'MGR'], SA: ['SA'] };
  function G(c, m, f) { return CC.galat(c, m, f); }
  function db() { return CC.env.db; }
  var FONNTE = 'https://api.fonnte.com';

  /* ---------- Fonnte ---------- */
  CC.fonnte = function (path, payload) {
    var token = CC.env.prop('FONNTE_TOKEN');
    if (!token) return { status: false, reason: 'Token Fonnte belum diisi.' };
    var r = CC.env.http({ url: FONNTE + path, method: 'post', headers: { Authorization: token }, payload: payload || {} });
    var j = u.json(r.body, null);
    return j || { status: false, reason: r.code ? 'HTTP ' + r.code + ' ' + u.str(r.body).slice(0, 100) : u.str(r.body).slice(0, 120) };
  };
  /* 1 request per batch (param data); bila ditolak → 1 request per pesan */
  CC.fonnteKirimBanyak = function (pesan, jeda) {
    if (!pesan.length) return [];
    var data = pesan.map(function (m) { return { target: m.target, message: m.message, delay: String(jeda || '2'), countryCode: '62' }; });
    var res = CC.fonnte('/send', { data: JSON.stringify(data) });
    if (res && res.status) return pesan.map(function (m, i) { return { ok: true, respon: 'OK ' + ([].concat(res.id || [])[i] || '') }; });
    return pesan.map(function (m) { var r = CC.fonnte('/send', { target: m.target, message: m.message, countryCode: '62' }); return { ok: !!r.status, respon: r.status ? 'OK' : (r.reason || r.detail || 'Ditolak') }; });
  };
  CC.htmlEmail = function (subjek, pesan) {
    var isi = u.esc(pesan).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/_([^_\n]+)_/g, '<i>$1</i>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\n/g, '<br>');
    return '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #e3e8ee;border-radius:12px;overflow:hidden">' +
      '<div style="background:#0B2B40;color:#fff;padding:14px 18px;font-weight:bold">' + u.esc(CC.set('NAMA_PERUSAHAAN')) + ' · HR-Core</div>' +
      '<div style="padding:18px;color:#1F2D3D;font-size:14px;line-height:1.6"><h3 style="margin:0 0 10px;color:#0E7C86">' + u.esc(subjek) + '</h3>' + isi + '</div>' +
      '<div style="padding:10px 18px;background:#F3F6F9;color:#6B7A8C;font-size:11px">Pesan otomatis — mohon tidak membalas email ini.</div></div>';
  };

  /* ---------- Konfigurasi & matriks ---------- */
  A['notif.config'] = { roles: R.HR, fn: function () {
    var tok = CC.env.prop('FONNTE_TOKEN');
    return { waAktif: CC.set('NOTIF_WA_AKTIF') === 'YA', emailAktif: CC.set('NOTIF_EMAIL_AKTIF') === 'YA', tokenAda: !!tok, tokenSamar: tok ? tok.slice(0, 4) + '••••••' + tok.slice(-3) : '',
      batchDefault: u.int(CC.set('WA_BATCH_DEFAULT', '20')), jeda: CC.set('WA_JEDA_DETIK', '5'), deteksiOtomatis: CC.set('WA_DETEKSI_OTOMATIS') === 'YA',
      namaPengirim: CC.set('EMAIL_NAMA_PENGIRIM'), appUrl: CC.set('APP_URL', ''), kuotaEmail: CC.env.kuotaEmail ? CC.env.kuotaEmail() : null,
      matriks: CC.matriksNotif(), events: Object.keys(K.NOTIF_EVENTS) };
  } };
  A['notif.configSave'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    if (p.waAktif && !CC.env.prop('FONNTE_TOKEN')) throw G('VALIDATION', 'Isi token Fonnte dulu (Superadmin) sebelum mengaktifkan WhatsApp.');
    if (p.batchDefault && [10, 20, 50].indexOf(u.int(p.batchDefault)) < 0) throw G('VALIDATION', 'Ukuran batch: 10, 20, atau 50.');
    if (p.jeda && !/^\d{1,3}(-\d{1,3})?$/.test(u.str(p.jeda))) throw G('VALIDATION', 'Jeda: angka (mis. 5) atau rentang (mis. 3-8).');
    var set = { NOTIF_WA_AKTIF: p.waAktif ? 'YA' : 'TIDAK', NOTIF_EMAIL_AKTIF: p.emailAktif ? 'YA' : 'TIDAK', WA_BATCH_DEFAULT: String(u.int(p.batchDefault) || 20),
      WA_JEDA_DETIK: u.str(p.jeda || '5'), WA_DETEKSI_OTOMATIS: p.deteksiOtomatis ? 'YA' : 'TIDAK', EMAIL_NAMA_PENGIRIM: u.bersih(p.namaPengirim || 'HR-Core', 60) };
    if (p.appUrl !== undefined) { if (p.appUrl && !/^https:\/\//.test(p.appUrl)) throw G('VALIDATION', 'URL aplikasi harus diawali https://'); set.APP_URL = u.bersih(p.appUrl, 200); }
    if (p.matriks) {
      var simpan = {};
      Object.keys(p.matriks).forEach(function (k) {
        var d = K.NOTIF_EVENTS[k], m = p.matriks[k]; if (!d || !m) return; var s = {};
        if (!!m.wa !== d.wa) s.wa = !!m.wa; if (!!m.email !== d.email) s.email = !!m.email;
        if (m.pesan && m.pesan !== d.pesan) s.pesan = u.bersih(m.pesan, 2000); if (m.subjek && m.subjek !== d.subjek) s.subjek = u.bersih(m.subjek, 150);
        if (Object.keys(s).length) simpan[k] = s;
      });
      set.NOTIF_MATRIKS = JSON.stringify(simpan);
    }
    Object.keys(set).forEach(function (k) { CC.setSimpan(k, set[k]); });
    ctx.audit('NOTIF_CONFIG', 'Notifikasi', '', null, { wa: set.NOTIF_WA_AKTIF, email: set.NOTIF_EMAIL_AKTIF });
    ctx.pesan = 'Konfigurasi notifikasi disimpan.';
    return A['notif.config'].fn(ctx, {});
  } };
  A['wa.device'] = { roles: R.HR, tulis: 'manual', fn: function () {
    var r = CC.fonnte('/device', {});
    if (!r.status && !r.device) throw G('GATEWAY', 'Fonnte: ' + (r.reason || r.detail || 'gagal'));
    return { device: r.device, status: r.device_status, paket: r.package, kuota: r.quota, kedaluwarsa: r.expired, nama: r.name };
  } };
  A['wa.test'] = { roles: R.HR, tulis: 'manual', fn: function (ctx, p) {
    if (!u.hpValid(p.nomor)) throw G('VALIDATION', 'Nomor tidak valid.');
    var r = CC.fonnte('/send', { target: u.hp62(p.nomor), message: 'Tes WhatsApp dari HR-Core · ' + CC.set('NAMA_PERUSAHAAN') + ' (' + u.waktu().lokal + ')', countryCode: '62' });
    if (!r.status) throw G('GATEWAY', 'Gagal: ' + (r.reason || r.detail || 'ditolak Fonnte'));
    ctx.pesan = 'Pesan tes terkirim ke ' + u.hp08(p.nomor) + '.'; return true;
  } };

  /* ---------- Deteksi nomor terdaftar WhatsApp (maks 50/panggilan) ---------- */
  A['wa.validate'] = { roles: R.HR, tulis: 'manual', fn: function (ctx, p) {
    var nomor = []; [].concat(p.nomor || []).forEach(function (n) { var x = u.hp08(n); if (u.hpValid(x) && nomor.indexOf(x) < 0) nomor.push(x); });
    nomor = nomor.slice(0, 50); if (!nomor.length) return { hasil: {} };
    var r = CC.fonnte('/validate', { target: nomor.map(u.hp62).join(','), countryCode: '62' });
    if (!r.status) throw G('GATEWAY', 'Fonnte validate: ' + (r.reason || 'tidak tersedia pada paket Anda'));
    var reg = {}; [].concat(r.registered || []).forEach(function (x) { reg[u.hp08(x)] = 1; });
    var hasil = {}; nomor.forEach(function (n) { hasil[n] = reg[n] ? 'Terdaftar' : 'Tidak Terdaftar'; });
    ctx.kunci(function () { simpanStatusWA(hasil, ctx.me); });
    return { hasil: hasil, terdaftar: Object.keys(reg).length };
  } };
  function simpanStatusWA(hasil, me) {
    var w = u.waktu().lokal;
    ['Karyawan', 'Pelamar'].forEach(function (t) { db().all(t).forEach(function (r) { var h = hasil[u.hp08(r.no_hp)]; if (h && r.StatusWA !== h) CC.ubah(t, r.id, { StatusWA: h, CekWAAt: w }, me); }); });
    db().all('CRM_Kontak').forEach(function (r) { var h = hasil[u.hp08(r.no_wa)]; if (h && r.status_wa !== h) db().update('CRM_Kontak', r.id, { status_wa: h, cek_wa_at: w }); });
  }
  CC.simpanStatusWA = simpanStatusWA;

  /* ---------- Blast ---------- */
  A['wa.audience'] = { roles: R.HR, fn: function (ctx, p) {
    var src = p.sumber || 'crm', rows = [];
    if (src === 'manual') {
      u.str(p.manual).split(/\r?\n/).forEach(function (l) { var b = l.split('|'); if (!u.str(b[0]).trim()) return; rows.push({ id: '', nama: u.str(b[1] || '').trim(), hp: u.hp08(b[0]), statusWA: '', optOut: false }); });
    } else {
      rows = db().all('CRM_Kontak').filter(function (k) { return u.str(k.tag).indexOf('merged→') < 0; })
        .filter(function (k) { return (!p.segmen || k.segmen === p.segmen) && (!p.tag || u.str(k.tag).split(',').map(function (x) { return x.trim(); }).indexOf(p.tag) > -1) && (!p.departemen || u.json(k.info, {}).departemen === p.departemen); })
        .map(function (k) { var info = u.json(k.info, {}); return { id: k.id, nama: k.nama, hp: u.hp08(k.no_wa), statusWA: k.status_wa, optOut: k.opt_out === 'YA', departemen: info.departemen || '', jabatan: info.jabatan || '' }; });
    }
    var seen = {}, r = { total: rows.length, valid: 0, tidakValid: 0, ganda: 0, terdaftarWA: 0, tidakTerdaftarWA: 0, optOut: 0 };
    rows.forEach(function (x) {
      x.valid = u.hpValid(x.hp); x.ganda = !!(x.valid && seen[x.hp]); if (x.valid) seen[x.hp] = 1;
      if (x.valid) r.valid++; else r.tidakValid++; if (x.ganda) r.ganda++; if (x.optOut) r.optOut++;
      if (x.statusWA === 'Terdaftar') r.terdaftarWA++; else if (x.statusWA === 'Tidak Terdaftar') r.tidakTerdaftarWA++;
    });
    return { rows: rows.slice(0, 5000), ringkas: r };
  } };
  A['wa.blastCreate'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    if (!CC.waAktif()) throw G('VALIDATION', 'WhatsApp belum aktif (isi token & nyalakan saklar).');
    u.wajib(p, { judul: 'Judul', pesan: 'Isi pesan' });
    var ukuran = u.int(p.ukuranBatch) || 20; if ([10, 20, 50].indexOf(ukuran) < 0) throw G('VALIDATION', 'Ukuran batch: 10, 20, atau 50.');
    var jeda = u.str(p.jeda || CC.set('WA_JEDA_DETIK', '5')); if (!/^\d{1,3}(-\d{1,3})?$/.test(jeda)) throw G('VALIDATION', 'Format jeda tidak valid.');
    var opt = {}; db().all('CRM_Kontak').forEach(function (k) { if (k.opt_out === 'YA') opt[u.hp08(k.no_wa)] = 1; });
    var seen = {}, daftar = [];
    (p.penerima || []).forEach(function (x) { var hp = u.hp08(x.hp); if (!u.hpValid(hp) || seen[hp] || opt[hp]) return; seen[hp] = 1; daftar.push(x); });
    if (!daftar.length) throw G('VALIDATION', 'Tidak ada penerima valid.');
    if (daftar.length > 5000) throw G('VALIDATION', 'Maksimal 5.000 penerima per blast.');
    var b = { id: u.id('BlastWA'), judul: u.bersih(p.judul, 100), pesan: u.bersih(p.pesan, 3000), sasaran: u.bersih(p.sasaran || '', 200), total: daftar.length, terkirim: 0, gagal: 0,
      ukuran_batch: ukuran, jeda: jeda, status: 'Berjalan', dibuat_oleh: ctx.me.nama, tanggal: u.waktu().lokal, selesai: '' };
    db().insert('BlastWA', [b]);
    var dasar = { institusi: CC.set('NAMA_PERUSAHAAN'), link: CC.set('APP_URL', '') };
    db().append('AntrianNotif', daftar.map(function (x) {
      var v = Object.assign({}, dasar, x, { nama: x.nama || 'Bapak/Ibu' });
      return CC.barisAntrian('WA', u.hp62(x.hp), x.nama, '', u.isi(b.pesan, v), 'BLAST', x.id || '', b.id, '');
    }));
    CC.env.antreanBaru(daftar.length);
    ctx.audit('BLAST_BUAT', 'Notifikasi', b.id, null, { judul: b.judul, penerima: daftar.length, batch: ukuran });
    ctx.pesan = 'Blast dimulai: ' + daftar.length + ' nomor, ' + Math.ceil(daftar.length / ukuran) + ' batch.';
    return b;
  } };
  A['wa.blastStop'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var b = CC.wajibAda('BlastWA', p.id, 'Blast'); if (b.status !== 'Berjalan') return b;
    var n = 0; db().all('AntrianNotif').forEach(function (r) { if (r.blast_id === b.id && r.status === 'Antri') { db().update('AntrianNotif', r.id, { status: 'Batal' }); n++; } });
    CC.ubah('BlastWA', b.id, { status: 'Dihentikan', selesai: u.waktu().lokal }, ctx.me);
    ctx.audit('BLAST_STOP', 'Notifikasi', b.id, null, { dibatalkan: n }); ctx.pesan = 'Blast dihentikan. ' + n + ' pesan dibatalkan.';
    return db().get('BlastWA', b.id);
  } };
  A['wa.blastList'] = { roles: R.HR, fn: function () {
    return db().all('BlastWA').sort(function (a, b) { return a.tanggal < b.tanggal ? 1 : -1; }).slice(0, 100).map(function (b) {
      var sel = u.n(b.terkirim) + u.n(b.gagal); return Object.assign({ persen: u.n(b.total) ? Math.round(sel / u.n(b.total) * 100) : 0, sisa: Math.max(0, u.n(b.total) - sel) }, b);
    });
  } };
  A['notif.queue'] = { roles: R.HR, fn: function (ctx, p) {
    var rows = db().tail('AntrianNotif', 3000), r = { Antri: 0, Terkirim: 0, Gagal: 0, Batal: 0 };
    rows.forEach(function (x) { r[x.status] = (r[x.status] || 0) + 1; });
    var f = rows.filter(function (x) { return (!p.status || x.status === p.status) && (!p.kanal || x.kanal === p.kanal) && (!p.blastId || x.blast_id === p.blastId); });
    return { rows: f.slice(0, 300).map(function (x) { return Object.assign({}, x, { pesan: u.str(x.pesan).slice(0, 160) }); }), ringkas: r };
  } };
  A['notif.retry'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var ids = p.ids ? [].concat(p.ids) : null, n = 0;
    db().all('AntrianNotif').forEach(function (r) { if (r.status === 'Gagal' && (!ids || ids.indexOf(r.id) > -1)) { db().update('AntrianNotif', r.id, { status: 'Antri', percobaan: 0, respon: '' }); n++; } });
    if (n) { CC.env.setProp('ANTRIAN_MULAI', '2'); CC.env.setProp('ANTRIAN_ADA', '1'); CC.env.antreanBaru(n); }
    ctx.pesan = n + ' pesan diantrekan ulang.'; return { n: n };
  } };

  /* ================= CRM Kontak ================= */
  CC.crmSync = function (me) {
    var lama = db().all('CRM_Kontak'), idx = {}, baru = 0, ubah = 0, w = u.waktu().lokal;
    lama.forEach(function (k) { idx[k.sumber + ':' + k.ref_id] = k; });
    Object.keys(K.SUMBER_KONTAK).forEach(function (kode) {
      var s = K.SUMBER_KONTAK[kode];
      db().all(s.tabel).filter(function (r) { return !s.filter || s.filter(r); }).forEach(function (r) {
        var nama = r[s.nama], hp = u.hp08(r[s.hp]), email = u.str(r[s.email]).trim().toLowerCase();
        if (!nama && !hp && !email) return;
        var info = {}; (s.info || []).forEach(function (f) { info[f] = r[f]; }); if (s.status) info.status = r[s.status];
        if (kode === 'karyawan') { info.departemen = r.departemen; info.jabatan = r.jabatan; }
        var data = { nama: nama, email: email, no_wa: hp, segmen: s.segmen, sumber: kode, ref_id: r.id, email_valid: email ? (u.emailValid(email) ? 'YA' : 'TIDAK') : '', info: JSON.stringify(info), diperbarui: w };
        var ada = idx[kode + ':' + r.id];
        if (!ada) { db().insert('CRM_Kontak', [Object.assign({ id: u.id('CRM_Kontak'), tag: '', status_wa: r.StatusWA || '', cek_wa_at: r.CekWAAt || '', opt_out: 'TIDAK', catatan: '', jumlah_pesan: 0, terakhir_dihubungi: '', dibuat: w }, data)]); baru++; }
        else if (['nama', 'email', 'no_wa', 'info'].some(function (f) { return u.str(ada[f]) !== u.str(data[f]); })) {
          if (u.hp08(ada.no_wa) !== hp) { data.status_wa = r.StatusWA || ''; data.cek_wa_at = ''; }
          db().update('CRM_Kontak', ada.id, data); ubah++;
        }
      });
    });
    CC.env.setProp('CRM_SYNC_TERAKHIR', String(CC.env.now().getTime()));
    return { ditambah: baru, diperbarui: ubah, total: lama.length + baru };
  };
  A['crm.sync'] = { roles: R.HR, tulis: true, fn: function (ctx) { var r = CC.crmSync(ctx.me); ctx.pesan = 'Sinkron CRM: +' + r.ditambah + ' baru, ' + r.diperbarui + ' diperbarui.'; return r; } };
  function kontakTerlihat() { return db().all('CRM_Kontak').filter(function (k) { return u.str(k.tag).indexOf('merged→') < 0; }); }
  function duplikat(rows) { var hp = {}, em = {}; rows.forEach(function (k) { if (k.no_wa) hp[k.no_wa] = (hp[k.no_wa] || 0) + 1; if (k.email) em[k.email] = (em[k.email] || 0) + 1; }); return function (k) { return (k.no_wa && hp[k.no_wa] > 1) || (k.email && em[k.email] > 1); }; }
  A['crm.stats'] = { roles: R.HR, fn: function () {
    var rows = kontakTerlihat(), dup = duplikat(rows), w7 = u.tambahHari(u.hariIni(), -7), w30 = u.tambahHari(u.hariIni(), -30), seg = {};
    rows.forEach(function (k) { seg[k.segmen] = (seg[k.segmen] || 0) + 1; });
    return { total: rows.length, waValid: rows.filter(function (k) { return u.hpValid(k.no_wa); }).length, terdaftarWA: rows.filter(function (k) { return k.status_wa === 'Terdaftar'; }).length,
      emailValid: rows.filter(function (k) { return k.email_valid === 'YA'; }).length, belumCek: rows.filter(function (k) { return u.hpValid(k.no_wa) && !k.status_wa; }).length,
      optOut: rows.filter(function (k) { return k.opt_out === 'YA'; }).length, duplikat: rows.filter(dup).length,
      tidakBisa: rows.filter(function (k) { return !u.hpValid(k.no_wa) && k.email_valid !== 'YA'; }).length,
      baru7: rows.filter(function (k) { return u.str(k.dibuat).slice(0, 10) >= w7; }).length, dihubungi30: rows.filter(function (k) { return u.str(k.terakhir_dihubungi).slice(0, 10) >= w30; }).length,
      segmen: seg, sinkronTerakhir: Number(CC.env.prop('CRM_SYNC_TERAKHIR') || 0) };
  } };
  A['crm.list'] = { roles: R.HR, fn: function (ctx, p) {
    var rows = kontakTerlihat(), dup = duplikat(rows), q = u.str(p.cari).toLowerCase().trim();
    rows = rows.filter(function (k) {
      if (p.segmen && k.segmen !== p.segmen) return false;
      if (p.statusWA && (p.statusWA === 'Belum' ? !!k.status_wa : k.status_wa !== p.statusWA)) return false;
      if (p.emailValid && k.email_valid !== p.emailValid) return false;
      if (p.optOut && k.opt_out !== p.optOut) return false;
      if (p.tag && u.str(k.tag).split(',').map(function (x) { return x.trim(); }).indexOf(p.tag) < 0) return false;
      if (p.duplikat && !dup(k)) return false;
      if (q && (u.str(k.nama) + ' ' + k.email + ' ' + k.no_wa).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return u.str(a.nama).localeCompare(u.str(b.nama)); });
    var per = Math.min(200, u.int(p.per) || 50), hal = Math.max(1, u.int(p.halaman) || 1), tag = {};
    kontakTerlihat().forEach(function (k) { u.str(k.tag).split(',').forEach(function (t) { t = t.trim(); if (t && t.indexOf('merged') < 0) tag[t] = 1; }); });
    return { rows: rows.slice((hal - 1) * per, hal * per).map(function (k) { return Object.assign({}, k, { info: u.json(k.info, {}), duplikat: dup(k) }); }), total: rows.length, halaman: hal, per: per, tag: Object.keys(tag).sort() };
  } };
  A['crm.detail'] = { roles: R.HR, fn: function (ctx, p) {
    var k = CC.wajibAda('CRM_Kontak', p.id, 'Kontak'), hp = u.hp62(k.no_wa), em = u.str(k.email).toLowerCase();
    var pesan = db().tail('AntrianNotif', 3000).filter(function (x) { return (hp && x.tujuan === hp) || (em && u.str(x.tujuan).toLowerCase() === em); }).slice(0, 50)
      .map(function (x) { return { waktu: x.dikirim || x.dibuat, kanal: x.kanal, ringkasan: (x.subjek ? x.subjek + ': ' : '') + u.str(x.pesan).slice(0, 140), status: x.status, jenis: 'otomatis' }; });
    var inter = db().all('CRM_Interaksi').filter(function (x) { return x.id_kontak === k.id; }).map(function (x) { return { waktu: x.tanggal, kanal: x.kanal, ringkasan: x.ringkasan, oleh: x.oleh, jenis: 'manual' }; });
    return { kontak: Object.assign({}, k, { info: u.json(k.info, {}) }), timeline: inter.concat(pesan).sort(function (a, b) { return u.str(a.waktu) < u.str(b.waktu) ? 1 : -1; }) };
  } };
  A['crm.save'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var k = CC.wajibAda('CRM_Kontak', p.id, 'Kontak'), patch = {};
    if (p.tag !== undefined) patch.tag = u.bersih([].concat(p.tag).join(','), 200);
    if (p.catatan !== undefined) patch.catatan = u.bersih(p.catatan, 1000);
    if (p.opt_out !== undefined) patch.opt_out = p.opt_out === 'YA' || p.opt_out === true ? 'YA' : 'TIDAK';
    if (k.sumber === 'manual') {
      if (p.nama !== undefined) patch.nama = u.bersih(p.nama, 100);
      if (p.no_wa !== undefined) { if (p.no_wa && !u.hpValid(p.no_wa)) throw G('VALIDATION', 'Nomor WA tidak valid.'); patch.no_wa = u.hp08(p.no_wa); }
      if (p.email !== undefined) { if (p.email && !u.emailValid(p.email)) throw G('VALIDATION', 'Email tidak valid.'); patch.email = u.str(p.email).toLowerCase(); patch.email_valid = p.email ? 'YA' : ''; }
    }
    patch.diperbarui = u.waktu().lokal;
    db().update('CRM_Kontak', k.id, patch);
    ctx.pesan = 'Kontak disimpan.'; return db().get('CRM_Kontak', k.id);
  } };
  A['crm.bulk'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var ids = [].concat(p.ids || []), n = 0, nilai = u.bersih(p.nilai, 40);
    ids.forEach(function (id) {
      var k = db().get('CRM_Kontak', id); if (!k) return;
      var tag = u.str(k.tag).split(',').map(function (x) { return x.trim(); }).filter(Boolean), patch = {};
      if (p.aksi === 'tag' && nilai && tag.indexOf(nilai) < 0) { tag.push(nilai); patch.tag = tag.join(','); }
      else if (p.aksi === 'untag') patch.tag = tag.filter(function (t) { return t !== nilai; }).join(',');
      else if (p.aksi === 'optout') patch.opt_out = 'YA';
      else if (p.aksi === 'optin') patch.opt_out = 'TIDAK';
      else if (p.aksi === 'hapusManual' && k.sumber === 'manual') { db().hapus('CRM_Kontak', id); n++; return; }
      if (Object.keys(patch).length) { db().update('CRM_Kontak', id, patch); n++; }
    });
    ctx.audit('CRM_BULK', 'CRM', p.aksi, null, { jumlah: n, nilai: nilai }); ctx.pesan = n + ' kontak diperbarui.'; return { n: n };
  } };
  A['crm.interaksi'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var k = CC.wajibAda('CRM_Kontak', p.id_kontak, 'Kontak'); u.wajib(p, { ringkasan: 'Ringkasan' });
    db().append('CRM_Interaksi', [{ id: u.id('CRM_Interaksi'), id_kontak: k.id, kanal: ['Telepon', 'WA Manual', 'Kunjungan', 'Catatan', 'Email Manual'].indexOf(p.kanal) > -1 ? p.kanal : 'Catatan',
      arah: p.arah === 'Masuk' ? 'Masuk' : 'Keluar', ringkasan: u.bersih(p.ringkasan, 1000), ref_id: '', oleh: ctx.me.nama, tanggal: u.waktu().lokal }]);
    db().update('CRM_Kontak', k.id, { terakhir_dihubungi: u.waktu().lokal });
    ctx.pesan = 'Interaksi dicatat.'; return true;
  } };
  A['crm.import'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var ada = {}; db().all('CRM_Kontak').forEach(function (k) { if (k.no_wa) ada[k.no_wa] = 1; if (k.email) ada[k.email] = 1; });
    var n = 0, lewat = 0, w = u.waktu().lokal;
    (p.rows || []).slice(0, 3000).forEach(function (r) {
      var hp = u.hp08(r.wa || r.no_wa || r.hp), em = u.str(r.email).trim().toLowerCase();
      if ((!u.hpValid(hp) && !u.emailValid(em)) || (hp && ada[hp]) || (em && ada[em])) { lewat++; return; }
      db().insert('CRM_Kontak', [{ id: u.id('CRM_Kontak'), nama: u.bersih(r.nama, 100), email: em, no_wa: u.hpValid(hp) ? hp : '', segmen: u.bersih(r.segmen || 'Kontak Luar', 40), sumber: 'manual', ref_id: hp || em,
        tag: u.bersih(r.tag, 100), status_wa: '', cek_wa_at: '', email_valid: em ? (u.emailValid(em) ? 'YA' : 'TIDAK') : '', opt_out: 'TIDAK', catatan: '', jumlah_pesan: 0, terakhir_dihubungi: '', info: '{}', dibuat: w, diperbarui: w }]);
      if (hp) ada[hp] = 1; if (em) ada[em] = 1; n++;
    });
    ctx.audit('CRM_IMPORT', 'CRM', '', null, { masuk: n, dilewati: lewat }); ctx.pesan = n + ' kontak diimpor, ' + lewat + ' dilewati (ganda/tidak valid).';
    return { masuk: n, dilewati: lewat };
  } };
  A['crm.merge'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var utama = CC.wajibAda('CRM_Kontak', p.utama, 'Kontak utama'), tag = u.str(utama.tag).split(',').filter(Boolean), jml = u.n(utama.jumlah_pesan), cat = [utama.catatan];
    [].concat(p.gabung || []).forEach(function (id) {
      var k = db().get('CRM_Kontak', id); if (!k || k.id === utama.id) return;
      u.str(k.tag).split(',').filter(Boolean).forEach(function (t) { if (tag.indexOf(t) < 0 && t.indexOf('merged') < 0) tag.push(t); });
      jml += u.n(k.jumlah_pesan); if (k.catatan) cat.push(k.catatan);
      db().update('CRM_Kontak', k.id, { tag: 'merged→' + utama.id });
    });
    db().update('CRM_Kontak', utama.id, { tag: tag.join(','), jumlah_pesan: jml, catatan: cat.filter(Boolean).join(' | ').slice(0, 1000) });
    ctx.audit('CRM_MERGE', 'CRM', utama.id, null, { gabung: p.gabung }); ctx.pesan = 'Kontak digabung.'; return true;
  } };
  A['crm.export'] = { roles: R.HR, fn: function (ctx) {
    CC.audit(ctx.me, 'CRM_EXPORT', 'CRM', '', null, null);
    return kontakTerlihat().map(function (k) { var i = u.json(k.info, {}); return { Nama: k.nama, Email: k.email, WhatsApp: k.no_wa, Segmen: k.segmen, Tag: k.tag, StatusWA: k.status_wa, OptOut: k.opt_out, Departemen: i.departemen || '', TerakhirDihubungi: k.terakhir_dihubungi, JumlahPesan: k.jumlah_pesan }; });
  } };
  /* Dipanggil prosesor antrean setelah kirim */
  CC.crmCatatKirim = function (tujuan) {
    if (!tujuan.length) return;
    var set = {}; tujuan.forEach(function (t) { set[t] = (set[t] || 0) + 1; });
    var w = u.waktu().lokal;
    db().all('CRM_Kontak').forEach(function (k) {
      var n = (k.no_wa && set[u.hp62(k.no_wa)]) || (k.email && set[k.email]) || 0;
      if (n) db().update('CRM_Kontak', k.id, { jumlah_pesan: u.n(k.jumlah_pesan) + n, terakhir_dihubungi: w });
    });
  };
})(CC);
