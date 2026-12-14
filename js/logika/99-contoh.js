/* =====================================================================
 * HR-Core · Data contoh (mode demo & isiDataContoh di server)
 * Semua nama/email fiktif. Notifikasi WA/Email dimatikan selama pengisian.
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var u = CC.u;
  function db() { return CC.env.db; }

  CC.isiContoh = function (me) {
    var seed = 20261213; function acak() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
    function pilih(a) { return a[Math.floor(acak() * a.length)]; }
    var SANDI = 'Demo12345', hari = u.hariIni(), th = Number(hari.slice(0, 4));
    var ctx = { me: me, audit: function () { }, pesan: null, kunci: function (f) { return f(); } };
    CC.setSimpan('NOTIF_WA_AKTIF', 'TIDAK'); CC.setSimpan('NOTIF_EMAIL_AKTIF', 'TIDAK');
    if (CC.set('NAMA_PERUSAHAAN') === 'Perusahaan Anda') CC.setSimpan('NAMA_PERUSAHAAN', 'PT BrightWave Teknologi');
    if (!CC.set('ALAMAT_PERUSAHAAN', '')) CC.setSimpan('ALAMAT_PERUSAHAAN', 'Jl. Contoh Raya No. 45, Jakarta Selatan');

    /* ---------- Karyawan ---------- */
    var D = [  // nama, jk, departemen, jabatan, level, status, atasan(index), gaji
      ['Dimas Pradana', 'L', 'Operations', 'Direktur Utama', 'Direktur', 'Tetap', -1, 35000000],
      ['Olivia Rahmani', 'P', 'HR', 'HR Manager', 'Manager', 'Tetap', 0, 18000000],
      ['Budi Santoso', 'L', 'Engineering', 'Engineering Manager', 'Manager', 'Tetap', 0, 22000000],
      ['Ratna Kusuma', 'P', 'Finance', 'Finance Manager', 'Manager', 'Tetap', 0, 19000000],
      ['Arif Hidayat', 'L', 'Marketing', 'Marketing Specialist', 'Senior Staff', 'Tetap', 0, 12500000],
      ['Siti Rahmawati', 'P', 'Product', 'Product Manager', 'Manager', 'Tetap', 0, 20000000],
      ['Andi Wijaya', 'L', 'Engineering', 'Senior Software Engineer', 'Senior Staff', 'Tetap', 2, 16000000],
      ['Dewi Lestari', 'P', 'HR', 'HR Generalist', 'Staff', 'Probation', 1, 8500000],
      ['Rizky Pratama', 'L', 'Finance', 'Finance Analyst', 'Staff', 'Magang', 3, 4500000],
      ['Nadia Kusuma', 'P', 'Product', 'Product Designer', 'Staff', 'Tetap', 5, 11000000],
      ['Kevin Tanuwijaya', 'L', 'Engineering', 'Software Engineer', 'Staff', 'Kontrak', 2, 11500000],
      ['Rina Wijaya', 'P', 'Marketing', 'Marketing Specialist', 'Staff', 'Kontrak', 4, 7800000],
      ['Fajar Nugroho', 'L', 'Engineering', 'Software Engineer', 'Staff', 'Tetap', 2, 12000000],
      ['Maya Anggraini', 'P', 'Sales', 'Sales Executive', 'Staff', 'Tetap', 0, 7500000],
      ['Hendra Gunawan', 'L', 'Operations', 'Operations Staff', 'Staff', 'Tetap', 0, 6200000],
      ['Putri Ayu', 'P', 'Engineering', 'Data Analyst', 'Staff', 'Tetap', 2, 10500000],
      ['Yoga Saputra', 'L', 'Sales', 'Sales Executive', 'Staff', 'Kontrak', 13, 7000000],
      ['Laras Sekar', 'P', 'Finance', 'Finance Analyst', 'Staff', 'Tetap', 3, 9000000],
      ['Bayu Setiawan', 'L', 'Engineering', 'Software Engineer', 'Staff', 'Probation', 2, 9800000],
      ['Citra Lestari', 'P', 'Product', 'Data Analyst', 'Staff', 'Tetap', 5, 10200000],
      ['Galih Permana', 'L', 'Operations', 'Operations Staff', 'Staff', 'Tetap', 14, 5800000],
      ['Intan Permata', 'P', 'Marketing', 'Marketing Specialist', 'Staff', 'Tetap', 4, 8200000],
      ['Joko Susilo', 'L', 'Sales', 'Sales Executive', 'Staff', 'Tetap', 13, 7200000],
      ['Wulan Sari', 'P', 'HR', 'HR Generalist', 'Staff', 'Tetap', 1, 8000000]
    ];
    var DIV = { Engineering: 'Operasional', Product: 'Operasional', Operations: 'Operasional', Marketing: 'Komersial', Sales: 'Komersial', HR: 'Korporat', Finance: 'Korporat' };
    var ks = [], akun = [], ptkp = ['TK/0', 'K/0', 'K/1', 'K/2', 'TK/0', 'K/3', 'TK/1'];
    D.forEach(function (d, i) {
      var masukLalu = i < 6 ? 1500 + i * 120 : 60 + Math.floor(acak() * 1300);
      if (i === 18) masukLalu = 40; if (i === 7) masukLalu = 70; if (i === 23) masukLalu = 10;
      var masuk = u.tambahHari(hari, -masukLalu), email = d[0].toLowerCase().replace(/[^a-z ]/g, '').replace(/ /g, '.') + '@contoh.id';
      var p = { nama: d[0], email: email, no_hp: '0812' + String(10000000 + Math.floor(acak() * 89999999)), jenis_kelamin: d[1] === 'L' ? 'Laki-laki' : 'Perempuan',
        tempat_lahir: pilih(['Jakarta', 'Bandung', 'Surabaya', 'Yogyakarta', 'Bogor', 'Semarang', 'Malang']), tgl_lahir: (1984 + Math.floor(acak() * 16)) + '-0' + (1 + Math.floor(acak() * 9)) + '-1' + Math.floor(acak() * 9),
        status_nikah: ['K/0', 'K/1', 'K/2', 'K/3'].indexOf(ptkp[i % 7]) > -1 ? 'Menikah' : 'Belum Menikah', alamat: 'Jl. Contoh No. ' + (i + 3) + ', Jakarta', no_ktp: '3174' + String(100000000000 + Math.floor(acak() * 899999999999)),
        npwp: '09.' + (100 + i) + '.294.3-407.000', ptkp: ptkp[i % 7], divisi: DIV[d[2]], departemen: d[2], jabatan: d[3], level: d[4], status_kepegawaian: d[5], tgl_masuk: masuk,
        tgl_kontrak_berakhir: d[5] === 'Kontrak' ? u.tambahHari(hari, i === 10 ? 25 : i === 11 ? 50 : 200) : '', tgl_akhir_probation: d[5] === 'Probation' ? u.tambahHari(masuk, 90) : '',
        bank: pilih(['BCA', 'Mandiri', 'BNI', 'BRI', 'BSI']), no_rekening: String(1000000000 + Math.floor(acak() * 8999999999)), gaji_pokok: d[7], tunjangan_tetap: Math.round(d[7] * 0.12 / 1000) * 1000,
        uang_makan_per_hari: 35000, uang_transport_per_hari: 25000, buatAkun: false, wajib_lokasi: 'TIDAK' };
      var h = CC.buatKaryawan(p, me, { sumber: 'Data contoh' }); ks.push(h.karyawan);
      var peran = i === 1 || i === 23 ? 'HR' : [0, 2, 3, 5, 4, 13, 14].indexOf(i) > -1 ? 'MGR' : 'KRY';
      var salt = CC.env.uuid();
      CC.baru('Akun_Pengguna', { email: email, id_karyawan: h.karyawan.id, nama: d[0], peran: peran, status_aktif: 'Aktif', pass_salt: salt, pass_hash: u.hashSandi(SANDI, salt), wajib_ganti_sandi: '' }, me);
      if (i < 3 || i === 6 || i === 9) akun.push({ peran: CC.K.PERAN[peran], nama: d[0], email: email });
    });
    D.forEach(function (d, i) { if (d[6] > -1) CC.ubah('Karyawan', ks[i].id, { id_atasan: ks[d[6]].id }, me); });
    CC.ubah('Karyawan', ks[6].id, { wajib_lokasi: 'YA' }, me);
    CC.baru('Kontak_Darurat', { id_karyawan: ks[2].id, nama: 'Siti Aminah', hubungan: 'Istri', no_hp: '081398765432' }, me);
    CC.baru('Riwayat_Jabatan', { id_karyawan: ks[6].id, jenis: 'Promosi', dari: 'Software Engineer', ke: 'Senior Software Engineer', tgl_efektif: u.tambahHari(hari, -200), keterangan: 'Kinerja sangat baik' }, me);

    /* ---------- Absensi 3 bulan terakhir (agar payroll contoh punya data hadir) ---------- */
    var mulai = u.tambahBulan(hari.slice(0, 7) + '-01', -2), nAbs = 0;
    u.rentang(mulai, hari).forEach(function (tgl) {
      ks.forEach(function (k, i) {
        if (tgl < k.tgl_masuk) return;
        var sh = CC.shiftKaryawan(k.id, tgl); if (!CC.hariKerja(tgl, sh)) return;
        var r = acak(), tab = CC.tabAbsen(tgl);
        if (tgl === hari) { if (r < 0.75) { var tl = r < 0.1 ? 15 + Math.floor(acak() * 20) : 0; CC.baru(tab, { tanggal: tgl, id_karyawan: k.id, jam_masuk: '07:' + (40 + Math.floor(acak() * 19)) + ':00', status: tl ? 'Terlambat' : 'Hadir', menit_terlambat: tl, sumber: 'Mobile', id_shift: sh.id }, me); nAbs++; } return; }
        if (r < 0.03 && i > 5) { CC.baru(tab, { tanggal: tgl, id_karyawan: k.id, status: 'Alpa', menit_terlambat: 0, sumber: 'Otomatis' }, me); nAbs++; return; }
        if (r < 0.06) return;   // ditangani cuti di bawah / alpa implisit
        var telat = r > 0.9 ? 5 + Math.floor(acak() * 40) : 0, mm = telat ? 10 + telat : 40 + Math.floor(acak() * 19);
        var jm = telat ? '08:' + ('0' + Math.min(59, mm)).slice(-2) + ':00' : '07:' + mm + ':00';
        CC.baru(tab, { tanggal: tgl, id_karyawan: k.id, jam_masuk: jm, jam_pulang: '17:' + ('0' + Math.floor(acak() * 40)).slice(-2) + ':00', status: telat ? 'Terlambat' : 'Hadir', menit_terlambat: telat, sumber: 'Mobile', id_shift: sh.id }, me);
        nAbs++;
      });
    });

    /* ---------- Cuti / izin / lembur ---------- */
    var jenis = {}; db().all('Master_Jenis_Cuti').forEach(function (j) { jenis[j.kode] = j; });
    function ajukan(i, kode, a, b, status, alasan, jam) {
      var j = jenis[kode], k = ks[i], o = { kode: u.kodeUrut(kode === 'LMB' ? 'LB' : kode === 'SKT' ? 'SK' : kode === 'IZN' ? 'IZ' : 'CT'), jenis: j.nama, kategori: j.kategori, id_karyawan: k.id, alasan: alasan, status: status };
      if (j.kategori === 'Lembur') Object.assign(o, { tgl_mulai: a, tgl_selesai: a, jam_mulai: jam[0], jam_selesai: jam[1], durasi_jam: (u.menit(jam[1]) - u.menit(jam[0])) / 60, durasi_hari: 0 });
      else Object.assign(o, { tgl_mulai: a, tgl_selesai: b, durasi_hari: CC.hitungHariKerja(a, b, CC.shiftKaryawan(k.id, a)) });
      var akA = k.id_atasan ? CC.akunPerKaryawan()[k.id_atasan] : null, akHR = db().all('Akun_Pengguna').filter(function (x) { return x.peran === 'HR'; })[0];
      if (status !== 'Menunggu Atasan' && akA) { o.id_approver_1 = akA.id; o.tgl_approver_1 = u.waktu().lokal; }
      if (status === 'Disetujui' || status === 'Ditolak') { o.id_approver_2 = akHR.id; o.tgl_approver_2 = u.waktu().lokal; if (status === 'Ditolak') o.catatan_penolakan = 'Bertepatan dengan rilis produk'; }
      var r = CC.baru('Pengajuan', o, me);
      if (status === 'Disetujui' && u.ya(j.potong_saldo)) { var s = CC.pastikanSaldo(k.id, Number(a.slice(0, 4)), me); CC.ubah('Saldo_Cuti', s.id, { terpakai: u.n(s.terpakai) + u.n(o.durasi_hari), sisa: u.n(s.sisa) - u.n(o.durasi_hari) }, me); }
      return r;
    }
    function hk(off) { var t = u.tambahHari(hari, off); while (!CC.hariKerja(t)) t = u.tambahHari(t, off < 0 ? -1 : 1); return t; }
    ks.forEach(function (k) { CC.pastikanSaldo(k.id, th, me); });
    ajukan(9, 'CT', hk(6), hk(8), 'Menunggu Atasan', 'Acara keluarga di Yogyakarta');
    ajukan(12, 'LMB', hk(-1), '', 'Menunggu HR', 'Rilis sistem payroll v2.4', ['18:00', '21:00']);
    ajukan(11, 'SKT', hk(-3), hk(-3), 'Menunggu Atasan', 'Demam, surat dokter terlampir');
    ajukan(6, 'CT', hk(-12), hk(-11), 'Disetujui', 'Liburan bersama keluarga');
    ajukan(20, 'LMB', hk(-8), '', 'Ditolak', 'Inventarisasi gudang', ['17:00', '19:00']);
    ajukan(15, 'CT', hk(10), hk(12), 'Disetujui', 'Pernikahan saudara');
    ajukan(17, 'IZN', hk(-5), hk(-5), 'Disetujui', 'Mengurus dokumen kependudukan');
    ajukan(10, 'LMB', hk(-6), '', 'Disetujui', 'Migrasi server', ['17:30', '20:30']);
    ajukan(16, 'CT', hk(3), hk(3), 'Menunggu HR', 'Keperluan pribadi');

    /* ---------- Rekrutmen ---------- */
    var LW = [['Senior Frontend Engineer', 'Engineering', 'Hybrid', 30], ['Product Designer', 'Product', 'Hybrid', 25], ['HR Generalist', 'HR', 'On-site', 15],
      ['Data Analyst', 'Engineering', 'Hybrid', 40], ['Marketing Specialist', 'Marketing', 'Hybrid', 20], ['Finance Analyst', 'Finance', 'On-site', 35]];
    var low = LW.map(function (l) {
      return CC.baru('Lowongan', { kode: u.kodeUrut('LW', 3), judul: l[0], departemen: l[1], divisi: DIV[l[1]], jabatan: l[0], jenis_kerja: 'Full-time', lokasi: 'Jakarta Selatan', mode_kerja: l[2], jumlah_kebutuhan: 1 + Math.floor(acak() * 2),
        deskripsi: 'Bergabung bersama tim ' + l[1] + ' untuk membangun produk HR digital yang dipakai ribuan karyawan.\n\nTanggung jawab:\n• Berkolaborasi lintas tim\n• Menjaga kualitas pekerjaan\n• Aktif berbagi pengetahuan',
        kualifikasi: '• Pendidikan minimal S1/D3 relevan\n• Pengalaman 1–3 tahun\n• Komunikatif dan mampu bekerja dalam tim', tgl_buka: u.tambahHari(hari, -20), tgl_tutup: u.tambahHari(hari, l[3]), status: 'Buka',
        id_pewawancara: l[1] === 'Engineering' ? ks[2].id : l[1] === 'Product' ? ks[5].id : '' }, me);
    });
    var PL = [['Nadia Putri', 0, 'Administrasi', 88], ['Bima Pratama', 0, 'Administrasi', 84], ['Citra Ayuningtyas', 3, 'Tes', 91], ['Dimas Saputra', 4, 'Tes', 76], ['Reza Mahendra', 0, 'Wawancara', 94],
      ['Sari Wijayanti', 2, 'Wawancara', 89], ['Tegar Ramadhan', 1, 'Asesmen', 87], ['Ayu Lestari', 1, 'Offering', 92], ['Fikri Hakim', 3, 'Administrasi', 72], ['Melati Sukma', 5, 'Tes', 80],
      ['Ilham Akbar', 4, 'Ditolak', 61], ['Gita Puspita', 5, 'Administrasi', 70], ['Raka Aditya', 0, 'Tes', 83], ['Vina Oktaviani', 2, 'Administrasi', 77]];
    var TH = CC.K.TAHAP_REKRUTMEN;
    PL.forEach(function (x, i) {
      var p = CC.baru('Pelamar', { kode_pelacakan: u.kodeUrut('RC') + pilih(['AB', 'KX', 'PQ', 'ZT']), id_lowongan: low[x[1]].id, nama: x[0], email: x[0].toLowerCase().replace(/ /g, '.') + '@contoh.id',
        no_hp: '0813' + String(10000000 + Math.floor(acak() * 89999999)), kota: pilih(['Jakarta Selatan', 'Depok', 'Bekasi', 'Tangerang', 'Bogor']), pendidikan_terakhir: pilih(['S1', 'S1', 'D3', 'S2']),
        institusi: pilih(['Universitas Indonesia', 'ITB', 'UGM', 'Binus', 'Telkom University']), jurusan: pilih(['Informatika', 'Sistem Informasi', 'Desain Komunikasi Visual', 'Manajemen', 'Akuntansi']),
        pengalaman_tahun: 1 + Math.floor(acak() * 6), pengalaman: 'Berpengalaman di perusahaan teknologi.', tahap: x[2], skor: x[3], tgl_lamar: u.tambahHari(hari, -(1 + Math.floor(acak() * 15))) + ' 09:' + (10 + i) + ':00',
        persetujuan_data: 'YA', ditolak_at: x[2] === 'Ditolak' ? u.tambahHari(hari, -2) : '' }, me);
      var idx = TH.indexOf(x[2]); if (x[2] === 'Ditolak') idx = 1;
      for (var t = 0; t <= idx; t++) CC.baru('Tahap_Seleksi', { id_pelamar: p.id, tahap: TH[t], skor: t ? x[3] : '', catatan: t === 2 ? 'Kandidat memiliki pemahaman arsitektur yang kuat dan komunikasi jelas.' : '', tanggal: u.tambahHari(hari, -(idx - t + 1)) + ' 10:00:00', hasil: 'Lanjut', jadwal: TH[t] === 'Wawancara' ? u.tambahHari(hari, 1) + ' 14:00' : '' }, me);
      if (x[2] === 'Ditolak') CC.baru('Tahap_Seleksi', { id_pelamar: p.id, tahap: 'Ditolak', catatan: 'Belum sesuai kualifikasi', tanggal: u.tambahHari(hari, -2) + ' 10:00:00', hasil: 'Tidak lolos' }, me);
    });
    /* Onboarding karyawan terbaru */
    [23, 18].forEach(function (i, j) { CC.K.ONBOARDING_DEFAULT.forEach(function (x, n) { CC.baru('Checklist_Onboarding', { id_karyawan: ks[i].id, item: x[0], pic: x[1], status: j === 1 || n < 2 ? 'Selesai' : 'Belum', tgl_target: u.tambahHari(ks[i].tgl_masuk, n < 2 ? 0 : 7), tgl_selesai: j === 1 || n < 2 ? ks[i].tgl_masuk : '' }, me); }); });

    /* ---------- Training & kompetensi ---------- */
    var komp = db().all('Master_Kompetensi'), kid = {}; komp.forEach(function (c) { kid[c.kode] = c.id; });
    var MT = { 'Engineering Manager': [4, 4, 4, 4, 3], 'Senior Software Engineer': [3, 3, 4, 3, 3], 'Software Engineer': [2, 3, 3, 2, 2], 'Product Manager': [4, 4, 2, 4, 3], 'Data Analyst': [2, 3, 2, 3, 4],
      'Product Designer': [2, 4, 2, 3, 2], 'HR Generalist': [2, 4, 0, 2, 2], 'Marketing Specialist': [2, 4, 0, 3, 3], 'Finance Analyst': [2, 3, 0, 2, 4] };
    var KODE = ['K-LDR', 'K-KOM', 'K-ARS', 'K-PRJ', 'K-DAT'];
    Object.keys(MT).forEach(function (j) { MT[j].forEach(function (lv, n) { if (lv) CC.baru('Matriks_Target', { jabatan: j, id_kompetensi: kid[KODE[n]], level_target: lv }, me); }); });
    ks.forEach(function (k) { var t = MT[k.jabatan]; if (!t) return; t.forEach(function (lv, n) { if (!lv) return; var a = Math.max(1, Math.min(5, lv + (acak() < 0.25 ? -2 : acak() < 0.5 ? -1 : acak() < 0.85 ? 0 : 1)));
      CC.baru('Penilaian_Kompetensi', { id_karyawan: k.id, id_kompetensi: kid[KODE[n]], level_aktual: a, id_penilai: 'contoh', tgl_penilaian: u.tambahHari(hari, -30) + ' 10:00:00', sumber: 'Manager' }, me); }); });
    var KT = [['Data Analytics & BI untuk Engineering', 'K-DAT', 'Internal', '12 Jam', 'Online', 0, 25], ['Microservices & Cloud Architecture', 'K-ARS', 'Eksternal', '3 Hari', 'Hybrid', 4500000, 15],
      ['Agile Project Management Mastery', 'K-PRJ,K-KOM', 'Internal', '8 Jam', 'Tatap Muka', 0, 20], ['Leadership Essentials', 'K-LDR', 'Eksternal', '2 Hari', 'Tatap Muka', 3500000, 12]];
    var sesi = KT.map(function (t, i) {
      var kat = CC.baru('Katalog_Training', { judul: t[0], kompetensi: t[1].split(',').map(function (c) { return kid[c]; }).join(','), jenis: t[2], durasi: t[3], metode: t[4], biaya: t[5], kuota_default: t[6], pemateri: pilih(['Tim Internal', 'Narasumber Eksternal']), lokasi: t[4] === 'Online' ? 'Zoom' : 'Ruang Rapat Lt. 3', deskripsi: 'Program pengembangan kompetensi ' + t[0] + '.', aktif: 'YA' }, me);
      return CC.baru('Sesi_Training', { id_training: kat.id, nama_sesi: t[0] + ' — Batch ' + (i + 1), tgl_mulai: u.tambahHari(hari, i === 3 ? -20 : 5 + i * 7), tgl_selesai: u.tambahHari(hari, i === 3 ? -19 : 5 + i * 7 + 1), jam: '09:00–16:00', lokasi: t[4] === 'Online' ? 'Zoom' : 'Ruang Rapat Lt. 3', kuota: t[6], terisi: 0, status: i === 3 ? 'Selesai' : 'Dibuka' }, me);
    });
    function daftar(s, i, st) { CC.baru('Peserta_Training', { id_sesi: s.id, id_training: s.id_training, id_karyawan: ks[i].id, status: st, sumber: 'Ditugaskan', id_pengaju: 'contoh', id_approver: 'contoh', tgl_approve: u.waktu().lokal, hadir: st === 'Selesai' ? 'YA' : '', post_test: st === 'Selesai' ? 80 + Math.floor(acak() * 15) : '', lulus: st === 'Selesai' ? 'YA' : '', level_diusulkan: st === 'Selesai' ? 4 : '', status_level: st === 'Selesai' ? 'Menunggu' : '' }, me); }
    [6, 12, 15, 10, 19].forEach(function (i, n) { daftar(sesi[n < 3 ? 0 : 1], i, 'Disetujui'); });
    [9, 5, 11].forEach(function (i) { daftar(sesi[2], i, 'Disetujui'); });
    [2, 5].forEach(function (i) { daftar(sesi[3], i, 'Selesai'); });
    CC.baru('Peserta_Training', { id_sesi: sesi[1].id, id_training: sesi[1].id_training, id_karyawan: ks[18].id, status: 'Diajukan', sumber: 'Mandiri', id_pengaju: 'contoh' }, me);
    sesi.forEach(function (s) { CC.ubah('Sesi_Training', s.id, { terisi: db().all('Peserta_Training').filter(function (p) { return p.id_sesi === s.id && p.status !== 'Batal'; }).length }, me); });
    CC.baru('Anggaran_Training', { tahun: th, nominal: 60000000, keterangan: 'Anggaran pengembangan SDM' }, me);
    CC.baru('Sertifikat', { id_karyawan: ks[6].id, nama_sertifikat: 'AWS Certified Developer', penerbit: 'Amazon Web Services', file_id: '', tgl_terbit: u.tambahHari(hari, -700), tgl_kedaluwarsa: u.tambahHari(hari, 25), status_verifikasi: 'Terverifikasi' }, me);
    CC.baru('Sertifikat', { id_karyawan: ks[3].id, nama_sertifikat: 'Brevet Pajak A & B', penerbit: 'IAI', file_id: '', tgl_terbit: u.tambahHari(hari, -400), tgl_kedaluwarsa: '', status_verifikasi: 'Terverifikasi' }, me);
    CC.baru('Sertifikat', { id_karyawan: ks[15].id, nama_sertifikat: 'Google Data Analytics', penerbit: 'Google', file_id: '', tgl_terbit: u.tambahHari(hari, -60), tgl_kedaluwarsa: u.tambahHari(hari, 300), status_verifikasi: 'Menunggu' }, me);

    /* ---------- Kinerja ---------- */
    var q = Math.floor((Number(hari.slice(5, 7)) - 1) / 3) + 1;
    var per = CC.baru('Periode_Penilaian', { nama: 'Q' + q + ' ' + th + ' (Berkala)', jenis: 'Berkala', tgl_mulai: th + '-' + ('0' + ((q - 1) * 3 + 1)).slice(-2) + '-01', tgl_selesai: u.tambahHari(hari, 18), bobot_kpi: 50, bobot_perilaku: 30, bobot_kompetensi: 20, status: 'Berjalan' }, me);
    ks.forEach(function (k, i) {
      var st = i % 5 === 0 ? 'Self Review' : i % 5 === 1 ? 'Penilaian Manager' : i % 5 === 2 ? 'Review HR' : 'Selesai';
      var o = { id_periode: per.id, id_karyawan: k.id, id_penilai: k.id_atasan || '', status: st };
      if (st !== 'Self Review') Object.assign(o, { self_kpi: 4, self_perilaku: 4.2, self_catatan: 'Target kuartal tercapai.', tgl_self: u.tambahHari(hari, -10) + ' 09:00:00' });
      if (st === 'Review HR' || st === 'Selesai') {
        var kpi = u.bulat(3.4 + acak() * 1.5, 1), pr = u.bulat(3.5 + acak() * 1.3, 1), kp = CC.skorKompetensi(k.id) || 3.5;
        o.skor_kpi = kpi; o.skor_perilaku = pr; o.skor_kompetensi = kp; o.skor_akhir = u.bulat((kpi * 50 + pr * 30 + kp * 20) / 100, 2); o.predikat = CC.predikat(o.skor_akhir);
        o.rekomendasi = o.skor_akhir >= 4.4 ? 'Promosi' : 'Pertahankan'; o.catatan_manager = 'Kontribusi konsisten.'; o.tgl_manager = u.tambahHari(hari, -5) + ' 10:00:00';
        if (st === 'Selesai') { o.keputusan_hr = o.rekomendasi; o.tgl_final = u.tambahHari(hari, -2) + ' 10:00:00'; }
      }
      CC.baru('Penilaian', o, me);
    });
    CC.baru('Feedback_1on1', { id_karyawan: ks[6].id, id_manager: ks[2].id, tanggal: u.tambahHari(hari, -7), catatan: 'Diskusi rencana sertifikasi cloud & mentoring junior.', tindak_lanjut: 'Ikut training Microservices', status: 'Terbuka' }, me);

    /* ---------- Payroll: 2 bulan lalu & bulan lalu (Terbit) ---------- */
    ctx.me = Object.assign({ id: 'contoh', nama: 'Data Contoh', email: 'contoh' }, me);
    [-2, -1].forEach(function (off) {
      var d = u.tambahBulan(hari.slice(0, 7) + '-01', off), p = CC.A['payroll.buatPeriode'].fn(ctx, { bulan: Number(d.slice(5, 7)), tahun: Number(d.slice(0, 4)) });
      var r = { berikut: 0 }; while (r.berikut !== null) r = CC.A['payroll.proses'].fn(ctx, { id: p.id, mulai: r.berikut });
      ['Terverifikasi', 'Final', 'Terbit'].forEach(function (ke) { CC.A['payroll.status'].fn(ctx, { id: p.id, ke: ke, kirimEmail: false }); });
    });
    CC.A['payroll.buatPeriode'].fn(ctx, { bulan: Number(hari.slice(5, 7)), tahun: th });
    var kb = CC.baru('Kasbon', { id_karyawan: ks[14].id, tanggal: u.tambahHari(hari, -40), total: 3000000, cicilan_per_bulan: 500000, sisa: 2500000, status: 'Aktif', keterangan: 'Biaya pengobatan keluarga' }, me);
    CC.baru('Tagihan', { kode: u.kodeUrut('TG'), id_karyawan: ks[14].id, kategori: 'Cicilan Kasbon', deskripsi: 'Pelunasan sebagian kasbon', nominal: 500000, jatuh_tempo: u.tambahHari(hari, 7), status: 'Belum Bayar', id_kasbon: kb.id }, me);
    CC.baru('Tagihan', { kode: u.kodeUrut('TG'), id_karyawan: ks[6].id, kategori: 'Biaya Training', deskripsi: 'Porsi pribadi training Microservices', nominal: 750000, jatuh_tempo: u.tambahHari(hari, 14), status: 'Belum Bayar' }, me);
    CC.baru('Tagihan', { kode: u.kodeUrut('TG'), id_karyawan: ks[9].id, kategori: 'Iuran', deskripsi: 'Iuran koperasi karyawan', nominal: 100000, jatuh_tempo: u.tambahHari(hari, -3), status: 'Lunas', metode: 'qris', dibayar_pada: u.tambahHari(hari, -4) + ' 12:00:00' }, me);

    /* ---------- Pengumuman & kebijakan ---------- */
    CC.baru('Pengumuman', { judul: 'Jadwal Libur Akhir Tahun', isi: 'Kantor libur pada tanggal merah akhir tahun. Pastikan pekerjaan prioritas sudah diserahterimakan sebelum libur.', kategori: 'Operasional', tgl_terbit: u.tambahHari(hari, -3), tgl_berakhir: u.tambahHari(hari, 25), penting: 'YA', target: 'Semua', id_pembuat: ks[1].id }, me);
    CC.baru('Pengumuman', { judul: 'Pembaruan Aplikasi HR-Core', isi: 'Kini absensi bisa dilakukan lewat HP dengan validasi lokasi. Pasang aplikasi ke layar utama melalui tombol Pasang Aplikasi.', kategori: 'Sistem', tgl_terbit: u.tambahHari(hari, -1), tgl_berakhir: '', penting: 'TIDAK', target: 'Semua', id_pembuat: ks[1].id }, me);
    CC.baru('Pengumuman', { judul: 'Town Hall Kuartal', isi: 'Town hall diadakan Jumat pukul 15.00 di aula lantai 5 dan via Zoom.', kategori: 'Acara', tgl_terbit: hari, tgl_berakhir: u.tambahHari(hari, 7), penting: 'TIDAK', target: 'Semua', id_pembuat: ks[1].id }, me);
    CC.baru('Pustaka_Kebijakan', { judul: 'Peraturan Perusahaan 2026–2028', kategori: 'Peraturan', ringkasan: 'Hak dan kewajiban karyawan, jam kerja, cuti, dan tata tertib.', file_id: '', versi: '2.0', tgl_berlaku: th + '-01-01', wajib_konfirmasi: 'YA', aktif: 'YA' }, me);
    CC.baru('Pustaka_Kebijakan', { judul: 'SOP Pengajuan Cuti & Lembur', kategori: 'SOP', ringkasan: 'Alur pengajuan lewat aplikasi: karyawan → atasan → HR.', file_id: '', versi: '1.1', tgl_berlaku: th + '-03-01', wajib_konfirmasi: 'TIDAK', aktif: 'YA' }, me);
    CC.baru('Pustaka_Kebijakan', { judul: 'Panduan Keamanan Data Pribadi (UU PDP)', kategori: 'Panduan', ringkasan: 'Tata kelola data pribadi karyawan & pelamar.', file_id: '', versi: '1.0', tgl_berlaku: th + '-06-01', wajib_konfirmasi: 'YA', aktif: 'YA' }, me);

    CC.crmSync(me);
    return { sandi: SANDI, akun: akun, ringkas: { karyawan: ks.length, absensi: nAbs, lowongan: low.length, pelamar: PL.length } };
  };
})(CC);
