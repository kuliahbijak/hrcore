/* =====================================================================
 * HR-Core · Mode demo: logika bisnis yang SAMA dengan server (js/logika/*.js)
 * dijalankan di browser dengan database di memori (disimpan di localStorage).
 * Aktif bila js/config.js belum diisi URL /exec, atau ?demo di alamat.
 * ===================================================================== */
(function (w) {
  'use strict';
  var H = w.HR, KUNCI = 'hrcore_demo_db_v1', KUNCI_BERKAS = 'hrcore_demo_berkas';
  var ST = { t: {}, p: {}, c: {} }, berkas = {}, statusBayar = {};

  /* ---------- SHA-256 & HMAC sinkron (untuk token sesi & hash sandi di demo) ---------- */
  var K256 = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function utf8(s) { return Array.prototype.slice.call(new TextEncoder().encode(String(s))); }
  function sha256(bytes) {
    var h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], l = bytes.length, m = bytes.slice();
    m.push(0x80); while (m.length % 64 !== 56) m.push(0);
    var bits = l * 8; for (var i = 7; i >= 0; i--) m.push(i > 3 ? 0 : (bits >>> (i * 8)) & 0xff);
    var W = new Array(64);
    for (var o = 0; o < m.length; o += 64) {
      for (var t = 0; t < 16; t++) W[t] = (m[o + t * 4] << 24) | (m[o + t * 4 + 1] << 16) | (m[o + t * 4 + 2] << 8) | m[o + t * 4 + 3];
      for (t = 16; t < 64; t++) { var x = W[t - 15], y = W[t - 2]; W[t] = (((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ (x >>> 3)) + W[t - 16] + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ (y >>> 10)) + W[t - 7]) | 0; }
      var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], k = h[7];
      for (t = 0; t < 64; t++) {
        var t1 = (k + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + ((e & f) ^ (~e & g)) + K256[t] + W[t]) | 0;
        var t2 = (((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0; h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + k) | 0;
    }
    var out = []; h.forEach(function (v) { out.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff); }); return out;
  }
  function hmac(pesan, kunci) {
    var k = utf8(kunci); if (k.length > 64) k = sha256(k); while (k.length < 64) k.push(0);
    var ip = k.map(function (b) { return b ^ 0x36; }), op = k.map(function (b) { return b ^ 0x5c; });
    return sha256(op.concat(sha256(ip.concat(utf8(pesan)))));
  }
  function b64Bytes(b) { var s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
  function b64Str(s) { return b64Bytes(utf8(s)); }
  function hex(b) { return b.map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }

  /* ---------- Penyimpanan ---------- */
  function muat() { try { var o = JSON.parse(localStorage.getItem(KUNCI) || 'null'); if (o && o.t) { ST = o; ST.c = {}; return true; } } catch (e) { } return false; }
  var simpan = H.debounce(function () { try { localStorage.setItem(KUNCI, JSON.stringify({ t: ST.t, p: ST.p })); } catch (e) { console.warn('Penyimpanan demo penuh', e); } }, 400);
  function muatBerkas() { try { berkas = JSON.parse(localStorage.getItem(KUNCI_BERKAS) || '{}'); } catch (e) { berkas = {}; } }
  function simpanBerkasLokal() { try { localStorage.setItem(KUNCI_BERKAS, JSON.stringify(berkas)); } catch (e) { var k = Object.keys(berkas); if (k.length) { delete berkas[k[0]]; simpanBerkasLokal(); } } }
  function tabel(t) { if (!ST.t[t]) ST.t[t] = []; return ST.t[t]; }

  var DBD = {
    ada: function (t) { return !!w.CC.skema(t); },
    all: function (t) { return tabel(t).slice(); },
    get: function (t, id) { var r = tabel(t); for (var i = 0; i < r.length; i++) if (r[i].id === id) return r[i]; return null; },
    insert: function (t, rows) { var a = tabel(t); rows.forEach(function (r) { a.push(r); }); },
    update: function (t, id, patch) { var r = DBD.get(t, id); if (!r) throw new Error('Baris ' + id + ' tidak ada di ' + t + '.'); Object.keys(patch).forEach(function (k) { r[k] = patch[k]; }); },
    hapus: function (t, id) { var a = tabel(t); for (var i = 0; i < a.length; i++) if (a[i].id === id) { a.splice(i, 1); return; } },
    append: function (t, rows) { DBD.insert(t, rows); },
    tail: function (t, n) { return tabel(t).slice(-n).reverse(); }
  };

  /* ---------- HTTP tiruan: Midtrans & Fonnte ---------- */
  function http(r) {
    var u = r.url || '';
    if (/snap\/v1\/transactions/.test(u)) {
      var b = r.json || {}, oid = b.transaction_details.order_id; statusBayar[oid] = { status: 'pending', nominal: b.transaction_details.gross_amount };
      return { code: 201, body: JSON.stringify({ token: 'demo-' + oid, redirect_url: location.pathname + location.search + '#/bayar-demo?oid=' + encodeURIComponent(oid) + '&n=' + b.transaction_details.gross_amount + '&d=' + encodeURIComponent((b.item_details && b.item_details[0] && b.item_details[0].name) || '') }) };
    }
    if (/\/v2\/.+\/status/.test(u)) {
      var o2 = decodeURIComponent(u.split('/v2/')[1].split('/')[0]), s = statusBayar[o2] || { status: 'pending', nominal: 0 };
      return { code: 200, body: JSON.stringify({ order_id: o2, transaction_status: s.status, status_code: s.status === 'settlement' ? '200' : '201', gross_amount: s.nominal + '.00', payment_type: s.metode || 'qris', transaction_id: 'demo-trx-' + o2, fraud_status: 'accept' }) };
    }
    if (/api\.fonnte\.com\/device/.test(u)) return { code: 200, body: JSON.stringify({ status: true, device: '6281200000000', device_status: 'connect', package: 'Demo', quota: 'simulasi' }) };
    if (/api\.fonnte\.com\/validate/.test(u)) {
      var t = String((r.payload || {}).target || '').split(',').filter(Boolean), reg = [], no = [];
      t.forEach(function (x) { (Number(x.slice(-1)) % 7 === 3 ? no : reg).push(x); });
      return { code: 200, body: JSON.stringify({ status: true, registered: reg, not_registered: no }) };
    }
    if (/api\.fonnte\.com\/send/.test(u)) return { code: 200, body: JSON.stringify({ status: true, id: ['demo'] }) };
    if (/tokeninfo/.test(u)) return { code: 400, body: '{"error":"Login Google tidak tersedia di mode demo"}' };
    return { code: 0, body: 'Mode demo: koneksi keluar disimulasikan.' };
  }

  function pasangEnv() {
    var CC = w.CC;
    CC.env.mode = 'demo';
    CC.env.db = DBD;
    CC.env.now = function () { return new Date(); };
    CC.env.uuid = function () { return (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()).replace(/-/g, ''); };
    CC.env.hmac = function (s) { return b64Bytes(hmac(s, ST.p.SESSION_SECRET)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
    CC.env.hmacKey = function (s, k) { return b64Bytes(hmac(s, k)); };
    CC.env.sha512hex = function () { return 'demo'; };
    CC.env.b64 = b64Str;
    CC.env.b64url = function (s) { return b64Str(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
    CC.env.unb64url = function (s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return new TextDecoder().decode(Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); })); };
    CC.env.prop = function (k) { return ST.p[k] == null ? '' : ST.p[k]; };
    CC.env.setProp = function (k, v) { ST.p[k] = String(v); simpan(); };
    CC.env.delProp = function (k) { delete ST.p[k]; simpan(); };
    CC.env.adaRahasia = function (k) { return !!ST.p[k]; };
    CC.env.seq = function (n) { var k = 'SEQ_' + n; ST.p[k] = String(Number(ST.p[k] || 0) + 1); return Number(ST.p[k]); };
    CC.env.cacheGet = function (k) { var e = ST.c[k]; return e && e.x > Date.now() ? e.v : null; };
    CC.env.cachePut = function (k, v, t) { ST.c[k] = { v: String(v), x: Date.now() + (t || 600) * 1000 }; };
    CC.env.cacheDel = function (k) { delete ST.c[k]; };
    CC.env.antreanBaru = function () { };
    CC.env.lock = function (fn) { var r = fn(); simpan(); return r; };
    CC.env.sleep = function () { };
    CC.env.simpanBerkas = function (o) {
      var id = 'demo-' + CC.env.uuid().slice(0, 16), b64 = String(o.base64).replace(/^data:[^,]+,/, '');
      if (b64.length > 7.5e6) throw CC.galat('VALIDATION', 'Ukuran berkas maksimal 5 MB.');
      berkas[id] = { nama: o.nama, mime: o.mime, base64: b64.length < 450000 ? b64 : '' }; simpanBerkasLokal();
      return { id: id, url: o.publik && /^image\//.test(o.mime) ? 'data:' + o.mime + ';base64,' + b64 : '', ukuran: Math.round(b64.length * .75) };
    };
    CC.env.ambilBerkas = function (id) { var b = berkas[id]; if (!b || !b.base64) throw CC.galat('NOT_FOUND', 'Berkas tidak tersedia di mode demo (data contoh atau berkas besar).'); return b; };
    CC.env.pdfDariHtml = function () { return null; };
    CC.env.http = http;
    CC.env.kuotaEmail = function () { return 100; };
    /* Aksi khusus server (Antrean.gs/Migrasi.gs) → versi simulasi */
    var R = ['SA', 'HR'];
    CC.A['email.test'] = { roles: R, tulis: 'manual', fn: function (ctx, p) { ctx.pesan = 'Mode demo: email tes ke ' + p.email + ' disimulasikan.'; return true; } };
    CC.A['notif.processNow'] = { roles: R, tulis: 'manual', fn: function (ctx) { var n = kirimAntre(null, 999); ctx.pesan = 'Antrean diproses (simulasi): ' + n + ' pesan.'; return { total: n }; } };
    CC.A['wa.blastProcess'] = { roles: R, tulis: 'manual', fn: function (ctx, p) {
      var b = DBD.get('BlastWA', p.blastId) || {}; kirimAntre(p.blastId, Number(b.ukuran_batch) || 20);
      var sel = Number(b.terkirim || 0) + Number(b.gagal || 0); return Object.assign({ persen: Number(b.total) ? Math.round(sel / Number(b.total) * 100) : 0, sisa: Math.max(0, Number(b.total || 0) - sel) }, b);
    } };
    CC.A['job.status'] = { roles: R, fn: function () { return { ringkas: {}, trigger: ['pemicuMenit (simulasi)', 'pemicuHarian (simulasi)'] }; } };
    ['migrasi.pindai', 'migrasi.jalankan'].forEach(function (a) { CC.A[a] = { roles: ['SA'], tulis: 'manual', fn: function () { throw CC.galat('VALIDATION', 'Migrasi hanya tersedia saat terhubung ke server Apps Script.'); } }; });
  }
  /* Simulasi pengiriman antrean: tandai Terkirim, perbarui statistik blast & CRM */
  function kirimAntre(blastId, maks) {
    var rows = tabel('AntrianNotif').filter(function (r) { return r.status === 'Antri' && (!blastId || r.blast_id === blastId); }).slice(0, maks), now = w.CC.u.waktu().lokal, per = {};
    rows.forEach(function (r) { var ok = !(r.kanal === 'WA' && /9$/.test(r.tujuan) && Math.random() < .3); r.status = ok ? 'Terkirim' : 'Gagal'; r.respon = ok ? 'OK (simulasi)' : 'Nomor tidak aktif (simulasi)'; r.dikirim = now; if (r.blast_id) { per[r.blast_id] = per[r.blast_id] || { t: 0, g: 0 }; per[r.blast_id][ok ? 't' : 'g']++; } });
    Object.keys(per).forEach(function (id) { var b = DBD.get('BlastWA', id); if (!b) return; b.terkirim = Number(b.terkirim || 0) + per[id].t; b.gagal = Number(b.gagal || 0) + per[id].g; if (!tabel('AntrianNotif').some(function (r) { return r.blast_id === id && r.status === 'Antri'; })) { b.status = 'Selesai'; b.selesai = now; } });
    simpan(); return rows.length;
  }

  /* ---------- Muat logika & data contoh ---------- */
  function muatSkrip(src) { return new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { gagal(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s); }); }
  function siapkan() {
    return fetch('js/logika/_daftar.json?v=' + H.VERSI).then(function (r) { return r.json(); }).then(function (daftar) {
      return daftar.reduce(function (p, f) { return p.then(function () { return muatSkrip('js/logika/' + f + '?v=' + H.VERSI); }); }, Promise.resolve());
    }).then(function () {
      muatBerkas();
      var ada = muat();
      pasangEnv();
      if (!ada || !tabel('Karyawan').length) {
        ST = { t: {}, p: {}, c: {} };
        ST.p.SESSION_SECRET = b64Bytes(sha256(utf8(String(Math.random()) + Date.now())));
        var me = { id: 'setup', nama: 'Setup', email: 'setup' };
        w.CC.resetMemo(); w.CC.seedDasar(me);
        w.CC.resetMemo(); w.CC.isiContoh(me);
        w.CC.resetMemo();
        w.CC.setSimpan('BAYAR_AKTIF', 'YA'); w.CC.setSimpan('NOTIF_WA_AKTIF', 'YA');
        w.CC.setSimpan('APP_URL', location.origin + location.pathname);
        var garam = 'demo-salt'; ST.p.EMERGENCY_USER = 'darurat'; ST.p.EMERGENCY_SALT = garam; ST.p.EMERGENCY_PASS_HASH = w.CC.u.hashSandi('DemoDarurat123', garam);
        ST.p.MIDTRANS_SERVER_KEY = 'SB-Mid-server-DEMOxxxxxxxx'; ST.p.MIDTRANS_CLIENT_KEY = 'SB-Mid-client-DEMOxxxxxxxx'; ST.p.FONNTE_TOKEN = 'DEMOxxxxxxxxxxxxx';
        simpan();
      }
      H.API.lokal = jalankan;
      w.setInterval(function () { try { w.CC.resetMemo(); if (w.CC.rekonsiliasiBayar) w.CC.rekonsiliasiBayar(); kirimAntre(null, 30); } catch (e) { } }, 60000);
    });
  }
  function satu(req) { var r = w.CC.handle(JSON.parse(JSON.stringify(req))); if (r.ok && !w.CC.aksiBaca(req.action)) simpan(); return r; }
  function jalankan(req) {
    var jeda = 84 + Math.random() * 56;
    return new Promise(function (ok) {
      setTimeout(function () {
        var t0 = performance.now(), res;
        if (req.action === 'batch') res = { ok: true, data: ((req.payload || {}).calls || []).slice(0, 10).map(function (c) { return w.CC.aksiBaca(c.action) ? satu({ action: c.action, token: req.token, payload: c.payload || {} }) : { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } }; }) };
        else {
          var p = req.payload || {}, sesudah = p._sesudah; delete p._sesudah;
          res = satu(req);
          if (res.ok && sesudah) { var tok = res.tokenBaru || (res.data && res.data.token) || req.token; res.sesudah = sesudah.slice(0, 6).map(function (c) { return w.CC.aksiBaca(c[0]) ? satu({ action: c[0], token: tok, payload: c[1] || {} }) : { ok: false, error: { code: 'VALIDATION' } }; }); }
        }
        res.ms = Math.round(performance.now() - t0); res.v = H.VERSI + '-demo';
        ok(JSON.parse(JSON.stringify(res)));
      }, jeda);
    });
  }

  /* ---------- Halaman pembayaran simulasi (pengganti halaman Midtrans) ---------- */
  H.Router.daftar('bayar-demo', {
    judul: 'Pembayaran (simulasi)',
    render: function (ctx) {
      var q = ctx.q;
      ctx.el.innerHTML = '<div style="max-width:460px;margin:20px auto"><div class="kartu"><div class="baris jauh mb"><b style="font-size:18px">' + ikon('card', 's') + ' Pembayaran</b><span class="bdg warn">SIMULASI DEMO</span></div>' +
        '<p class="muted kecil">Di server sungguhan, halaman ini adalah Midtrans Snap (QRIS, VA bank, e-wallet). Di mode demo tidak ada uang yang berpindah.</p>' +
        '<div class="dl mb"><div class="k">Order</div><div class="v kode">' + H.esc(q.oid) + '</div><div class="k">Untuk</div><div class="v">' + H.esc(q.d || '') + '</div><div class="k">Total</div><div class="v"><b style="font-size:22px">' + H.F.rp(q.n) + '</b></div></div>' +
        '<div class="grid g3 mb" style="gap:8px">' + ['QRIS', 'BCA VA', 'GoPay'].map(function (m, i) { return '<label class="chip ' + (i ? '' : 'aktif') + '" style="justify-content:center"><input type="radio" name="m" value="' + m + '"' + (i ? '' : ' checked') + ' hidden>' + m + '</label>'; }).join('') + '</div>' +
        '<button class="btn penuh" data-aksi="bayar" style="min-height:50px">Bayar Sekarang (simulasi)</button><button class="btn garis penuh mt-s" data-aksi="batal">Kembali</button></div></div>';
      ctx.on('change', '[name=m]', function () { H.$$('[name=m]', ctx.el).forEach(function (r) { r.parentNode.classList.toggle('aktif', r.checked); }); });
      var kembali = function () { var id = sessionStorage.getItem('hrcore_bayar'); location.hash = '#/tagihan' + (id ? '?cek=' + id : ''); };
      ctx.aksi('bayar', function (b) { b.classList.add('memuat'); statusBayar[q.oid] = { status: 'settlement', nominal: Number(q.n), metode: (ctx.el.querySelector('[name=m]:checked') || {}).value === 'QRIS' ? 'qris' : 'bank_transfer' }; setTimeout(kembali, 900); });
      ctx.aksi('batal', kembali);
    }
  });

  w.Demo = { siapkan: siapkan, reset: function () { try { localStorage.removeItem(KUNCI); localStorage.removeItem(KUNCI_BERKAS); localStorage.removeItem('hrcore_demo_tok'); sessionStorage.clear(); } catch (e) { } } };
})(window);
