/* =====================================================================
 * HR-Core · Autentikasi, boot, akun pengguna, rahasia, notifikasi in-app
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var A = CC.A, u = CC.u, K = CC.K;
  var R = { SEMUA: ['SA', 'HR', 'MGR', 'KRY'], HR: ['SA', 'HR'], HRM: ['SA', 'HR', 'MGR'], SA: ['SA'] };  /* literal: aman urutan muat berkas GAS */
  function G(c, m, f) { return CC.galat(c, m, f); }
  function db() { return CC.env.db; }

  function akunByEmail(email) {
    email = u.str(email).trim().toLowerCase();
    return db().all('Akun_Pengguna').filter(function (a) { return u.str(a.email).toLowerCase() === email; })[0] || null;
  }
  function meDariAkun(a) { return { id: a.id, peran: a.peran, nama: a.nama, email: a.email, id_karyawan: a.id_karyawan, wajibGanti: u.ya(a.wajib_ganti_sandi) }; }
  function hasilLogin(a, ctx, p) {
    var tok = CC.buatToken(a);
    ctx.kunci(function () {
      CC.ubah('Akun_Pengguna', a.id, { terakhir_login: u.waktu().lokal }, a);
      if ((a.peran === 'HR' || a.peran === 'SA') && p.appUrl && /^https:\/\//.test(p.appUrl) && CC.set('APP_URL', '') !== p.appUrl) CC.setSimpan('APP_URL', u.bersih(p.appUrl, 200));
      CC.audit(meDariAkun(a), 'LOGIN', 'Keamanan', a.id, null, { metode: p._metode || 'email' });
    });
    return { token: tok, me: meDariAkun(a) };
  }
  function cekKunciGagal(kunci) {
    var t = Number(CC.env.cacheGet('kunci_' + kunci) || 0);
    if (t > Date.now()) throw G('LOCKED', 'Terlalu banyak percobaan. Coba lagi ' + Math.ceil((t - Date.now()) / 60000) + ' menit lagi.');
  }
  function catatGagal(kunci) {
    var n = Number(CC.env.cacheGet('gagal_' + kunci) || 0) + 1;
    CC.env.cachePut('gagal_' + kunci, n, 900);
    if (n >= 5) { CC.env.cachePut('kunci_' + kunci, Date.now() + 15 * 60000, 900); CC.env.cacheDel('gagal_' + kunci); }
    CC.env.sleep(400);
    return n;
  }

  /* ---------- Konfigurasi publik untuk layar masuk ---------- */
  A['auth.config'] = { publik: true, fn: function () {
    return { nama: CC.set('NAMA_PERUSAHAAN'), logo: CC.set('LOGO_URL', ''), googleClientId: CC.env.prop('GOOGLE_CLIENT_ID') || '',
      loginEmail: CC.set('LOGIN_EMAIL_AKTIF') === 'YA', portalKarier: CC.set('PORTAL_KARIER_AKTIF') === 'YA', mode: CC.env.mode };
  } };

  /* ---------- Masuk dengan email + kata sandi ---------- */
  A['auth.login'] = { publik: true, tulis: 'manual', fn: function (ctx, p) {
    u.wajib(p, { email: 'Email', sandi: 'Kata sandi' });
    if (CC.set('LOGIN_EMAIL_AKTIF') !== 'YA') throw G('FORBIDDEN', 'Login email dinonaktifkan. Gunakan Masuk dengan Google.');
    var email = u.str(p.email).trim().toLowerCase();
    cekKunciGagal(email);
    var a = akunByEmail(email);
    var ok = a && a.pass_hash && a.pass_salt && u.samaAman(u.hashSandi(p.sandi, a.pass_salt), a.pass_hash);
    if (!ok) {
      var n = catatGagal(email);
      throw G('AUTH_FAILED', 'Email atau kata sandi salah.' + (n >= 3 && n < 5 ? ' Sisa percobaan: ' + (5 - n) + '.' : ''));
    }
    if (a.status_aktif !== 'Aktif') throw G('FORBIDDEN', 'Akun Anda nonaktif. Hubungi HR Admin.');
    CC.env.cacheDel('gagal_' + email);
    p._metode = 'email';
    return hasilLogin(a, ctx, p);
  } };

  /* ---------- Masuk dengan Google (ID token diverifikasi di server) ---------- */
  A['auth.google'] = { publik: true, tulis: 'manual', fn: function (ctx, p) {
    var cid = CC.env.prop('GOOGLE_CLIENT_ID');
    if (!cid) throw G('SETUP', 'Login Google belum dikonfigurasi. Masuk dengan email atau akses darurat, lalu isi Client ID di Pengaturan → Keamanan.');
    if (!p.idToken) throw G('VALIDATION', 'Token Google kosong.');
    var r = CC.env.http({ url: 'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(p.idToken), method: 'get' });
    if (r.code !== 200) throw G('AUTH_FAILED', 'Token Google tidak valid atau kedaluwarsa.');
    var t = u.json(r.body, {});
    if (t.aud !== cid) throw G('AUTH_FAILED', 'Token Google bukan untuk aplikasi ini.');
    if (['accounts.google.com', 'https://accounts.google.com'].indexOf(t.iss) < 0) throw G('AUTH_FAILED', 'Penerbit token tidak dikenal.');
    if (String(t.email_verified) !== 'true') throw G('AUTH_FAILED', 'Email Google belum terverifikasi.');
    if (Number(t.exp) * 1000 < CC.env.now().getTime()) throw G('AUTH_FAILED', 'Token Google kedaluwarsa.');
    var a = akunByEmail(t.email);
    if (!a) throw G('FORBIDDEN', 'Email ' + t.email + ' belum terdaftar. Hubungi HR Admin.');
    if (a.status_aktif !== 'Aktif') throw G('FORBIDDEN', 'Akun Anda nonaktif. Hubungi HR Admin.');
    p._metode = 'google';
    return hasilLogin(a, ctx, p);
  } };

  /* ---------- Akses darurat (Script Properties, terkunci 15 menit setelah 5× gagal) ---------- */
  A['auth.darurat'] = { publik: true, tulis: 'manual', fn: function (ctx, p) {
    cekKunciGagal('darurat');
    var user = CC.env.prop('EMERGENCY_USER'), hash = CC.env.prop('EMERGENCY_PASS_HASH'), salt = CC.env.prop('EMERGENCY_SALT');
    if (!user || !hash || !salt) throw G('SETUP', 'Akses darurat belum dikonfigurasi. Jalankan setupAppEnvironment().');
    var ok = u.samaAman(u.str(p.username), user) && u.samaAman(u.hashSandi(u.str(p.sandi), salt), hash);
    if (!ok) {
      var n = catatGagal('darurat');
      ctx.kunci(function () { CC.audit({ id: 'darurat', nama: 'Akses Darurat' }, 'LOGIN_DARURAT_GAGAL', 'Keamanan', '', null, { percobaan: n }); });
      throw G('AUTH_FAILED', 'Nama pengguna atau kata sandi salah.' + (n >= 3 && n < 5 ? ' Sisa percobaan: ' + (5 - n) + '.' : ''));
    }
    CC.env.cacheDel('gagal_darurat');
    var me = { id: 'darurat', peran: 'SA', nama: 'Akses Darurat', email: 'darurat', id_karyawan: '', darurat: true };
    ctx.kunci(function () {
      if (p.appUrl && /^https:\/\//.test(p.appUrl) && CC.set('APP_URL', '') !== p.appUrl) CC.setSimpan('APP_URL', u.bersih(p.appUrl, 200));
      CC.audit(me, 'LOGIN_DARURAT', 'Keamanan', '', null, null);
    });
    return { token: CC.buatToken({ id: 'darurat', peran: 'SA' }, true), me: me };
  } };

  /* ---------- Boot: semua kebutuhan kerangka aplikasi dalam 1 panggilan ---------- */
  A['auth.boot'] = { roles: R.SEMUA, fn: function (ctx) {
    var me = ctx.me, k = me.id_karyawan ? CC.karyawan(me.id_karyawan) : null;
    var menu = K.MENU.filter(function (m) { return m.roles.indexOf(me.peran) > -1; }).map(function (m) {
      return { id: m.id, label: me.peran === 'KRY' && m.labelKry ? m.labelKry : m.label, ikon: m.ikon };
    });
    if (me.peran === 'KRY') menu.splice(1, 0, { id: 'profil', label: 'Profil Saya', ikon: 'user' });
    var setelan = {}; K.SETTING_PUBLIK.forEach(function (s) { setelan[s] = CC.set(s); });
    var notif = db().all('Notifikasi').filter(function (n) { return n.id_akun === me.id && !n.dibaca; }).length;
    return {
      me: { id: me.id, nama: me.nama, email: me.email, peran: me.peran, peranLabel: K.PERAN[me.peran], id_karyawan: me.id_karyawan,
        darurat: !!me.darurat, wajibGanti: !!me.wajibGanti,
        foto: k ? k.foto_url : '', jabatan: k ? k.jabatan : (me.darurat ? 'Superadmin' : ''), departemen: k ? k.departemen : '' },
      menu: menu, badge: badge(me), notif_belum: notif, setelan: setelan, master: masterRingkas(), versiServer: 1
    };
  } };
  function badge(me) {
    var b = {}, pg = db().all('Pengajuan');
    if (CC.isHR(me)) b.cuti = pg.filter(function (x) { return x.status === 'Menunggu HR'; }).length;
    if (me.peran === 'MGR') { var tim = CC.timIds(me); b.cuti = pg.filter(function (x) { return x.status === 'Menunggu Atasan' && tim[x.id_karyawan]; }).length; }
    if (CC.isHR(me)) b.rekrutmen = db().all('Pelamar').filter(function (x) { return x.tahap === 'Administrasi' && x.anonim !== '1'; }).length;
    if (me.id_karyawan) b.tagihan = db().all('Tagihan').filter(function (x) { return x.id_karyawan === me.id_karyawan && (x.status === 'Belum Bayar' || x.status === 'Menunggu'); }).length;
    return b;
  }
  function masterRingkas() {
    var st = db().all('Master_Struktur').filter(function (s) { return s.aktif !== 'TIDAK'; }), g = { divisi: [], departemen: [], jabatan: [], level: [] };
    st.sort(function (a, b) { return u.n(a.urutan) - u.n(b.urutan) || u.str(a.nama).localeCompare(u.str(b.nama)); }).forEach(function (s) { if (g[s.jenis]) g[s.jenis].push(s.nama); });
    g.jenisCuti = db().all('Master_Jenis_Cuti').filter(function (j) { return j.aktif !== 'TIDAK'; }).map(function (j) { return u.pilih(j, ['id', 'kode', 'nama', 'kategori', 'butuh_lampiran', 'batas_tanpa_lampiran', 'potong_saldo', 'jatah_default', 'maks_hari', 'aktif']); });
    g.shift = db().all('Jadwal_Shift').filter(function (s) { return u.ya(s.aktif); }).map(function (s) { return u.pilih(s, ['id', 'nama', 'jam_masuk', 'jam_pulang', 'toleransi_menit', 'hari_kerja']); });
    g.lokasi = db().all('Lokasi_Kantor').filter(function (s) { return u.ya(s.aktif); }).map(function (s) { return u.pilih(s, ['id', 'nama', 'lat', 'lng', 'radius_meter']); });
    g.statusKepegawaian = K.STATUS_KEPEGAWAIAN; g.ptkp = K.PTKP; g.tahap = K.TAHAP_REKRUTMEN;
    return g;
  }
  CC.masterRingkas = masterRingkas;
  A['master.data'] = { roles: R.SEMUA, fn: function () { return masterRingkas(); } };

  /* ---------- Ganti sandi / keluar ---------- */
  function cekKekuatan(s) {
    s = u.str(s);
    if (s.length < 8 || !/\d/.test(s) || !/[A-Za-z]/.test(s)) throw G('VALIDATION', 'Kata sandi minimal 8 karakter, berisi huruf dan angka.', { baru: 'Minimal 8 karakter, huruf + angka.' });
  }
  A['auth.gantiSandi'] = { roles: R.SEMUA, tulis: true, fn: function (ctx, p) {
    if (ctx.me.darurat) throw G('VALIDATION', 'Akses darurat diganti lewat Pengaturan → Keamanan.');
    var a = CC.wajibAda('Akun_Pengguna', ctx.me.id, 'Akun');
    if (!u.ya(a.wajib_ganti_sandi) && a.pass_hash) {
      if (!u.samaAman(u.hashSandi(u.str(p.lama), a.pass_salt), a.pass_hash)) throw G('VALIDATION', 'Kata sandi lama salah.', { lama: 'Kata sandi lama salah.' });
    }
    cekKekuatan(p.baru);
    var salt = CC.env.uuid(), now = CC.env.now().getTime();
    CC.ubah('Akun_Pengguna', a.id, { pass_salt: salt, pass_hash: u.hashSandi(p.baru, salt), wajib_ganti_sandi: '', rev_at: String(now - 1) }, ctx.me);
    ctx.audit('GANTI_SANDI', 'Keamanan', a.id, null, null);
    ctx.pesan = 'Kata sandi berhasil diganti.';
    return { token: CC.buatToken(a) };
  } };
  A['auth.keluarSemua'] = { roles: R.SEMUA, tulis: true, fn: function (ctx) {
    if (ctx.me.darurat) { CC.env.setProp('REV_darurat', String(CC.env.now().getTime())); return true; }
    CC.ubah('Akun_Pengguna', ctx.me.id, { rev_at: String(CC.env.now().getTime()) }, ctx.me);
    ctx.audit('KELUAR_SEMUA', 'Keamanan', ctx.me.id);
    return true;
  } };

  /* ---------- Kelola akun pengguna (RBAC) ---------- */
  function bersihAkun(a) { var o = u.pilih(a, ['id', 'email', 'id_karyawan', 'nama', 'peran', 'status_aktif', 'terakhir_login', 'created_at']); o.wajibGanti = u.ya(a.wajib_ganti_sandi); o.adaSandi = !!a.pass_hash; return o; }
  A['akun.list'] = { roles: R.HR, fn: function () {
    return db().all('Akun_Pengguna').map(bersihAkun).sort(function (a, b) { return u.str(a.nama).localeCompare(u.str(b.nama)); });
  } };
  function buatSandiAwal(a, me) {
    var s = u.sandiAcak(10), salt = CC.env.uuid();
    return { s: s, patch: { pass_salt: salt, pass_hash: u.hashSandi(s, salt), wajib_ganti_sandi: '1', rev_at: String(CC.env.now().getTime()) } };
  }
  CC.buatAkunKaryawan = function (k, peran, me) {   // dipakai juga oleh modul karyawan & rekrutmen
    var ada = akunByEmail(k.email);
    if (ada) return { akun: ada, sandi: null };
    var sa = buatSandiAwal();
    var a = CC.baru('Akun_Pengguna', Object.assign({ email: u.str(k.email).trim().toLowerCase(), id_karyawan: k.id, nama: k.nama, peran: peran || 'KRY', status_aktif: 'Aktif' }, sa.patch), me);
    CC.notifKirim('AKUN_DIBUAT', [{ penerima: { nama: k.nama, hp: k.no_hp, email: k.email }, vars: { email: a.email, sandi: sa.s }, refId: a.id }]);
    return { akun: a, sandi: sa.s };
  };
  A['akun.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { email: 'Email', peran: 'Peran' }); u.cekEmail(p, 'email');
    if (!K.PERAN[p.peran]) throw G('VALIDATION', 'Peran tidak dikenal.');
    if ((p.peran === 'SA' || p.peran === 'HR') && ctx.me.peran !== 'SA') throw G('FORBIDDEN', 'Hanya Superadmin yang dapat memberi peran HR Admin/Superadmin.');
    var email = u.str(p.email).trim().toLowerCase(), lain = akunByEmail(email);
    if (lain && lain.id !== p.id) throw G('VALIDATION', 'Email sudah dipakai akun lain.', { email: 'Email sudah terdaftar.' });
    var k = p.id_karyawan ? CC.karyawan(p.id_karyawan) : null;
    if (p.id) {
      var a = CC.wajibAda('Akun_Pengguna', p.id, 'Akun'), sebelum = bersihAkun(a);
      if ((a.peran === 'SA' || a.peran === 'HR') && ctx.me.peran !== 'SA') throw G('FORBIDDEN', 'Hanya Superadmin yang dapat mengubah akun HR Admin/Superadmin.');
      var patch = { email: email, peran: p.peran, status_aktif: p.status_aktif === 'Nonaktif' ? 'Nonaktif' : 'Aktif', id_karyawan: p.id_karyawan || '', nama: k ? k.nama : (p.nama || a.nama) };
      if (patch.peran !== a.peran || patch.status_aktif !== a.status_aktif) patch.rev_at = String(CC.env.now().getTime());
      var b = CC.ubah('Akun_Pengguna', a.id, patch, ctx.me);
      ctx.audit('AKUN_UBAH', 'Pengaturan', a.id, sebelum, bersihAkun(b));
      ctx.pesan = 'Akun diperbarui.';
      return { akun: bersihAkun(b) };
    }
    var sa = buatSandiAwal();
    var baru = CC.baru('Akun_Pengguna', Object.assign({ email: email, id_karyawan: p.id_karyawan || '', nama: k ? k.nama : u.bersih(p.nama || email, 100), peran: p.peran, status_aktif: 'Aktif' }, sa.patch), ctx.me);
    CC.notifKirim('AKUN_DIBUAT', [{ penerima: { nama: baru.nama, hp: k ? k.no_hp : '', email: email }, vars: { email: email, sandi: sa.s }, refId: baru.id }]);
    ctx.audit('AKUN_BUAT', 'Pengaturan', baru.id, null, bersihAkun(baru));
    ctx.pesan = 'Akun dibuat. Sandi awal dikirim ke email/WA (bila notifikasi aktif).';
    return { akun: bersihAkun(baru), sandiAwal: sa.s };
  } };
  A['akun.resetSandi'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var a = CC.wajibAda('Akun_Pengguna', p.id, 'Akun');
    if ((a.peran === 'SA' || a.peran === 'HR') && ctx.me.peran !== 'SA') throw G('FORBIDDEN', 'Hanya Superadmin yang dapat mereset sandi HR Admin/Superadmin.');
    var sa = buatSandiAwal();
    CC.ubah('Akun_Pengguna', a.id, sa.patch, ctx.me);
    var k = a.id_karyawan ? CC.karyawan(a.id_karyawan) : null;
    CC.notifKirim('SANDI_DIRESET', [{ penerima: { nama: a.nama, hp: k ? k.no_hp : '', email: a.email }, vars: { sandi: sa.s }, refId: a.id }]);
    ctx.audit('AKUN_RESET_SANDI', 'Pengaturan', a.id);
    return { sandi: sa.s };
  } };

  /* ---------- Rahasia (Script Properties) — allowlist, respons tersamar ---------- */
  var RAHASIA = {
    FONNTE_TOKEN: { maks: 200 },
    MIDTRANS_SERVER_KEY: { pola: /^(SB-)?Mid-server-[\w-]+$/, pesan: 'Server Key Midtrans diawali "Mid-server-" (sandbox: "SB-Mid-server-").' },
    MIDTRANS_CLIENT_KEY: { pola: /^(SB-)?Mid-client-[\w-]+$/, pesan: 'Client Key Midtrans diawali "Mid-client-" (sandbox: "SB-Mid-client-").' },
    GOOGLE_CLIENT_ID: { pola: /\.apps\.googleusercontent\.com$/, pesan: 'Client ID harus berakhiran .apps.googleusercontent.com' }
  };
  function samar(v) { v = u.str(v); return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3); }
  A['rahasia.status'] = { roles: R.SA, fn: function () {
    var o = {}; Object.keys(RAHASIA).forEach(function (k) { var v = CC.env.prop(k); o[k] = { ada: !!v, samar: k === 'GOOGLE_CLIENT_ID' ? v : samar(v) }; });
    o.EMERGENCY_USER = CC.env.prop('EMERGENCY_USER') || '';
    return o;
  } };
  A['rahasia.simpan'] = { roles: R.SA, tulis: 'manual', fn: function (ctx, p) {
    var k = u.str(p.kunci), at = RAHASIA[k];
    if (!at) throw G('VALIDATION', 'Kunci tidak diizinkan.');
    if (p.nilai === '__HAPUS__') CC.env.delProp(k);
    else {
      var v = u.str(p.nilai).trim();
      if (!v) throw G('VALIDATION', 'Nilai kosong — tidak ada yang diubah.');
      if (at.pola && !at.pola.test(v)) throw G('VALIDATION', at.pesan);
      CC.env.setProp(k, v.slice(0, at.maks || 500));
    }
    ctx.kunci(function () { ctx.audit('RAHASIA_' + (p.nilai === '__HAPUS__' ? 'HAPUS' : 'SIMPAN'), 'Keamanan', k, null, null); });
    ctx.pesan = 'Tersimpan.';
    var nv = CC.env.prop(k);
    return { kunci: k, ada: !!nv, samar: k === 'GOOGLE_CLIENT_ID' ? nv : samar(nv) };
  } };
  A['rahasia.daruratGanti'] = { roles: R.SA, tulis: 'manual', fn: function (ctx, p) {
    var user = u.bersih(p.username || 'darurat', 40), s = u.str(p.sandi);
    if (s.length < 12 || !/\d/.test(s) || !/[A-Za-z]/.test(s)) throw G('VALIDATION', 'Sandi darurat minimal 12 karakter, berisi huruf dan angka.');
    var salt = CC.env.uuid();
    CC.env.setProp('EMERGENCY_USER', user); CC.env.setProp('EMERGENCY_SALT', salt); CC.env.setProp('EMERGENCY_PASS_HASH', u.hashSandi(s, salt));
    CC.env.setProp('REV_darurat', String(CC.env.now().getTime()));
    ctx.kunci(function () { ctx.audit('DARURAT_ROTASI', 'Keamanan', '', null, null); });
    ctx.pesan = 'Kredensial darurat diganti. Sesi darurat lama dicabut.';
    return true;
  } };

  /* ---------- Notifikasi dalam aplikasi ---------- */
  A['notif.inapp'] = { roles: R.SEMUA, fn: function (ctx) {
    var all = db().all('Notifikasi').filter(function (n) { return n.id_akun === ctx.me.id; });
    all.sort(function (a, b) { return a.waktu < b.waktu ? 1 : -1; });
    return { belum: all.filter(function (n) { return !n.dibaca; }).length, daftar: all.slice(0, 40) };
  } };
  A['notif.baca'] = { roles: R.SEMUA, tulis: true, fn: function (ctx, p) {
    var n = 0;
    db().all('Notifikasi').forEach(function (x) {
      if (x.id_akun === ctx.me.id && !x.dibaca && (p.semua || x.id === p.id)) { db().update('Notifikasi', x.id, { dibaca: '1' }); n++; }
    });
    return { dibaca: n };
  } };
})(CC);
