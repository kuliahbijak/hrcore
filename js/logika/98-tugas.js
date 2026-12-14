/* =====================================================================
 * HR-Core · Tugas terjadwal harian (dijalankan pemicuHarian, tiap tugas dalam kunci sendiri)
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var u = CC.u;
  function db() { return CC.env.db; }
  var SISTEM = { id: 'sistem', nama: 'Sistem', email: 'sistem', peran: 'SA' };

  function pengingatKontrak() {
    var hari = u.hariIni(), titik = u.str(CC.set('PENGINGAT_KONTRAK_HARI', '30,60')).split(',').map(function (x) { return u.int(x); }).filter(Boolean), n = 0;
    db().all('Karyawan').forEach(function (k) {
      if (k.status_aktif === 'Nonaktif') return;
      var cek = [];
      if (k.status_kepegawaian === 'Kontrak' && k.tgl_kontrak_berakhir) cek.push(['Kontrak', k.tgl_kontrak_berakhir, titik]);
      if (k.status_kepegawaian === 'Probation' && k.tgl_akhir_probation) cek.push(['Masa probation', k.tgl_akhir_probation, [30, 7]]);
      cek.forEach(function (c) {
        var sisa = u.selisihHari(hari, c[1]); if (c[2].indexOf(sisa) < 0) return;
        var vars = { jenis: c[0], pegawai: k.nama, jabatan: k.jabatan, tanggal: u.tglIndo(c[1]), sisa: sisa };
        var app = { judul: c[0] + ' ' + k.nama + ' berakhir ' + sisa + ' hari lagi', pesan: u.tglIndo(c[1]), tautan: '#/karyawan/' + k.id };
        CC.beriTahuHR('KONTRAK_BERAKHIR', vars, app);
        if (k.id_atasan) CC.beriTahu([k.id_atasan], 'KONTRAK_BERAKHIR', vars, app);
        n++;
      });
    });
    return n;
  }
  function bersihkanNotifikasi() {
    var batas = u.tambahHari(u.hariIni(), -60), n = 0;
    db().all('Notifikasi').forEach(function (x) { if (u.str(x.waktu).slice(0, 10) < batas && x.dibaca) { db().hapus('Notifikasi', x.id); n++; } });
    return n;
  }
  function crmJadwal() {
    var menit = u.int(CC.set('CRM_SYNC_MENIT', '30')); if (!menit) return 'mati';
    var t = Number(CC.env.prop('CRM_SYNC_TERAKHIR') || 0);
    if (CC.env.now().getTime() - t < menit * 60000) return 'belum waktunya';
    return CC.crmSync(SISTEM);
  }

  /* Daftar tugas — tiap baris dieksekusi terpisah agar kunci tetap pendek */
  CC.TUGAS_HARIAN = [
    ['Tandai alpa kemarin', function () { return CC.tandaiAlpa(u.tambahHari(u.hariIni(), -1), SISTEM); }],
    ['Pengingat kontrak & probation', pengingatKontrak],
    ['Pengingat sertifikat', function () { return CC.ingatSertifikat(); }],
    ['Pengingat penilaian kinerja', function () { return CC.ingatPenilaian(); }],
    ['Eskalasi pengajuan', function () { return CC.eskalasiPengajuan(SISTEM); }],
    ['Retensi data pelamar (UU PDP)', function () { return CC.anonimkanPelamar(SISTEM); }],
    ['Saldo cuti tahun baru', function () { var h = u.hariIni(); return h.slice(5) === '01-01' ? CC.bentukSaldoTahun(Number(h.slice(0, 4)), SISTEM) : 'bukan 1 Januari'; }],
    ['Bersihkan notifikasi lama', bersihkanNotifikasi]
  ];
  CC.TUGAS_BERKALA = [['Sinkron CRM', crmJadwal]];
  CC.SISTEM = SISTEM;
})(CC);
