/* =====================================================================
 * HR-Core · Tagihan Karyawan & Pembayaran Online (Midtrans Snap)
 *  - Cocok untuk merchant perorangan (KTP), metode: QRIS, GoPay, VA bank, dll.
 *  - Webhook diverifikasi dari signature_key di BODY (Apps Script tidak bisa membaca header):
 *      SHA512(order_id + status_code + gross_amount + ServerKey)
 *  - Status dicek ulang ke API Midtrans; tagihan menunggu dicocokkan otomatis oleh pemicu
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var A = CC.A, u = CC.u;
  var R = { SEMUA: ['SA', 'HR', 'MGR', 'KRY'], HR: ['SA', 'HR'], HRM: ['SA', 'HR', 'MGR'], SA: ['SA'] };
  function G(c, m, f) { return CC.galat(c, m, f); }
  function db() { return CC.env.db; }
  var KATEGORI = ['Cicilan Kasbon', 'Iuran', 'Biaya Training', 'Pengganti Aset', 'Lainnya'];

  function prod() { return CC.set('MIDTRANS_MODE', 'sandbox') === 'production'; }
  function urlSnap() { return prod() ? 'https://app.midtrans.com/snap/v1/transactions' : 'https://app.sandbox.midtrans.com/snap/v1/transactions'; }
  function urlStatus(oid) { return (prod() ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com') + '/v2/' + encodeURIComponent(oid) + '/status'; }
  function authHeader() { var k = CC.env.prop('MIDTRANS_SERVER_KEY'); if (!k) throw G('SETUP', 'Server Key Midtrans belum diisi (Pengaturan → Pembayaran).'); return { Authorization: 'Basic ' + CC.env.b64(k + ':'), Accept: 'application/json' }; }
  function tampil(t, me) {
    var k = CC.karyawan(t.id_karyawan) || {};
    var o = Object.assign({}, t, { nama: k.nama, nip: k.nip, departemen: k.departemen, foto_url: k.foto_url });
    o.bisaBayar = t.id_karyawan === me.id_karyawan && (t.status === 'Belum Bayar' || t.status === 'Menunggu') && CC.set('BAYAR_AKTIF') === 'YA';
    delete o.snap_token;
    return o;
  }
  CC.logTransaksi = function (o) {
    db().append('Transaksi_Gateway', [{ id: u.id('Transaksi_Gateway'), order_id: o.order_id, id_tagihan: o.id_tagihan || '', status: o.status || '', gross_amount: o.gross_amount || '',
      payment_type: o.payment_type || '', transaction_id: o.transaction_id || '', sumber: o.sumber || '', waktu: u.waktu().lokal, ringkas: u.ringkas(o.ringkas || '', 600) }]);
  };

  /* ---------- Daftar ---------- */
  A['tagihan.list'] = { roles: R.SEMUA, fn: function (ctx, p) {
    var me = ctx.me, semua = db().all('Tagihan');
    var rows = CC.isHR(me) && p.lingkup !== 'saya' ? semua : semua.filter(function (t) { return t.id_karyawan === me.id_karyawan; });
    if (p.status) rows = rows.filter(function (t) { return t.status === p.status; });
    rows.sort(function (a, b) { return u.str(a.created_at) < u.str(b.created_at) ? 1 : -1; });
    var bl = u.hariIni().slice(0, 7), lingkup = CC.isHR(me) && p.lingkup !== 'saya' ? semua : semua.filter(function (t) { return t.id_karyawan === me.id_karyawan; });
    return { rows: rows.slice(0, 500).map(function (t) { return tampil(t, me); }), kategori: KATEGORI, aktif: CC.set('BAYAR_AKTIF') === 'YA', mode: CC.set('MIDTRANS_MODE', 'sandbox'),
      ringkas: { belum: u.jumlah(lingkup.filter(function (t) { return t.status === 'Belum Bayar' || t.status === 'Menunggu'; }), 'nominal'),
        jumlahBelum: lingkup.filter(function (t) { return t.status === 'Belum Bayar' || t.status === 'Menunggu'; }).length,
        lunasBulanIni: u.jumlah(lingkup.filter(function (t) { return t.status === 'Lunas' && u.str(t.dibayar_pada).slice(0, 7) === bl; }), 'nominal') } };
  } };

  /* ---------- Terbitkan (massal) ---------- */
  A['tagihan.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { kategori: 'Kategori', deskripsi: 'Deskripsi', nominal: 'Nominal', jatuh_tempo: 'Jatuh tempo' }); u.cekTgl(p, 'jatuh_tempo');
    var nominal = Math.round(u.n(p.nominal)); if (nominal < 1000) throw G('VALIDATION', 'Nominal minimal Rp1.000.');
    if (p.id) {
      var t = CC.wajibAda('Tagihan', p.id, 'Tagihan'); if (t.status !== 'Belum Bayar') throw G('VALIDATION', 'Tagihan yang sedang/sudah dibayar tidak dapat diubah.');
      var b = CC.ubah('Tagihan', t.id, { kategori: p.kategori, deskripsi: u.bersih(p.deskripsi, 150), nominal: nominal, jatuh_tempo: p.jatuh_tempo, order_id: '', redirect_url: '', snap_token: '' }, ctx.me);
      ctx.pesan = 'Tagihan diperbarui.'; return tampil(b, ctx.me);
    }
    var ids = [].concat(p.id_karyawan || []).filter(Boolean); if (!ids.length) throw G('VALIDATION', 'Pilih minimal satu karyawan.');
    if (p.id_kasbon) { var kb = CC.wajibAda('Kasbon', p.id_kasbon, 'Kasbon'); if (ids.length !== 1 || kb.id_karyawan !== ids[0]) throw G('VALIDATION', 'Tagihan kasbon hanya untuk pemilik kasbon.'); if (nominal > u.n(kb.sisa)) throw G('VALIDATION', 'Nominal melebihi sisa kasbon ' + u.rp(kb.sisa) + '.'); }
    var dibuat = [];
    ids.forEach(function (idK) {
      var k = CC.wajibAda('Karyawan', idK, 'Karyawan');
      var t2 = CC.baru('Tagihan', { kode: u.kodeUrut('TG'), id_karyawan: k.id, kategori: KATEGORI.indexOf(p.kategori) > -1 ? p.kategori : 'Lainnya', deskripsi: u.bersih(p.deskripsi, 150),
        nominal: nominal, jatuh_tempo: p.jatuh_tempo, status: 'Belum Bayar', id_kasbon: u.bersih(p.id_kasbon, 40) }, ctx.me);
      dibuat.push(t2);
    });
    CC.beriTahu(ids, 'TAGIHAN_TERBIT', function (k) { var t3 = dibuat.filter(function (x) { return x.id_karyawan === k.id; })[0]; return { kode: t3.kode, deskripsi: t3.deskripsi, nominal: u.rp(nominal), jatuhTempo: u.tglIndo(p.jatuh_tempo) }; },
      { judul: 'Tagihan baru: ' + u.bersih(p.deskripsi, 60), pesan: u.rp(nominal) + ' · jatuh tempo ' + u.tglIndo(p.jatuh_tempo), tautan: '#/tagihan' });
    ctx.audit('TAGIHAN_TERBIT', 'Tagihan', dibuat.map(function (x) { return x.kode; }).join(','), null, { nominal: nominal, jumlah: ids.length });
    ctx.pesan = dibuat.length + ' tagihan diterbitkan.';
    return { dibuat: dibuat.length };
  } };
  A['tagihan.batal'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var t = CC.wajibAda('Tagihan', p.id, 'Tagihan'); if (t.status === 'Lunas') throw G('VALIDATION', 'Tagihan lunas tidak dapat dibatalkan.');
    CC.ubah('Tagihan', t.id, { status: 'Batal' }, ctx.me); ctx.audit('TAGIHAN_BATAL', 'Tagihan', t.id, { status: t.status }, { status: 'Batal', alasan: p.alasan });
    ctx.pesan = 'Tagihan ' + t.kode + ' dibatalkan.'; return true;
  } };
  A['tagihan.tandaiLunas'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var t = CC.wajibAda('Tagihan', p.id, 'Tagihan'); if (t.status === 'Lunas') return true;
    u.wajib(p, { metode: 'Metode pembayaran' });
    terapkanLunas(t, { metode: u.bersih(p.metode, 40) + ' (manual)', ref: u.bersih(p.catatan, 100), sumber: 'manual' }, ctx.me);
    ctx.audit('TAGIHAN_LUNAS_MANUAL', 'Tagihan', t.id, { status: t.status }, { status: 'Lunas', metode: p.metode });
    ctx.pesan = 'Tagihan ' + t.kode + ' ditandai lunas.'; return true;
  } };

  /* ---------- Bayar: buat transaksi Snap (UrlFetch di LUAR kunci) ---------- */
  A['tagihan.bayar'] = { roles: R.SEMUA, tulis: 'manual', fn: function (ctx, p) {
    if (CC.set('BAYAR_AKTIF') !== 'YA') throw G('FORBIDDEN', 'Pembayaran online belum diaktifkan HR.');
    var t = CC.wajibAda('Tagihan', p.id, 'Tagihan'), me = ctx.me;
    if (t.id_karyawan !== me.id_karyawan) throw G('FORBIDDEN', 'Anda hanya dapat membayar tagihan sendiri.');
    if (t.status === 'Lunas') throw G('VALIDATION', 'Tagihan sudah lunas.');
    if (t.status === 'Batal') throw G('VALIDATION', 'Tagihan dibatalkan.');
    var now = CC.env.now().getTime();
    if (t.status === 'Menunggu' && t.redirect_url && u.n(t.kedaluwarsa_at) > now + 60000) return { redirect_url: t.redirect_url, token: t.snap_token, order_id: t.order_id, lama: true };
    var k = CC.karyawan(t.id_karyawan) || {}, jam = Math.max(1, u.int(CC.set('BAYAR_KEDALUWARSA_JAM', '24')));
    var oid = t.kode + '-' + u.acak(5, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
    var app = u.str(CC.set('APP_URL', '')).replace(/#.*$/, '').replace(/\/?$/, '/');
    var body = { transaction_details: { order_id: oid, gross_amount: Math.round(u.n(t.nominal)) },
      item_details: [{ id: t.kode, price: Math.round(u.n(t.nominal)), quantity: 1, name: u.str(t.deskripsi).slice(0, 50) }],
      customer_details: { first_name: u.str(k.nama).slice(0, 50), email: k.email || me.email, phone: k.no_hp || '' },
      expiry: { unit: 'hour', duration: jam } };
    if (/^https:\/\//.test(app)) body.callbacks = { finish: app + '#/tagihan?cek=' + t.id };
    var h = authHeader(); h['Content-Type'] = 'application/json';
    var r = CC.env.http({ url: urlSnap(), method: 'post', headers: h, json: body });
    var j = u.json(r.body, {});
    if (r.code !== 201 && r.code !== 200 || !j.redirect_url) throw G('GATEWAY', 'Midtrans menolak membuat transaksi: ' + ((j.error_messages || []).join('; ') || r.code));
    ctx.kunci(function () {
      CC.ubah('Tagihan', t.id, { order_id: oid, redirect_url: j.redirect_url, snap_token: j.token, status: 'Menunggu', kedaluwarsa_at: String(now + jam * 3600e3) }, me);
      CC.logTransaksi({ order_id: oid, id_tagihan: t.id, status: 'dibuat', gross_amount: body.transaction_details.gross_amount, sumber: 'snap' });
    });
    return { redirect_url: j.redirect_url, token: j.token, order_id: oid };
  } };

  /* ---------- Terapkan status dari Midtrans (idempoten, tidak pernah menurunkan Lunas) ---------- */
  function cariTagihan(oid) {
    var t = db().all('Tagihan').filter(function (x) { return x.order_id === oid; })[0];
    if (t) return t;
    var log = db().all('Transaksi_Gateway').filter(function (x) { return x.order_id === oid && x.id_tagihan; })[0];
    return log ? db().get('Tagihan', log.id_tagihan) : null;
  }
  function terapkanLunas(t, info, me) {
    CC.ubah('Tagihan', t.id, { status: 'Lunas', metode: info.metode || '', dibayar_pada: u.waktu().lokal, ref_gateway: info.ref || '' }, me);
    if (t.id_kasbon) {
      var kb = db().get('Kasbon', t.id_kasbon);
      if (kb) { var sisa = Math.max(0, u.n(kb.sisa) - u.n(t.nominal)); CC.ubah('Kasbon', kb.id, { sisa: sisa, status: sisa <= 0 ? 'Lunas' : kb.status }, me); }
    }
    CC.beriTahu([t.id_karyawan], 'PEMBAYARAN_LUNAS', { kode: t.kode, deskripsi: t.deskripsi, nominal: u.rp(t.nominal), metode: info.metode || '-' },
      { judul: 'Pembayaran ' + t.kode + ' berhasil', pesan: u.rp(t.nominal) + ' · ' + (info.metode || ''), tautan: '#/tagihan' });
    CC.beriTahuHR(null, null, { judul: 'Tagihan dibayar: ' + CC.nama(t.id_karyawan), pesan: t.kode + ' · ' + u.rp(t.nominal), tautan: '#/tagihan' });
  }
  CC.terapkanStatusBayar = function (d, sumber, me) {
    var oid = u.str(d.order_id), t = cariTagihan(oid);
    CC.logTransaksi({ order_id: oid, id_tagihan: t ? t.id : '', status: d.transaction_status, gross_amount: d.gross_amount, payment_type: d.payment_type, transaction_id: d.transaction_id, sumber: sumber,
      ringkas: u.pilih(d, ['transaction_status', 'fraud_status', 'status_code', 'payment_type', 'transaction_time', 'settlement_time']) });
    if (!t) return { ok: false, alasan: 'Tagihan tidak ditemukan untuk ' + oid };
    if (t.status === 'Lunas') return { ok: true, status: 'Lunas', tetap: true };
    var st = u.str(d.transaction_status), fraud = u.str(d.fraud_status || 'accept');
    if ((st === 'settlement' || (st === 'capture' && fraud === 'accept'))) {
      if (Math.round(u.n(d.gross_amount)) !== Math.round(u.n(t.nominal))) return { ok: false, alasan: 'Nominal tidak cocok' };
      terapkanLunas(t, { metode: (d.payment_type || 'online') + (d.va_numbers && d.va_numbers[0] ? ' ' + d.va_numbers[0].bank : ''), ref: d.transaction_id }, me);
      return { ok: true, status: 'Lunas' };
    }
    if (st === 'pending') { if (t.status !== 'Menunggu') CC.ubah('Tagihan', t.id, { status: 'Menunggu' }, me); return { ok: true, status: 'Menunggu' }; }
    if (['deny', 'cancel', 'expire', 'failure'].indexOf(st) > -1) {
      if (t.order_id === oid) CC.ubah('Tagihan', t.id, { status: 'Belum Bayar', redirect_url: '', snap_token: '', kedaluwarsa_at: '' }, me);
      return { ok: true, status: 'Belum Bayar', info: st };
    }
    if (st === 'refund' || st === 'partial_refund') { CC.ubah('Tagihan', t.id, { status: 'Dikembalikan' }, me); return { ok: true, status: 'Dikembalikan' }; }
    return { ok: true, status: t.status };
  };
  function cekStatusApi(oid) {
    var r = CC.env.http({ url: urlStatus(oid), method: 'get', headers: authHeader() });
    var j = u.json(r.body, {}); if (r.code !== 200 || !j.transaction_status) return null; return j;
  }
  A['tagihan.cek'] = { roles: R.SEMUA, tulis: 'manual', fn: function (ctx, p) {
    var t = CC.wajibAda('Tagihan', p.id, 'Tagihan');
    if (t.id_karyawan !== ctx.me.id_karyawan && !CC.isHR(ctx.me)) throw G('FORBIDDEN', 'Bukan tagihan Anda.');
    if (t.status === 'Lunas' || !t.order_id) return tampil(t, ctx.me);
    var j = cekStatusApi(t.order_id);
    if (!j) return tampil(t, ctx.me);
    var hasil = ctx.kunci(function () { return CC.terapkanStatusBayar(j, 'cek', ctx.me); });
    ctx.pesan = hasil.status === 'Lunas' ? 'Pembayaran berhasil. Terima kasih!' : hasil.status === 'Menunggu' ? 'Pembayaran belum diterima. Selesaikan sesuai instruksi.' : 'Transaksi ' + (hasil.info || 'dibatalkan') + '. Silakan bayar ulang.';
    return tampil(db().get('Tagihan', t.id), ctx.me);
  } };

  /* ---------- Webhook (HTTP Notification) — URL: <URL /exec>?hook=midtrans ---------- */
  A['bayar.webhook'] = { publik: true, tulis: 'manual', fn: function (ctx, d) {
    var key = CC.env.prop('MIDTRANS_SERVER_KEY');
    if (!key) throw G('SETUP', 'Server key belum diatur.');
    var hitung = CC.env.sha512hex(u.str(d.order_id) + u.str(d.status_code) + u.str(d.gross_amount) + key);
    if (!u.samaAman(hitung, u.str(d.signature_key))) {
      ctx.kunci(function () { CC.audit(null, 'WEBHOOK_TANDA_TANGAN_SALAH', 'Tagihan', u.str(d.order_id).slice(0, 60), null, null); });
      throw G('FORBIDDEN', 'Signature tidak valid.');
    }
    var data = d;
    try { var j = cekStatusApi(d.order_id); if (j) data = j; } catch (e) { /* tetap pakai data notifikasi bertanda tangan sah */ }
    var hasil = ctx.kunci(function () { return CC.terapkanStatusBayar(data, 'webhook', null); });
    return { diterima: true, status: hasil.status || '' };
  } };

  /* ---------- Rekonsiliasi berkala (pemicu): cek tagihan Menunggu ---------- */
  CC.rekonsiliasiBayar = function (maks) {
    if (CC.set('BAYAR_AKTIF') !== 'YA' || !CC.env.prop('MIDTRANS_SERVER_KEY')) return 0;
    var now = CC.env.now().getTime(), n = 0;
    var tunggu = db().all('Tagihan').filter(function (t) { return t.status === 'Menunggu' && t.order_id; }).slice(0, maks || 10);
    tunggu.forEach(function (t) {
      var j = null; try { j = cekStatusApi(t.order_id); } catch (e) { j = null; }
      if (j) { CC.env.lock(function () { CC.resetMemo(); CC.terapkanStatusBayar(j, 'rekonsiliasi', null); }); n++; }
      else if (u.n(t.kedaluwarsa_at) && u.n(t.kedaluwarsa_at) < now) CC.env.lock(function () { CC.ubah('Tagihan', t.id, { status: 'Belum Bayar', redirect_url: '', snap_token: '', kedaluwarsa_at: '' }, null); });
    });
    return n;
  };

  /* ---------- Konfigurasi pembayaran (status, tanpa membocorkan Server Key) ---------- */
  A['bayar.config'] = { roles: R.HR, fn: function () {
    var sk = CC.env.prop('MIDTRANS_SERVER_KEY');
    return { aktif: CC.set('BAYAR_AKTIF') === 'YA', mode: CC.set('MIDTRANS_MODE', 'sandbox'), serverKeyAda: !!sk, serverKeySamar: sk ? sk.slice(0, 8) + '••••••' + sk.slice(-3) : '',
      clientKey: CC.env.prop('MIDTRANS_CLIENT_KEY') || '', kedaluwarsaJam: CC.set('BAYAR_KEDALUWARSA_JAM', '24'),
      transaksi: db().tail('Transaksi_Gateway', 30) };
  } };
})(CC);
