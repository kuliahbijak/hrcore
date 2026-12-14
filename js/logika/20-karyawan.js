/* =====================================================================
 * HR-Core · Data Karyawan, struktur organisasi, berkas, perubahan data, impor
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var A = CC.A, u = CC.u, K = CC.K;
  var R = { SEMUA: ['SA', 'HR', 'MGR', 'KRY'], HR: ['SA', 'HR'], HRM: ['SA', 'HR', 'MGR'], SA: ['SA'] };
  function G(c, m, f) { return CC.galat(c, m, f); }
  function db() { return CC.env.db; }

  CC.samarRek = function (v) { v = u.str(v); return v ? '•••• ' + v.slice(-4) : ''; };
  CC.samarNik = function (v) { v = u.str(v); return v ? v.slice(0, 4) + '••••••••' + v.slice(-4) : ''; };
  function ringkas(k) {
    var at = k.id_atasan ? CC.karyawan(k.id_atasan) : null;
    return { id: k.id, nip: k.nip, nama: k.nama, email: k.email, no_hp: k.no_hp, jabatan: k.jabatan, departemen: k.departemen, divisi: k.divisi,
      level: k.level, status_kepegawaian: k.status_kepegawaian, status_aktif: k.status_aktif || 'Aktif', tgl_masuk: k.tgl_masuk,
      foto_url: k.foto_url, id_atasan: k.id_atasan, nama_atasan: at ? at.nama : '', tgl_kontrak_berakhir: k.tgl_kontrak_berakhir,
      tgl_akhir_probation: k.tgl_akhir_probation, jenis_kelamin: k.jenis_kelamin };
  }
  CC.ringkasKaryawan = ringkas;

  /* ---------- Daftar ---------- */
  A['karyawan.list'] = { roles: R.HRM, fn: function (ctx) {
    var rows = CC.saring(ctx.me, db().all('Karyawan'), 'id').map(ringkas);
    rows.sort(function (a, b) { return u.str(a.nama).localeCompare(u.str(b.nama)); });
    return { rows: rows, total: rows.length };
  } };
  /* Pilihan ringan (dropdown atasan, penerima, dsb.) */
  A['karyawan.pilihan'] = { roles: R.SEMUA, fn: function (ctx) {
    var semua = CC.isHR(ctx.me) || ctx.me.peran === 'MGR';
    return db().all('Karyawan').filter(function (k) { return k.status_aktif !== 'Nonaktif' && (semua || k.id === ctx.me.id_karyawan); })
      .map(function (k) { return { id: k.id, nama: k.nama, nip: k.nip, jabatan: k.jabatan, departemen: k.departemen, foto_url: k.foto_url, id_atasan: k.id_atasan }; })
      .sort(function (a, b) { return a.nama.localeCompare(b.nama); });
  } };

  /* ---------- Detail profil (bertab) ---------- */
  A['karyawan.detail'] = { roles: R.SEMUA, fn: function (ctx, p) {
    var id = p.id || ctx.me.id_karyawan; CC.wajibBoleh(ctx.me, id);
    var k = CC.wajibAda('Karyawan', id, 'Karyawan'), hr = CC.isHR(ctx.me), diri = id === ctx.me.id_karyawan;
    var data = Object.assign({}, k);
    if (!hr && !diri) { data.no_rekening = CC.samarRek(k.no_rekening); data.no_ktp = CC.samarNik(k.no_ktp); data.npwp = k.npwp ? '••••' : ''; data.tgl_lahir = ''; data.alamat = ''; }
    else if (!hr) data.no_rekening_samar = CC.samarRek(k.no_rekening);
    var at = k.id_atasan ? CC.karyawan(k.id_atasan) : null;
    data.nama_atasan = at ? at.nama + ' – ' + at.jabatan : '';
    var akun = CC.akunPerKaryawan()[id];
    var out = {
      karyawan: data,
      riwayat: db().all('Riwayat_Jabatan').filter(function (r) { return r.id_karyawan === id; }).sort(function (a, b) { return a.tgl_efektif < b.tgl_efektif ? 1 : -1; }),
      kontak: db().all('Kontak_Darurat').filter(function (r) { return r.id_karyawan === id; }),
      dokumen: db().all('Dokumen_Karyawan').filter(function (r) { return r.id_karyawan === id; }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; }),
      perubahan: db().all('Perubahan_Data').filter(function (r) { return r.id_karyawan === id && r.status === 'Menunggu'; }),
      akun: akun && (hr || diri) ? { id: akun.id, email: akun.email, peran: akun.peran, status_aktif: akun.status_aktif, terakhir_login: akun.terakhir_login } : null,
      bisaUbah: hr, bisaAjukan: diri
    };
    if (CC.kompetensiKaryawan) out.kompetensi = CC.kompetensiKaryawan(id);
    out.sertifikat = db().all('Sertifikat').filter(function (s) { return s.id_karyawan === id; });
    out.kinerja = db().all('Penilaian').filter(function (s) { return s.id_karyawan === id && s.status === 'Selesai'; }).map(function (s) {
      var pr = db().get('Periode_Penilaian', s.id_periode); return { periode: pr ? pr.nama : '', skor_akhir: s.skor_akhir, predikat: s.predikat, rekomendasi: s.rekomendasi, keputusan_hr: s.keputusan_hr };
    });
    if (CC.saldoCutiBaca) out.saldoCuti = CC.saldoCutiBaca(id, Number(u.hariIni().slice(0, 4)));
    var tim = db().all('Karyawan').filter(function (x) { return x.id_atasan === id && x.status_aktif !== 'Nonaktif'; });
    out.tim = tim.map(function (x) { return { id: x.id, nama: x.nama, jabatan: x.jabatan, foto_url: x.foto_url }; });
    return out;
  } };

  /* ---------- Buat / ubah ---------- */
  function nipBaru(tglMasuk) {
    var fmt = CC.set('NIP_FORMAT', 'EMP-{YYYY}{SEQ4}'), th = u.str(tglMasuk || u.hariIni()).slice(0, 4);
    var ada = {}; db().all('Karyawan').forEach(function (k) { ada[k.nip] = 1; });
    for (var i = 0; i < 50; i++) {
      var n = CC.env.seq('NIP' + (fmt.indexOf('{YYYY}') > -1 ? th : ''));
      var nip = fmt.replace('{YYYY}', th).replace('{YY}', th.slice(2)).replace('{SEQ4}', ('0000' + n).slice(-4)).replace('{SEQ3}', ('000' + n).slice(-3)).replace('{SEQ5}', ('00000' + n).slice(-5));
      if (!ada[nip]) return nip;
    }
    throw G('SERVER', 'Gagal membuat NIP unik.');
  }
  var KOLOM_KARYAWAN = ['nama', 'email', 'no_hp', 'tempat_lahir', 'tgl_lahir', 'jenis_kelamin', 'status_nikah', 'alamat', 'no_ktp', 'npwp', 'ptkp',
    'divisi', 'departemen', 'jabatan', 'level', 'id_atasan', 'status_kepegawaian', 'tgl_masuk', 'tgl_kontrak_berakhir', 'tgl_akhir_probation',
    'bank', 'no_rekening', 'id_shift', 'id_lokasi', 'wajib_lokasi', 'wajib_selfie', 'foto_url', 'foto_id'];
  function validasiKaryawan(p, idLama) {
    u.wajib(p, { nama: 'Nama lengkap', email: 'Email', departemen: 'Departemen', jabatan: 'Jabatan', status_kepegawaian: 'Status kepegawaian', tgl_masuk: 'Tanggal masuk' });
    u.cekEmail(p, 'email'); u.cekHp(p, 'no_hp'); u.cekTgl(p, 'tgl_masuk', 'Tanggal masuk'); u.cekTgl(p, 'tgl_lahir', 'Tanggal lahir');
    u.cekTgl(p, 'tgl_kontrak_berakhir', 'Tanggal kontrak berakhir'); u.cekTgl(p, 'tgl_akhir_probation', 'Tanggal akhir probation');
    if (K.STATUS_KEPEGAWAIAN.indexOf(p.status_kepegawaian) < 0) throw G('VALIDATION', 'Status kepegawaian tidak valid.');
    if (p.status_kepegawaian === 'Kontrak' && !p.tgl_kontrak_berakhir) throw G('VALIDATION', 'Tanggal kontrak berakhir wajib untuk karyawan kontrak.', { tgl_kontrak_berakhir: 'Wajib untuk status Kontrak.' });
    if (p.no_ktp && !/^\d{16}$/.test(u.str(p.no_ktp))) throw G('VALIDATION', 'NIK harus 16 digit angka.', { no_ktp: 'NIK 16 digit.' });
    if (p.id_atasan && p.id_atasan === idLama) throw G('VALIDATION', 'Atasan tidak boleh diri sendiri.', { id_atasan: 'Tidak boleh diri sendiri.' });
    var email = u.str(p.email).trim().toLowerCase();
    var dobel = db().all('Karyawan').filter(function (k) { return u.str(k.email).toLowerCase() === email && k.id !== idLama; })[0];
    if (dobel) throw G('VALIDATION', 'Email sudah dipakai ' + dobel.nama + '.', { email: 'Email sudah terdaftar.' });
  }
  function bersihKaryawan(p) {
    var o = {}; KOLOM_KARYAWAN.forEach(function (c) { if (p[c] !== undefined) o[c] = u.bersih(p[c], c === 'alamat' ? 300 : 120); });
    if (o.email) o.email = o.email.toLowerCase();
    if (o.no_hp) o.no_hp = u.hp08(o.no_hp);
    return o;
  }
  /* Dipakai juga oleh rekrutmen (Jadikan Karyawan) & impor */
  CC.buatKaryawan = function (p, me, opsi) {
    opsi = opsi || {};
    validasiKaryawan(p, null);
    var o = bersihKaryawan(p);
    o.nip = p.nip && !db().all('Karyawan').some(function (k) { return k.nip === p.nip; }) ? u.bersih(p.nip, 30) : nipBaru(o.tgl_masuk);
    o.status_aktif = 'Aktif';
    if (o.status_kepegawaian === 'Probation' && !o.tgl_akhir_probation) o.tgl_akhir_probation = u.tambahBulan(o.tgl_masuk, 3);
    if (!o.ptkp) o.ptkp = 'TK/0';
    var k = CC.baru('Karyawan', o, me);
    CC.baru('Komponen_Gaji', { id_karyawan: k.id, gaji_pokok: u.n(p.gaji_pokok), tunjangan_tetap: u.n(p.tunjangan_tetap), tunjangan_tidak_tetap: 0,
      uang_makan_per_hari: u.n(p.uang_makan_per_hari), uang_transport_per_hari: u.n(p.uang_transport_per_hari), ikut_bpjs_kes: 'YA', ikut_bpjs_tk: 'YA' }, me);
    if (CC.pastikanSaldo) CC.pastikanSaldo(k.id, Number(u.hariIni().slice(0, 4)), me);
    CC.baru('Riwayat_Jabatan', { id_karyawan: k.id, jenis: 'Bergabung', dari: '', ke: k.jabatan + ' · ' + k.departemen, tgl_efektif: k.tgl_masuk, keterangan: opsi.sumber || 'Data baru' }, me);
    db().append('Antrean_Job', [{ id: u.id('Antrean_Job'), jenis: 'FOLDER_KARYAWAN', ref: k.id, payload: '', status: 'Antri', percobaan: 0, respon: '', dibuat: u.waktu().lokal, selesai: '' }]);
    var akun = null;
    if (p.buatAkun !== false && p.buatAkun !== 'TIDAK' && CC.buatAkunKaryawan) akun = CC.buatAkunKaryawan(k, p.peran || 'KRY', me);
    if (opsi.onboarding) K.ONBOARDING_DEFAULT.forEach(function (x, i) { CC.baru('Checklist_Onboarding', { id_karyawan: k.id, item: x[0], pic: x[1], status: 'Belum', tgl_target: u.tambahHari(k.tgl_masuk, i < 2 ? 0 : 7) }, me); });
    return { karyawan: k, akun: akun };
  };
  A['karyawan.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    if (!p.id) {
      var h = CC.buatKaryawan(p, ctx.me, { onboarding: !!p.onboarding });
      ctx.audit('KARYAWAN_BUAT', 'Karyawan', h.karyawan.id, null, ringkas(h.karyawan));
      ctx.pesan = 'Karyawan ' + h.karyawan.nama + ' ditambahkan (NIP ' + h.karyawan.nip + ').';
      return { karyawan: ringkas(h.karyawan), sandiAwal: h.akun && h.akun.sandi ? h.akun.sandi : null };
    }
    var lama = CC.wajibAda('Karyawan', p.id, 'Karyawan');
    var gabung = Object.assign({}, lama, p); validasiKaryawan(gabung, p.id);
    var patch = bersihKaryawan(p), sebelum = u.pilih(lama, Object.keys(patch));
    var b = CC.ubah('Karyawan', p.id, patch, ctx.me);
    var akun = CC.akunPerKaryawan()[p.id];
    if (akun && (akun.nama !== b.nama || (patch.email && akun.email !== patch.email))) CC.ubah('Akun_Pengguna', akun.id, { nama: b.nama, email: b.email }, ctx.me);
    ctx.audit('KARYAWAN_UBAH', 'Karyawan', p.id, sebelum, patch);
    ctx.pesan = 'Data ' + b.nama + ' diperbarui.';
    return { karyawan: ringkas(b) };
  } };
  A['karyawan.nonaktifkan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var k = CC.wajibAda('Karyawan', p.id, 'Karyawan');
    var aktif = p.aktif === true;
    CC.ubah('Karyawan', k.id, { status_aktif: aktif ? 'Aktif' : 'Nonaktif', tgl_keluar: aktif ? '' : (p.tgl_keluar || u.hariIni()) }, ctx.me);
    var akun = CC.akunPerKaryawan()[k.id];
    if (akun) CC.ubah('Akun_Pengguna', akun.id, { status_aktif: aktif ? 'Aktif' : 'Nonaktif', rev_at: String(CC.env.now().getTime()) }, ctx.me);
    CC.baru('Riwayat_Jabatan', { id_karyawan: k.id, jenis: aktif ? 'Diaktifkan Kembali' : 'Keluar', dari: k.status_kepegawaian, ke: aktif ? 'Aktif' : 'Nonaktif', tgl_efektif: p.tgl_keluar || u.hariIni(), keterangan: u.bersih(p.alasan, 300) }, ctx.me);
    ctx.audit(aktif ? 'KARYAWAN_AKTIFKAN' : 'KARYAWAN_NONAKTIF', 'Karyawan', k.id, null, { alasan: p.alasan });
    ctx.pesan = k.nama + (aktif ? ' diaktifkan kembali.' : ' dinonaktifkan. Akses aplikasinya dicabut.');
    return true;
  } };

  /* ---------- Mutasi / promosi / SP / perpanjangan kontrak / pengangkatan ---------- */
  A['karyawan.mutasi'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { id_karyawan: 'Karyawan', jenis: 'Jenis', tgl_efektif: 'Tanggal efektif' }); u.cekTgl(p, 'tgl_efektif');
    var k = CC.wajibAda('Karyawan', p.id_karyawan, 'Karyawan'), ke = p.ke || {}, patch = {}, dari = [], tujuan = [];
    ['jabatan', 'departemen', 'divisi', 'level', 'status_kepegawaian', 'tgl_kontrak_berakhir', 'tgl_akhir_probation', 'id_atasan'].forEach(function (c) {
      if (ke[c] !== undefined && ke[c] !== '' && ke[c] !== k[c]) { patch[c] = u.bersih(ke[c], 120); dari.push(k[c] || '-'); tujuan.push(c === 'id_atasan' ? CC.nama(ke[c]) : ke[c]); }
    });
    if (p.jenis !== 'Surat Peringatan' && !Object.keys(patch).length) throw G('VALIDATION', 'Tidak ada perubahan jabatan/status yang diisi.');
    if (Object.keys(patch).length) CC.ubah('Karyawan', k.id, patch, ctx.me);
    var r = CC.baru('Riwayat_Jabatan', { id_karyawan: k.id, jenis: p.jenis, dari: dari.join(' · ') || '-', ke: tujuan.join(' · ') || u.bersih(p.tingkat || 'SP', 40),
      tgl_efektif: p.tgl_efektif, keterangan: u.bersih(p.keterangan, 500), lampiran_id: u.bersih(p.lampiran_id, 80) }, ctx.me);
    ctx.audit('KARYAWAN_' + u.str(p.jenis).toUpperCase().replace(/\W+/g, '_'), 'Karyawan', k.id, u.pilih(k, Object.keys(patch)), patch);
    CC.beriTahu([k.id], null, null, { judul: p.jenis + ' tercatat', pesan: (tujuan.join(' · ') || p.jenis) + ' efektif ' + u.tglIndo(p.tgl_efektif), tautan: '#/profil' });
    ctx.pesan = p.jenis + ' untuk ' + k.nama + ' dicatat.';
    return r;
  } };

  /* ---------- Kontak darurat ---------- */
  A['karyawan.kontak'] = { roles: R.SEMUA, tulis: true, fn: function (ctx, p) {
    var id = p.id_karyawan || ctx.me.id_karyawan; CC.wajibBoleh(ctx.me, id);
    if (!CC.isHR(ctx.me) && id !== ctx.me.id_karyawan) throw G('FORBIDDEN', 'Hanya HR atau karyawan bersangkutan.');
    var lama = db().all('Kontak_Darurat').filter(function (r) { return r.id_karyawan === id; });
    lama.forEach(function (r) { CC.hapus('Kontak_Darurat', r.id); });
    (p.kontak || []).slice(0, 5).forEach(function (x) {
      if (!x.nama || !x.no_hp) return;
      if (!u.hpValid(x.no_hp)) throw G('VALIDATION', 'Nomor HP kontak darurat ' + x.nama + ' tidak valid.');
      CC.baru('Kontak_Darurat', { id_karyawan: id, nama: u.bersih(x.nama, 100), hubungan: u.bersih(x.hubungan, 40), no_hp: u.hp08(x.no_hp) }, ctx.me);
    });
    ctx.pesan = 'Kontak darurat disimpan.';
    return db().all('Kontak_Darurat').filter(function (r) { return r.id_karyawan === id; });
  } };

  /* ---------- Unggah & ambil berkas (Drive) ---------- */
  var TUJUAN = {
    dokumen: { tipe: /^(application\/pdf|image\/(jpeg|png))$/, folder: function (k) { return ['Karyawan', k.nip + ' - ' + k.nama, 'Dokumen Pribadi']; } },
    foto: { tipe: /^image\/(jpeg|png|webp)$/, publik: true, folder: function (k) { return ['Karyawan', k.nip + ' - ' + k.nama, 'Foto']; } },
    selfie: { tipe: /^image\/(jpeg|png|webp)$/, folder: function () { return ['Absensi Selfie', u.hariIni().slice(0, 7)]; } },
    lampiran_cuti: { tipe: /^(application\/pdf|image\/(jpeg|png))$/, folder: function () { return ['Lampiran Cuti & Izin', u.hariIni().slice(0, 7)]; } },
    sertifikat: { tipe: /^(application\/pdf|image\/(jpeg|png))$/, folder: function (k) { return ['Karyawan', k.nip + ' - ' + k.nama, 'Sertifikat']; } },
    riwayat: { tipe: /^(application\/pdf|image\/(jpeg|png))$/, hr: true, folder: function (k) { return ['Karyawan', k.nip + ' - ' + k.nama, 'Dokumen Pribadi']; } },
    kebijakan: { tipe: /^(application\/pdf|image\/(jpeg|png))$/, hr: true, folder: function () { return ['Kebijakan & SOP']; } },
    pengumuman: { tipe: /^(application\/pdf|image\/(jpeg|png))$/, hr: true, folder: function () { return ['Pengumuman']; } },
    logo: { tipe: /^image\/(jpeg|png|webp|svg\+xml)$/, hr: true, publik: true, folder: function () { return ['Template']; } }
  };
  CC.batasLaju = function (kunci, maks, detik) {
    var n = Number(CC.env.cacheGet('laju_' + kunci) || 0) + 1;
    if (n > maks) throw G('RATE_LIMIT', 'Terlalu banyak permintaan. Coba lagi beberapa saat.');
    CC.env.cachePut('laju_' + kunci, n, detik || 60);
  };
  A['berkas.unggah'] = { roles: R.SEMUA, tulis: 'manual', fn: function (ctx, p) {
    var t = TUJUAN[p.tujuan]; if (!t) throw G('VALIDATION', 'Tujuan unggah tidak dikenal.');
    if (t.hr && !CC.isHR(ctx.me)) throw G('FORBIDDEN', 'Hanya HR yang dapat mengunggah berkas ini.');
    if (!t.tipe.test(u.str(p.mime))) throw G('VALIDATION', 'Jenis berkas tidak diizinkan. Gunakan PDF, JPG, atau PNG.');
    if (u.str(p.base64).length > 7.4e6) throw G('VALIDATION', 'Ukuran berkas maksimal 5 MB.');
    CC.batasLaju('unggah_' + ctx.me.id, 30, 60);
    var idK = p.id_karyawan || ctx.me.id_karyawan, k = idK ? CC.karyawan(idK) : null;
    if (idK) CC.wajibBoleh(ctx.me, idK);
    if (!k && /dokumen|foto|sertifikat|riwayat/.test(p.tujuan)) throw G('VALIDATION', 'Karyawan tidak ditemukan.');
    var nama = u.bersih(p.nama, 100).replace(/[^\w.\- ()]/g, '_') || 'berkas';
    var hasil = CC.env.simpanBerkas({ nama: nama, mime: p.mime, base64: p.base64, folder: t.folder(k || {}), publik: !!t.publik });
    return { id: hasil.id, url: hasil.url, nama: nama, ukuran: hasil.ukuran, mime: p.mime };
  } };
  /* Otorisasi unduh: berkas harus tercatat di salah satu tabel dan dalam lingkup pengguna */
  CC.izinBerkas = function (me, fid) {
    if (!fid) return false;
    var hr = CC.isHR(me), cek = function (idK) { return CC.boleh(me, idK); };
    var cari = [['Dokumen_Karyawan', 'file_id'], ['Sertifikat', 'file_id'], ['Pengajuan', 'lampiran_id'], ['Riwayat_Jabatan', 'lampiran_id'], ['Rekap_Gaji', 'slip_id']];
    for (var i = 0; i < cari.length; i++) {
      var hit = db().all(cari[i][0]).filter(function (r) { return r[cari[i][1]] === fid; })[0];
      if (hit) return cari[i][0] === 'Rekap_Gaji' ? (hr || hit.id_karyawan === me.id_karyawan) : cek(hit.id_karyawan);
    }
    if (db().all('Pustaka_Kebijakan').some(function (r) { return r.file_id === fid; })) return true;
    if (db().all('Pengumuman').some(function (r) { return r.lampiran_id === fid; })) return true;
    if (db().all('Pelamar').some(function (r) { return r.cv_id === fid || r.berkas_id === fid; })) return hr || me.peran === 'MGR';
    if (hr) return true;   // selfie absensi dsb.
    return false;
  };
  A['berkas.ambil'] = { roles: R.SEMUA, fn: function (ctx, p) {
    if (!CC.izinBerkas(ctx.me, p.id)) throw G('FORBIDDEN', 'Anda tidak memiliki akses ke berkas ini.');
    return CC.env.ambilBerkas(p.id);
  } };

  A['karyawan.dokumen'] = { roles: R.SEMUA, tulis: true, fn: function (ctx, p) {
    var id = p.id_karyawan || ctx.me.id_karyawan; CC.wajibBoleh(ctx.me, id);
    if (!CC.isHR(ctx.me) && id !== ctx.me.id_karyawan) throw G('FORBIDDEN', 'Hanya HR atau karyawan bersangkutan.');
    if (p.hapus) {
      var d = CC.wajibAda('Dokumen_Karyawan', p.hapus, 'Dokumen');
      if (d.id_karyawan !== id) throw G('FORBIDDEN', 'Dokumen bukan milik karyawan ini.');
      CC.hapus('Dokumen_Karyawan', d.id); ctx.audit('DOKUMEN_HAPUS', 'Karyawan', d.id, d, null); ctx.pesan = 'Dokumen dihapus.'; return true;
    }
    u.wajib(p, { jenis: 'Jenis dokumen', file_id: 'Berkas' });
    var r = CC.baru('Dokumen_Karyawan', { id_karyawan: id, jenis: u.bersih(p.jenis, 40), nama_file: u.bersih(p.nama_file, 120), file_id: u.bersih(p.file_id, 80),
      mime: u.bersih(p.mime, 60), ukuran: u.int(p.ukuran), tgl_berlaku: u.validTgl(p.tgl_berlaku) ? p.tgl_berlaku : '', catatan: u.bersih(p.catatan, 200) }, ctx.me);
    ctx.audit('DOKUMEN_UNGGAH', 'Karyawan', r.id, null, { jenis: r.jenis, nama: r.nama_file });
    ctx.pesan = 'Dokumen tersimpan.';
    return r;
  } };
  A['karyawan.foto'] = { roles: R.SEMUA, tulis: true, fn: function (ctx, p) {
    var id = p.id_karyawan || ctx.me.id_karyawan;
    if (!CC.isHR(ctx.me) && id !== ctx.me.id_karyawan) throw G('FORBIDDEN', 'Hanya HR atau karyawan bersangkutan.');
    CC.wajibAda('Karyawan', id, 'Karyawan');
    CC.ubah('Karyawan', id, { foto_id: u.bersih(p.foto_id, 80), foto_url: u.bersih(p.foto_url, 300) }, ctx.me);
    ctx.pesan = 'Foto profil diperbarui.';
    return { foto_url: p.foto_url };
  } };

  /* ---------- Pengajuan perubahan data oleh karyawan (FR-EMP-04) ---------- */
  var BOLEH_DIAJUKAN = ['alamat', 'no_hp', 'status_nikah', 'bank', 'no_rekening', 'npwp', 'ptkp', 'tempat_lahir'];
  A['karyawan.ajukanPerubahan'] = { roles: R.SEMUA, tulis: true, fn: function (ctx, p) {
    var k = CC.wajibKaryawan(ctx.me), data = {};
    BOLEH_DIAJUKAN.forEach(function (c) { if (p[c] !== undefined && u.str(p[c]) !== u.str(k[c])) data[c] = u.bersih(p[c], 300); });
    if (!Object.keys(data).length) throw G('VALIDATION', 'Tidak ada perubahan.');
    if (data.no_hp && !u.hpValid(data.no_hp)) throw G('VALIDATION', 'Nomor HP tidak valid.', { no_hp: 'Format 08xxxxxxxxxx' });
    if (db().all('Perubahan_Data').some(function (r) { return r.id_karyawan === k.id && r.status === 'Menunggu'; })) throw G('VALIDATION', 'Masih ada pengajuan perubahan yang menunggu persetujuan HR.');
    var r = CC.baru('Perubahan_Data', { id_karyawan: k.id, data: JSON.stringify(data), status: 'Menunggu', catatan: u.bersih(p.catatan, 300) }, ctx.me);
    CC.beriTahuHR(null, null, { judul: 'Perubahan data: ' + k.nama, pesan: Object.keys(data).join(', '), tautan: '#/karyawan/' + k.id });
    ctx.pesan = 'Pengajuan perubahan dikirim ke HR.';
    return r;
  } };
  A['karyawan.perubahanList'] = { roles: R.HR, fn: function () {
    return db().all('Perubahan_Data').filter(function (r) { return r.status === 'Menunggu'; }).map(function (r) {
      var k = CC.karyawan(r.id_karyawan) || {}, d = u.json(r.data, {}), lama = {};
      Object.keys(d).forEach(function (c) { lama[c] = k[c]; });
      return { id: r.id, id_karyawan: r.id_karyawan, nama: k.nama, nip: k.nip, data: d, lama: lama, catatan: r.catatan, tanggal: r.created_at };
    });
  } };
  A['karyawan.prosesPerubahan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var r = CC.wajibAda('Perubahan_Data', p.id, 'Pengajuan');
    if (r.status !== 'Menunggu') throw G('VALIDATION', 'Pengajuan sudah diproses.');
    var k = CC.wajibAda('Karyawan', r.id_karyawan, 'Karyawan'), d = u.json(r.data, {}), patch = {};
    if (p.setuju) {
      BOLEH_DIAJUKAN.forEach(function (c) { if (d[c] !== undefined) patch[c] = c === 'no_hp' ? u.hp08(d[c]) : d[c]; });
      CC.ubah('Karyawan', k.id, patch, ctx.me);
      ctx.audit('PERUBAHAN_DATA_SETUJU', 'Karyawan', k.id, u.pilih(k, Object.keys(patch)), patch);
    } else if (!u.str(p.catatan).trim()) throw G('VALIDATION', 'Alasan penolakan wajib diisi.', { catatan: 'Wajib diisi.' });
    CC.ubah('Perubahan_Data', r.id, { status: p.setuju ? 'Disetujui' : 'Ditolak', id_pemroses: ctx.me.id, tgl_proses: u.waktu().lokal, catatan: u.bersih(p.catatan || r.catatan, 300) }, ctx.me);
    CC.beriTahu([k.id], null, null, { judul: 'Perubahan data ' + (p.setuju ? 'disetujui' : 'ditolak'), pesan: p.catatan || '', tautan: '#/profil' });
    ctx.pesan = 'Pengajuan ' + (p.setuju ? 'disetujui' : 'ditolak') + '.';
    return true;
  } };

  /* ---------- Impor massal (FR-EMP-07): pratinjau lalu simpan ---------- */
  var ALIAS = { nama: ['nama', 'nama lengkap', 'name'], email: ['email', 'e-mail', 'surel'], no_hp: ['no hp', 'no_hp', 'hp', 'telepon', 'whatsapp', 'no wa'],
    nip: ['nip', 'nik karyawan', 'id karyawan'], jabatan: ['jabatan', 'posisi'], departemen: ['departemen', 'dept', 'bagian'], divisi: ['divisi'],
    level: ['level', 'golongan'], status_kepegawaian: ['status kepegawaian', 'status', 'status karyawan'], tgl_masuk: ['tgl masuk', 'tanggal masuk', 'tgl_masuk', 'join date'],
    tgl_lahir: ['tgl lahir', 'tanggal lahir', 'tgl_lahir'], tempat_lahir: ['tempat lahir'], jenis_kelamin: ['jenis kelamin', 'jk', 'gender'],
    alamat: ['alamat'], no_ktp: ['nik', 'no ktp', 'ktp'], npwp: ['npwp'], ptkp: ['ptkp', 'status ptkp'], bank: ['bank'], no_rekening: ['no rekening', 'rekening', 'no_rekening'],
    tgl_kontrak_berakhir: ['kontrak berakhir', 'tgl kontrak berakhir'], gaji_pokok: ['gaji pokok', 'gaji'], tunjangan_tetap: ['tunjangan tetap'],
    email_atasan: ['email atasan', 'atasan'] };
  function normBaris(r) {
    var o = {}, kunci = {}; Object.keys(r).forEach(function (k) { kunci[u.str(k).toLowerCase().replace(/[_\s]+/g, ' ').trim()] = r[k]; });
    Object.keys(ALIAS).forEach(function (f) { for (var i = 0; i < ALIAS[f].length; i++) { var v = kunci[ALIAS[f][i].replace(/_/g, ' ')]; if (v !== undefined && v !== '') { o[f] = u.str(v).trim(); break; } } });
    ['tgl_masuk', 'tgl_lahir', 'tgl_kontrak_berakhir'].forEach(function (f) {
      var v = o[f]; if (!v) return;
      var m = v.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/); if (m) o[f] = m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
      else if (/^\d{5}$/.test(v)) o[f] = u.tglS(new Date(Date.UTC(1899, 11, 30) + Number(v) * 864e5));   // serial Excel
    });
    if (o.status_kepegawaian) { var s = o.status_kepegawaian.toLowerCase(); o.status_kepegawaian = /tetap|pkwtt/.test(s) ? 'Tetap' : /kontrak|pkwt/.test(s) ? 'Kontrak' : /prob/.test(s) ? 'Probation' : /magang|intern/.test(s) ? 'Magang' : o.status_kepegawaian; }
    if (o.jenis_kelamin) o.jenis_kelamin = /^(l|pria|laki)/i.test(o.jenis_kelamin) ? 'Laki-laki' : /^(p|wanita|perem)/i.test(o.jenis_kelamin) ? 'Perempuan' : o.jenis_kelamin;
    return o;
  }
  A['karyawan.impor'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var rows = (p.rows || []).slice(0, 500), hasil = [], emails = {}, ok = 0;
    db().all('Karyawan').forEach(function (k) { emails[u.str(k.email).toLowerCase()] = k.id; });
    var semua = rows.map(normBaris);
    semua.forEach(function (o, i) {
      var r = { baris: i + 2, nama: o.nama || '', email: o.email || '', status: 'OK', pesan: '' };
      try {
        if (!o.status_kepegawaian) o.status_kepegawaian = 'Tetap';
        if (!o.tgl_masuk) o.tgl_masuk = u.hariIni();
        if (o.email && emails[o.email.toLowerCase()]) throw G('VALIDATION', 'Email sudah terdaftar — dilewati.');
        validasiKaryawan(o, null);
        if (!p.dryRun) {
          o.buatAkun = p.buatAkun !== false;
          var h = CC.buatKaryawan(o, ctx.me, { sumber: 'Impor Excel' });
          emails[o.email.toLowerCase()] = h.karyawan.id; r.nip = h.karyawan.nip;
        } else emails[o.email.toLowerCase()] = 'baru';
        ok++;
      } catch (e) { r.status = e.code === 'VALIDATION' && /dilewati/.test(e.message) ? 'Dilewati' : 'Galat'; r.pesan = e.fields ? Object.keys(e.fields).map(function (f) { return e.fields[f]; }).join(' ') : e.message; }
      hasil.push(r);
    });
    if (!p.dryRun) {
      semua.forEach(function (o) {   // hubungkan atasan setelah semua dibuat
        if (!o.email_atasan || !o.email) return;
        var idK = emails[o.email.toLowerCase()], idA = emails[u.str(o.email_atasan).toLowerCase()];
        if (idK && idA && idK !== 'baru' && idA !== 'baru' && idK !== idA) CC.ubah('Karyawan', idK, { id_atasan: idA }, ctx.me);
      });
      ctx.audit('KARYAWAN_IMPOR', 'Karyawan', '', null, { berhasil: ok, total: rows.length });
      ctx.pesan = ok + ' dari ' + rows.length + ' baris berhasil diimpor.';
    }
    return { dryRun: !!p.dryRun, berhasil: ok, total: rows.length, hasil: hasil };
  } };

  /* ---------- Struktur organisasi ---------- */
  A['struktur.list'] = { roles: R.HR, fn: function () { return db().all('Master_Struktur').sort(function (a, b) { return a.jenis.localeCompare(b.jenis) || u.n(a.urutan) - u.n(b.urutan); }); } };
  A['struktur.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { jenis: 'Jenis', nama: 'Nama' });
    if (['divisi', 'departemen', 'jabatan', 'level'].indexOf(p.jenis) < 0) throw G('VALIDATION', 'Jenis struktur tidak valid.');
    var dobel = db().all('Master_Struktur').some(function (s) { return s.jenis === p.jenis && u.str(s.nama).toLowerCase() === u.str(p.nama).trim().toLowerCase() && s.id !== p.id; });
    if (dobel) throw G('VALIDATION', p.nama + ' sudah ada.');
    var o = { jenis: p.jenis, nama: u.bersih(p.nama, 80), induk: u.bersih(p.induk, 80), urutan: u.int(p.urutan) || 99, aktif: p.aktif === 'TIDAK' ? 'TIDAK' : 'YA' };
    var r = p.id ? CC.ubah('Master_Struktur', p.id, o, ctx.me) : CC.baru('Master_Struktur', o, ctx.me);
    ctx.pesan = 'Struktur disimpan.'; return r;
  } };
  A['struktur.hapus'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var s = CC.wajibAda('Master_Struktur', p.id, 'Struktur');
    var dipakai = db().all('Karyawan').some(function (k) { return k[s.jenis] === s.nama && k.status_aktif !== 'Nonaktif'; });
    if (dipakai) throw G('VALIDATION', s.nama + ' masih dipakai karyawan aktif. Nonaktifkan saja.');
    CC.hapus('Master_Struktur', s.id); ctx.pesan = 'Dihapus.'; return true;
  } };
})(CC);
