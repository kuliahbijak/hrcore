/* =====================================================================
 * HR-Core · Data dasar (idempoten) — dipakai setupAppEnvironment & mode demo
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var u = CC.u, K = CC.K;

  CC.seedDasar = function (me) {
    var db = CC.env.db, w = u.waktu().lokal, n = 0;
    function isiBila(t, kunci, rows) {
      var ada = {}; db.all(t).forEach(function (r) { ada[u.str(r[kunci]).toLowerCase()] = 1; });
      var baru = rows.filter(function (r) { return !ada[u.str(r[kunci]).toLowerCase()]; });
      baru.forEach(function (r) { CC.baru(t, r, me); }); n += baru.length;
    }
    /* Pengaturan & parameter (id = kunci) */
    isiBila('Pengaturan', 'id', K.PENGATURAN.map(function (p) { return { id: p[0], nilai: p[1], keterangan: p[2] }; }));
    isiBila('Parameter_Pajak_BPJS', 'id', K.PARAMETER.map(function (p) { return { id: p[0], nama_parameter: p[1], nilai: p[2], berlaku_mulai: '2024-01-01', catatan: p[3] }; }));

    /* Struktur organisasi */
    var struktur = [];
    ['Operasional', 'Komersial', 'Korporat'].forEach(function (x, i) { struktur.push({ jenis: 'divisi', nama: x, urutan: i + 1, aktif: 'YA' }); });
    [['Engineering', 'Operasional'], ['Product', 'Operasional'], ['Operations', 'Operasional'], ['Marketing', 'Komersial'], ['Sales', 'Komersial'],
      ['HR', 'Korporat'], ['Finance', 'Korporat']].forEach(function (x, i) { struktur.push({ jenis: 'departemen', nama: x[0], induk: x[1], urutan: i + 1, aktif: 'YA' }); });
    ['Staff', 'Senior Staff', 'Supervisor', 'Manager', 'Senior Manager', 'Direktur'].forEach(function (x, i) { struktur.push({ jenis: 'level', nama: x, urutan: i + 1, aktif: 'YA' }); });
    ['Software Engineer', 'Senior Software Engineer', 'Engineering Manager', 'Product Designer', 'Product Manager', 'Data Analyst',
      'Marketing Specialist', 'Sales Executive', 'HR Generalist', 'HR Manager', 'Finance Analyst', 'Finance Manager', 'Operations Staff', 'Direktur Utama']
      .forEach(function (x, i) { struktur.push({ jenis: 'jabatan', nama: x, urutan: i + 1, aktif: 'YA' }); });
    var adaS = {}; db.all('Master_Struktur').forEach(function (s) { adaS[s.jenis + '|' + s.nama] = 1; });
    struktur.filter(function (s) { return !adaS[s.jenis + '|' + s.nama]; }).forEach(function (s) { CC.baru('Master_Struktur', s, me); n++; });

    /* Jenis cuti / izin / lembur */
    isiBila('Master_Jenis_Cuti', 'kode', [
      { kode: 'CT', nama: 'Cuti Tahunan', kategori: 'Cuti', jatah_default: 12, potong_saldo: 'YA', butuh_lampiran: 'TIDAK', batas_tanpa_lampiran: 0, maks_hari: 12, aktif: 'YA' },
      { kode: 'SKT', nama: 'Sakit', kategori: 'Sakit', jatah_default: 0, potong_saldo: 'TIDAK', butuh_lampiran: 'YA', batas_tanpa_lampiran: 1, maks_hari: 30, aktif: 'YA' },
      { kode: 'IZN', nama: 'Izin Khusus', kategori: 'Izin', jatah_default: 0, potong_saldo: 'TIDAK', butuh_lampiran: 'TIDAK', batas_tanpa_lampiran: 0, maks_hari: 3, aktif: 'YA' },
      { kode: 'CM', nama: 'Cuti Melahirkan', kategori: 'Cuti', jatah_default: 0, potong_saldo: 'TIDAK', butuh_lampiran: 'YA', batas_tanpa_lampiran: 0, maks_hari: 90, aktif: 'YA' },
      { kode: 'LMB', nama: 'Lembur', kategori: 'Lembur', jatah_default: 0, potong_saldo: 'TIDAK', butuh_lampiran: 'TIDAK', batas_tanpa_lampiran: 0, maks_hari: 1, aktif: 'YA' }
    ]);
    isiBila('Jadwal_Shift', 'nama', [
      { nama: 'Reguler', jam_masuk: '08:00', jam_pulang: '17:00', toleransi_menit: 10, hari_kerja: '1,2,3,4,5', aktif: 'YA' },
      { nama: 'Shift Pagi', jam_masuk: '06:00', jam_pulang: '14:00', toleransi_menit: 5, hari_kerja: '1,2,3,4,5,6', aktif: 'YA' },
      { nama: 'Shift Siang', jam_masuk: '14:00', jam_pulang: '22:00', toleransi_menit: 5, hari_kerja: '1,2,3,4,5,6', aktif: 'YA' }
    ]);
    isiBila('Lokasi_Kantor', 'nama', [{ nama: 'Kantor Pusat', lat: -6.2253, lng: 106.8073, radius_meter: 150, aktif: 'YA' }]);
    isiBila('Master_Kompetensi', 'kode', [
      { kode: 'K-LDR', nama: 'Kepemimpinan', kategori: 'Perilaku', deskripsi: 'Mengarahkan dan mengembangkan tim', level_1: 'Memimpin diri sendiri', level_2: 'Membantu rekan', level_3: 'Memimpin tugas kecil', level_4: 'Memimpin tim', level_5: 'Memimpin lintas fungsi', aktif: 'YA' },
      { kode: 'K-KOM', nama: 'Komunikasi', kategori: 'Inti', deskripsi: 'Menyampaikan gagasan secara jelas', level_1: 'Dasar', level_2: 'Jelas dalam tim', level_3: 'Presentasi efektif', level_4: 'Negosiasi', level_5: 'Komunikasi strategis', aktif: 'YA' },
      { kode: 'K-ARS', nama: 'Arsitektur Sistem', kategori: 'Teknis', deskripsi: 'Merancang sistem perangkat lunak', level_1: 'Memahami komponen', level_2: 'Merancang modul', level_3: 'Merancang layanan', level_4: 'Merancang sistem', level_5: 'Arsitek lintas sistem', aktif: 'YA' },
      { kode: 'K-PRJ', nama: 'Manajemen Proyek', kategori: 'Teknis', deskripsi: 'Merencanakan & mengendalikan proyek', level_1: 'Mengikuti rencana', level_2: 'Mengelola tugas', level_3: 'Mengelola proyek kecil', level_4: 'Mengelola program', level_5: 'Portofolio', aktif: 'YA' },
      { kode: 'K-DAT', nama: 'Analitik Data', kategori: 'Teknis', deskripsi: 'Mengolah data untuk keputusan', level_1: 'Membaca laporan', level_2: 'Olah spreadsheet', level_3: 'Analisis statistik', level_4: 'Model prediktif', level_5: 'Strategi data', aktif: 'YA' }
    ]);
    isiBila('Master_Komponen', 'nama', [
      ['Gaji Pokok', 'Pendapatan', 'Tetap', 'YA'], ['Tunjangan Tetap', 'Pendapatan', 'Tetap', 'YA'], ['Tunjangan Tidak Tetap', 'Pendapatan', 'Variabel', 'YA'],
      ['Uang Makan', 'Pendapatan', 'Variabel', 'YA'], ['Uang Transport', 'Pendapatan', 'Variabel', 'YA'], ['Upah Lembur', 'Pendapatan', 'Variabel', 'YA'],
      ['BPJS Kesehatan', 'Potongan', 'Tetap', 'TIDAK'], ['BPJS Ketenagakerjaan (JHT+JP)', 'Potongan', 'Tetap', 'TIDAK'], ['PPh 21', 'Potongan', 'Variabel', 'TIDAK'],
      ['Cicilan Kasbon', 'Potongan', 'Variabel', 'TIDAK'], ['Potongan Keterlambatan', 'Potongan', 'Variabel', 'TIDAK'], ['Potongan Alpa', 'Potongan', 'Variabel', 'TIDAK']
    ].map(function (x) { return { nama: x[0], jenis: x[1], sifat: x[2], kena_pajak: x[3], aktif: 'YA' }; }));
    /* Libur nasional bertanggal tetap (libur keagamaan diisi HR sesuai SKB tiap tahun) */
    var th = Number(u.hariIni().slice(0, 4)), lib = [];
    [th, th + 1].forEach(function (y) {
      [['01-01', 'Tahun Baru Masehi'], ['05-01', 'Hari Buruh Internasional'], ['06-01', 'Hari Lahir Pancasila'], ['08-17', 'Hari Kemerdekaan RI'], ['12-25', 'Hari Raya Natal']]
        .forEach(function (x) { lib.push({ tanggal: y + '-' + x[0], keterangan: x[1], jenis: 'Nasional' }); });
    });
    isiBila('Hari_Libur', 'tanggal', lib);
    return n;
  };
})(CC);
