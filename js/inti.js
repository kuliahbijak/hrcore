/* =====================================================================
 * HR-Core · Inti frontend (pola gas-scale-turbo2)
 *  API (POST text/plain tanpa preflight, ulang otomatis untuk BACA) ·
 *  Data (SWR 30 dtk, dedupe, epoch tulis, batch per tik, prefetch, sessionStorage) ·
 *  Sesi (token, boot tersimpan → F5 tanpa menunggu) · Router instan (skeleton > 90 ms)
 * ===================================================================== */
(function (w) {
  'use strict';
  var CFG = w.CONFIG || {};
  var VERSI = '1.0.0';
  /* ---------- Utilitas ---------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
  function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function hashData(d) { var s = JSON.stringify(d), h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var F = {
    rp: function (n) { n = Number(n) || 0; var neg = n < 0, s = String(Math.round(Math.abs(n))), o = ''; while (s.length > 3) { o = '.' + s.slice(-3) + o; s = s.slice(0, -3); } return (neg ? '-Rp' : 'Rp') + s + o; },
    rpRingkas: function (n) { n = Number(n) || 0; var a = Math.abs(n); return (n < 0 ? '-' : '') + (a >= 1e9 ? 'Rp' + (a / 1e9).toFixed(2).replace('.', ',') + ' M' : a >= 1e6 ? 'Rp' + (a / 1e6).toFixed(1).replace('.', ',') + ' jt' : F.rp(a)); },
    angka: function (n, d) { n = Number(n) || 0; var p = n.toFixed(d || 0).split('.'), s = p[0], o = '', neg = s[0] === '-'; if (neg) s = s.slice(1); while (s.length > 3) { o = '.' + s.slice(-3) + o; s = s.slice(0, -3); } return (neg ? '-' : '') + s + o + (p[1] && Number(p[1]) ? ',' + p[1] : ''); },
    persen: function (n) { return (Number(n) || 0).toFixed(1).replace('.', ',').replace(',0', '') + '%'; },
    tgl: function (s) { s = String(s || ''); if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return s || '–'; var p = s.slice(0, 10).split('-'); return Number(p[2]) + ' ' + BLN[Number(p[1]) - 1] + ' ' + p[0]; },
    tglPanjang: function (s) { s = String(s || ''); if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return s || '–'; var p = s.slice(0, 10).split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); return HARI[d.getUTCDay()] + ', ' + Number(p[2]) + ' ' + BULAN[Number(p[1]) - 1] + ' ' + p[0]; },
    tglJam: function (s) { s = String(s || ''); return s.length > 10 ? F.tgl(s) + ', ' + s.slice(11, 16) : F.tgl(s); },
    bulan: function (ym) { var p = String(ym).split('-'); return BULAN[Number(p[1]) - 1] + ' ' + p[0]; },
    blnPendek: function (ym) { var p = String(ym).split('-'); return BLN[Number(p[1]) - 1]; },
    relatif: function (s) {
      if (!s) return ''; var t = new Date(String(s).replace(' ', 'T') + '+07:00').getTime(), d = (Date.now() - t) / 1000;
      if (isNaN(d)) return s; if (d < 60) return 'baru saja'; if (d < 3600) return Math.floor(d / 60) + ' menit lalu'; if (d < 86400) return Math.floor(d / 3600) + ' jam lalu'; if (d < 172800) return 'kemarin'; if (d < 2592000) return Math.floor(d / 86400) + ' hari lalu'; return F.tgl(s);
    },
    inisial: function (n) { return String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (x) { return x[0]; }).join('').toUpperCase(); },
    BULAN: BULAN, BLN: BLN, HARI: HARI
  };
  function avatar(nama, url, kelas) {
    var c = 'av-c' + (Math.abs(hashData(nama || '')) % 5 + 1);
    if (url) return '<span class="av ' + (kelas || '') + '" data-c="' + c + '" data-i="' + esc(F.inisial(nama)) + '"><img src="' + esc(url) + '" alt="" loading="lazy" referrerpolicy="no-referrer"></span>';
    return '<span class="av ' + c + ' ' + (kelas || '') + '">' + esc(F.inisial(nama)) + '</span>';
  }
  function hariIniLokal() { var off = Number((Sesi.boot && Sesi.boot.setelan && Sesi.boot.setelan.ZONA_OFFSET) || 7); return new Date(Date.now() + off * 3600e3).toISOString().slice(0, 10); }

  /* ---------- Mode demo: URL belum diisi atau ?demo ---------- */
  var DEMO = !CFG.GAS_API_URL || /GANTI|XXXX/.test(CFG.GAS_API_URL) || /[?&]demo\b/.test(location.search) || localStorage.getItem('hrcore_demo') === '1';

  /* ---------- Bilah progres ---------- */
  var Muat = { n: 0, el: null, t: null,
    mulai: function () { this.el = this.el || document.getElementById('muat'); if (!this.el) return; this.n++; clearTimeout(this.t); this.el.classList.add('on'); this.el.style.width = Math.min(85, 15 + this.n * 20) + '%'; },
    selesai: function () { if (!this.el) return; this.n = Math.max(0, this.n - 1); if (this.n) return; this.el.style.width = '100%'; var e = this.el; this.t = setTimeout(function () { e.classList.remove('on'); e.style.width = '0'; }, 250); } };

  /* ---------- API ---------- */
  var BACA = {};
  function aksiBaca(daftar) { daftar.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; }); }
  aksiBaca('auth.boot auth.config master.data karyawan.list karyawan.pilihan karyawan.detail karyawan.perubahanList berkas.ambil absensi.saya absensi.rekap absensi.harian jadwal.data ' +
    'cuti.ringkas cuti.list cuti.kalender saldo.list karier.lowongan karier.status rekrutmen.data pelamar.detail onboarding.list training.data training.gap kinerja.list feedback.list ' +
    'payroll.periode komponen.list parameter.list kasbon.list slip.saya slip.html tagihan.list bayar.config info.list kebijakan.rekapBaca dash.data laporan.data pengaturan.list ' +
    'slip.templat audit.list sistem.info notif.config wa.audience wa.blastList notif.queue crm.stats crm.list crm.detail crm.export akun.list rahasia.status notif.inapp struktur.list job.status');
  function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
  ApiError.prototype = Object.create(Error.prototype);
  var API = {
    token: '', putus: false, lastMs: 0, versiServer: '', lokal: null,      /* lokal: fungsi pengganti jaringan (mode demo) */
    panggil: function (action, payload, o) {
      o = o || {};
      var self = this, req = { action: action, token: this.token, payload: payload || {} };
      if (!o.sesudah && !o.diam && !BACA[action] && action !== 'batch' && !/^auth\./.test(action)) {   // tulis + baca ulang halaman dalam 1 eksekusi
        var pakai = Object.keys(Data.dipakai).slice(0, 6);
        if (pakai.length) o.sesudah = pakai.map(function (k) { var i = k.indexOf('|'); return [k.slice(0, i), JSON.parse(k.slice(i + 1))]; });
      }
      if (o.sesudah) req.payload._sesudah = o.sesudah;
      if (!o.diam) Muat.mulai();
      return this._kirim(req, o, 0).then(function (res) {
        if (!o.diam) Muat.selesai();
        if (res.tokenBaru) { self.token = res.tokenBaru; Sesi.simpanToken(res.tokenBaru); }
        if (res.ms != null) self.lastMs = res.ms;
        if (res.v) self.versiServer = res.v;
        if (res.nq > 0) kurasNotif();
        if (!res.ok) {
          var er = res.error || {};
          if (er.code === 'AUTH_REQUIRED' && ['auth.login', 'auth.google', 'auth.darurat'].indexOf(action) < 0) Sesi.berakhir(er.message);
          throw new ApiError(er.code, er.message, er.fields);
        }
        if (!BACA[action] && action !== 'batch') Data.setelahTulis(o.sesudah, res.sesudah);
        if (res.pesan && !o.diam && !o.tanpaPesan) UI.toast(res.pesan, 'ok');
        return o.lengkap ? res : res.data;
      }, function (err) {
        if (!o.diam) Muat.selesai();
        throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
      });
    },
    _kirim: function (req, o, coba) {
      var self = this;
      if (this.lokal) return this.lokal(req);
      var ctrl = w.AbortController ? new AbortController() : null;
      var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
      var bolehUlang = BACA[req.action] || req.action === 'batch';
      return fetch(CFG.GAS_API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Respons server bukan JSON. Periksa URL /exec dan akses "Siapa saja".'); } })
        .then(function (res) {
          self.putus = false; Shell && Shell.offline && Shell.offline(false);
          if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
          return res;
        }, function (err) {
          clearTimeout(batas);
          if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
          self.putus = true; Shell && Shell.offline && Shell.offline(true);
          throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa koneksi internet.');
        });
    },
    hangatkan: function (lingkup) {
      if (DEMO || this.lokal) return;
      try { var k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return; sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_API_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { }); } catch (e) { }
    }
  };
  var kurasNotif = debounce(function () { if (Sesi.boot) Data.ambil('notif.inapp', {}, { paksa: true }).then(function (n) { Shell && Shell.notifBadge && Shell.notifBadge(n); }).catch(function () { }); }, 1500);

  /* ---------- Lapisan data: SWR + dedupe + epoch + batch + prefetch ---------- */
  var Data = {
    c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
    kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
    ambil: function (a, p, o) {
      o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
      this.dipakai[k] = 1;
      if (e && !o.paksa && !e.tulis) { if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true); return Promise.resolve(e.d); }
      return this._jaringan(a, p, k, false, o.paksa);
    },
    _jaringan: function (a, p, k, latar, segarkan) {
      var self = this, ep = this.epoch;
      if (this.inflight[k]) return this.inflight[k];
      var pp = segarkan ? Object.assign({}, p, { _fresh: true }) : p;
      var pr = this._antre(a, pp, latar).then(function (d) {
        delete self.inflight[k];
        if (ep !== self.epoch && latar) return d;
        var lama = self.c[k], h = hashData(d);
        self.c[k] = { d: d, t: Date.now(), h: h };
        self.simpanSesi();
        if (latar && lama && lama.h !== h && self.dipakai[k]) Router.segarkanDiam();
        return d;
      }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
      this.inflight[k] = pr; return pr;
    },
    _antre: function (a, p, diam) {
      var self = this;
      return new Promise(function (ok, gagal) {
        if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
        self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
      });
    },
    _kirimAntre: function () {
      var q = this.antre; this.antre = null;
      while (q && q.length) {
        var paket = q.splice(0, 10);
        if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam, tanpaPesan: true }).then(j.ok, j.gagal); continue; }
        (function (paket) {
          API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) }).then(function (hasil) {
            paket.forEach(function (j, i) {
              var r = hasil[i] || {};
              if (r.tokenBaru) { API.token = r.tokenBaru; Sesi.simpanToken(r.tokenBaru); }
              if (r.ok) j.ok(r.data);
              else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message)); }
            });
          }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
        })(paket);
      }
    },
    setelahTulis: function (minta, hasil) {
      this.epoch++; var c = this.c, self = this;
      Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
      (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
    },
    hapusSemua: function () { this.c = {}; this.inflight = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid); } catch (e) { } },
    prefetch: function (daftar, segera) {
      var self = this, f = function () { (daftar || []).forEach(function (x) { var k = self.kunci(x[0], x[1]); if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
      if (segera) f(); else if (w.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
    },
    simpanSesi: debounce(function () { try { var o = {}; Object.keys(Data.c).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { o[k] = Data.c[k]; }); sessionStorage.setItem('swr_' + Sesi.uid, JSON.stringify(o)); } catch (e) { } }, 1200),
    pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; }); } catch (e) { } }
  };
  function Q(a, p, o) { return Data.ambil(a, p, o); }
  function T(a, p, o) { return API.panggil(a, p, o); }

  /* ---------- Sesi ---------- */
  var Sesi = {
    uid: '', me: null, boot: null,
    KUNCI: DEMO ? 'hrcore_demo_tok' : 'hrcore_tok',
    muat: function () { try { var t = localStorage.getItem(this.KUNCI); if (t) { API.token = t; var b = t.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; this.uid = (JSON.parse(atob(b)) || {}).u || ''; } } catch (e) { } return !!API.token; },
    simpanToken: function (t) { API.token = t; try { localStorage.setItem(this.KUNCI, t); } catch (e) { } },
    simpan: function (token, me) { this.simpanToken(token); this.uid = me.id; this.me = me; },
    terapkanBoot: function (b) { this.boot = b; this.me = b.me; this.uid = b.me.id; try { sessionStorage.setItem('boot_' + this.uid, JSON.stringify(b)); } catch (e) { } },
    bootTersimpan: function () { try { return JSON.parse(sessionStorage.getItem('boot_' + this.uid) || 'null'); } catch (e) { return null; } },
    muatBoot: function () { return API.panggil('auth.boot', {}, { diam: true }).then(function (b) { Sesi.terapkanBoot(b); return b; }); },
    hapus: function () { Data.hapusSemua(); try { localStorage.removeItem(this.KUNCI); sessionStorage.removeItem('boot_' + this.uid); } catch (e) { } API.token = ''; this.me = null; this.boot = null; HST = {}; },
    berakhir: function (pesan) { if (!this.boot && !API.token) return; this.hapus(); UI.toast(pesan || 'Sesi berakhir. Silakan masuk kembali.', 'warn'); setTimeout(function () { location.hash = '#/masuk'; location.reload(); }, 600); },
    peran: function () { return this.me ? this.me.peran : ''; },
    isHR: function () { return this.me && (this.me.peran === 'SA' || this.me.peran === 'HR'); }
  };

  /* ---------- Router instan ---------- */
  var HST = {};                                    // state filter/tab per halaman
  var Router = {
    hal: {}, seq: 0, kini: null, tSkel: null,
    daftar: function (id, def) { this.hal[id] = def; },
    parse: function () {
      var h = (location.hash || '#/dashboard').replace(/^#\/?/, ''), bagian = h.split('?'), jalur = bagian[0].split('/').map(decodeURIComponent), q = {};
      (bagian[1] || '').split('&').forEach(function (x) { if (!x) return; var kv = x.split('='); q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); });
      return { id: jalur[0] || 'dashboard', params: jalur.slice(1), q: q };
    },
    ke: function (h) { if (location.hash === h) this.tampilkan(); else location.hash = h; },
    tampilkan: function (opsi) {
      opsi = opsi || {};
      var r = this.parse(), def = this.hal[r.id], self = this, isi = document.getElementById('isi');
      if (!isi) return;
      if (!def || (def.roles && def.roles.indexOf(Sesi.peran()) < 0)) { r = { id: 'dashboard', params: [], q: {} }; def = this.hal.dashboard; }
      var seq = ++this.seq; this.kini = r; Data.dipakai = {};
      var el = document.createElement('div'); el.className = 'isi-hal';
      var ctx = {
        el: el, q: r.q, params: r.params, id: r.id, seq: seq, st: HST[r.id] = HST[r.id] || {},
        basi: function () { return seq !== self.seq; },
        on: function (evt, sel, fn) { el.addEventListener(evt, function (e) { var t = e.target.closest(sel); if (t && el.contains(t)) fn(e, t); }); },
        aksi: function (nama, fn) { el.addEventListener('click', function (e) { var t = e.target.closest('[data-aksi="' + nama + '"]'); if (t && el.contains(t)) { e.preventDefault(); fn(t, e); } }); },
        nanti: function (fn) { (ctx._nanti = ctx._nanti || []).push(fn); },
        segarkan: function () { self.muatUlang(); }
      };
      if (!opsi.diam) {
        clearTimeout(this.tSkel);
        this.tSkel = setTimeout(function () { if (!ctx.basi() && !ctx._selesai) { isi.innerHTML = '<div class="isi-hal">' + UI.kerangka(def.kerangka || 'tabel') + '</div>'; } }, 90);
        Shell && Shell.tandaiMenu && Shell.tandaiMenu(r.id);
        document.title = (def.judul ? def.judul + ' · ' : '') + 'HR-Core';
      }
      var sy = opsi.diam ? w.scrollY : 0;
      return Promise.resolve().then(function () { return def.render(ctx); }).then(function () {
        ctx._selesai = true; clearTimeout(self.tSkel);
        if (ctx.basi()) return;
        isi.classList.remove('memuat-ulang');
        isi.innerHTML = ''; isi.appendChild(el);
        if (!opsi.diam) w.scrollTo(0, 0); else w.scrollTo(0, sy);
        (ctx._nanti || []).forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
      }).catch(function (er) {
        ctx._selesai = true; clearTimeout(self.tSkel);
        if (ctx.basi()) return;
        isi.classList.remove('memuat-ulang');
        isi.innerHTML = '<div class="isi-hal"><div class="kartu galat-hal">' + UI.kosongHtml('alert', 'Gagal memuat halaman', esc(er && er.message || er)) + '<button class="btn mt-s" data-segarkan-hal>' + ikon('refresh', 's') + ' Coba lagi</button></div></div>';
        if (er && er.code !== 'AUTH_REQUIRED') console.error(er);
      });
    },
    segarkanDiam: debounce(function () { if (Router.kini && !document.querySelector('.lapis, .laci')) Router.tampilkan({ diam: true }); }, 120),
    muatUlang: function () { var isi = document.getElementById('isi'); if (isi) isi.classList.add('memuat-ulang'); return this.tampilkan({ diam: true }); }
  };
  /* Prefetch berdasarkan niat (kursor/jari mendekati tautan menu) */
  var niat = {};
  ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a || !Sesi.boot) return;
      var id = a.getAttribute('href').slice(2).split(/[?\/]/)[0], d = Router.hal[id];
      if (!d || !d.muat || Date.now() - (niat[id] || 0) < 30000) return;
      niat[id] = Date.now(); Data.prefetch(d.muat({}, Sesi.me), true);
    }, { passive: true });
  });

  /* ---------- Berkas: unggah (base64) & unduh ---------- */
  function bacaBerkas(file, maksMB) {
    return new Promise(function (ok, gagal) {
      if (!file) return gagal(new Error('Tidak ada berkas.'));
      if (file.size > (maksMB || 5) * 1048576) return gagal(new Error('Ukuran maksimal ' + (maksMB || 5) + ' MB.'));
      var r = new FileReader(); r.onload = function () { ok({ nama: file.name, mime: file.type || 'application/octet-stream', base64: String(r.result).split(',')[1], ukuran: file.size }); }; r.onerror = function () { gagal(new Error('Gagal membaca berkas.')); };
      r.readAsDataURL(file);
    });
  }
  function kompresGambar(file, maks, kualitas) {
    return new Promise(function (ok, gagal) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(1, (maks || 1024) / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        var d = c.toDataURL('image/jpeg', kualitas || .82); ok({ nama: (file.name || 'foto').replace(/\.\w+$/, '') + '.jpg', mime: 'image/jpeg', base64: d.split(',')[1], dataUrl: d });
      };
      img.onerror = function () { gagal(new Error('Berkas gambar tidak valid.')); }; img.src = url;
    });
  }
  function unduhBase64(b64, nama, mime) {
    var bin = atob(b64), arr = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    unduhBlob(new Blob([arr], { type: mime || 'application/octet-stream' }), nama);
  }
  function unduhBlob(blob, nama) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  function cetakHtml(html, judul) {
    var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
    var d = f.contentWindow.document; d.open(); d.write(html.replace('</head>', '<title>' + esc(judul || 'Dokumen') + '</title></head>')); d.close();
    setTimeout(function () { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(function () { f.remove(); }, 3000); }, 400);
  }
  function bukaBerkas(id, nama) {
    if (!id) { UI.toast('Berkas tidak tersedia (data contoh).', 'warn'); return; }
    T('berkas.ambil', { id: id }, { tanpaPesan: true }).then(function (b) {
      var bin = atob(b.base64), arr = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([arr], { type: b.mime })), wnd = w.open(url, '_blank');
      if (!wnd) unduhBlob(new Blob([arr], { type: b.mime }), nama || b.nama);
    }).catch(function (e) { UI.toast(e.message, 'galat'); });
  }

  w.HR = { VERSI: VERSI, CFG: CFG, DEMO: DEMO, aksi: {}, $: $, $$: $$, esc: esc, F: F, avatar: avatar, debounce: debounce, jeda: jeda, hashData: hashData, hariIni: hariIniLokal,
    API: API, ApiError: ApiError, Data: Data, Q: Q, T: T, Sesi: Sesi, Router: Router, Muat: Muat, BACA: BACA, aksiBaca: aksiBaca,
    bacaBerkas: bacaBerkas, kompresGambar: kompresGambar, unduhBase64: unduhBase64, unduhBlob: unduhBlob, cetakHtml: cetakHtml, bukaBerkas: bukaBerkas, HST: function () { return HST; } };
  var UI = { toast: function (m) { console.log(m); }, kerangka: function () { return ''; }, kosongHtml: function (i, j, p) { return '<b>' + j + '</b><p>' + p + '</p>'; } };
  var Shell = null;
  /* Delegasi global pengganti handler inline (CSP tanpa 'unsafe-inline') */
  document.addEventListener('submit', function (e) { e.preventDefault(); }, true);
  document.addEventListener('error', function (e) { var i = e.target; if (i && i.tagName === 'IMG' && i.parentNode && i.parentNode.dataset && i.parentNode.dataset.c) { var p = i.parentNode; p.classList.add(p.dataset.c); p.textContent = p.dataset.i; } }, true);
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-muat-ulang],[data-segarkan-hal],[data-salin]'); if (!t) return;
    if (t.hasAttribute('data-salin')) { e.preventDefault(); UI.salinTeks(t.getAttribute('data-salin')); }
    else if (t.hasAttribute('data-segarkan-hal')) { e.preventDefault(); Router.muatUlang(); }
    else { if (t.getAttribute('href')) location.hash = t.getAttribute('href'); e.preventDefault(); location.reload(); }
  });
  w.HR._pasang = function (ui, shell) { if (ui) UI = ui; if (shell) Shell = shell; };
})(window);
