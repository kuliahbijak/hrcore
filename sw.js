/* HR-Core · Service worker: aset statis cache-dulu + segarkan di latar.
 * API Google Apps Script TIDAK PERNAH di-cache (selalu ke jaringan). Naikkan VERSI setiap rilis. */
var VERSI = 'hrcore-v1.0.0';
var ASET = [     './index.html',     './karier.html',     './manifest.webmanifest',     './css/app.css',     './fonts/plus-jakarta-sans-latin-400-normal.woff2',     './fonts/plus-jakarta-sans-latin-500-normal.woff2',     './fonts/plus-jakarta-sans-latin-600-normal.woff2',     './fonts/plus-jakarta-sans-latin-700-normal.woff2',     './icons/apple-touch-icon.png',     './icons/favicon-32.png',     './icons/ikon-192.png',     './icons/ikon-512.png',     './icons/ikon-maskable-512.png',     './icons/ikon.svg',     './js/app.js',     './js/boot.js',     './js/config.js',     './js/demo.js',     './js/grafik.js',     './js/hal/00-bersama.js',     './js/hal/absensi.js',     './js/hal/cuti.js',     './js/hal/dashboard.js',     './js/hal/karyawan.js',     './js/hal/kinerja.js',     './js/hal/laporan.js',     './js/hal/notifwa.js',     './js/hal/payroll.js',     './js/hal/pengaturan.js',     './js/hal/rekrutmen.js',     './js/hal/tagihan.js',     './js/hal/training.js',     './js/ikon.js',     './js/inti.js',     './js/karier.js',     './js/pwa.js',     './js/ui.js',     './js/xlsx.js',  ];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(ASET.map(function (u) { return new Request(u, { cache: 'reload' }); })); }).catch(function () { })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== VERSI; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('message', function (e) { if (e.data === 'lewati') self.skipWaiting(); });
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;            // script.google.com, Google Sign-In, Midtrans: langsung jaringan
  if (r.mode === 'navigate') {                                                     // halaman: jaringan dulu, cadangan cache saat offline
    e.respondWith(fetch(r).then(function (res) { var salin = res.clone(); caches.open(VERSI).then(function (c) { c.put(u.pathname.indexOf('karier') > -1 ? './karier.html' : './index.html', salin); }); return res; })
      .catch(function () { return caches.match(u.pathname.indexOf('karier') > -1 ? './karier.html' : './index.html', { ignoreSearch: true }); }));
    return;
  }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(function (hit) {     // aset: cache dulu, perbarui di latar
    var jar = fetch(r).then(function (res) { if (res.ok) { var s = res.clone(); caches.open(VERSI).then(function (c) { c.put(r, s); }); } return res; }).catch(function () { return hit; });
    return hit || jar;
  }));
});
