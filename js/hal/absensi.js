/* HR-Core · Absensi: jam absen (GPS + selfie + waktu server), kalender, rekap, harian, jadwal & lokasi */
(function (w) {
  'use strict';
  var H = w.HR, B = H.B, esc = H.esc, F = H.F, Q = H.Q, T = H.T, $ = H.$;
  var selisihServer = 0, tik = null, gpsTerakhir = null, aliran = null;

  function jarak(a, b, c, d) { var R = 6371000, r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r, s = Math.sin(x / 2) * Math.sin(x / 2) + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) * Math.sin(y / 2); return Math.round(2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s))); }
  function jamServer(off) { return new Date(Date.now() + selisihServer + off * 3600e3); }
  function hentikanKamera() { if (aliran) { aliran.getTracks().forEach(function (t) { t.stop(); }); aliran = null; } }
  w.addEventListener('hashchange', function () { hentikanKamera(); clearInterval(tik); });

  H.Router.daftar('absensi', {
    judul: 'Absensi', kerangka: 'kartu',
    muat: function (q, me) { return me && me.id_karyawan ? [['absensi.saya', {}]] : [['absensi.harian', { tanggal: H.hariIni() }]]; },
    render: function (ctx) {
      var me = H.Sesi.me, p = me.peran, items = [];
      if (me.id_karyawan) items.push(['saya', 'Absen Saya', 'fingerprint']);
      if (p !== 'KRY') items.push(['harian', 'Hari Ini', 'users'], ['rekap', 'Rekap Bulanan', 'calendar-days']);
      if (B.isHR()) items.push(['jadwal', 'Jadwal, Lokasi & Libur', 'sliders']);
      var tab = B.tab(ctx, items[0][0], items);
      var kepala = B.ph('Absensi', p === 'KRY' ? 'Catat kehadiran harian dan pantau riwayat absensi Anda.' : 'Pantau kehadiran, keterlambatan, dan atur jadwal kerja.') + (items.length > 1 ? UI.tabsHtml(items, tab) : '');
      if (tab === 'saya') return saya(ctx, kepala);
      if (tab === 'harian') return harian(ctx, kepala);
      if (tab === 'rekap') return rekap(ctx, kepala);
      return jadwal(ctx, kepala);
    }
  });

  /* ---------- Absen saya ---------- */
  function saya(ctx, kepala) {
    var bulan = ctx.st.bulan || B.bulanIni();
    return Q('absensi.saya', bulan === B.bulanIni() ? {} : { bulan: bulan }).then(function (d) {
      if (ctx.basi()) return;
      selisihServer = d.serverTs ? d.serverTs - Date.now() : 0;
      var a = d.hariIni || {}, sudahMasuk = !!a.jam_masuk, sudahPulang = !!a.jam_pulang;
      var tipe = sudahMasuk ? 'pulang' : 'masuk', bisa = !!d.hariKerja && !d.cuti && !sudahPulang;
      var alasan = d.cuti ? 'Anda tercatat ' + esc(d.cuti.jenis || 'cuti') + ' hari ini' : d.libur && !d.hariKerja ? 'Hari libur: ' + esc(d.libur.keterangan || '') : !d.hariKerja ? 'Bukan hari kerja Anda' : sudahPulang ? 'Absensi hari ini lengkap ✔' : '';
      var h = kepala + '<div class="grid g-2-1 mb"><div class="kartu jam-kartu"><div class="muted">' + esc(d.shift ? 'Shift ' + d.shift.nama + ' · ' + d.shift.jam_masuk + '–' + d.shift.jam_pulang : 'Jadwal kerja') + '</div>' +
        '<div class="jam-besar mt-s" id="ab-jam">--:--:--</div><div class="jam-tgl" id="ab-tgl">' + F.tglPanjang(d.tgl) + ' · ' + esc(d.zona) + '</div>' +
        '<div class="lok-pil" id="ab-lok">' + ikon('pin', 's') + ' ' + (d.gpsWajib ? 'Mendeteksi lokasi…' : 'Lokasi tidak diwajibkan') + '</div>' +
        (d.selfieWajib && !sudahMasuk && bisa ? '<div class="selfie" id="ab-selfie"><video id="ab-video" playsinline muted hidden></video><img id="ab-foto" hidden alt="Selfie"><div class="baris"><button class="btn sm garis" data-aksi="kamera">' + ikon('camera', 's') + ' Buka Kamera</button><button class="btn sm" data-aksi="jepret" hidden>Ambil Foto</button></div><small class="muted">Foto selfie wajib untuk absen masuk</small></div>' : '') +
        '<div><button class="tombol-jam ' + (tipe === 'pulang' ? 'pulang' : '') + '" data-aksi="clock" ' + (bisa ? '' : 'disabled') + '>' + ikon(tipe === 'pulang' ? 'logout' : 'fingerprint') + (tipe === 'pulang' ? 'Clock Out' : 'Clock In') + '</button></div>' +
        (alasan ? '<p class="muted mt">' + alasan + '</p>' : '') +
        '<div class="grid g2 mt" style="max-width:420px;margin-left:auto;margin-right:auto"><div class="kartu pad-s" style="box-shadow:none;background:#F6F8FB"><small class="muted">Masuk</small><div style="font-size:20px;font-weight:700">' + (a.jam_masuk ? String(a.jam_masuk).slice(0, 5) : '--:--') + '</div>' + (a.status ? UI.bdg(a.status) : '') + '</div>' +
        '<div class="kartu pad-s" style="box-shadow:none;background:#F6F8FB"><small class="muted">Pulang</small><div style="font-size:20px;font-weight:700">' + (a.jam_pulang ? String(a.jam_pulang).slice(0, 5) : '--:--') + '</div>' + (a.menit_terlambat > 0 ? '<small class="muted">Terlambat ' + a.menit_terlambat + ' mnt</small>' : '') + '</div></div></div>' +
        kalender(d, bulan) + '</div>';
      ctx.el.innerHTML = h;
      var off = Number(d.offset || 7);
      ctx.nanti(function () {
        clearInterval(tik);
        var jalan = function () { var n = jamServer(off), e = $('#ab-jam'); if (!e) { clearInterval(tik); return; } e.textContent = n.toISOString().slice(11, 19); };
        jalan(); tik = setInterval(jalan, 1000);
        if (d.gpsWajib || (d.lokasi || []).length) ambilGps(d);
      });
      var foto = null;
      ctx.aksi('kamera', function (b) {
        if (!navigator.mediaDevices) return UI.toast('Browser tidak mendukung kamera. Gunakan Chrome/Safari terbaru.', 'galat');
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 } }, audio: false }).then(function (s) {
          aliran = s; var v = $('#ab-video'); v.srcObject = s; v.hidden = false; v.play(); $('#ab-foto').hidden = true; b.hidden = true; ctx.el.querySelector('[data-aksi="jepret"]').hidden = false;
        }).catch(function () { UI.toast('Izin kamera ditolak. Aktifkan akses kamera untuk situs ini.', 'galat'); });
      });
      ctx.aksi('jepret', function (b) {
        var v = $('#ab-video'), c = document.createElement('canvas'), s = Math.min(1, 720 / v.videoWidth); c.width = v.videoWidth * s; c.height = v.videoHeight * s;
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); var url = c.toDataURL('image/jpeg', .8); hentikanKamera();
        var img = $('#ab-foto'); img.src = url; img.hidden = false; v.hidden = true; b.hidden = true; var k = ctx.el.querySelector('[data-aksi="kamera"]'); k.hidden = false; k.innerHTML = ikon('refresh', 's') + ' Ulangi';
        foto = { base64: url.split(',')[1] };
      });
      ctx.aksi('clock', function (b) {
        if (d.gpsWajib && !gpsTerakhir) { UI.toast('Menunggu lokasi GPS… pastikan izin lokasi aktif.', 'warn'); ambilGps(d); return; }
        if (d.selfieWajib && tipe === 'masuk' && !foto) { UI.toast('Ambil foto selfie terlebih dahulu.', 'warn'); return; }
        var p = { tipe: tipe }; if (gpsTerakhir) { p.lat = gpsTerakhir.lat; p.lng = gpsTerakhir.lng; p.akurasi = gpsTerakhir.akurasi; }
        var kirim = foto ? T('berkas.unggah', { tujuan: 'selfie', nama: 'selfie-' + d.tgl + '.jpg', mime: 'image/jpeg', base64: foto.base64 }, { tanpaPesan: true }).then(function (r) { p.foto_id = r.id; return T('absensi.clock', p); }) : T('absensi.clock', p);
        UI.muatTombol(b, kirim).then(function () { ctx.segarkan(); }, function (e) { UI.galat(e); });
      });
      ctx.on('click', '[data-bulan]', function (e, x) { ctx.st.bulan = B.geserBulan(bulan, Number(x.dataset.bulan)); H.Router.tampilkan({ diam: true }); });
    });
  }
  function ambilGps(d) {
    var el = function () { return $('#ab-lok'); };
    if (!navigator.geolocation) { if (el()) { el().className = 'lok-pil bad'; el().innerHTML = ikon('alert', 's') + ' Browser tidak mendukung GPS'; } return; }
    navigator.geolocation.getCurrentPosition(function (pos) {
      gpsTerakhir = { lat: pos.coords.latitude, lng: pos.coords.longitude, akurasi: Math.round(pos.coords.accuracy) };
      var best = null; (d.lokasi || []).forEach(function (l) { var j = jarak(gpsTerakhir.lat, gpsTerakhir.lng, Number(l.lat), Number(l.lng)); if (!best || j - l.radius_meter < best.j - best.l.radius_meter) best = { l: l, j: j }; });
      var e = el(); if (!e) return;
      if (!best) { e.className = 'lok-pil'; e.innerHTML = ikon('pin', 's') + ' Lokasi didapat (±' + gpsTerakhir.akurasi + ' m)'; return; }
      var masuk = best.j <= Number(best.l.radius_meter) + Math.min(gpsTerakhir.akurasi, 50);
      e.className = 'lok-pil ' + (masuk ? 'ok' : d.gpsWajib ? 'bad' : 'warn');
      e.innerHTML = ikon(masuk ? 'check-circle' : 'alert', 's') + ' ' + (masuk ? 'Di area ' + esc(best.l.nama) : best.j + ' m dari ' + esc(best.l.nama) + ' (batas ' + best.l.radius_meter + ' m)') + ' · ±' + gpsTerakhir.akurasi + ' m';
    }, function (er) {
      gpsTerakhir = null; var e = el(); if (!e) return; e.className = 'lok-pil bad';
      e.innerHTML = ikon('alert', 's') + ' ' + (er.code === 1 ? 'Izin lokasi ditolak — aktifkan di pengaturan browser' : 'Lokasi tidak terdeteksi. Coba di area terbuka.') + ' <button class="tautan" data-muat-ulang>Coba lagi</button>';
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 20000 });
  }
  function kalender(d, bulan) {
    var hari = d.hari || [], awal = new Date(bulan + '-01T00:00:00Z').getUTCDay(), kini = H.hariIni(), j = d.jumlah || {};
    var h = '<div class="kartu"><div class="kartu-h"><div><h3>' + F.bulan(bulan) + '</h3><p>Riwayat kehadiran</p></div><div class="baris"><button class="ikon-btn" data-bulan="-1" aria-label="Bulan sebelumnya">' + ikon('chev-left', 's') + '</button><button class="ikon-btn" data-bulan="1" ' + (bulan >= B.bulanIni() ? 'disabled' : '') + ' aria-label="Bulan berikutnya">' + ikon('chev-right', 's') + '</button></div></div>';
    h += '<div class="kal">' + ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(function (x) { return '<div class="kh">' + x + '</div>'; }).join('');
    for (var i = 0; i < awal; i++) h += '<div class="kd kosong-h"></div>';
    hari.forEach(function (x) {
      var tip = x.s + (x.masuk ? ' · ' + String(x.masuk).slice(0, 5) + (x.pulang ? '–' + String(x.pulang).slice(0, 5) : '') : '') + (x.ket ? ' · ' + x.ket : '');
      h += '<div class="kd ' + (x.s === 'Libur' ? 'libur ' : '') + (x.tgl === kini ? 'kini' : '') + '" title="' + esc(tip) + '">' + Number(x.tgl.slice(8)) + (x.s !== 'Libur' && x.s !== 'Belum' ? '<i class="st-' + esc(x.s) + '"></i>' : '') + '</div>';
    });
    h += '</div><div class="baris mt" style="gap:14px">' + [['Hadir', 'Hadir'], ['Terlambat', 'Terlambat'], ['Alpa', 'Alpa'], ['Cuti', 'Cuti/Izin/Sakit']].map(function (x) { var n = (j[x[0]] || 0) + (x[0] === 'Cuti' ? (j.Izin || 0) + (j.Sakit || 0) : 0); return '<span class="kecil baris" style="gap:6px"><i class="st-' + x[0] + '" style="width:9px;height:9px;border-radius:50%;display:inline-block"></i>' + x[1] + ' <b>' + n + '</b></span>'; }).join('') + '</div></div>';
    return h;
  }

  /* ---------- Hari ini (HR/MGR) ---------- */
  function harian(ctx, kepala) {
    var tgl = ctx.st.tanggal || H.hariIni();
    return Q('absensi.harian', { tanggal: tgl }).then(function (d) {
      if (ctx.basi()) return;
      var j = d.jumlah || {}, tot = d.rows.length;
      ctx.el.innerHTML = kepala + '<div class="grid g4 mb">' + B.kpi('Hadir', (j.Hadir || 0) + (j.Terlambat || 0), 'check-circle', 'ok', tot ? F.persen(((j.Hadir || 0) + (j.Terlambat || 0)) / tot * 100) + ' dari ' + tot + ' karyawan' : '') +
        B.kpi('Terlambat', j.Terlambat || 0, 'clock', 'warn', 'Melewati toleransi shift') + B.kpi('Cuti / Izin / Sakit', (j.Cuti || 0) + (j.Izin || 0) + (j.Sakit || 0), 'calendar-check', 'info', 'Disetujui') +
        B.kpi('Belum / Alpa', (j.Belum || 0) + (j.Alpa || 0), 'alert', 'bad', (j.Libur ? j.Libur + ' libur/bukan hari kerja' : '')) + '</div>' +
        '<div class="kartu mb pad-s"><div class="filter"><input type="date" data-filter="tanggal" value="' + tgl + '" max="' + H.hariIni() + '">' + B.cari('Cari nama/NIP…') + B.select('status', ['Hadir', 'Terlambat', 'Alpa', 'Belum', 'Cuti', 'Izin', 'Sakit', 'Libur'], ctx.st.status, 'Semua status') + '</div></div><div class="kartu pad-0" id="ab-tbl"></div>';
      var tbl = UI.tabel($('#ab-tbl', ctx.el), { per: 15, satuan: 'karyawan', cariDi: ['nama', 'nip', 'departemen'], urut: 'nama', kolom: [
        { k: 'nama', l: 'Karyawan', r: function (r) { return '<div class="orang">' + H.avatar(r.nama) + '<div><b>' + esc(r.nama) + '</b><small>' + esc(r.nip) + ' · ' + esc(r.departemen) + '</small></div></div>'; } },
        { k: 'status', l: 'Status', r: function (r) { return UI.bdg(r.status); } },
        { k: 'jam_masuk', l: 'Masuk', r: function (r) { return r.jam_masuk ? String(r.jam_masuk).slice(0, 5) + (r.menit_terlambat > 0 ? ' <small class="muted">(+' + r.menit_terlambat + 'm)</small>' : '') : '–'; } },
        { k: 'jam_pulang', l: 'Pulang', r: function (r) { return r.jam_pulang ? String(r.jam_pulang).slice(0, 5) : '–'; } },
        { k: 'sumber', l: 'Sumber', r: function (r) { return esc(r.sumber || '–') + (r.foto_masuk_id ? ' <button class="tautan kecil" data-buka-berkas="' + esc(r.foto_masuk_id) + '">selfie</button>' : ''); } },
        { l: '', aksi: true, urut: false, r: function (r) { return B.isHR() ? '<button class="btn sm garis" data-aksi="koreksi" data-id="' + esc(r.id) + '">Koreksi</button>' : ''; } }
      ] });
      function saring() { var f = B.ambilFilter(ctx.el); ctx.st.status = f.status; tbl.set(d.rows.filter(function (r) { return !f.status || r.status === f.status; })); }
      saring();
      ctx.on('change', '[data-filter="status"]', saring);
      ctx.on('change', '[data-filter="tanggal"]', function (e, s) { ctx.st.tanggal = s.value; H.Router.tampilkan({ diam: true }); });
      ctx.on('input', '[data-cari]', H.debounce(function (e) { tbl.cari(e.target.value); }, 200));
      ctx.aksi('koreksi', function (b) { var r = d.rows.filter(function (x) { return x.id === b.dataset.id; })[0]; formKoreksi(r, tgl, ctx); });
    });
  }
  function formKoreksi(r, tgl, ctx) {
    UI.formModal({ judul: 'Koreksi Absensi', sub: esc(r.nama) + ' · ' + F.tglPanjang(tgl) + '. Koreksi tercatat di Audit Log.', ukuran: 'sempit', def: { field: [
      { k: 'status', l: 'Status', t: 'select', opsi: ['Hadir', 'Terlambat', 'Alpa', 'Izin', 'Sakit', 'Cuti'], wajib: true },
      { k: 'jam_masuk', l: 'Jam masuk', t: 'time' }, { k: 'jam_pulang', l: 'Jam pulang', t: 'time' },
      { k: 'alasan', l: 'Alasan koreksi', t: 'textarea', baris: 2, wajib: true, penuh: true }] },
      nilai: { status: ['Belum', 'Libur'].indexOf(r.status) > -1 ? 'Hadir' : r.status, jam_masuk: String(r.jam_masuk || '').slice(0, 5), jam_pulang: String(r.jam_pulang || '').slice(0, 5) },
      kirim: function (v) { v.id_karyawan = r.id; v.tanggal = tgl; return T('absensi.koreksi', v); }, selesai: function () { ctx.segarkan(); } });
  }

  /* ---------- Rekap bulanan ---------- */
  function rekap(ctx, kepala) {
    var bulan = ctx.st.bulanRekap || B.bulanIni(), dep = ctx.st.depRekap || '';
    return Q('absensi.rekap', { bulan: bulan, departemen: dep }).then(function (d) {
      if (ctx.basi()) return;
      ctx.el.innerHTML = kepala + '<div class="kartu mb pad-s"><div class="filter"><input type="month" data-filter="bulan" value="' + bulan + '" max="' + B.bulanIni() + '">' + B.select('departemen', B.master().departemen, dep, 'Semua departemen') +
        '<div class="baris" style="flex:0 0 auto"><button class="btn garis" data-aksi="ekspor">' + ikon('download', 's') + ' Ekspor Excel</button></div></div></div>' +
        '<div class="kartu pad-0"><div class="tbl-wrap"><table class="tbl rekap-grid"><thead><tr><th style="min-width:180px">Karyawan</th>' + d.hari.map(function (t) { var g = new Date(t + 'T00:00:00Z').getUTCDay(); return '<th class="k" style="' + (g === 0 || g === 6 ? 'color:var(--ink-3)' : '') + '">' + Number(t.slice(8)) + '</th>'; }).join('') +
        '<th class="n">H</th><th class="n">T</th><th class="n">A</th><th class="n">C/I/S</th><th class="n">Mnt telat</th></tr></thead><tbody>' +
        d.rows.map(function (r) { var j = r.jumlah; return '<tr><td><b style="font-weight:600">' + esc(r.nama) + '</b><div class="muted kecil">' + esc(r.departemen) + '</div></td>' + r.kode.split('').map(function (c) { return '<td class="k k-' + c + '">' + (c === '-' ? '·' : c) + '</td>'; }).join('') + '<td class="n">' + j.Hadir + '</td><td class="n">' + j.Terlambat + '</td><td class="n">' + j.Alpa + '</td><td class="n">' + (j.Cuti + j.Izin + j.Sakit) + '</td><td class="n">' + j.menit + '</td></tr>'; }).join('') +
        '</tbody></table></div><div class="tbl-kaki"><span class="kecil">H Hadir · T Terlambat · A Alpa · C Cuti · I Izin · S Sakit · L Libur · – belum/akan datang</span></div></div>';
      ctx.on('change', '[data-filter]', function () { var f = B.ambilFilter(ctx.el); ctx.st.bulanRekap = f.bulan; ctx.st.depRekap = f.departemen; H.Router.tampilkan({ diam: true }); });
      ctx.aksi('ekspor', function () {
        var kolom = [['nip', 'NIP'], ['nama', 'Nama'], ['departemen', 'Departemen']].concat(d.hari.map(function (t) { return [t, t.slice(8)]; })).concat([['H', 'Hadir'], ['T', 'Terlambat'], ['A', 'Alpa'], ['C', 'Cuti/Izin/Sakit'], ['M', 'Menit Terlambat']]);
        B.ekspor('Rekap-Absensi-' + bulan, 'Rekap Absensi ' + F.bulan(bulan), kolom, d.rows.map(function (r) { var o = { nip: r.nip, nama: r.nama, departemen: r.departemen, H: r.jumlah.Hadir, T: r.jumlah.Terlambat, A: r.jumlah.Alpa, C: r.jumlah.Cuti + r.jumlah.Izin + r.jumlah.Sakit, M: r.jumlah.menit }; d.hari.forEach(function (t, i) { o[t] = r.kode[i]; }); return o; }));
      });
    });
  }

  /* ---------- Jadwal, lokasi, libur (HR) ---------- */
  var HARI_OPS = [{ v: '1', l: 'Sen' }, { v: '2', l: 'Sel' }, { v: '3', l: 'Rab' }, { v: '4', l: 'Kam' }, { v: '5', l: 'Jum' }, { v: '6', l: 'Sab' }, { v: '0', l: 'Min' }];
  function jadwal(ctx, kepala) {
    return Promise.all([Q('jadwal.data', {}), UI.pilihanKaryawan()]).then(function (h) {
      if (ctx.basi()) return;
      var d = h[0], pil = h[1], namaK = {}; pil.forEach(function (k) { namaK[k.id] = k.nama; });
      var shNama = {}; d.shift.forEach(function (s) { shNama[s.id] = s.nama; });
      ctx.el.innerHTML = kepala + '<div class="grid g2 mb">' +
        B.kartu('Shift Kerja', '<div class="daftar-orang">' + d.shift.map(function (s) { return '<div class="it"><span class="kpi-ikon" style="width:40px;height:40px">' + ikon('clock', 's') + '</span><div class="orang"><div><b>' + esc(s.nama) + ' ' + (s.aktif === 'YA' ? '' : UI.bdg('Nonaktif')) + '</b><small>' + esc(s.jam_masuk) + '–' + esc(s.jam_pulang) + ' · toleransi ' + s.toleransi_menit + ' mnt · hari ' + hariTeks(s.hari_kerja) + '</small></div></div><button class="ikon-btn kanan" data-aksi="shift" data-id="' + s.id + '">' + ikon('pencil', 's') + '</button></div>'; }).join('') + '</div>', { kanan: '<button class="btn sm" data-aksi="shift">' + ikon('plus', 's') + ' Shift</button>' }) +
        B.kartu('Lokasi Kantor (Geofence)', '<div class="daftar-orang">' + d.lokasi.map(function (l) { return '<div class="it"><span class="kpi-ikon ok" style="width:40px;height:40px">' + ikon('pin', 's') + '</span><div class="orang"><div><b>' + esc(l.nama) + ' ' + (l.aktif === 'YA' ? '' : UI.bdg('Nonaktif')) + '</b><small>' + l.lat + ', ' + l.lng + ' · radius ' + l.radius_meter + ' m · <a href="https://maps.google.com/?q=' + l.lat + ',' + l.lng + '" target="_blank" rel="noopener">peta</a></small></div></div><button class="ikon-btn kanan" data-aksi="lokasi" data-id="' + l.id + '">' + ikon('pencil', 's') + '</button></div>'; }).join('') + '</div>', { kanan: '<button class="btn sm" data-aksi="lokasi">' + ikon('plus', 's') + ' Lokasi</button>' }) + '</div>' +
        '<div class="grid g2">' + B.kartu('Penugasan Shift Khusus', d.penugasan.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Karyawan</th><th>Shift</th><th>Periode</th><th></th></tr></thead><tbody>' + d.penugasan.map(function (p) { return '<tr><td>' + esc(namaK[p.id_karyawan] || p.id_karyawan) + '</td><td>' + esc(shNama[p.id_shift] || '') + '</td><td>' + F.tgl(p.tgl_mulai) + ' – ' + (p.tgl_selesai ? F.tgl(p.tgl_selesai) : 'seterusnya') + '</td><td class="aksi"><button class="ikon-btn" data-aksi="hapusTugas" data-id="' + p.id + '">' + ikon('trash', 's') + '</button></td></tr>'; }).join('') + '</tbody></table></div>' : UI.kosongHtml('calendar', 'Belum ada penugasan khusus', 'Karyawan memakai shift dari profilnya.'), { kanan: '<button class="btn sm" data-aksi="tugas">' + ikon('plus', 's') + ' Tugaskan</button>' }) +
        B.kartu('Hari Libur', '<div class="tbl-wrap" style="max-height:380px;overflow:auto"><table class="tbl"><tbody>' + d.libur.slice().sort(function (a, b) { return a.tanggal < b.tanggal ? -1 : 1; }).filter(function (l) { return l.tanggal >= B.tglIni().slice(0, 4) + '-01-01'; }).map(function (l) { return '<tr><td style="white-space:nowrap">' + F.tglPanjang(l.tanggal) + '</td><td>' + esc(l.keterangan) + ' ' + UI.bdg(l.jenis, l.jenis === 'Cuti Bersama' ? 'ungu' : 'info') + '</td><td class="aksi"><button class="ikon-btn" data-aksi="libur" data-id="' + l.id + '">' + ikon('pencil', 's') + '</button><button class="ikon-btn" data-aksi="hapusLibur" data-id="' + l.id + '">' + ikon('trash', 's') + '</button></td></tr>'; }).join('') + '</tbody></table></div>', { sub: 'Libur nasional & cuti bersama (cuti bersama memotong saldo bila diatur)', kanan: '<button class="btn sm" data-aksi="libur">' + ikon('plus', 's') + ' Libur</button>' }) + '</div>';

      var cari = function (list, id) { return list.filter(function (x) { return x.id === id; })[0] || {}; };
      var segar = function () { ctx.segarkan(); };
      ctx.aksi('shift', function (b) {
        var s = b.dataset.id ? cari(d.shift, b.dataset.id) : { toleransi_menit: 10, hari_kerja: '1,2,3,4,5', aktif: 'YA' };
        var m = UI.formModal({ judul: s.id ? 'Ubah Shift' : 'Shift Baru', ukuran: 'sempit', def: { field: [{ k: 'nama', l: 'Nama shift', wajib: true }, { k: 'jam_masuk', l: 'Jam masuk', t: 'time', wajib: true }, { k: 'jam_pulang', l: 'Jam pulang', t: 'time', wajib: true }, { k: 'toleransi_menit', l: 'Toleransi terlambat (menit)', t: 'number', min: 0 }, { k: 'aktif', l: 'Aktif', t: 'saklar' }] },
          nilai: s, bawah: '<div class="f mt-s"><label>Hari kerja</label><div class="baris" id="sh-hari">' + HARI_OPS.map(function (x) { return '<label class="cek chip"><input type="checkbox" value="' + x.v + '"' + (String(s.hari_kerja || '').split(',').indexOf(x.v) > -1 ? ' checked' : '') + '> ' + x.l + '</label>'; }).join('') + '</div></div>',
          olah: function (v, mm) { v.hari_kerja = H.$$('#sh-hari input:checked', mm.el).map(function (x) { return x.value; }).join(','); v.aktif = v.aktif ? 'YA' : 'TIDAK'; v.id = s.id; return v; },
          kirim: function (v) { return T('shift.simpan', v); }, selesai: segar });
      });
      ctx.aksi('lokasi', function (b) {
        var l = b.dataset.id ? cari(d.lokasi, b.dataset.id) : { radius_meter: 150, aktif: 'YA' };
        UI.formModal({ judul: l.id ? 'Ubah Lokasi' : 'Lokasi Baru', ukuran: 'sempit', def: { field: [{ k: 'nama', l: 'Nama lokasi', wajib: true, penuh: true }, { k: 'lat', l: 'Latitude', t: 'number', step: 'any', wajib: true }, { k: 'lng', l: 'Longitude', t: 'number', step: 'any', wajib: true }, { k: 'radius_meter', l: 'Radius (meter)', t: 'number', min: 20, wajib: true }, { k: 'aktif', l: 'Aktif', t: 'saklar' }] },
          nilai: l, bawah: '<button class="btn sm garis mt-s" type="button" id="lk-sini">' + ikon('pin', 's') + ' Pakai lokasi saya sekarang</button><p class="muted kecil">Tip: buka Google Maps, klik kanan titik kantor, salin koordinat.</p>',
          saatBuka: function (el) { $('#lk-sini', el).onclick = function () { navigator.geolocation && navigator.geolocation.getCurrentPosition(function (p) { el.querySelector('[name=lat]').value = p.coords.latitude.toFixed(6); el.querySelector('[name=lng]').value = p.coords.longitude.toFixed(6); }, function () { UI.toast('Izin lokasi ditolak.', 'galat'); }, { enableHighAccuracy: true }); }; },
          olah: function (v) { v.aktif = v.aktif ? 'YA' : 'TIDAK'; v.id = l.id; return v; }, kirim: function (v) { return T('lokasi.simpan', v); }, selesai: segar });
      });
      ctx.aksi('libur', function (b) {
        var l = b.dataset.id ? cari(d.libur, b.dataset.id) : { jenis: 'Nasional' };
        UI.formModal({ judul: l.id ? 'Ubah Hari Libur' : 'Tambah Hari Libur', ukuran: 'sempit', def: { field: [{ k: 'tanggal', l: 'Tanggal', t: 'date', wajib: true }, { k: 'jenis', l: 'Jenis', t: 'select', opsi: ['Nasional', 'Cuti Bersama', 'Perusahaan'], wajib: true }, { k: 'keterangan', l: 'Keterangan', wajib: true, penuh: true }] },
          nilai: l, olah: function (v) { v.id = l.id; return v; }, kirim: function (v) { return T('libur.simpan', v); }, selesai: segar });
      });
      ctx.aksi('hapusLibur', function (b) { UI.konfirmasi('Hapus hari libur?', 'Rekap absensi akan dihitung ulang untuk tanggal ini.', { bahaya: true, ya: 'Hapus' }).then(function (y) { if (y) T('libur.hapus', { id: b.dataset.id }).then(segar, UI.galat); }); });
      ctx.aksi('tugas', function () {
        UI.formModal({ judul: 'Tugaskan Shift', def: { field: [{ k: 'id_karyawan', l: 'Karyawan', t: 'select', opsi: B.opsiKaryawan(pil), wajib: true, penuh: true }, { k: 'id_shift', l: 'Shift', t: 'select', opsi: d.shift.map(function (s) { return { v: s.id, l: s.nama + ' (' + s.jam_masuk + '–' + s.jam_pulang + ')' }; }), wajib: true, penuh: true }, { k: 'tgl_mulai', l: 'Mulai', t: 'date', wajib: true, def: B.tglIni() }, { k: 'tgl_selesai', l: 'Selesai', t: 'date', bantu: 'Kosongkan bila seterusnya.' }] },
          kirim: function (v) { return T('shift.tugaskan', v); }, selesai: segar });
      });
      ctx.aksi('hapusTugas', function (b) { T('shift.hapusTugas', { id: b.dataset.id }).then(segar, UI.galat); });
    });
  }
  function hariTeks(s) { return String(s || '').split(',').map(function (x) { return (HARI_OPS.filter(function (h) { return h.v === x.trim(); })[0] || {}).l || ''; }).filter(Boolean).join(', '); }
  H.aksi.absenSekarang = function () { location.hash = '#/absensi'; };
})(window);
