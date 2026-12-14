/* =====================================================================
 * HR-Core · Kerangka aplikasi: layar masuk, shell (sidebar, header, nav bawah),
 * boot 1 panggilan, F5 tanpa menunggu, palet ⌘K, notifikasi, tambah cepat
 * ===================================================================== */
(function (w) {
  'use strict';
  var H = w.HR, UI = w.UI, esc = H.esc, F = H.F, $ = H.$, $$ = H.$$, Sesi = H.Sesi, API = H.API, Data = H.Data, Router = H.Router, Q = H.Q, T = H.T;
  H.aksi = H.aksi || {};                          // aksi cepat yang didaftarkan halaman (ajukanCuti, tambahKaryawan, …)
  var app = document.getElementById('app');

  /* ================= Layar masuk ================= */
  function layarMasuk() {
    document.title = 'Masuk · HR-Core';
    var darurat = /darurat/.test(location.hash);
    app.innerHTML = '<div class="login"><section class="login-kiri"><div class="login-logo"><span class="logo-kotak" id="lg-logo">' + ikon('building', 'l') + '</span><span id="lg-nama">HR-Core</span></div>' +
      '<div style="position:relative;z-index:1"><span class="login-pil">Platform HRIS Terpadu</span><h1>Sistem Informasi SDM Terpadu untuk Mengelola Siklus Hidup Karyawan</h1><p>Kelola absensi, cuti, penggajian, rekrutmen, hingga evaluasi kinerja dalam satu ruang kerja yang terstruktur.</p></div>' +
      '<div class="login-grid" aria-hidden="true"><span></span><span></span><span></span><span></span><span>' + ikon('network', 'xl') + '</span><span></span><span></span><span></span><span></span></div>' +
      '<div class="login-kaki"><span>© ' + new Date().getFullYear() + ' HR-Core</span><span>•</span><span>Sesi terenkripsi HMAC</span></div></section>' +
      '<section class="login-kanan"><div class="login-kartu" id="lg-kartu">' + (darurat ? formDarurat() : formEmail()) + '</div></section></div>';
    API.hangatkan('masuk');
    Q('auth.config', {}, { ttl: 300000 }).then(function (c) {
      if (c.nama) { $('#lg-nama').textContent = c.nama; }
      if (c.logo) $('#lg-logo').innerHTML = '<img src="' + esc(c.logo) + '" alt="">';
      if (!darurat && c.googleClientId) pasangGoogle(c.googleClientId);
      if (!darurat && !c.loginEmail) { var f = $('#lg-email-blok'); if (f) f.hidden = true; }
    }).catch(function (e) { var k = $('#lg-galat'); if (k) { k.hidden = false; k.textContent = e.message; } });
    pasangAksiMasuk();
  }
  function formEmail() {
    return '<h2>Masuk ke HR-Core</h2><p class="sub">Gunakan akun perusahaan Anda yang terdaftar</p>' + (H.DEMO ? demoPita() : '') +
      '<div class="pita bad mb-s" id="lg-galat" hidden></div><form id="lg-form"><div id="lg-email-blok"><div class="f"><label for="lg-email">Email Perusahaan</label><input id="lg-email" type="email" autocomplete="username" placeholder="nama@perusahaan.co.id" required></div>' +
      '<div class="f mt-s" id="lg-sandi-blok" hidden><label for="lg-sandi">Kata sandi</label><input id="lg-sandi" type="password" autocomplete="current-password" placeholder="Kata sandi"></div>' +
      '<button class="btn penuh mt" id="lg-lanjut" type="submit" style="min-height:52px">Lanjutkan dengan Email ' + ikon('arrow-right', 's') + '</button></div>' +
      '<div id="lg-google-blok" hidden><div class="pemisah">atau</div><div id="lg-google" style="display:flex;justify-content:center"></div></div></form>' +
      '<p class="muted kecil" style="text-align:center;margin:22px 0 0">Hubungi HR Admin jika akun Anda belum terdaftar.</p>';
  }
  function formDarurat() {
    return '<h2>Akses Darurat</h2><p class="sub">Khusus Superadmin. Kredensial tersimpan di Script Properties.</p><div class="pita bad mb-s" id="lg-galat" hidden></div>' +
      '<form id="lg-darurat"><div class="f"><label>Nama pengguna</label><input id="dr-user" autocomplete="username" value="darurat"></div><div class="f mt-s"><label>Kata sandi</label><input id="dr-sandi" type="password" autocomplete="current-password"></div>' +
      '<button class="btn penuh mt" type="submit" style="min-height:52px">' + ikon('shield', 's') + ' Masuk</button></form><p style="text-align:center;margin-top:18px"><a href="#/masuk" data-muat-ulang>Kembali ke login biasa</a></p>';
  }
  function demoPita() {
    return '<div class="demo-pita"><b>Mode demo</b> — data contoh tersimpan di browser ini. Pilih peran untuk mencoba:<div class="demo-peran">' +
      '<button class="btn sm" data-demo="olivia.rahmani@contoh.id">HR Admin</button><button class="btn sm kedua" data-demo="budi.santoso@contoh.id">Manager</button><button class="btn sm garis" data-demo="andi.wijaya@contoh.id">Karyawan</button><button class="btn sm garis" data-demo="darurat">Superadmin</button></div></div>';
  }
  function pasangAksiMasuk() {
    var kartu = $('#lg-kartu');
    kartu.addEventListener('click', function (e) { var b = e.target.closest('[data-demo]'); if (!b) return; if (b.dataset.demo === 'darurat') masuk({ username: 'darurat', sandi: 'DemoDarurat123' }, b, 'auth.darurat'); else masuk({ email: b.dataset.demo, sandi: 'Demo12345' }, b); });
    var f = $('#lg-form');
    if (f) f.addEventListener('submit', function () {
      var em = $('#lg-email').value.trim(), sb = $('#lg-sandi-blok');
      if (!em) return;
      if (sb.hidden) { sb.hidden = false; $('#lg-lanjut').innerHTML = 'Masuk ' + ikon('arrow-right', 's'); $('#lg-sandi').focus(); return; }
      masuk({ email: em, sandi: $('#lg-sandi').value }, $('#lg-lanjut'));
    });
    var d = $('#lg-darurat');
    if (d) d.addEventListener('submit', function () { masuk({ username: $('#dr-user').value.trim(), sandi: $('#dr-sandi').value }, d.querySelector('button'), 'auth.darurat'); });
  }
  function pasangGoogle(cid) {
    var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = function () {
      try {
        google.accounts.id.initialize({ client_id: cid, callback: function (r) { masuk({ idToken: r.credential }, null, 'auth.google'); } });
        $('#lg-google-blok').hidden = false;
        google.accounts.id.renderButton($('#lg-google'), { theme: 'outline', size: 'large', width: Math.min(400, $('#lg-kartu').clientWidth - 80), text: 'signin_with', locale: 'id' });
      } catch (e) { console.warn(e); }
    };
    document.head.appendChild(s);
  }
  function masuk(data, btn, aksi) {
    aksi = aksi || 'auth.login';
    data.appUrl = location.origin + location.pathname;
    var g = $('#lg-galat'); if (g) g.hidden = true;
    Data.hapusSemua();
    var awal = Router.hal.dashboard && Router.hal.dashboard.muat ? Router.hal.dashboard.muat({}) : [];
    var p = T(aksi, data, { lengkap: true, sesudah: [['auth.boot', {}]].concat(awal), tanpaPesan: true });
    (btn ? UI.muatTombol(btn, p) : p).then(function (res) {
      Sesi.simpan(res.data.token, res.data.me);
      var boot = res.sesudah && res.sesudah[0];
      return boot && boot.ok ? boot.data : Sesi.muatBoot();
    }).then(function (b) {
      Sesi.terapkanBoot(b);
      if (!/^#\/(?!masuk)/.test(location.hash)) location.hash = '#/dashboard';
      mulaiShell();
    }).catch(function (e) { if (g) { g.hidden = false; g.textContent = e.message; } else UI.galat(e); });
  }

  /* ================= Shell ================= */
  var Shell = {};
  function mulaiShell() {
    var b = Sesi.boot, me = b.me, s = b.setelan || {};
    var nama = s.NAMA_PERUSAHAAN || 'HR-Core', logo = s.LOGO_URL ? '<img src="' + esc(s.LOGO_URL) + '" alt="">' : ikon('network', 'l');
    app.innerHTML = (H.DEMO ? '<div class="demo-bar">Mode demo · data contoh di browser ini · <a href="#" id="demo-reset">Atur ulang data</a> · isi URL /exec di js/config.js untuk memakai server Anda</div>' : '') +
      '<div class="offline-pita" id="offline" hidden>' + ikon('offline', 's') + ' Tidak terhubung ke server — menampilkan data terakhir</div>' +
      '<div class="shell"><aside class="side" id="side"><div class="side-merek"><span class="logo-kotak">' + logo + '</span><div><b>HR-Core</b><small>' + esc(nama) + '</small></div></div>' +
      '<nav class="side-nav" id="side-nav" aria-label="Menu utama"></nav>' +
      '<div class="side-pintas"><b>' + ikon('calendar-check', 's') + ' Pintasan Cepat</b><small>Kelola izin & cuti Anda</small><button class="btn" data-cepat="ajukanCuti">' + ikon('plus', 's') + ' Ajukan Cuti</button></div>' +
      '<button class="side-user" id="side-user">' + H.avatar(me.nama, me.foto) + '<div style="min-width:0;flex:1"><b>' + esc(me.nama) + '</b><small>' + esc(me.jabatan || me.peranLabel) + '</small></div>' + ikon('chev-down', 's') + '</button></aside>' +
      '<div class="main"><header class="head"><button class="ikon-btn head-menu" id="btn-menu" aria-label="Menu">' + ikon('menu') + '</button>' +
      '<div class="head-cari"><span>' + ikon('search') + '</span><input id="cari-global" placeholder="Cari karyawan, departemen, atau menu…" readonly><kbd>⌘K</kbd></div>' +
      '<div class="head-aksi"><button class="btn" id="btn-tambah">' + ikon('plus', 's') + '<span class="sembunyi-hp"> Tambah Cepat</span></button>' +
      '<button class="ikon-btn" id="btn-notif" aria-label="Notifikasi">' + ikon('bell') + '<span class="titik" id="notif-titik" hidden></span></button>' +
      '<a class="ikon-btn" href="#/cuti?tab=kalender" aria-label="Kalender">' + ikon('calendar') + '</a>' +
      '<a class="ikon-btn" href="' + (me.peran === 'KRY' ? '#/slip' : '#/laporan') + '" aria-label="Unduhan">' + ikon('download') + '</a>' +
      '<div class="head-org">' + H.avatar(nama, s.LOGO_URL, 's') + '<span>' + esc(nama) + '</span></div></div></header>' +
      '<main class="isi" id="isi"></main></div></div>' +
      '<nav class="bawah-nav" id="bawah-nav"><a href="#/dashboard" data-m="dashboard">' + ikon('grid') + 'Beranda</a><a href="#/absensi" data-m="absensi">' + ikon('fingerprint') + 'Absensi</a>' +
      '<a href="#/cuti" data-m="cuti">' + ikon('calendar-check') + 'Cuti</a><button id="bn-notif">' + ikon('bell') + 'Notifikasi<span class="titik" id="bn-titik" hidden></span></button><button id="bn-menu">' + ikon('menu') + 'Menu</button></nav>';
    Shell.gambarMenu();
    Shell.notifBadge({ belum: b.notif_belum });
    $('#btn-menu').onclick = $('#bn-menu').onclick = function () { Shell.laciMenu(true); };
    $('#cari-global').onclick = function () { palet(); };
    $('#btn-notif').onclick = function () { panelNotif(this); };
    $('#bn-notif').onclick = function () { panelNotif(this); };
    $('#btn-tambah').onclick = function () { tambahCepat(this); };
    $('#side-user').onclick = function () { menuPengguna(this); };
    app.addEventListener('click', function (e) { var c = e.target.closest('[data-cepat]'); if (c) { e.preventDefault(); Shell.laciMenu(false); jalankanCepat(c.dataset.cepat); } });
    var dr = $('#demo-reset'); if (dr) dr.onclick = function (e) { e.preventDefault(); UI.konfirmasi('Atur ulang data demo?', 'Semua perubahan di mode demo akan dihapus dan data contoh dibuat ulang.', { ya: 'Atur ulang', bahaya: true }).then(function (y) { if (y) { w.Demo && w.Demo.reset(); location.reload(); } }); };
    w.onhashchange = function () { Shell.laciMenu(false); UI.tutupPopover(); Router.tampilkan(); };
    Router.tampilkan();
    pollingNotif();
    /* prefetch menu teratas peran saat idle */
    Data.prefetch(b.menu.slice(0, 5).reduce(function (a, m) { var d = Router.hal[m.id]; return d && d.muat ? a.concat(d.muat({}, me)) : a; }, []));
    if (me.wajibGanti) setTimeout(function () { H.aksi.gantiSandi(true); }, 400);
    if (w.PWA) w.PWA.mulai();
  }
  Shell.gambarMenu = function () {
    var b = Sesi.boot, nav = $('#side-nav'); if (!nav) return;
    nav.innerHTML = b.menu.map(function (m) {
      var n = (b.badge || {})[m.id];
      return '<a href="#/' + m.id + '" data-m="' + m.id + '">' + ikon(m.ikon) + '<span>' + esc(m.label) + '</span>' + (n ? '<span class="lencana">' + n + '</span>' : '') + '</a>';
    }).join('');
    if (Router.kini) Shell.tandaiMenu(Router.kini.id);
  };
  Shell.tandaiMenu = function (id) {
    var alias = { profil: Sesi.peran() === 'KRY' ? 'profil' : 'karyawan' };
    $$('[data-m]').forEach(function (a) { a.classList.toggle('aktif', a.dataset.m === (alias[id] || id)); });
  };
  Shell.laciMenu = function (buka) {
    var s = $('#side'); if (!s) return; s.classList.toggle('buka', !!buka);
    var l = $('.side-lapis'); if (buka && !l) { l = document.createElement('div'); l.className = 'side-lapis'; l.onclick = function () { Shell.laciMenu(false); }; document.body.appendChild(l); } else if (!buka && l) l.remove();
  };
  Shell.notifBadge = function (n) {
    var v = n && n.belum ? n.belum : 0;
    ['#notif-titik', '#bn-titik'].forEach(function (s) { var e = $(s); if (e) { e.hidden = !v; e.textContent = v > 99 ? '99+' : v; } });
  };
  Shell.offline = function (ya) { var e = $('#offline'); if (e) e.hidden = !ya; };
  H._pasang(null, Shell); H.Shell = Shell;

  /* ---------- Notifikasi (polling adaptif hanya saat tab terlihat) ---------- */
  var aktifTerakhir = Date.now();
  ['click', 'keydown', 'touchstart', 'scroll'].forEach(function (e) { document.addEventListener(e, function () { aktifTerakhir = Date.now(); }, { passive: true }); });
  function pollingNotif() {
    var jeda = Date.now() - aktifTerakhir > 120000 ? 180000 : 60000;
    setTimeout(function () {
      if (!Sesi.boot) return;
      if (document.visibilityState === 'visible') Q('notif.inapp', {}, { paksa: true }).then(Shell.notifBadge).catch(function () { });
      pollingNotif();
    }, jeda);
  }
  function panelNotif(anchor) {
    var el = UI.popover(anchor, '<div style="padding:14px 16px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--line)"><b>Notifikasi</b><button class="tautan" id="nt-semua">Tandai semua dibaca</button></div><div id="nt-isi" style="padding:20px">' + UI.kerangka('x').slice(0, 0) + '<div class="skel" style="height:60px"></div></div>', { kelas: 'notif-list' });
    Q('notif.inapp', {}, { paksa: true }).then(function (n) {
      Shell.notifBadge(n);
      var isi = el.querySelector('#nt-isi'); if (!isi) return; isi.style.padding = '0';
      isi.innerHTML = n.daftar.length ? n.daftar.map(function (x) {
        return '<div class="notif-it ' + (x.dibaca ? '' : 'baru') + '" data-id="' + esc(x.id) + '" data-t="' + esc(x.tautan || '') + '"><span class="kpi-ikon" style="width:36px;height:36px">' + ikon('bell', 's') + '</span><div><b>' + esc(x.judul) + '</b><p>' + esc(x.pesan) + '</p><small>' + F.relatif(x.waktu) + '</small></div></div>';
      }).join('') : UI.kosongHtml('bell', 'Belum ada notifikasi', '');
      isi.onclick = function (e) { var it = e.target.closest('.notif-it'); if (!it) return; T('notif.baca', { id: it.dataset.id }, { diam: true }).catch(function () { }); UI.tutupPopover(); if (it.dataset.t) location.hash = it.dataset.t; };
    });
    el.querySelector('#nt-semua').onclick = function () { T('notif.baca', { semua: true }, { diam: true }).then(function () { Shell.notifBadge({ belum: 0 }); UI.tutupPopover(); }); };
  }

  /* ---------- Menu pengguna ---------- */
  function menuPengguna(anchor) {
    var me = Sesi.me;
    UI.popover(anchor, '<div style="padding:10px 12px"><b>' + esc(me.nama) + '</b><div class="muted kecil">' + esc(me.email) + ' · ' + esc(me.peranLabel) + '</div></div><hr>' +
      (me.id_karyawan ? '<a href="#/profil" data-tutup-pop>' + ikon('user', 's') + ' Profil saya</a>' : '') +
      (me.darurat ? '' : '<button class="it" data-tutup-pop data-cepat="gantiSandi">' + ikon('key', 's') + ' Ganti kata sandi</button>') +
      '<button class="it" data-tutup-pop data-cepat="pasangAplikasi">' + ikon('smartphone', 's') + ' Pasang aplikasi di HP</button><hr>' +
      '<button class="it" data-tutup-pop data-cepat="keluar">' + ikon('logout', 's') + ' Keluar</button><button class="it" data-tutup-pop data-cepat="keluarSemua" style="color:var(--bad)">' + ikon('lock', 's') + ' Keluar dari semua perangkat</button>');
  }
  H.aksi.keluar = function () { Sesi.hapus(); location.hash = '#/masuk'; location.reload(); };
  H.aksi.keluarSemua = function () { UI.konfirmasi('Keluar dari semua perangkat?', 'Semua sesi di HP/laptop lain akan diakhiri.', { ya: 'Keluar semua', bahaya: true }).then(function (y) { if (y) T('auth.keluarSemua', {}).finally(H.aksi.keluar); }); };
  H.aksi.pasangAplikasi = function () { if (w.PWA) w.PWA.pasang(); };
  H.aksi.gantiSandi = function (wajib) {
    UI.modal({ judul: wajib ? 'Buat kata sandi baru' : 'Ganti kata sandi', sub: wajib ? 'Demi keamanan, ganti kata sandi awal Anda sebelum melanjutkan.' : '', wajib: !!wajib, ukuran: 'sempit',
      isi: '<form>' + (wajib ? '' : '<div class="f" data-f="lama"><label>Kata sandi lama</label><input type="password" name="lama" autocomplete="current-password"><span class="galat" hidden></span></div><div style="height:12px"></div>') +
        '<div class="f" data-f="baru"><label>Kata sandi baru</label><input type="password" name="baru" autocomplete="new-password" required><span class="bantu">Minimal 8 karakter, berisi huruf dan angka.</span><span class="galat" hidden></span></div><div style="height:12px"></div>' +
        '<div class="f" data-f="ulang"><label>Ulangi kata sandi baru</label><input type="password" name="ulang" autocomplete="new-password" required><span class="galat" hidden></span></div></form>',
      tombol: (wajib ? [] : [{ label: 'Batal', kelas: 'garis' }]).concat([{ label: 'Simpan', aksi: function (m) {
        var v = UI.ambilForm(m.el); if (v.baru !== v.ulang) { UI.galatForm(m.el, { ulang: 'Tidak sama dengan kata sandi baru.' }); return false; }
        return T('auth.gantiSandi', { lama: v.lama, baru: v.baru }).then(function (r) { Sesi.simpanToken(r.token); if (Sesi.boot) { Sesi.boot.me.wajibGanti = false; Sesi.terapkanBoot(Sesi.boot); } });
      } }]) });
  };

  /* ---------- Tambah cepat (+) ---------- */
  var CEPAT = [
    ['ajukanCuti', 'Ajukan cuti / izin', 'calendar-check', ['HR', 'SA', 'MGR', 'KRY']], ['ajukanLembur', 'Ajukan lembur', 'clock', ['HR', 'SA', 'MGR', 'KRY']],
    ['absenSekarang', 'Absen sekarang', 'fingerprint', ['HR', 'SA', 'MGR', 'KRY']], ['tambahKaryawan', 'Tambah karyawan', 'user-plus', ['HR', 'SA']],
    ['buatLowongan', 'Buat lowongan', 'briefcase', ['HR', 'SA']], ['buatPengumuman', 'Buat pengumuman', 'megaphone', ['HR', 'SA']],
    ['terbitkanTagihan', 'Terbitkan tagihan', 'receipt', ['HR', 'SA']], ['catat1on1', 'Catat 1-on-1', 'chat', ['HR', 'SA', 'MGR']], ['unggahSertifikat', 'Unggah sertifikat', 'award', ['HR', 'SA', 'MGR', 'KRY']]
  ];
  function tambahCepat(anchor) {
    var p = Sesi.peran();
    UI.popover(anchor, CEPAT.filter(function (c) { return c[3].indexOf(p) > -1 && (Sesi.me.id_karyawan || ['tambahKaryawan', 'buatLowongan', 'buatPengumuman', 'terbitkanTagihan'].indexOf(c[0]) > -1); })
      .map(function (c) { return '<button class="it" data-tutup-pop data-cepat="' + c[0] + '">' + ikon(c[2], 's') + ' ' + esc(c[1]) + '</button>'; }).join(''));
  }
  function jalankanCepat(nama) {
    if (H.aksi[nama]) return H.aksi[nama]();
    var peta = { absenSekarang: '#/absensi', unggahSertifikat: '#/training?tab=sertifikat&unggah=1' };
    if (peta[nama]) location.hash = peta[nama];
  }

  /* ---------- Palet perintah (Ctrl/⌘ + K) ---------- */
  document.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && Sesi.boot) { e.preventDefault(); palet(); } });
  function palet() {
    if ($('.palet')) return;
    var m = UI.modal({ judul: '', isi: '<input id="pl-in" placeholder="Ketik nama karyawan, departemen, atau menu…" autocomplete="off"><div class="palet-hasil" id="pl-hasil"></div>', ukuran: 'palet' });
    m.el.querySelector('.modal').classList.add('palet'); m.el.querySelector('.modal-h').remove(); m.el.querySelector('.modal-b').style.padding = '0';
    var inp = m.el.querySelector('#pl-in'), hasil = m.el.querySelector('#pl-hasil'), daftar = [], pilih = 0, orang = [];
    inp.focus();
    if (Sesi.peran() !== 'KRY') UI.pilihanKaryawan().then(function (o) { orang = o; gambar(); }).catch(function () { });
    function gambar() {
      var q = inp.value.trim().toLowerCase();
      var menu = Sesi.boot.menu.filter(function (x) { return !q || x.label.toLowerCase().indexOf(q) > -1; }).map(function (x) { return { t: 'menu', h: '#/' + x.id, l: x.label, ik: x.ikon }; });
      var kr = orang.filter(function (k) { return q && (k.nama + ' ' + k.nip + ' ' + k.departemen + ' ' + k.jabatan).toLowerCase().indexOf(q) > -1; }).slice(0, 8)
        .map(function (k) { return { t: 'orang', h: '#/karyawan/' + k.id, l: k.nama, s: k.jabatan + ' · ' + k.departemen, k: k }; });
      daftar = kr.concat(menu); pilih = Math.min(pilih, Math.max(0, daftar.length - 1));
      hasil.innerHTML = (kr.length ? '<h5>Karyawan</h5>' : '') + daftar.map(function (x, i) {
        return (x.t === 'menu' && (i === kr.length) ? '<h5>Menu</h5>' : '') + '<div class="it ' + (i === pilih ? 'aktif' : '') + '" data-i="' + i + '">' + (x.t === 'orang' ? H.avatar(x.l, x.k.foto_url, 's') : '<span class="kpi-ikon" style="width:32px;height:32px">' + ikon(x.ik, 's') + '</span>') + '<div><b>' + esc(x.l) + '</b>' + (x.s ? '<div class="muted kecil">' + esc(x.s) + '</div>' : '') + '</div></div>';
      }).join('') || UI.kosongHtml('search', 'Tidak ditemukan', '');
    }
    inp.oninput = function () { pilih = 0; gambar(); };
    inp.onkeydown = function (e) {
      if (e.key === 'ArrowDown') { pilih = Math.min(daftar.length - 1, pilih + 1); gambar(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { pilih = Math.max(0, pilih - 1); gambar(); e.preventDefault(); }
      else if (e.key === 'Enter' && daftar[pilih]) { m.tutup(); location.hash = daftar[pilih].h; }
    };
    hasil.onclick = function (e) { var it = e.target.closest('[data-i]'); if (it) { m.tutup(); location.hash = daftar[+it.dataset.i].h; } };
    gambar();
  }

  /* ================= Mulai ================= */
  function mulai() {
    if (/^#\/?masuk/.test(location.hash) && !Sesi.muat()) return layarMasuk();
    if (!Sesi.muat()) return layarMasuk();
    var lama = Sesi.bootTersimpan();
    if (lama) {                                                 // F5: 0 menunggu
      Sesi.terapkanBoot(lama); Data.pulihkanSesi(); mulaiShell();
      API.panggil('auth.boot', {}, { diam: true }).then(function (b) {
        if (H.hashData(b) !== H.hashData(lama)) { Sesi.terapkanBoot(b); Shell.gambarMenu(); }
      }).catch(function (er) { if (er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message); });
      return;
    }
    app.innerHTML = '<div style="display:grid;place-items:center;min-height:100vh"><div style="text-align:center"><span class="logo-kotak" style="margin:0 auto 14px">' + ikon('network', 'l') + '</span><div class="muted">Memuat HR-Core…</div></div></div>';
    API.hangatkan('boot');
    Sesi.muatBoot().then(mulaiShell).catch(function (er) { if (er.code === 'AUTH_REQUIRED') { Sesi.hapus(); layarMasuk(); } else app.innerHTML = '<div class="galat-hal">' + UI.kosongHtml('offline', 'Tidak dapat terhubung', esc(er.message), '<button class="btn" data-muat-ulang>Coba lagi</button>') + '</div>'; });
  }
  H.mulai = function () { (H.DEMO && w.Demo ? w.Demo.siapkan() : Promise.resolve()).then(mulai).catch(function (e) { app.innerHTML = '<div class="galat-hal">' + UI.kosongHtml('alert', 'Gagal memulai', esc(e.message)) + '</div>'; console.error(e); }); };
})(window);
