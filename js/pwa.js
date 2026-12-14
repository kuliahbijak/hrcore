/* =====================================================================
 * HR-Core · Modul Instal (PWA): service worker, tombol "Pasang Aplikasi",
 * panduan iPhone/iPad, dan pemberitahuan versi baru
 * ===================================================================== */
(function (w) {
  'use strict';
  var promptInstal = null, KUNCI_TUTUP = 'hrcore_pasang_tutup';
  var standalone = function () { return w.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; };
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
    w.addEventListener('load', function () {
      if (!('serviceWorker' in navigator)) return;
      navigator.serviceWorker.register('./sw.js').then(function (reg) {
        reg.addEventListener('updatefound', function () {
          var sw = reg.installing; if (!sw) return;
          sw.addEventListener('statechange', function () {
            if (sw.state === 'installed' && navigator.serviceWorker.controller && w.UI) {
              var t = document.createElement('div'); t.className = 'pasang-pita';
              t.innerHTML = ikon('sparkles') + '<div style="flex:1"><b>Versi baru tersedia</b><small>Muat ulang untuk memakai pembaruan.</small></div><button class="btn sm" id="pw-muat">Muat ulang</button>';
              document.body.appendChild(t); t.querySelector('#pw-muat').onclick = function () { sw.postMessage('lewati'); location.reload(); };
            }
          });
        });
      }).catch(function (e) { console.warn('SW gagal', e); });
    });
  }
  w.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); promptInstal = e; tampilPita(); });
  w.addEventListener('appinstalled', function () { promptInstal = null; tutupPita(); if (w.UI) w.UI.toast('Aplikasi terpasang di perangkat Anda.', 'ok'); });

  function tutupPita() { var p = document.getElementById('pita-pasang'); if (p) p.remove(); }
  function tampilPita() {
    if (standalone() || document.getElementById('pita-pasang') || !document.querySelector('.shell')) return;
    try { if (Date.now() - Number(localStorage.getItem(KUNCI_TUTUP) || 0) < 14 * 864e5) return; } catch (e) { }
    if (!promptInstal && !ios) return;
    if (w.innerWidth > 1023 && !promptInstal) return;
    var p = document.createElement('div'); p.className = 'pasang-pita'; p.id = 'pita-pasang';
    p.innerHTML = '<span class="logo-kotak" style="width:40px;height:40px">' + ikon('smartphone') + '</span><div style="flex:1;min-width:0"><b>Pasang HR-Core</b><small>Buka lebih cepat dari layar utama, seperti aplikasi.</small></div><button class="btn sm" id="pw-ya">Pasang</button><button class="ikon-btn" id="pw-tutup" aria-label="Tutup" style="color:#fff">' + ikon('x', 's') + '</button>';
    document.body.appendChild(p);
    p.querySelector('#pw-ya').onclick = pasang;
    p.querySelector('#pw-tutup').onclick = function () { try { localStorage.setItem(KUNCI_TUTUP, Date.now()); } catch (e) { } tutupPita(); };
  }
  function pasang() {
    if (standalone()) return w.UI.toast('Aplikasi sudah terpasang.', 'ok');
    if (promptInstal) { promptInstal.prompt(); promptInstal.userChoice.then(function (c) { if (c.outcome === 'accepted') tutupPita(); promptInstal = null; }); return; }
    w.UI.modal({ judul: 'Pasang di layar utama', ukuran: 'sempit', tombol: [{ label: 'Mengerti' }],
      isi: ios ? '<ol style="padding-left:18px;line-height:1.9"><li>Buka halaman ini di <b>Safari</b>.</li><li>Ketuk tombol <b>Bagikan</b> ' + ikon('upload', 's') + ' di bawah layar.</li><li>Pilih <b>Tambahkan ke Layar Utama</b>.</li><li>Ketuk <b>Tambah</b>.</li></ol>'
        : '<ol style="padding-left:18px;line-height:1.9"><li>Buka halaman ini di <b>Chrome</b>.</li><li>Ketuk menu <b>⋮</b> di kanan atas.</li><li>Pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.</li></ol><p class="muted kecil">Di laptop, klik ikon instal ' + ikon('download', 's') + ' di ujung kanan kolom alamat.</p>' });
  }
  w.PWA = { pasang: pasang, mulai: function () { setTimeout(tampilPita, 2500); }, standalone: standalone };
})(window);
