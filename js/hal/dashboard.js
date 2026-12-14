/* HR-Core · Dashboard (HR/Manager: organisasi · Karyawan: pribadi) */
(function (w) {
  'use strict';
  var H = w.HR, B = H.B, esc = H.esc, F = H.F, Q = H.Q, G = w.Grafik;
  var WARNA_KH = { hadir: '#22A06B', terlambat: '#F5A524', absen: '#E5484D', cuti: '#2F80ED', belum: '#C7D0DA' };
  function payload(st) { var p = { periode: st.periode || 'minggu' }; if (st.bulanPayroll) p.bulanPayroll = st.bulanPayroll; return p; }

  H.Router.daftar('dashboard', {
    judul: 'Dashboard', kerangka: 'dashboard',
    muat: function (q, me) { return [['dash.data', payload((H.HST()['dashboard']) || {})]]; },
    render: function (ctx) {
      return Q('dash.data', payload(ctx.st)).then(function (d) {
        if (ctx.basi()) return;
        ctx.el.innerHTML = d.pribadi ? pribadi(d) : organisasi(d, ctx.st);
        ctx.on('click', '[data-seg] button', function (e, b) {
          var seg = b.parentNode.dataset.seg; ctx.st[seg] = b.dataset.v; H.Router.tampilkan({ diam: true });
        });
        ctx.on('change', '[data-filter="bulanPayroll"]', function (e, s) { ctx.st.bulanPayroll = s.value; H.Router.tampilkan({ diam: true }); });
      });
    }
  });

  function salam() { var j = new Date(Date.now() + 7 * 3600e3).getUTCHours(); return j < 11 ? 'Selamat pagi' : j < 15 ? 'Selamat siang' : j < 18 ? 'Selamat sore' : 'Selamat malam'; }

  function organisasi(d, st) {
    var k = d.kpi, kh = d.kehadiran, hr = d.peran === 'HR' || d.peran === 'SA';
    var h = '<div class="ph"><div><div class="salam">' + salam() + ', ' + esc(String(d.nama).split(' ')[0]) + ' 👋</div><p>' + F.tglPanjang(d.tanggal) + ' · Ringkasan ' + (d.peran === 'MGR' ? 'tim Anda' : 'organisasi') + ' hari ini</p></div>' +
      '<div class="ph-aksi">' + (hr ? '<button class="btn garis" data-cepat="tambahKaryawan">' + ikon('user-plus', 's') + ' Tambah Karyawan</button>' : '') + '<a class="btn" href="#/cuti?tab=perlu">' + ikon('check-circle', 's') + ' Tinjau Pengajuan</a></div></div>';
    h += '<div class="grid g4 mb">' +
      B.kpi(d.peran === 'MGR' ? 'Anggota Tim' : 'Total Karyawan', F.angka(k.totalKaryawan), 'users', '', k.deltaKaryawan ? B.tren(k.deltaKaryawan, 'dari bulan lalu') : '<span class="muted">Aktif saat ini</span>', '', d.peran === 'MGR' ? '#/karyawan' : '#/karyawan') +
      B.kpi('Kehadiran Hari Ini', kiniLiburAwal(d) ? 'Libur' : F.persen(k.kehadiran), 'calendar-check', 'ok', kiniLiburAwal(d) ? 'Bukan hari kerja' : k.belumAbsen ? ikon('clock', 'xs') + ' ' + k.belumAbsen + ' belum absen' : (k.deltaKehadiran ? B.tren(k.deltaKehadiran, 'vs kemarin') : 'Hari ini'), k.belumAbsen ? 'warn' : '', '#/absensi') +
      B.kpi('Pengajuan Menunggu', F.angka(k.pengajuan), 'hourglass', 'warn', k.perluSaya ? ikon('alert', 'xs') + ' ' + k.perluSaya + ' perlu tindakan Anda' : 'Semua tertangani', k.perluSaya ? 'warn' : '', '#/cuti?tab=perlu') +
      B.kpi('Lowongan Aktif', F.angka(k.lowongan), 'briefcase', 'ungu', ikon('user-plus', 'xs') + ' ' + F.angka(k.pelamarMinggu) + ' pelamar minggu ini', 'ungu', '#/rekrutmen') + '</div>';

    var dataKh = [{ label: 'Hadir tepat waktu', nilai: kh.hadir, warna: WARNA_KH.hadir }, { label: 'Terlambat', nilai: kh.terlambat, warna: WARNA_KH.terlambat }, { label: 'Absen', nilai: kh.absen, warna: WARNA_KH.absen }, { label: 'Cuti/Izin/Sakit', nilai: kh.cuti, warna: WARNA_KH.cuti }];
    var totKh = kh.hadir + kh.terlambat + kh.absen + kh.cuti, pHadir = totKh ? (kh.hadir + kh.terlambat) / totKh * 100 : 0;
    var hariIni = d.tanggal, kiniLibur = (kh.minggu || []).some(function (x) { return x.tgl === hariIni && x.libur; });
    var mg = (kh.minggu || []).map(function (x) { return { label: F.HARI[new Date(x.tgl + 'T00:00:00Z').getUTCDay()].slice(0, 3), a: x.libur ? 0 : x.persen }; });
    var idxKini = (kh.minggu || []).map(function (x) { return x.tgl; }).indexOf(hariIni);
    h += '<div class="grid g-2-1 mb">' + B.kartu('Ringkasan Kehadiran', '<div class="donut-wrap">' + G.donut(dataKh, { atas: F.persen(pHadir), bawah: 'Kehadiran', label: 'Kehadiran' }) + '<div style="flex:1;min-width:220px">' + G.legenda(dataKh) + '</div></div>' +
      '<div class="mt"><div class="muted kecil mb-s">Persentase kehadiran minggu ini</div><div class="grafik">' + G.batang(mg, { tinggi: 190, maks: 100, sorot: idxKini, fmt: function (v) { return Math.round(v) + '%'; }, label: 'Kehadiran minggu ini' }) + '</div></div>',
      { kanan: B.seg('periode', [['hari', 'Hari Ini'], ['minggu', 'Minggu Ini'], ['bulan', 'Bulan Ini']], st.periode || 'minggu') }) +
      B.kartu('Karyawan Terbaru', (d.terbaru || []).length ? '<div class="daftar-orang">' + d.terbaru.map(function (x) {
        return '<a class="it" href="#/karyawan/' + esc(x.id) + '">' + H.avatar(x.nama, x.foto) + '<div class="orang"><div><b>' + esc(x.nama) + '</b><small>' + esc(x.jabatan) + '</small></div></div><div class="kanan"><small>' + F.tgl(x.tgl_masuk) + '</small>' + (x.onboarding ? UI.bdg(x.onboarding, /Selesai/.test(x.onboarding) ? 'ok' : 'warn') : '') + '</div></a>';
      }).join('') + '</div>' : UI.kosongHtml('user-plus', 'Belum ada karyawan baru', ''), { kanan: '<a href="#/karyawan">Lihat Semua</a>' }) + '</div>';

    var dep = (d.departemen || []).map(function (x) { return { label: x.nama, a: x.jumlah }; });
    var fn = d.funnel || [], maxF = Math.max(1, fn.length ? fn[0].jumlah : 1), wf = ['#0B2B40', '#0E5C6B', '#0E7C86', '#2F9AA3', '#5DB7BD', '#22A06B'];
    h += '<div class="grid ' + (hr && d.payroll ? 'g3' : 'g2') + ' mb">' + B.kartu('Distribusi Departemen', dep.length ? '<div class="grafik">' + G.batang(dep, { lebar: 420, tinggi: 280, warna: ['#0E7C86'], label: 'Karyawan per departemen' }) + '</div>' : UI.kosongHtml('building', 'Belum ada data', ''), { sub: 'Jumlah karyawan aktif' }) +
      B.kartu('Funnel Rekrutmen', fn.length ? '<div class="funnel">' + fn.map(function (x, i) {
        var pr = i ? (fn[i - 1].jumlah ? Math.round(x.jumlah / fn[i - 1].jumlah * 100) : 0) : 100;
        return '<div class="fr"><div><div class="bar" style="width:' + Math.max(30, x.jumlah / maxF * 100) + '%;background:' + wf[i % wf.length] + '">' + esc(x.tahap) + '</div></div><b>' + x.jumlah + '</b><span>' + (i ? pr + '%' : '') + '</span></div>';
      }).join('') + '</div>' : UI.kosongHtml('user-search', 'Belum ada pelamar', ''), { sub: 'Semua lowongan aktif', kanan: '<a href="#/rekrutmen">Detail</a>' }) +
      (hr && d.payroll ? payrollKartu(d.payroll) : '') + '</div>';

    var kn = d.kinerja;
    h += '<div class="grid g2 mb">' + (kn ? B.kartu('Progres Evaluasi Kinerja', '<div class="baris jauh mb-s"><span class="muted">' + kn.selesai + ' dari ' + kn.total + ' penilaian selesai</span><b>' + F.persen(kn.persen) + '</b></div><div class="prog mb"><i style="width:' + kn.persen + '%"></i></div>' +
      '<div class="grid g3 mb" style="gap:10px">' + [['Selesai', kn.selesai, 'ok'], ['Berjalan', kn.berjalan, 'warn'], ['Belum mulai', kn.menunggu, '']].map(function (x) { return '<div class="kartu pad-s" style="box-shadow:none;background:#F6F8FB"><small class="muted">' + x[0] + '</small><div style="font-size:22px;font-weight:700">' + x[1] + '</div></div>'; }).join('') + '</div>' +
      (kn.terbaru || []).map(function (x) { return '<div class="baris jauh" style="padding:8px 0;border-top:1px solid var(--line)"><div class="orang">' + H.avatar(x.nama, '', 's') + '<div><b>' + esc(x.nama) + '</b><small>' + esc(x.jabatan) + '</small></div></div>' + UI.bdg(x.predikat || x.status) + '</div>'; }).join(''),
      { sub: esc(kn.periode), kanan: '<a href="#/kinerja">Kelola</a>' }) : B.kartu('Progres Evaluasi Kinerja', UI.kosongHtml('trend', 'Belum ada periode penilaian aktif', ''))) +
      pengingatKartu(d.pengingat) + '</div>';
    h += pengumumanKartu(d.pengumuman);
    return h;
  }

  function kiniLiburAwal(d) { var kh = d.kehadiran || {}; return (kh.minggu || []).some(function (x) { return x.tgl === d.tanggal && x.libur; }); }
  function payrollKartu(p) {
    var rin = (p.rincian || []), wr = ['#0B2B40', '#0E7C86', '#F5A524', '#E5484D'], tot = rin.reduce(function (s, x) { return s + x.nilai; }, 0);
    return B.kartu('Ringkasan Payroll', '<div class="muted kecil">Total pengeluaran (' + esc(p.label) + ')</div><div style="font-size:28px;font-weight:700;margin:6px 0">' + F.rpRingkas(p.total) + '</div>' +
      (p.delta ? '<div class="mb">' + B.tren(p.delta, 'vs ' + esc(p.labelLalu || 'bulan lalu'), true) + '</div>' : '<div class="mb"></div>') +
      '<div class="rincian">' + rin.map(function (x, i) { return '<div><span><i style="background:' + wr[i % 4] + '"></i>' + esc(x.label) + '</span><b>' + F.rpRingkas(x.nilai) + '</b><em>' + F.persen(tot ? x.nilai / tot * 100 : 0) + '</em></div>'; }).join('') + '</div>' +
      '<div class="baris jauh mt-s">' + UI.bdg(p.status) + '<a class="tautan" href="#/payroll">Buka Penggajian ' + ikon('arrow-right', 'xs') + '</a></div>',
      { kanan: (p.daftar || []).length > 1 ? '<select data-filter="bulanPayroll" style="width:auto">' + UI.opsiHtml(p.daftar.map(function (x) { return { v: x.id, l: x.label }; }), p.id, false) + '</select>' : '' });
  }
  function pengingatKartu(pg) {
    pg = pg || {}; var it = [];
    (pg.kontrak || []).forEach(function (x) { it.push(['calendar', 'warn', 'Kontrak berakhir', x.nama + ' · ' + F.tgl(x.tgl), '#/karyawan/' + x.id]); });
    (pg.probation || []).forEach(function (x) { it.push(['hourglass', 'ungu', 'Akhir probation', x.nama + ' · ' + F.tgl(x.tgl), '#/karyawan/' + x.id]); });
    (pg.sertifikat || []).forEach(function (x) { it.push(['award', 'bad', 'Sertifikat kedaluwarsa', x.nama + ' · ' + x.sertifikat + ' · ' + F.tgl(x.tgl), '#/training?tab=sertifikat']); });
    if (pg.training) it.push(['cap', 'info', 'Training berikutnya', pg.training.judul + ' · ' + F.tgl(pg.training.tgl), '#/training']);
    return B.kartu('Pengingat', it.length ? '<div class="daftar-orang">' + it.map(function (x) { return '<a class="it" href="' + x[4] + '"><span class="kpi-ikon ' + x[1] + '" style="width:40px;height:40px">' + ikon(x[0], 's') + '</span><div class="orang"><div><b>' + esc(x[2]) + '</b><small>' + esc(x[3]) + '</small></div></div><span class="kanan">' + ikon('chev-right', 's') + '</span></a>'; }).join('') + '</div>' : UI.kosongHtml('check-circle', 'Tidak ada pengingat', 'Semua aman untuk 30 hari ke depan.'));
  }
  function pengumumanKartu(list) {
    if (!list || !list.length) return '';
    return B.kartu('Pengumuman Terbaru', '<div class="grid g3">' + list.map(function (x) {
      return '<a class="kartu pad-s" href="#/info" style="box-shadow:none;border:1px solid var(--line)"><div class="baris mb-s">' + UI.bdg(x.kategori, 'teal') + (x.penting === 'YA' ? UI.bdg('Penting', 'bad') : '') + '</div><b>' + esc(x.judul) + '</b><p class="muted kecil" style="margin:6px 0 0">' + esc(String(x.isi || '').slice(0, 120)) + '</p><small class="muted">' + F.tgl(x.tgl_terbit) + '</small></a>';
    }).join('') + '</div>', { kanan: '<a href="#/info">Semua</a>' });
  }

  function pribadi(d) {
    var k = d.karyawan || {}, a = d.absen || {}, bi = d.bulanIni || {}, s = d.saldoCuti;
    var h = '<div class="ph"><div><div class="salam">' + salam() + ', ' + esc(String(d.nama).split(' ')[0]) + ' 👋</div><p>' + F.tglPanjang(d.tanggal) + (k.jabatan ? ' · ' + esc(k.jabatan) + ', ' + esc(k.departemen) : '') + '</p></div>' +
      '<div class="ph-aksi"><button class="btn garis" data-cepat="ajukanCuti">' + ikon('calendar-check', 's') + ' Ajukan Cuti</button><a class="btn" href="#/absensi">' + ikon('fingerprint', 's') + ' Absen Sekarang</a></div></div>';
    var stAbs = a.cuti ? 'Sedang ' + a.cuti : !a.hariKerja ? 'Hari libur' : a.hariIni && a.hariIni.jam_pulang ? 'Sudah pulang ' + String(a.hariIni.jam_pulang).slice(0, 5) : a.hariIni && a.hariIni.jam_masuk ? 'Masuk ' + String(a.hariIni.jam_masuk).slice(0, 5) : 'Belum absen';
    h += '<div class="grid g4 mb">' +
      B.kpi('Absensi Hari Ini', esc(stAbs), 'fingerprint', a.hariIni ? 'ok' : 'warn', a.shift ? 'Shift ' + esc(a.shift.nama) + ' · ' + esc(a.shift.jam_masuk) + '–' + esc(a.shift.jam_pulang) : '', '', '#/absensi') +
      B.kpi('Sisa Cuti Tahunan', s ? s.sisa + ' <small style="font-size:16px;color:var(--ink-2)">hari</small>' : '–', 'calendar-check', '', s ? 'Terpakai ' + s.terpakai + ' dari ' + (s.jatah + s.carry_over) + ' hari' : 'Belum ada saldo', '', '#/cuti') +
      B.kpi('Kehadiran Bulan Ini', (bi.hadir || 0) + '<small style="font-size:16px;color:var(--ink-2)"> / ' + (bi.dijadwalkan || 0) + '</small>', 'calendar', 'info', bi.terlambat ? bi.terlambat + ' kali terlambat' : 'Tidak pernah terlambat 👍', bi.terlambat ? 'warn' : 'naik', '#/absensi') +
      B.kpi('Gaji Bersih Terakhir', d.slip ? F.rpRingkas(d.slip.bersih) : '–', 'wallet', 'ungu', d.slip ? esc(d.slip.label) : 'Belum ada slip terbit', '', '#/slip') + '</div>';
    h += '<div class="grid g2 mb">' + B.kartu('Pengajuan Saya', (d.pengajuanTerbaru || []).length ? '<div class="daftar-orang">' + d.pengajuanTerbaru.map(function (x) { return '<a class="it" href="#/cuti"><span class="kpi-ikon" style="width:40px;height:40px">' + ikon('calendar-check', 's') + '</span><div class="orang"><div><b>' + esc(x.jenis) + '</b><small>' + esc(x.kode) + ' · ' + esc(x.periode) + '</small></div></div><span class="kanan">' + UI.bdg(x.status) + '</span></a>'; }).join('') + '</div>' : UI.kosongHtml('calendar-check', 'Belum ada pengajuan', '', '<button class="btn sm" data-cepat="ajukanCuti">Ajukan sekarang</button>'), { kanan: '<a href="#/cuti">Riwayat</a>' }) +
      B.kartu('Ringkasan Saya', '<div class="daftar-orang">' +
        baris('cap', 'Training mendatang', (d.training || []).length ? d.training.map(function (t) { return esc(t.judul) + ' · ' + F.tgl(t.tgl); }).join('<br>') : 'Tidak ada', '#/training') +
        baris('trend', 'Penilaian kinerja', d.penilaian ? esc(d.penilaian.periode) + ' · ' + UI.bdg(d.penilaian.status) : 'Belum ada periode aktif', '#/kinerja') +
        baris('card', 'Tagihan aktif', d.tagihan && d.tagihan.jumlah ? d.tagihan.jumlah + ' tagihan · ' + F.rp(d.tagihan.total) : 'Tidak ada tagihan', '#/tagihan') +
        baris('user', 'Atasan langsung', esc(k.nama_atasan || '–'), '#/profil') + '</div>') + '</div>';
    h += '<div class="grid g2 mb">' + pengingatKartu(d.pengingat) + (d.pengumuman && d.pengumuman.length ? B.kartu('Pengumuman', '<div class="daftar-orang">' + d.pengumuman.map(function (x) { return '<a class="it" href="#/info"><span class="kpi-ikon ' + (x.penting === 'YA' ? 'bad' : '') + '" style="width:40px;height:40px">' + ikon('megaphone', 's') + '</span><div class="orang"><div><b>' + esc(x.judul) + '</b><small>' + F.tgl(x.tgl_terbit) + ' · ' + esc(x.kategori) + '</small></div></div></a>'; }).join('') + '</div>', { kanan: '<a href="#/info">Semua</a>' }) : B.kartu('Pengumuman', UI.kosongHtml('megaphone', 'Belum ada pengumuman', ''))) + '</div>';
    return h;
  }
  function baris(ik, judul, isi, href) { return '<a class="it" href="' + href + '"><span class="kpi-ikon" style="width:40px;height:40px">' + ikon(ik, 's') + '</span><div class="orang"><div><b>' + esc(judul) + '</b><small style="white-space:normal">' + isi + '</small></div></div><span class="kanan">' + ikon('chev-right', 's') + '</span></a>'; }
})(window);
