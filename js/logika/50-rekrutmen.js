/* =====================================================================
 * HR-Core · Rekrutmen & Onboarding + Portal Karier Publik
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var A = CC.A, u = CC.u, K = CC.K;
  var R = { SEMUA: ['SA', 'HR', 'MGR', 'KRY'], HR: ['SA', 'HR'], HRM: ['SA', 'HR', 'MGR'], SA: ['SA'] };
  var TAHAP = ['Administrasi', 'Tes', 'Wawancara', 'Asesmen', 'Offering', 'Diterima', 'Ditolak'];
  function G(c, m, f) { return CC.galat(c, m, f); }
  function db() { return CC.env.db; }
  function lowonganAktif(l, hari) { return l.status === 'Buka' && (!l.tgl_buka || l.tgl_buka <= hari) && (!l.tgl_tutup || l.tgl_tutup >= hari); }
  function publikLowongan(l) { return u.pilih(l, ['id', 'kode', 'judul', 'departemen', 'divisi', 'jabatan', 'jenis_kerja', 'lokasi', 'mode_kerja', 'jumlah_kebutuhan', 'deskripsi', 'kualifikasi', 'tgl_buka', 'tgl_tutup']); }

  /* ================= Portal karier publik ================= */
  A['karier.lowongan'] = { publik: true, fn: function () {
    if (CC.set('PORTAL_KARIER_AKTIF') !== 'YA') return { aktif: false, perusahaan: CC.set('NAMA_PERUSAHAAN'), rows: [] };
    var h = u.hariIni();
    var rows = db().all('Lowongan').filter(function (l) { return lowonganAktif(l, h); }).map(publikLowongan).sort(function (a, b) { return u.str(a.tgl_tutup) < u.str(b.tgl_tutup) ? -1 : 1; });
    var dep = {}; rows.forEach(function (r) { if (r.departemen) dep[r.departemen] = 1; });
    return { aktif: true, perusahaan: CC.set('NAMA_PERUSAHAAN'), logo: CC.set('LOGO_URL', ''), rows: rows, departemen: Object.keys(dep).sort() };
  } };
  A['karier.unggah'] = { publik: true, tulis: 'manual', fn: function (ctx, p) {
    if (CC.set('PORTAL_KARIER_AKTIF') !== 'YA') throw G('FORBIDDEN', 'Portal karier sedang ditutup.');
    if (!u.emailValid(p.email)) throw G('VALIDATION', 'Isi email yang valid sebelum mengunggah.', { email: 'Email tidak valid' });
    if (!/^(application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document|image\/(jpeg|png))$/.test(u.str(p.mime))) throw G('VALIDATION', 'Format berkas: PDF, DOC/DOCX, JPG, atau PNG.');
    if (u.str(p.base64).length > 7.4e6) throw G('VALIDATION', 'Ukuran berkas maksimal 5 MB.');
    CC.batasLaju('karier_unggah_' + u.str(p.email).toLowerCase(), 6, 3600);
    CC.batasLaju('karier_unggah_global', 120, 600);
    var h = CC.env.simpanBerkas({ nama: u.bersih(p.nama, 80).replace(/[^\w.\- ()]/g, '_') || 'cv', mime: p.mime, base64: p.base64, folder: ['Rekrutmen', '_Masuk', u.hariIni().slice(0, 7)] });
    return { id: h.id, ukuran: h.ukuran };
  } };
  A['karier.lamar'] = { publik: true, tulis: true, fn: function (ctx, p) {
    if (CC.set('PORTAL_KARIER_AKTIF') !== 'YA') throw G('FORBIDDEN', 'Portal karier sedang ditutup.');
    if (p.website) throw G('VALIDATION', 'Permintaan ditolak.');           // honeypot anti-bot
    u.wajib(p, { id_lowongan: 'Posisi', nama: 'Nama lengkap', email: 'Email', no_hp: 'Nomor HP', pendidikan_terakhir: 'Pendidikan terakhir', cv_id: 'CV' });
    u.cekEmail(p, 'email'); u.cekHp(p, 'no_hp');
    if (!p.persetujuan) throw G('VALIDATION', 'Anda perlu menyetujui pemrosesan data pribadi.', { persetujuan: 'Wajib dicentang' });
    var l = CC.wajibAda('Lowongan', p.id_lowongan, 'Lowongan');
    if (!lowonganAktif(l, u.hariIni())) throw G('VALIDATION', 'Lowongan ini sudah ditutup.');
    var email = u.str(p.email).trim().toLowerCase(), hari = u.hariIni(), semua = db().all('Pelamar');
    if (semua.some(function (x) { return u.str(x.email).toLowerCase() === email && x.id_lowongan === l.id; })) throw G('VALIDATION', 'Anda sudah melamar posisi ini. Cek status dengan kode pelacakan Anda.');
    var hariIni = semua.filter(function (x) { return u.str(x.email).toLowerCase() === email && u.str(x.tgl_lamar).slice(0, 10) === hari; }).length;
    if (hariIni >= u.int(CC.set('PORTAL_MAKS_LAMARAN_HARI', '3'))) throw G('RATE_LIMIT', 'Batas lamaran per hari tercapai. Coba lagi besok.');
    CC.batasLaju('karier_lamar_global', 60, 600);
    var kode = u.kodeUrut('RC') + u.acak(2, 'ABCDEFGHJKLMNPQRSTUVWXYZ');
    var r = CC.baru('Pelamar', { kode_pelacakan: kode, id_lowongan: l.id, nama: u.bersih(p.nama, 100), email: email, no_hp: u.hp08(p.no_hp), kota: u.bersih(p.kota, 60),
      tgl_lahir: u.validTgl(p.tgl_lahir) ? p.tgl_lahir : '', pendidikan_terakhir: u.bersih(p.pendidikan_terakhir, 30), institusi: u.bersih(p.institusi, 100), jurusan: u.bersih(p.jurusan, 80),
      pengalaman_tahun: u.n(p.pengalaman_tahun), pengalaman: u.bersih(p.pengalaman, 1500), cv_id: u.bersih(p.cv_id, 80), berkas_id: u.bersih(p.berkas_id, 80),
      tahap: 'Administrasi', skor: '', tgl_lamar: u.waktu().lokal, persetujuan_data: 'YA ' + u.waktu().lokal }, null);
    CC.baru('Tahap_Seleksi', { id_pelamar: r.id, tahap: 'Administrasi', catatan: 'Lamaran masuk via portal', tanggal: u.waktu().lokal, hasil: 'Proses' }, null);
    CC.notifKirim('LAMARAN_DITERIMA', [{ penerima: { nama: r.nama, hp: r.no_hp, email: r.email }, vars: { posisi: l.judul, kode: kode, link: CC.set('APP_URL', '').replace(/#.*$/, '').replace(/\/?$/, '/') + 'karier.html#status' }, refId: r.id }]);
    CC.beriTahuHR(null, null, { judul: 'Lamaran baru: ' + l.judul, pesan: r.nama + ' (' + r.pendidikan_terakhir + ')', tautan: '#/rekrutmen?lowongan=' + l.id });
    CC.audit(null, 'LAMARAN_MASUK', 'Rekrutmen', r.id, null, { posisi: l.judul });
    return { kode: kode, posisi: l.judul, nama: r.nama };
  } };
  A['karier.status'] = { publik: true, fn: function (ctx, p) {
    u.wajib(p, { email: 'Email', kode: 'Kode pelacakan' });
    CC.batasLaju('karier_status_' + u.str(p.kode).toUpperCase().slice(0, 20), 20, 600);
    var email = u.str(p.email).trim().toLowerCase(), kode = u.str(p.kode).trim().toUpperCase();
    var r = db().all('Pelamar').filter(function (x) { return u.str(x.kode_pelacakan).toUpperCase() === kode && u.str(x.email).toLowerCase() === email && x.anonim !== '1'; })[0];
    if (!r) throw G('NOT_FOUND', 'Lamaran tidak ditemukan. Periksa email dan kode pelacakan.');
    var l = db().get('Lowongan', r.id_lowongan) || {};
    var urut = TAHAP.slice(0, 6), idx = urut.indexOf(r.tahap);
    return { nama: r.nama, posisi: l.judul, tahap: r.tahap, tgl_lamar: r.tgl_lamar, ditolak: r.tahap === 'Ditolak',
      langkah: urut.map(function (t, i) { return { tahap: t, status: r.tahap === 'Ditolak' ? (i === 0 ? 'selesai' : 'lewat') : i < idx ? 'selesai' : i === idx ? 'aktif' : 'menunggu' }; }) };
  } };

  /* ================= Internal (HR / Manager) ================= */
  function bolehLowongan(me, l) { return CC.isHR(me) || (me.peran === 'MGR' && (l.id_pewawancara === me.id_karyawan || (CC.karyawan(me.id_karyawan) || {}).departemen === l.departemen)); }
  A['rekrutmen.data'] = { roles: R.HRM, fn: function (ctx, p) {
    var me = ctx.me, low = db().all('Lowongan').filter(function (l) { return bolehLowongan(me, l); });
    var idL = {}; low.forEach(function (l) { idL[l.id] = l; });
    var pel = db().all('Pelamar').filter(function (x) { return idL[x.id_lowongan] && x.anonim !== '1'; });
    var hitung = {}; pel.forEach(function (x) { var h = hitung[x.id_lowongan] = hitung[x.id_lowongan] || { total: 0 }; h.total++; h[x.tahap] = (h[x.tahap] || 0) + 1; });
    var tahapAkhir = {}, maks = {};
    db().all('Tahap_Seleksi').forEach(function (t) {
      var a = tahapAkhir[t.id_pelamar]; if (!a || t.tanggal > a.tanggal) tahapAkhir[t.id_pelamar] = t;
      var i = TAHAP.indexOf(t.tahap); if (i > -1 && i < 6) maks[t.id_pelamar] = Math.max(maks[t.id_pelamar] || 0, i);
    });
    pel.forEach(function (x) { var i = TAHAP.indexOf(x.tahap); if (i > -1 && i < 6) maks[x.id] = Math.max(maks[x.id] || 0, i); });
    var funnel = TAHAP.slice(0, 6).map(function (t, i) { return { tahap: t, jumlah: pel.filter(function (x) { return (maks[x.id] || 0) >= i; }).length }; });
    var hariIni = u.hariIni();
    return {
      lowongan: low.map(function (l) { return Object.assign({}, l, { hitung: hitung[l.id] || { total: 0 }, aktif: lowonganAktif(l, hariIni), nama_pewawancara: CC.nama(l.id_pewawancara) }); })
        .sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; }),
      pelamar: pel.filter(function (x) { return !p.id_lowongan || x.id_lowongan === p.id_lowongan; }).map(function (x) {
        var t = tahapAkhir[x.id] || {};
        return Object.assign(u.pilih(x, ['id', 'kode_pelacakan', 'id_lowongan', 'nama', 'email', 'no_hp', 'kota', 'pendidikan_terakhir', 'institusi', 'jurusan', 'pengalaman_tahun', 'tahap', 'skor', 'tgl_lamar', 'cv_id', 'id_karyawan_hasil']),
            { posisi: (idL[x.id_lowongan] || {}).judul, jadwal: t.jadwal || '', catatan_terakhir: t.catatan || '' });
      }).sort(function (a, b) { return a.tgl_lamar < b.tgl_lamar ? 1 : -1; }),
      funnel: funnel, tahap: TAHAP
    };
  } };
  A['pelamar.detail'] = { roles: R.HRM, fn: function (ctx, p) {
    var x = CC.wajibAda('Pelamar', p.id, 'Pelamar'), l = db().get('Lowongan', x.id_lowongan) || {};
    if (!bolehLowongan(ctx.me, l)) throw G('FORBIDDEN', 'Anda tidak memiliki akses ke pelamar ini.');
    var riwayat = db().all('Tahap_Seleksi').filter(function (t) { return t.id_pelamar === x.id; }).sort(function (a, b) { return a.tanggal < b.tanggal ? 1 : -1; })
      .map(function (t) { var a = t.id_penilai ? db().get('Akun_Pengguna', t.id_penilai) : null; return Object.assign({}, t, { nama_penilai: a ? a.nama : 'Sistem' }); });
    return { pelamar: x, lowongan: publikLowongan(l), riwayat: riwayat, bisaPindah: CC.isHR(ctx.me) };
  } };
  A['lowongan.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { judul: 'Judul posisi', departemen: 'Departemen', tgl_buka: 'Tanggal buka', tgl_tutup: 'Tanggal tutup' });
    u.cekTgl(p, 'tgl_buka'); u.cekTgl(p, 'tgl_tutup');
    if (p.tgl_tutup < p.tgl_buka) throw G('VALIDATION', 'Tanggal tutup tidak boleh sebelum tanggal buka.', { tgl_tutup: 'Sebelum tanggal buka' });
    var o = { judul: u.bersih(p.judul, 100), divisi: u.bersih(p.divisi, 60), departemen: u.bersih(p.departemen, 60), jabatan: u.bersih(p.jabatan || p.judul, 80),
      jenis_kerja: u.bersih(p.jenis_kerja || 'Full-time', 30), lokasi: u.bersih(p.lokasi, 80), mode_kerja: u.bersih(p.mode_kerja || 'On-site', 20),
      jumlah_kebutuhan: Math.max(1, u.int(p.jumlah_kebutuhan)), deskripsi: u.bersih(p.deskripsi, 4000), kualifikasi: u.bersih(p.kualifikasi, 4000),
      tgl_buka: p.tgl_buka, tgl_tutup: p.tgl_tutup, status: ['Buka', 'Tutup', 'Draft'].indexOf(p.status) > -1 ? p.status : 'Buka', id_pewawancara: u.bersih(p.id_pewawancara, 40) };
    var r;
    if (p.id) r = CC.ubah('Lowongan', p.id, o, ctx.me);
    else { o.kode = u.kodeUrut('LW', 3); r = CC.baru('Lowongan', o, ctx.me); }
    ctx.audit(p.id ? 'LOWONGAN_UBAH' : 'LOWONGAN_BUAT', 'Rekrutmen', r.id, null, { judul: r.judul, status: r.status });
    ctx.pesan = 'Lowongan ' + r.judul + ' disimpan.'; return r;
  } };

  /* Pindah tahap (kanban) + email/WA otomatis ke pelamar */
  A['pelamar.pindah'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var x = CC.wajibAda('Pelamar', p.id, 'Pelamar');
    if (TAHAP.indexOf(p.tahap) < 0) throw G('VALIDATION', 'Tahap tidak dikenal.');
    if (x.tahap === p.tahap && !p.catatan) return { pelamar: x };
    if (x.id_karyawan_hasil) throw G('VALIDATION', 'Pelamar sudah menjadi karyawan.');
    if (p.tahap === 'Ditolak' && !u.str(p.catatan).trim()) throw G('VALIDATION', 'Catatan alasan wajib untuk penolakan.', { catatan: 'Wajib' });
    var l = db().get('Lowongan', x.id_lowongan) || {};
    var patch = { tahap: p.tahap }; if (p.skor !== undefined && p.skor !== '') patch.skor = u.n(p.skor);
    if (p.tahap === 'Ditolak') patch.ditolak_at = u.hariIni();
    var b = CC.ubah('Pelamar', x.id, patch, ctx.me);
    CC.baru('Tahap_Seleksi', { id_pelamar: x.id, tahap: p.tahap, skor: u.n(p.skor) || '', catatan: u.bersih(p.catatan, 1000), id_penilai: ctx.me.id, tanggal: u.waktu().lokal,
      hasil: p.tahap === 'Ditolak' ? 'Tidak lolos' : 'Lanjut', jadwal: u.bersih(p.jadwal, 60) }, ctx.me);
    if (p.kirimNotif !== false && p.tahap !== x.tahap) {
      var catatan = p.tahap === 'Ditolak' ? 'Terima kasih atas minat Anda. Saat ini kami belum dapat melanjutkan proses Anda.' : (p.jadwal ? 'Jadwal: ' + p.jadwal + '. ' : '') + (p.pesanPelamar || '');
      CC.notifKirim('LAMARAN_TAHAP', [{ penerima: { nama: x.nama, hp: x.no_hp, email: x.email }, vars: { posisi: l.judul, tahap: p.tahap, catatan: catatan, kode: x.kode_pelacakan }, refId: x.id }]);
    }
    ctx.audit('PELAMAR_TAHAP', 'Rekrutmen', x.id, { tahap: x.tahap }, { tahap: p.tahap });
    ctx.pesan = x.nama + ' → ' + p.tahap + '.';
    return { pelamar: b };
  } };
  /* Penilaian pewawancara (Manager boleh untuk lowongan yang ditugaskan) */
  A['pelamar.nilai'] = { roles: R.HRM, tulis: true, fn: function (ctx, p) {
    var x = CC.wajibAda('Pelamar', p.id, 'Pelamar'), l = db().get('Lowongan', x.id_lowongan) || {};
    if (!bolehLowongan(ctx.me, l)) throw G('FORBIDDEN', 'Anda bukan pewawancara lowongan ini.');
    u.wajib(p, { skor: 'Skor', catatan: 'Catatan penilaian' });
    var skor = Math.max(0, Math.min(100, u.n(p.skor)));
    CC.baru('Tahap_Seleksi', { id_pelamar: x.id, tahap: x.tahap, skor: skor, catatan: u.bersih(p.catatan, 1500), id_penilai: ctx.me.id, tanggal: u.waktu().lokal,
      hasil: ['Direkomendasikan', 'Dipertimbangkan', 'Tidak direkomendasikan'].indexOf(p.hasil) > -1 ? p.hasil : 'Dipertimbangkan' }, ctx.me);
    var nilai = db().all('Tahap_Seleksi').filter(function (t) { return t.id_pelamar === x.id && t.skor !== '' && t.skor != null; }).map(function (t) { return u.n(t.skor); });
    CC.ubah('Pelamar', x.id, { skor: Math.round(nilai.reduce(function (a, b) { return a + b; }, 0) / nilai.length) }, ctx.me);
    ctx.pesan = 'Penilaian tersimpan.'; return true;
  } };
  /* Jadikan karyawan — tanpa input ulang (FR-REC-07) + checklist onboarding (FR-REC-08) */
  A['pelamar.jadikanKaryawan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var x = CC.wajibAda('Pelamar', p.id, 'Pelamar');
    if (x.id_karyawan_hasil) throw G('VALIDATION', 'Pelamar sudah dijadikan karyawan.');
    var l = db().get('Lowongan', x.id_lowongan) || {};
    var data = { nama: x.nama, email: x.email, no_hp: x.no_hp, tgl_lahir: x.tgl_lahir, divisi: p.divisi || l.divisi, departemen: p.departemen || l.departemen,
      jabatan: p.jabatan || l.jabatan || l.judul, level: p.level || 'Staff', status_kepegawaian: p.status_kepegawaian || 'Probation', tgl_masuk: p.tgl_masuk || u.hariIni(),
      tgl_kontrak_berakhir: p.tgl_kontrak_berakhir, tgl_akhir_probation: p.tgl_akhir_probation, id_atasan: p.id_atasan || '', gaji_pokok: p.gaji_pokok,
      buatAkun: p.buatAkun !== false, peran: 'KRY' };
    var h = CC.buatKaryawan(data, ctx.me, { onboarding: true, sumber: 'Rekrutmen ' + (l.judul || '') });
    CC.ubah('Pelamar', x.id, { tahap: 'Diterima', id_karyawan_hasil: h.karyawan.id }, ctx.me);
    CC.baru('Tahap_Seleksi', { id_pelamar: x.id, tahap: 'Diterima', catatan: 'Dijadikan karyawan ' + h.karyawan.nip, id_penilai: ctx.me.id, tanggal: u.waktu().lokal, hasil: 'Diterima' }, ctx.me);
    var diterima = db().all('Pelamar').filter(function (y) { return y.id_lowongan === l.id && y.tahap === 'Diterima'; }).length;
    if (l.id && diterima >= u.int(l.jumlah_kebutuhan) && l.status === 'Buka') CC.ubah('Lowongan', l.id, { status: 'Tutup' }, ctx.me);
    CC.notifKirim('LAMARAN_TAHAP', [{ penerima: { nama: x.nama, hp: x.no_hp, email: x.email }, vars: { posisi: l.judul, tahap: 'Diterima', catatan: 'Selamat bergabung! Tim HR akan menghubungi Anda untuk proses onboarding.', kode: x.kode_pelacakan }, refId: x.id }]);
    ctx.audit('PELAMAR_JADI_KARYAWAN', 'Rekrutmen', x.id, null, { nip: h.karyawan.nip });
    ctx.pesan = x.nama + ' resmi menjadi karyawan (NIP ' + h.karyawan.nip + '). Checklist onboarding dibuat.';
    return { karyawan: CC.ringkasKaryawan(h.karyawan), sandiAwal: h.akun && h.akun.sandi ? h.akun.sandi : null };
  } };

  /* ---------- Onboarding ---------- */
  A['onboarding.list'] = { roles: R.HRM, fn: function (ctx) {
    var semua = CC.saring(ctx.me, db().all('Checklist_Onboarding')), per = u.kelompok(semua, function (c) { return c.id_karyawan; });
    return Object.keys(per).map(function (idK) {
      var k = CC.karyawan(idK) || {}, items = per[idK].sort(function (a, b) { return u.str(a.tgl_target) < u.str(b.tgl_target) ? -1 : 1; });
      var selesai = items.filter(function (i) { return i.status === 'Selesai'; }).length;
      return { id_karyawan: idK, nama: k.nama, jabatan: k.jabatan, departemen: k.departemen, tgl_masuk: k.tgl_masuk, foto_url: k.foto_url, items: items, selesai: selesai, total: items.length };
    }).sort(function (a, b) { return u.str(a.tgl_masuk) < u.str(b.tgl_masuk) ? 1 : -1; });
  } };
  A['onboarding.update'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    if (p.baru) {
      u.wajib(p, { id_karyawan: 'Karyawan', item: 'Item' });
      return CC.baru('Checklist_Onboarding', { id_karyawan: p.id_karyawan, item: u.bersih(p.item, 120), pic: u.bersih(p.pic, 60), status: 'Belum', tgl_target: u.validTgl(p.tgl_target) ? p.tgl_target : '' }, ctx.me);
    }
    var c = CC.wajibAda('Checklist_Onboarding', p.id, 'Item');
    var selesai = p.status === 'Selesai';
    return CC.ubah('Checklist_Onboarding', c.id, { status: selesai ? 'Selesai' : 'Belum', tgl_selesai: selesai ? u.hariIni() : '', catatan: u.bersih(p.catatan || c.catatan, 300) }, ctx.me);
  } };

  /* ---------- Retensi data pelamar ditolak (UU PDP) — pemicu harian ---------- */
  CC.anonimkanPelamar = function (me) {
    var bulan = u.int(CC.set('PELAMAR_RETENSI_BULAN', '12')); if (!bulan) return 0;
    var batas = u.tambahBulan(u.hariIni(), -bulan), n = 0, jobs = [];
    db().all('Pelamar').forEach(function (x) {
      if (x.anonim === '1' || x.tahap !== 'Ditolak' || !x.ditolak_at || x.ditolak_at > batas) return;
      [x.cv_id, x.berkas_id].forEach(function (f) { if (f) jobs.push({ id: u.id('Antrean_Job'), jenis: 'HAPUS_BERKAS', ref: f, payload: '', status: 'Antri', percobaan: 0, respon: '', dibuat: u.waktu().lokal, selesai: '' }); });
      CC.ubah('Pelamar', x.id, { nama: 'Pelamar Anonim', email: '', no_hp: '', kota: '', tgl_lahir: '', institusi: '', pengalaman: '', cv_id: '', berkas_id: '', anonim: '1' }, me); n++;
    });
    if (jobs.length) db().append('Antrean_Job', jobs);
    return n;
  };
})(CC);
