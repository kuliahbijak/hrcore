/* =====================================================================
 * HR-Core · Skema data, pengaturan bawaan, menu, event notifikasi
 * Berkas ini dipakai BERSAMA oleh server (Apps Script) dan mode demo
 * peramban. Jangan memakai API khusus GAS/peramban di sini.
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var K = CC.K;

  /* ---------- Spreadsheet (PRD §4.1) ---------- */
  K.DBS = {
    KARYAWAN: 'DB_Karyawan', ABSENSI: 'DB_Absensi', CUTI: 'DB_Cuti_Lembur', TRAINING: 'DB_Training',
    KINERJA: 'DB_Kinerja', REKRUTMEN: 'DB_Rekrutmen', PAYROLL: 'DB_Payroll', SISTEM: 'DB_Sistem'
  };

  var META = ['created_at', 'updated_at', 'updated_by'];
  function t(db, cols, opsi) {
    opsi = opsi || {};
    return { db: db, cols: opsi.tanpaMeta ? cols : cols.concat(META), teks: opsi.teks || [], kecil: !!opsi.kecil, log: !!opsi.log };
  }
  var S = CC.SKEMA;

  /* DB_Karyawan */
  S.Karyawan = t('KARYAWAN', ['id', 'nip', 'nama', 'email', 'no_hp', 'tempat_lahir', 'tgl_lahir', 'jenis_kelamin', 'status_nikah',
    'alamat', 'no_ktp', 'npwp', 'ptkp', 'divisi', 'departemen', 'jabatan', 'level', 'id_atasan', 'status_kepegawaian', 'tgl_masuk',
    'tgl_kontrak_berakhir', 'tgl_akhir_probation', 'status_aktif', 'tgl_keluar', 'id_folder_drive', 'foto_id', 'foto_url', 'bank',
    'no_rekening', 'id_shift', 'id_lokasi', 'wajib_lokasi', 'wajib_selfie', 'StatusWA', 'CekWAAt'],
    { teks: ['nip', 'no_hp', 'no_ktp', 'npwp', 'no_rekening', 'tgl_lahir', 'tgl_masuk', 'tgl_kontrak_berakhir', 'tgl_akhir_probation'] });
  S.Riwayat_Jabatan = t('KARYAWAN', ['id', 'id_karyawan', 'jenis', 'dari', 'ke', 'tgl_efektif', 'keterangan', 'lampiran_id']);
  S.Kontak_Darurat = t('KARYAWAN', ['id', 'id_karyawan', 'nama', 'hubungan', 'no_hp'], { teks: ['no_hp'] });
  S.Dokumen_Karyawan = t('KARYAWAN', ['id', 'id_karyawan', 'jenis', 'nama_file', 'file_id', 'mime', 'ukuran', 'tgl_berlaku', 'catatan']);
  S.Perubahan_Data = t('KARYAWAN', ['id', 'id_karyawan', 'data', 'status', 'catatan', 'id_pemroses', 'tgl_proses']);

  /* DB_Absensi — Absensi dipartisi per bulan: tab Absensi_YYYYMM */
  S.Absensi = t('ABSENSI', ['id', 'tanggal', 'id_karyawan', 'jam_masuk', 'jam_pulang', 'status', 'id_shift', 'lat_masuk', 'lng_masuk',
    'jarak_masuk', 'lat_pulang', 'lng_pulang', 'jarak_pulang', 'foto_masuk_id', 'foto_pulang_id', 'menit_terlambat',
    'menit_pulang_cepat', 'sumber', 'catatan'], { teks: ['tanggal', 'jam_masuk', 'jam_pulang'] });
  S.Jadwal_Shift = t('ABSENSI', ['id', 'nama', 'jam_masuk', 'jam_pulang', 'toleransi_menit', 'hari_kerja', 'aktif'], { teks: ['jam_masuk', 'jam_pulang', 'hari_kerja'], kecil: true });
  S.Penugasan_Shift = t('ABSENSI', ['id', 'id_karyawan', 'id_shift', 'tgl_mulai', 'tgl_selesai'], { teks: ['tgl_mulai', 'tgl_selesai'] });
  S.Lokasi_Kantor = t('ABSENSI', ['id', 'nama', 'lat', 'lng', 'radius_meter', 'aktif'], { kecil: true });
  S.Hari_Libur = t('ABSENSI', ['id', 'tanggal', 'keterangan', 'jenis'], { teks: ['tanggal'], kecil: true });

  /* DB_Cuti_Lembur */
  S.Pengajuan = t('CUTI', ['id', 'kode', 'jenis', 'kategori', 'id_karyawan', 'tgl_mulai', 'tgl_selesai', 'durasi_hari', 'jam_mulai',
    'jam_selesai', 'durasi_jam', 'alasan', 'lampiran_id', 'status', 'id_approver_1', 'tgl_approver_1', 'catatan_1', 'id_approver_2',
    'tgl_approver_2', 'catatan_2', 'catatan_penolakan', 'eskalasi_at'], { teks: ['tgl_mulai', 'tgl_selesai', 'jam_mulai', 'jam_selesai'] });
  S.Saldo_Cuti = t('CUTI', ['id', 'id_karyawan', 'tahun', 'jatah', 'terpakai', 'sisa', 'carry_over']);
  S.Master_Jenis_Cuti = t('CUTI', ['id', 'kode', 'nama', 'kategori', 'jatah_default', 'potong_saldo', 'butuh_lampiran',
    'batas_tanpa_lampiran', 'maks_hari', 'aktif'], { kecil: true });

  /* DB_Training */
  S.Master_Kompetensi = t('TRAINING', ['id', 'kode', 'nama', 'kategori', 'deskripsi', 'level_1', 'level_2', 'level_3', 'level_4', 'level_5', 'aktif'], { kecil: true });
  S.Matriks_Target = t('TRAINING', ['id', 'jabatan', 'id_kompetensi', 'level_target'], { kecil: true });
  S.Penilaian_Kompetensi = t('TRAINING', ['id', 'id_karyawan', 'id_kompetensi', 'level_aktual', 'id_penilai', 'tgl_penilaian', 'sumber', 'catatan']);
  S.Katalog_Training = t('TRAINING', ['id', 'judul', 'kompetensi', 'jenis', 'metode', 'durasi', 'pemateri', 'lokasi', 'biaya', 'kuota_default', 'deskripsi', 'aktif']);
  S.Sesi_Training = t('TRAINING', ['id', 'id_training', 'nama_sesi', 'tgl_mulai', 'tgl_selesai', 'jam', 'lokasi', 'kuota', 'terisi', 'status'], { teks: ['tgl_mulai', 'tgl_selesai', 'jam'] });
  S.Peserta_Training = t('TRAINING', ['id', 'id_sesi', 'id_training', 'id_karyawan', 'status', 'sumber', 'id_pengaju', 'id_approver',
    'tgl_approve', 'hadir', 'pre_test', 'post_test', 'lulus', 'evaluasi_penerapan', 'skor_penerapan', 'id_evaluator', 'tgl_evaluasi',
    'level_diusulkan', 'status_level']);
  S.Sertifikat = t('TRAINING', ['id', 'id_karyawan', 'id_training', 'nama_sertifikat', 'penerbit', 'file_id', 'tgl_terbit',
    'tgl_kedaluwarsa', 'status_verifikasi', 'id_verifikator', 'tgl_verifikasi'], { teks: ['tgl_terbit', 'tgl_kedaluwarsa'] });
  S.Anggaran_Training = t('TRAINING', ['id', 'tahun', 'nominal', 'keterangan'], { kecil: true });

  /* DB_Kinerja */
  S.Periode_Penilaian = t('KINERJA', ['id', 'nama', 'jenis', 'tgl_mulai', 'tgl_selesai', 'bobot_kpi', 'bobot_perilaku', 'bobot_kompetensi', 'status'], { kecil: true });
  S.Penilaian = t('KINERJA', ['id', 'id_periode', 'id_karyawan', 'id_penilai', 'self_kpi', 'self_perilaku', 'self_catatan', 'tgl_self',
    'skor_kpi', 'skor_perilaku', 'skor_kompetensi', 'skor_akhir', 'predikat', 'rekomendasi', 'catatan_manager', 'tgl_manager',
    'catatan_hr', 'keputusan_hr', 'tgl_final', 'status', 'detail_kpi']);
  S.Feedback_1on1 = t('KINERJA', ['id', 'id_karyawan', 'id_manager', 'tanggal', 'catatan', 'tindak_lanjut', 'status']);

  /* DB_Rekrutmen */
  S.Lowongan = t('REKRUTMEN', ['id', 'kode', 'judul', 'divisi', 'departemen', 'jabatan', 'jenis_kerja', 'lokasi', 'mode_kerja',
    'jumlah_kebutuhan', 'deskripsi', 'kualifikasi', 'tgl_buka', 'tgl_tutup', 'status', 'id_pewawancara'], { teks: ['tgl_buka', 'tgl_tutup'] });
  S.Pelamar = t('REKRUTMEN', ['id', 'kode_pelacakan', 'id_lowongan', 'nama', 'email', 'no_hp', 'kota', 'tgl_lahir', 'pendidikan_terakhir',
    'institusi', 'jurusan', 'pengalaman_tahun', 'pengalaman', 'cv_id', 'berkas_id', 'tahap', 'skor', 'tgl_lamar', 'persetujuan_data',
    'id_karyawan_hasil', 'ditolak_at', 'anonim', 'StatusWA', 'CekWAAt'], { teks: ['no_hp', 'kode_pelacakan', 'tgl_lahir'] });
  S.Tahap_Seleksi = t('REKRUTMEN', ['id', 'id_pelamar', 'tahap', 'skor', 'catatan', 'id_penilai', 'tanggal', 'hasil', 'jadwal']);
  S.Checklist_Onboarding = t('REKRUTMEN', ['id', 'id_karyawan', 'item', 'pic', 'status', 'tgl_target', 'tgl_selesai', 'catatan']);

  /* DB_Payroll (akses spreadsheet dibatasi pemilik) */
  S.Komponen_Gaji = t('PAYROLL', ['id', 'id_karyawan', 'gaji_pokok', 'tunjangan_tetap', 'tunjangan_tidak_tetap', 'uang_makan_per_hari',
    'uang_transport_per_hari', 'ikut_bpjs_kes', 'ikut_bpjs_tk', 'catatan']);
  S.Master_Komponen = t('PAYROLL', ['id', 'nama', 'jenis', 'sifat', 'kena_pajak', 'aktif'], { kecil: true });
  S.Kasbon = t('PAYROLL', ['id', 'id_karyawan', 'tanggal', 'total', 'cicilan_per_bulan', 'sisa', 'status', 'keterangan']);
  S.Periode_Payroll = t('PAYROLL', ['id', 'bulan', 'tahun', 'status', 'diproses_oleh', 'tgl_proses', 'progres', 'total_bruto',
    'total_potongan', 'total_bersih', 'total_perusahaan', 'jumlah_karyawan', 'catatan', 'kunci_at']);
  S.Rekap_Gaji = t('PAYROLL', ['id', 'id_periode', 'id_karyawan', 'nip', 'nama', 'departemen', 'jabatan', 'hari_kerja', 'hari_hadir',
    'hari_alpa', 'hari_cuti', 'menit_terlambat', 'jam_lembur', 'gaji_pokok', 'tunjangan_tetap', 'tunjangan_tidak_tetap', 'uang_makan',
    'uang_transport', 'upah_lembur', 'premi_perusahaan', 'bruto_pajak', 'potongan_terlambat', 'potongan_alpa', 'potongan_kasbon',
    'bpjs_kes_kry', 'bpjs_jht_kry', 'bpjs_jp_kry', 'bpjs_perusahaan', 'pph21', 'ter_kategori', 'ter_tarif', 'total_pendapatan',
    'total_potongan', 'gaji_bersih', 'anomali', 'catatan', 'slip_id', 'status_slip', 'rincian'], { teks: ['nip'] });
  S.Parameter_Pajak_BPJS = t('PAYROLL', ['id', 'nama_parameter', 'nilai', 'berlaku_mulai', 'catatan'], { kecil: true });
  S.Tagihan = t('PAYROLL', ['id', 'kode', 'id_karyawan', 'kategori', 'deskripsi', 'nominal', 'jatuh_tempo', 'status', 'id_kasbon',
    'order_id', 'redirect_url', 'snap_token', 'metode', 'dibayar_pada', 'ref_gateway', 'kedaluwarsa_at'], { teks: ['jatuh_tempo', 'order_id'] });
  S.Transaksi_Gateway = t('PAYROLL', ['id', 'order_id', 'id_tagihan', 'status', 'gross_amount', 'payment_type', 'transaction_id',
    'sumber', 'waktu', 'ringkas'], { tanpaMeta: true, log: true, teks: ['order_id'] });

  /* DB_Sistem */
  S.Master_Struktur = t('SISTEM', ['id', 'jenis', 'nama', 'induk', 'urutan', 'aktif'], { kecil: true });
  S.Akun_Pengguna = t('SISTEM', ['id', 'email', 'id_karyawan', 'nama', 'peran', 'status_aktif', 'terakhir_login', 'pass_hash',
    'pass_salt', 'wajib_ganti_sandi', 'rev_at', 'gagal_login', 'kunci_sampai'], { kecil: true });
  S.Pengaturan = t('SISTEM', ['id', 'nilai', 'keterangan'], { tanpaMeta: true, kecil: true });
  S.Pengumuman = t('SISTEM', ['id', 'judul', 'isi', 'kategori', 'tgl_terbit', 'tgl_berakhir', 'lampiran_id', 'penting', 'target', 'id_pembuat'], { teks: ['tgl_terbit', 'tgl_berakhir'] });
  S.Pustaka_Kebijakan = t('SISTEM', ['id', 'judul', 'kategori', 'ringkasan', 'file_id', 'versi', 'tgl_berlaku', 'wajib_konfirmasi', 'aktif'], { teks: ['versi', 'tgl_berlaku'] });
  S.Konfirmasi_Baca = t('SISTEM', ['id', 'id_dokumen', 'id_karyawan', 'versi', 'waktu'], { tanpaMeta: true });
  S.Notifikasi = t('SISTEM', ['id', 'id_akun', 'judul', 'pesan', 'tautan', 'dibaca', 'waktu'], { tanpaMeta: true });
  S.Audit_Log = t('SISTEM', ['id', 'waktu', 'id_pengguna', 'nama', 'aksi', 'modul', 'id_objek', 'nilai_sebelum', 'nilai_sesudah'], { tanpaMeta: true, log: true });
  S.AntrianNotif = t('SISTEM', ['id', 'kanal', 'tujuan', 'nama_penerima', 'subjek', 'pesan', 'event', 'ref_id', 'blast_id', 'status',
    'percobaan', 'respon', 'dibuat', 'dikirim', 'lampiran'], { tanpaMeta: true, log: true, teks: ['tujuan'] });
  S.BlastWA = t('SISTEM', ['id', 'judul', 'pesan', 'sasaran', 'total', 'terkirim', 'gagal', 'ukuran_batch', 'jeda', 'status',
    'dibuat_oleh', 'tanggal', 'selesai'], { tanpaMeta: true });
  S.CRM_Kontak = t('SISTEM', ['id', 'nama', 'email', 'no_wa', 'segmen', 'sumber', 'ref_id', 'tag', 'status_wa', 'cek_wa_at', 'email_valid',
    'opt_out', 'catatan', 'jumlah_pesan', 'terakhir_dihubungi', 'info', 'dibuat', 'diperbarui'], { tanpaMeta: true, teks: ['no_wa'] });
  S.CRM_Interaksi = t('SISTEM', ['id', 'id_kontak', 'kanal', 'arah', 'ringkasan', 'ref_id', 'oleh', 'tanggal'], { tanpaMeta: true, log: true });
  S.Antrean_Job = t('SISTEM', ['id', 'jenis', 'ref', 'payload', 'status', 'percobaan', 'respon', 'dibuat', 'selesai'], { tanpaMeta: true });

  /* Skema untuk nama tab (termasuk partisi Absensi_YYYYMM) */
  CC.skema = function (tab) {
    if (S[tab]) return S[tab];
    if (/^Absensi_\d{6}$/.test(tab)) return S.Absensi;
    return null;
  };
  CC.tabAbsen = function (tgl) { return 'Absensi_' + String(tgl).slice(0, 7).replace('-', ''); };

  /* ---------- Peran ---------- */
  K.PERAN = { SA: 'Superadmin', HR: 'HR Admin', MGR: 'Manager', KRY: 'Karyawan' };
  K.R = { SEMUA: ['SA', 'HR', 'MGR', 'KRY'], HR: ['SA', 'HR'], HRM: ['SA', 'HR', 'MGR'], SA: ['SA'] };

  /* ---------- Menu (difilter per peran oleh auth.boot) ---------- */
  K.MENU = [
    { id: 'dashboard', label: 'Dashboard', ikon: 'grid', roles: K.R.SEMUA },
    { id: 'karyawan', label: 'Data Karyawan', ikon: 'users', roles: K.R.HRM, labelKry: 'Profil Saya' },
    { id: 'rekrutmen', label: 'Rekrutmen', ikon: 'user-search', roles: K.R.HRM },
    { id: 'absensi', label: 'Absensi', ikon: 'clock', roles: K.R.SEMUA },
    { id: 'cuti', label: 'Cuti/Izin/Lembur', ikon: 'calendar-check', roles: K.R.SEMUA },
    { id: 'training', label: 'Training & Kompetensi', ikon: 'cap', roles: K.R.SEMUA },
    { id: 'kinerja', label: 'Kinerja', ikon: 'trend', roles: K.R.SEMUA },
    { id: 'payroll', label: 'Penggajian', ikon: 'wallet', roles: K.R.HR },
    { id: 'slip', label: 'Slip Gaji Saya', ikon: 'wallet', roles: ['MGR', 'KRY'] },
    { id: 'tagihan', label: 'Tagihan & Pembayaran', ikon: 'card', roles: K.R.SEMUA },
    { id: 'laporan', label: 'Laporan', ikon: 'bar', roles: K.R.HRM },
    { id: 'info', label: 'Pengumuman & Kebijakan', ikon: 'megaphone', roles: K.R.SEMUA },
    { id: 'notifwa', label: 'WhatsApp & Notifikasi', ikon: 'chat', roles: K.R.HR },
    { id: 'crm', label: 'CRM Kontak', ikon: 'contacts', roles: K.R.HR },
    { id: 'pengaturan', label: 'Pengaturan', ikon: 'gear', roles: K.R.HR }
  ];

  /* ---------- Pengaturan bawaan (Kelas C — boleh diubah dari dashboard) ---------- */
  K.PENGATURAN = [
    ['NAMA_PERUSAHAAN', 'Perusahaan Anda', 'Nama perusahaan (kop, email, slip)'],
    ['ALAMAT_PERUSAHAAN', '', 'Alamat untuk kop laporan & slip'],
    ['LOGO_URL', '', 'URL logo (opsional, tampil di sidebar & kop)'],
    ['ZONA_OFFSET', '7', 'Selisih jam dari UTC: 7=WIB, 8=WITA, 9=WIT'],
    ['ZONA_LABEL', 'WIB', 'Label zona waktu'],
    ['NIP_FORMAT', 'EMP-{YYYY}{SEQ4}', 'Format NIP otomatis. {YYYY} tahun masuk, {SEQ4} nomor urut 4 digit'],
    ['HARI_KERJA', '1,2,3,4,5', 'Hari kerja default (0=Minggu … 6=Sabtu)'],
    ['ABSEN_GPS_WAJIB', 'YA', 'Validasi lokasi GPS saat absen (bisa dikecualikan per karyawan)'],
    ['ABSEN_SELFIE', 'TIDAK', 'Wajib foto selfie saat absen masuk'],
    ['ABSEN_TUTUP_JAM', '23:30', 'Jam penutupan absensi harian (penandaan Alpa otomatis)'],
    ['CUTI_JATAH_DEFAULT', '12', 'Jatah cuti tahunan default (hari)'],
    ['CUTI_CARRY_OVER_MAKS', '5', 'Maksimal sisa cuti yang dibawa ke tahun berikutnya'],
    ['CUTI_MIN_MASA_KERJA_BULAN', '12', 'Masa kerja minimal untuk mendapat jatah cuti penuh'],
    ['LEMBUR_MAKS_JAM_HARI', '4', 'Batas lembur per hari (jam)'],
    ['LEMBUR_MAKS_JAM_MINGGU', '18', 'Batas lembur per minggu (jam)'],
    ['ESKALASI_JAM', '24', 'Kirim pengingat bila pengajuan menunggu lebih dari N jam'],
    ['PENGINGAT_KONTRAK_HARI', '30,60', 'Pengingat kontrak/probation berakhir (hari sebelumnya)'],
    ['SERTIFIKAT_PENGINGAT_HARI', '30', 'Pengingat sertifikat kedaluwarsa (hari sebelumnya)'],
    ['PAYROLL_BATCH', '40', 'Jumlah karyawan per eksekusi proses payroll'],
    ['PAYROLL_ANOMALI_PERSEN', '20', 'Tandai anomali bila gaji bersih berubah lebih dari N% dari bulan lalu'],
    ['TEMPLAT_SLIP', '', 'Templat HTML slip gaji (kosong = templat bawaan)'],
    ['PELAMAR_RETENSI_BULAN', '12', 'Data pelamar ditolak dianonimkan setelah N bulan (UU PDP)'],
    ['PORTAL_KARIER_AKTIF', 'YA', 'Tampilkan portal karier publik'],
    ['PORTAL_MAKS_LAMARAN_HARI', '3', 'Batas lamaran per email per hari'],
    ['SESI_JAM', '72', 'Masa berlaku sesi login (jam, diperpanjang otomatis saat aktif)'],
    ['LOGIN_EMAIL_AKTIF', 'YA', 'Izinkan login email + kata sandi'],
    ['APP_URL', '', 'Alamat aplikasi (terisi otomatis saat admin login)'],
    ['NOTIF_WA_AKTIF', 'TIDAK', 'Saklar utama WhatsApp (Fonnte)'],
    ['NOTIF_EMAIL_AKTIF', 'YA', 'Saklar utama Email'],
    ['NOTIF_MATRIKS', '', 'Matriks event × kanal (diatur dari menu WhatsApp & Notifikasi)'],
    ['WA_BATCH_DEFAULT', '20', 'Ukuran batch blast (10/20/50)'],
    ['WA_JEDA_DETIK', '5', 'Jeda antarpesan, boleh acak "3-8"'],
    ['WA_DETEKSI_OTOMATIS', 'YA', 'Cek otomatis nomor kontak baru terdaftar WA'],
    ['EMAIL_NAMA_PENGIRIM', 'HR-Core', 'Nama pengirim email'],
    ['CRM_SYNC_MENIT', '30', 'Interval sinkron otomatis CRM'],
    ['BAYAR_AKTIF', 'TIDAK', 'Aktifkan pembayaran online (Midtrans)'],
    ['MIDTRANS_MODE', 'sandbox', 'sandbox atau production'],
    ['BAYAR_KEDALUWARSA_JAM', '24', 'Masa berlaku tautan pembayaran (jam)'],
    ['BACKUP_AKTIF', 'YA', 'Cadangan mingguan spreadsheet ke folder Cadangan'],
    ['KEEP_WARM', 'on', 'Hangatkan cache tiap menit (on/off)']
  ];

  /* Pengaturan yang boleh dikirim ke peramban (allowlist) */
  K.SETTING_PUBLIK = ['NAMA_PERUSAHAAN', 'ALAMAT_PERUSAHAAN', 'LOGO_URL', 'ZONA_OFFSET', 'ZONA_LABEL', 'HARI_KERJA', 'ABSEN_GPS_WAJIB',
    'ABSEN_SELFIE', 'LEMBUR_MAKS_JAM_HARI', 'PORTAL_KARIER_AKTIF', 'LOGIN_EMAIL_AKTIF', 'BAYAR_AKTIF', 'MIDTRANS_MODE'];

  /* ---------- Parameter pajak & BPJS (WAJIB diverifikasi HR/konsultan pajak) ---------- */
  var TER_A = [[5400000, 0], [5650000, 0.25], [5950000, 0.5], [6300000, 0.75], [6750000, 1], [7500000, 1.25], [8550000, 1.5], [9650000, 1.75],
    [10050000, 2], [10350000, 2.25], [10700000, 2.5], [11050000, 3], [11600000, 3.5], [12500000, 4], [13750000, 5], [15100000, 6],
    [16950000, 7], [19750000, 8], [24150000, 9], [26450000, 10], [28000000, 11], [30050000, 12], [32400000, 13], [35400000, 14],
    [39100000, 15], [43850000, 16], [47800000, 17], [51400000, 18], [56300000, 19], [62200000, 20], [68600000, 21], [77500000, 22],
    [89000000, 23], [103000000, 24], [125000000, 25], [157000000, 26], [206000000, 27], [337000000, 28], [454000000, 29],
    [550000000, 30], [695000000, 31], [910000000, 32], [1400000000, 33], [0, 34]];
  var TER_B = [[6200000, 0], [6500000, 0.25], [6850000, 0.5], [7300000, 0.75], [9200000, 1], [10750000, 1.5], [11250000, 2], [11600000, 2.5],
    [12600000, 3], [13600000, 4], [14950000, 5], [16400000, 6], [18450000, 7], [21850000, 8], [26000000, 9], [27700000, 10],
    [29350000, 11], [31450000, 12], [33950000, 13], [37100000, 14], [41100000, 15], [45800000, 16], [49500000, 17], [53800000, 18],
    [58500000, 19], [64000000, 20], [71000000, 21], [80000000, 22], [93000000, 23], [109000000, 24], [129000000, 25], [163000000, 26],
    [211000000, 27], [374000000, 28], [459000000, 29], [555000000, 30], [704000000, 31], [957000000, 32], [1405000000, 33], [0, 34]];
  var TER_C = [[6600000, 0], [6950000, 0.25], [7350000, 0.5], [7800000, 0.75], [8850000, 1], [9800000, 1.25], [10950000, 1.5], [11200000, 1.75],
    [12050000, 2], [12950000, 3], [14150000, 4], [15550000, 5], [17050000, 6], [19500000, 7], [22700000, 8], [26600000, 9],
    [28100000, 10], [30100000, 11], [32600000, 12], [35400000, 13], [38900000, 14], [43000000, 15], [47400000, 16], [51200000, 17],
    [55800000, 18], [60400000, 19], [66700000, 20], [74500000, 21], [83200000, 22], [95600000, 23], [110000000, 24], [134000000, 25],
    [169000000, 26], [221000000, 27], [390000000, 28], [463000000, 29], [561000000, 30], [709000000, 31], [965000000, 32],
    [1419000000, 33], [0, 34]];
  K.PARAMETER = [
    ['BPJS_KES_KRY', 'BPJS Kesehatan — porsi karyawan (%)', '1', ''],
    ['BPJS_KES_PRS', 'BPJS Kesehatan — porsi perusahaan (%)', '4', ''],
    ['BPJS_KES_BATAS', 'BPJS Kesehatan — batas upah (Rp)', '12000000', ''],
    ['BPJS_JHT_KRY', 'JHT — porsi karyawan (%)', '2', ''],
    ['BPJS_JHT_PRS', 'JHT — porsi perusahaan (%)', '3.7', ''],
    ['BPJS_JP_KRY', 'Jaminan Pensiun — porsi karyawan (%)', '1', ''],
    ['BPJS_JP_PRS', 'Jaminan Pensiun — porsi perusahaan (%)', '2', ''],
    ['BPJS_JP_BATAS', 'Jaminan Pensiun — batas upah (Rp)', '10547400', 'Disesuaikan BPJS tiap Maret — periksa nilai terbaru'],
    ['BPJS_JKK_PRS', 'JKK — porsi perusahaan (%) sesuai tingkat risiko', '0.24', '0,24 / 0,54 / 0,89 / 1,27 / 1,74'],
    ['BPJS_JKM_PRS', 'JKM — porsi perusahaan (%)', '0.3', ''],
    ['PPH_METODE', 'Metode PPh 21 (TER/NONE)', 'TER', 'TER Jan–Nov, Desember pakai tarif Pasal 17 setahun'],
    ['PPH_BIAYA_JABATAN_PERSEN', 'Biaya jabatan (%)', '5', ''],
    ['PPH_BIAYA_JABATAN_MAKS_TAHUN', 'Biaya jabatan maks setahun (Rp)', '6000000', ''],
    ['PTKP_DASAR', 'PTKP wajib pajak sendiri (Rp/tahun)', '54000000', ''],
    ['PTKP_KAWIN', 'Tambahan PTKP kawin (Rp/tahun)', '4500000', ''],
    ['PTKP_TANGGUNGAN', 'Tambahan PTKP per tanggungan, maks 3 (Rp/tahun)', '4500000', ''],
    ['PASAL17', 'Lapisan tarif Pasal 17 [batas, %]', JSON.stringify([[60000000, 5], [250000000, 15], [500000000, 25], [5000000000, 30], [0, 35]]), 'UU HPP'],
    ['TER_A', 'TER bulanan kategori A (TK/0, TK/1, K/0)', JSON.stringify(TER_A), 'Lampiran PP 58/2023'],
    ['TER_B', 'TER bulanan kategori B (TK/2, TK/3, K/1, K/2)', JSON.stringify(TER_B), 'Lampiran PP 58/2023'],
    ['TER_C', 'TER bulanan kategori C (K/3)', JSON.stringify(TER_C), 'Lampiran PP 58/2023'],
    ['LEMBUR_MODE', 'Perhitungan lembur (DEPNAKER/FLAT)', 'DEPNAKER', 'DEPNAKER: 1/173 upah, jam ke-1 ×1,5, berikutnya ×2'],
    ['LEMBUR_FLAT_PER_JAM', 'Upah lembur flat per jam (Rp) bila mode FLAT', '25000', ''],
    ['POTONGAN_TERLAMBAT_PER_MENIT', 'Potongan keterlambatan per menit (Rp)', '0', '0 = tidak dipotong'],
    ['POTONGAN_ALPA', 'Potong gaji harian bila alpa (YA/TIDAK)', 'YA', 'Gaji pokok ÷ hari kerja × hari alpa']
  ];

  /* ---------- Event notifikasi (WA/Email) — kanal default; admin mengubah lewat matriks ---------- */
  K.NOTIF_EVENTS = {
    AKUN_DIBUAT: { label: 'Akun aplikasi dibuat', wa: true, email: true, subjek: 'Akun {app} Anda',
      pesan: 'Halo {nama},\nAkun {app} Anda sudah aktif.\nEmail: *{email}*\nSandi awal: *{sandi}*\nMasuk: {link}\nSegera ganti sandi setelah masuk.\n— {institusi}' },
    SANDI_DIRESET: { label: 'Kata sandi direset HR', wa: true, email: true, subjek: 'Kata Sandi Baru {app}',
      pesan: 'Halo {nama},\nKata sandi {app} Anda direset.\nSandi sementara: *{sandi}*\nMasuk: {link}\n— {institusi}' },
    PENGAJUAN_BARU: { label: 'Pengajuan cuti/izin/lembur perlu persetujuan', wa: true, email: true, subjek: 'Persetujuan {jenis}: {pemohon}',
      pesan: 'Halo {nama},\n*{pemohon}* mengajukan *{jenis}* ({periode}).\nAlasan: {alasan}\nTinjau: {link}\n— {institusi}' },
    PENGAJUAN_STATUS: { label: 'Status pengajuan berubah', wa: true, email: true, subjek: 'Pengajuan {jenis}: {status}',
      pesan: 'Halo {nama},\nPengajuan *{jenis}* ({periode}) Anda: *{status}*.\n{catatan}\n— {institusi}' },
    PENGAJUAN_ESKALASI: { label: 'Pengingat pengajuan menunggu terlalu lama', wa: true, email: false, subjek: 'Pengingat persetujuan',
      pesan: 'Halo {nama},\nAda {jumlah} pengajuan menunggu persetujuan Anda lebih dari {jam} jam.\nTinjau: {link}\n— {institusi}' },
    KONTRAK_BERAKHIR: { label: 'Kontrak / probation akan berakhir', wa: false, email: true, subjek: 'Pengingat: {jenis} {pegawai} berakhir {tanggal}',
      pesan: 'Halo {nama},\n{jenis} *{pegawai}* ({jabatan}) berakhir pada *{tanggal}* ({sisa} hari lagi).\n— {institusi}' },
    SERTIFIKAT_KEDALUWARSA: { label: 'Sertifikat akan kedaluwarsa', wa: true, email: true, subjek: 'Sertifikat {sertifikat} segera kedaluwarsa',
      pesan: 'Halo {nama},\nSertifikat *{sertifikat}* Anda kedaluwarsa pada {tanggal}. Mohon perbarui.\n— {institusi}' },
    TRAINING_DITUGASKAN: { label: 'Ditugaskan/didaftarkan training', wa: true, email: true, subjek: 'Training: {training}',
      pesan: 'Halo {nama},\nAnda terdaftar pada training *{training}* ({jadwal}).\nStatus: {status}\n— {institusi}' },
    PENILAIAN_DIBUKA: { label: 'Periode penilaian kinerja dibuka', wa: false, email: true, subjek: 'Penilaian kinerja {periode} dibuka',
      pesan: 'Halo {nama},\nPeriode penilaian *{periode}* dibuka sampai {tanggal}. Silakan isi self-review.\n{link}\n— {institusi}' },
    SLIP_TERBIT: { label: 'Slip gaji terbit (email + PDF)', wa: true, email: true, subjek: 'Slip Gaji {periode}',
      pesan: 'Halo {nama},\nSlip gaji *{periode}* sudah terbit. Gaji bersih: *{bersih}*.\nLihat di aplikasi: {link}\n— {institusi}' },
    PENGUMUMAN_PENTING: { label: 'Pengumuman penting diterbitkan', wa: false, email: true, subjek: 'Pengumuman: {judul}',
      pesan: 'Halo {nama},\n*{judul}*\n{ringkas}\nSelengkapnya: {link}\n— {institusi}' },
    LAMARAN_DITERIMA: { label: 'Lamaran masuk (ke pelamar)', wa: true, email: true, subjek: 'Lamaran {posisi} Diterima Sistem',
      pesan: 'Halo {nama},\nLamaran Anda untuk *{posisi}* kami terima.\nKode pelacakan: *{kode}*\nCek status: {link}\n— {institusi}' },
    LAMARAN_TAHAP: { label: 'Tahap seleksi pelamar berubah', wa: true, email: true, subjek: 'Status Lamaran {posisi}: {tahap}',
      pesan: 'Halo {nama},\nStatus lamaran *{posisi}* Anda kini: *{tahap}*.\n{catatan}\nKode: {kode}\n— {institusi}' },
    TAGIHAN_TERBIT: { label: 'Tagihan karyawan terbit', wa: true, email: true, subjek: 'Tagihan {kode}: {deskripsi}',
      pesan: 'Halo {nama},\nTagihan *{deskripsi}* sebesar *{nominal}* jatuh tempo {jatuhTempo}.\nBayar di aplikasi: {link}\n— {institusi}' },
    PEMBAYARAN_LUNAS: { label: 'Pembayaran tagihan berhasil', wa: true, email: true, subjek: 'Pembayaran {kode} Berhasil',
      pesan: 'Halo {nama},\nPembayaran *{deskripsi}* sebesar *{nominal}* berhasil ({metode}). Terima kasih.\n— {institusi}' },
    ABSEN_ALPA: { label: 'Karyawan tercatat alpa', wa: false, email: false, subjek: 'Tercatat Alpa {tanggal}',
      pesan: 'Halo {nama},\nAnda tercatat *alpa* pada {tanggal}. Bila keliru, hubungi HR.\n— {institusi}' }
  };

  /* ---------- Sumber kontak CRM ---------- */
  K.SUMBER_KONTAK = {
    karyawan: { tabel: 'Karyawan', nama: 'nama', email: 'email', hp: 'no_hp', segmen: 'Karyawan', status: 'status_aktif', info: ['nip', 'departemen', 'jabatan'] },
    pelamar: { tabel: 'Pelamar', nama: 'nama', email: 'email', hp: 'no_hp', segmen: 'Pelamar', status: 'tahap', info: ['kode_pelacakan', 'kota'],
      filter: function (r) { return r.anonim !== '1'; } }
  };

  /* ---------- Enumerasi ---------- */
  K.STATUS_KEPEGAWAIAN = ['Tetap', 'Kontrak', 'Probation', 'Magang'];
  K.TAHAP_REKRUTMEN = ['Administrasi', 'Tes', 'Wawancara', 'Asesmen', 'Offering', 'Diterima', 'Ditolak'];
  K.STATUS_PENGAJUAN = ['Menunggu Atasan', 'Menunggu HR', 'Disetujui', 'Ditolak', 'Dibatalkan'];
  K.PTKP = ['TK/0', 'TK/1', 'TK/2', 'TK/3', 'K/0', 'K/1', 'K/2', 'K/3'];
  K.ONBOARDING_DEFAULT = [['Akun aplikasi & email kantor', 'HR'], ['Fasilitas kerja (laptop, ID card)', 'GA'],
    ['Orientasi perusahaan', 'HR'], ['Penandatanganan kontrak', 'HR'], ['Pengenalan tim & atasan', 'Atasan']];
})(CC);
