/* HR-Core · Pembantu bersama halaman */
(function (w) {
  'use strict';
  var H = w.HR, esc = H.esc, F = H.F;
  var B = {};
  B.ph = function (judul, sub, aksi) { return '<div class="ph"><div><h1>' + esc(judul) + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (aksi ? '<div class="ph-aksi">' + aksi + '</div>' : '') + '</div>'; };
  B.kpi = function (label, angka, ik, warna, tren, kelasTren, href) {
    return '<' + (href ? 'a href="' + href + '"' : 'div') + ' class="kartu kpi"><div style="min-width:0"><h4>' + esc(label) + '</h4><div class="angka">' + angka + '</div>' + (tren ? '<div class="tren ' + (kelasTren || '') + '">' + tren + '</div>' : '') + '</div><span class="kpi-ikon ' + (warna || '') + '">' + ikon(ik, 'l') + '</span></' + (href ? 'a' : 'div') + '>';
  };
  B.kartu = function (judul, isi, o) {
    o = o || {};
    return '<div class="kartu ' + (o.kelas || '') + '"' + (o.id ? ' id="' + o.id + '"' : '') + '>' + (judul ? '<div class="kartu-h"><div><h3>' + esc(judul) + '</h3>' + (o.sub ? '<p>' + o.sub + '</p>' : '') + '</div>' + (o.kanan || '') + '</div>' : '') + isi + '</div>';
  };
  B.tren = function (delta, teks, balik) {
    if (delta == null || delta === 0) return '<span class="muted">' + (teks || 'Stabil') + '</span>';
    var naik = delta > 0, baik = balik ? !naik : naik;
    return '<span class="tren ' + (baik ? 'naik' : 'turun') + '">' + ikon(naik ? 'arrow-up' : 'arrow-down', 'xs') + ' ' + F.persen(Math.abs(delta)) + ' ' + (teks || '') + '</span>';
  };
  B.master = function () { return (H.Sesi.boot && H.Sesi.boot.master) || {}; };
  B.set = function (k, d) { var s = (H.Sesi.boot && H.Sesi.boot.setelan) || {}; return s[k] == null || s[k] === '' ? d : s[k]; };
  B.opsiKaryawan = function (list) { return (list || []).map(function (k) { return { v: k.id, l: k.nama + ' · ' + (k.jabatan || k.departemen || '') }; }); };
  /* Tab: klik → simpan di state halaman → render ulang dari cache (instan) */
  B.tab = function (ctx, def, items) {
    var aktif = ctx.q.tab || ctx.st.tab || def;
    if (!items.some(function (t) { return t[0] === aktif; })) aktif = items[0][0];
    ctx.st.tab = aktif;
    ctx.on('click', '[data-tab]', function (e, t) { if (t.closest('.tabs').dataset.lokal) return; ctx.st.tab = t.dataset.tab; if (ctx.q.tab) { location.hash = '#/' + [ctx.id].concat(ctx.params).join('/'); return; } H.Router.tampilkan({ diam: true }); });
    return aktif;
  };
  B.seg = function (nama, items, aktif) { return '<div class="seg" data-seg="' + nama + '">' + items.map(function (x) { return '<button data-v="' + x[0] + '" class="' + (x[0] === aktif ? 'aktif' : '') + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>'; };
  B.cari = function (ph) { return '<div class="cari-in">' + ikon('search', 's') + '<input type="search" placeholder="' + esc(ph || 'Cari…') + '" data-cari></div>'; };
  B.select = function (nama, opsi, nilai, semua) { return '<select data-filter="' + nama + '">' + UI.opsiHtml(opsi, nilai, semua || false) + '</select>'; };
  B.ambilFilter = function (el) { var o = {}; H.$$('[data-filter]', el).forEach(function (s) { o[s.dataset.filter] = s.value; }); return o; };
  B.berkasHtml = function (id, nama, sub) { return '<div class="berkas"><span class="tp">' + ikon('file') + '</span><div style="min-width:0;flex:1"><b>' + esc(nama || 'Berkas') + '</b><small>' + esc(sub || '') + '</small></div>' + (id ? '<button class="ikon-btn" data-buka-berkas="' + esc(id) + '" data-nama="' + esc(nama || '') + '" aria-label="Buka">' + ikon('eye', 's') + '</button>' : '') + '</div>'; };
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-buka-berkas]'); if (b) { e.preventDefault(); H.bukaBerkas(b.dataset.bukaBerkas, b.dataset.nama); } });
  B.tglIni = function () { return H.hariIni(); };
  B.bulanIni = function () { return H.hariIni().slice(0, 7); };
  B.geserBulan = function (ym, n) { var p = ym.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1 + n, 1)); return d.toISOString().slice(0, 7); };
  B.durasiHari = function (a, b) { if (!a || !b) return 0; return Math.round((new Date(b) - new Date(a)) / 864e5) + 1; };
  B.ekspor = function (nama, judul, kolom, rows, uang) { w.XLSX.tulis([{ nama: judul.slice(0, 31), judul: judul, sub: B.set('NAMA_PERUSAHAAN', '') + ' · diekspor ' + F.tglJam(new Date(Date.now() + 7 * 3600e3).toISOString().replace('T', ' ')), kolom: kolom, rows: rows, uang: uang }], nama + '.xlsx'); };
  B.keAtauMuat = function (hash) { if (location.hash.split('?')[0] === hash) H.Router.muatUlang(); else location.hash = hash; };
  B.peran = function () { return H.Sesi.peran(); };
  B.isHR = function () { return H.Sesi.isHR(); };
  H.B = B;
})(window);
