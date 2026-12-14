/* =====================================================================
 * HR-Core · Grafik SVG buatan sendiri (tanpa pustaka): donut, batang (tunggal/ganda), radar
 * Warna selalu disertai legenda/angka (aksesibilitas)
 * ===================================================================== */
(function (w) {
  'use strict';
  var esc = w.HR.esc, F = w.HR.F;
  var PALET = ['#0E7C86', '#22A06B', '#F5A524', '#7C5CD6', '#2F80ED', '#F2994A', '#8CC63F', '#E5484D', '#5B6B7C', '#00A3A3'];
  var G = { PALET: PALET };

  G.donut = function (data, o) {
    o = o || {}; var uk = o.ukuran || 170, tb = o.tebal || 22, r = (uk - tb) / 2, c = uk / 2, kel = 2 * Math.PI * r;
    var total = data.reduce(function (s, d) { return s + (Number(d.nilai) || 0); }, 0), off = 0;
    var h = '<svg width="' + uk + '" height="' + uk + '" viewBox="0 0 ' + uk + ' ' + uk + '" role="img" aria-label="' + esc(o.label || 'Diagram donut') + '">';
    h += '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="#EEF2F6" stroke-width="' + tb + '"/>';
    if (total > 0) data.forEach(function (d, i) {
      var v = Number(d.nilai) || 0; if (!v) return; var pj = v / total * kel;
      h += '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="' + (d.warna || PALET[i % PALET.length]) + '" stroke-width="' + tb + '" stroke-dasharray="' + Math.max(0, pj - (data.length > 1 ? 1.5 : 0)) + ' ' + (kel - pj) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 ' + c + ' ' + c + ')"><title>' + esc(d.label) + ': ' + v + '</title></circle>';
      off += pj;
    });
    if (o.atas != null) h += '<text x="' + c + '" y="' + (c - 2) + '" text-anchor="middle" style="font:700 ' + (o.besarAtas || 26) + 'px var(--f);fill:#1F2D3D">' + esc(o.atas) + '</text>';
    if (o.bawah) h += '<text x="' + c + '" y="' + (c + 20) + '" text-anchor="middle" style="font:500 13px var(--f);fill:#6B7A8C">' + esc(o.bawah) + '</text>';
    return h + '</svg>';
  };
  G.legenda = function (data, o) {
    var total = data.reduce(function (s, d) { return s + (Number(d.nilai) || 0); }, 0);
    return '<div class="legenda">' + data.map(function (d, i) {
      var p = total ? (Number(d.nilai) || 0) / total * 100 : 0;
      return '<div class="l"><i style="background:' + (d.warna || PALET[i % PALET.length]) + '"></i><span>' + esc(d.label) + '</span><b>' + (o && o.uang ? F.rpRingkas(d.nilai) : F.angka(d.nilai)) + '</b>' + (o && o.tanpaPersen ? '' : '<em>' + F.persen(p) + '</em>') + '</div>';
    }).join('') + '</div>';
  };

  /* Batang: data [{label, a, b}] ; o.seri = ['A','B'] ; o.warna */
  G.batang = function (data, o) {
    o = o || {}; var W = o.lebar || 640, Hh = o.tinggi || 240, pl = o.sumbu === false ? 8 : 46, pb = 30, pt = 14, pr = 8;
    var ganda = data.some(function (d) { return d.b != null; }), warna = o.warna || [PALET[0], PALET[2]];
    var maks = Math.max.apply(null, data.map(function (d) { return Math.max(Number(d.a) || 0, Number(d.b) || 0); }).concat([o.maks || 0, 1]));
    var skala = function (v) { return (Hh - pb - pt) * (Number(v) || 0) / maks; };
    var lb = (W - pl - pr) / Math.max(1, data.length), bw = Math.min(o.batangMaks || 34, lb * (ganda ? .32 : .55));
    var h = '<svg viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="' + esc(o.label || 'Diagram batang') + '">';
    if (o.sumbu !== false) for (var g = 0; g <= 4; g++) {
      var y = pt + (Hh - pb - pt) * g / 4, nilai = maks * (1 - g / 4);
      h += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '" stroke="#EEF2F6"/><text x="' + (pl - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + esc(o.fmt ? o.fmt(nilai) : F.angka(nilai, nilai < 10 ? 1 : 0)) + '</text>';
    }
    data.forEach(function (d, i) {
      var x0 = pl + lb * i + lb / 2, rad = Math.min(6, bw / 2);
      [['a', 0], ['b', 1]].forEach(function (s) {
        var v = d[s[0]]; if (v == null || (s[0] === 'b' && !ganda)) return;
        var hh = Math.max(v > 0 ? 2 : 0, skala(v)), x = ganda ? (s[1] === 0 ? x0 - bw - 2 : x0 + 2) : x0 - bw / 2, y = Hh - pb - hh;
        var wr = d.warna || (o.sorot != null ? (o.sorot === i ? warna[s[1]] : '#D6E8EB') : warna[s[1]]);
        h += '<path d="M' + x + ' ' + (y + hh) + 'V' + (y + rad) + 'Q' + x + ' ' + y + ' ' + (x + rad) + ' ' + y + 'H' + (x + bw - rad) + 'Q' + (x + bw) + ' ' + y + ' ' + (x + bw) + ' ' + (y + rad) + 'V' + (y + hh) + 'Z" fill="' + wr + '"><title>' + esc(d.label) + ' · ' + esc((o.seri || [])[s[1]] || '') + ': ' + esc(o.fmt ? o.fmt(v) : F.angka(v, 1)) + '</title></path>';
      });
      h += '<text x="' + x0 + '" y="' + (Hh - 8) + '" text-anchor="middle">' + esc(String(d.label).length > 12 ? String(d.label).slice(0, 11) + '…' : d.label) + '</text>';
    });
    return h + '</svg>';
  };

  /* Radar: sumbu [{label, target, aktual}] skala 0..maks */
  G.radar = function (sumbu, o) {
    o = o || {}; var uk = o.ukuran || 360, c = uk / 2, R = uk / 2 - 70, n = sumbu.length, maks = o.maks || 5;
    if (n < 3) return '<p class="muted">Minimal 3 kompetensi untuk radar.</p>';
    var titik = function (i, v) { var a = -Math.PI / 2 + 2 * Math.PI * i / n, r = R * v / maks; return [c + r * Math.cos(a), c + r * Math.sin(a)]; };
    var h = '<svg viewBox="0 0 ' + uk + ' ' + uk + '" role="img" aria-label="Radar kompetensi" style="max-width:' + uk + 'px">';
    for (var g = 1; g <= maks; g++) h += '<polygon points="' + sumbu.map(function (s, i) { return titik(i, g).join(','); }).join(' ') + '" fill="' + (g === maks ? '#F6F8FB' : 'none') + '" stroke="#E3E9EF"/>';
    sumbu.forEach(function (s, i) { var p = titik(i, maks); h += '<line x1="' + c + '" y1="' + c + '" x2="' + p[0] + '" y2="' + p[1] + '" stroke="#E3E9EF"/>'; var q = titik(i, maks + .9); h += '<text x="' + q[0] + '" y="' + (q[1] + 4) + '" text-anchor="middle" style="font:600 12px var(--f);fill:#1F2D3D">' + esc(s.label) + '</text>'; });
    h += '<polygon points="' + sumbu.map(function (s, i) { return titik(i, Number(s.target) || 0).join(','); }).join(' ') + '" fill="none" stroke="#6B7A8C" stroke-dasharray="5 4" stroke-width="1.6"/>';
    h += '<polygon points="' + sumbu.map(function (s, i) { return titik(i, Number(s.aktual) || 0).join(','); }).join(' ') + '" fill="rgba(14,124,134,.22)" stroke="#0E7C86" stroke-width="2.2"/>';
    sumbu.forEach(function (s, i) { var p = titik(i, Number(s.aktual) || 0); h += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4" fill="#0E7C86"><title>' + esc(s.label) + ': ' + s.aktual + ' / target ' + s.target + '</title></circle>'; });
    return h + '</svg>';
  };
  w.Grafik = G;
})(window);
