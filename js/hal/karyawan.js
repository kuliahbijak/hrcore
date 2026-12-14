/* HR-Core · Data Karyawan: daftar, detail/profil, form, mutasi, dokumen, impor, perubahan data */
(function (w) {
  'use strict';
  var H = w.HR, B = H.B, esc = H.esc, F = H.F, Q = H.Q, T = H.T, $ = H.$;
  var JK = ['Laki-laki', 'Perempuan'], NIKAH = ['Belum Menikah', 'Menikah', 'Cerai'];
  var JENIS_MUTASI = ['Promosi', 'Mutasi', 'Demosi', 'Perubahan Status', 'Perpanjangan Kontrak', 'Surat Peringatan'];
  var JENIS_DOK = ['KTP', 'NPWP', 'Kartu Keluarga', 'Ijazah', 'Transkrip', 'BPJS', 'Kontrak Kerja', 'SK', 'Lainnya'];

  function defKaryawan(m, pilihan, baru) {
    return { field: [
      { t: 'judul', l: 'Data Pribadi' },
      { k: 'nama', l: 'Nama lengkap', wajib: true }, { k: 'email', l: 'Email', t: 'email', wajib: true, bantu: 'Dipakai untuk login & notifikasi.' },
      { k: 'no_hp', l: 'No. HP / WhatsApp', t: 'tel', ph: '08…' }, { k: 'jenis_kelamin', l: 'Jenis kelamin', t: 'select', opsi: JK },
      { k: 'tempat_lahir', l: 'Tempat lahir' }, { k: 'tgl_lahir', l: 'Tanggal lahir', t: 'date' },
      { k: 'status_nikah', l: 'Status pernikahan', t: 'select', opsi: NIKAH }, { k: 'ptkp', l: 'Status PTKP', t: 'select', opsi: m.ptkp || [] },
      { k: 'no_ktp', l: 'No. KTP (NIK)', attr: ' inputmode="numeric" maxlength="16"' }, { k: 'npwp', l: 'NPWP' },
      { k: 'alamat', l: 'Alamat', t: 'textarea', baris: 2, penuh: true },
      { t: 'judul', l: 'Pekerjaan' },
      { k: 'divisi', l: 'Divisi', t: 'select', opsi: m.divisi || [] }, { k: 'departemen', l: 'Departemen', t: 'select', opsi: m.departemen || [], wajib: true },
      { k: 'jabatan', l: 'Jabatan', t: 'select', opsi: m.jabatan || [], wajib: true }, { k: 'level', l: 'Level', t: 'select', opsi: m.level || [] },
      { k: 'id_atasan', l: 'Atasan langsung', t: 'select', opsi: B.opsiKaryawan(pilihan), kosong: '— Tidak ada —' },
      { k: 'status_kepegawaian', l: 'Status kepegawaian', t: 'select', opsi: m.statusKepegawaian || [], wajib: true },
      { k: 'tgl_masuk', l: 'Tanggal masuk', t: 'date', wajib: true }, { k: 'tgl_akhir_probation', l: 'Akhir probation', t: 'date' },
      { k: 'tgl_kontrak_berakhir', l: 'Kontrak berakhir', t: 'date' },
      { k: 'id_shift', l: 'Shift kerja', t: 'select', opsi: (m.shift || []).map(function (s) { return { v: s.id, l: s.nama + ' (' + s.jam_masuk + '–' + s.jam_pulang + ')' }; }), kosong: '— Shift bawaan —' },
      { k: 'id_lokasi', l: 'Lokasi absen', t: 'select', opsi: (m.lokasi || []).map(function (s) { return { v: s.id, l: s.nama }; }), kosong: '— Semua lokasi kantor —' },
      { k: 'wajib_lokasi', l: 'Wajib absen di lokasi kantor (GPS)', t: 'saklar', def: 'YA' },
      { t: 'judul', l: 'Rekening & Gaji' },
      { k: 'bank', l: 'Bank' }, { k: 'no_rekening', l: 'No. rekening' }
    ].concat(baru ? [{ k: 'gaji_pokok', l: 'Gaji pokok', t: 'uang', bantu: 'Komponen lain diatur di Penggajian → Komponen.' }, { k: 'onboarding', l: 'Buat checklist onboarding', t: 'saklar', def: 'YA' }] : []) };
  }
  function olahKaryawan(v) { v.wajib_lokasi = v.wajib_lokasi ? 'YA' : 'TIDAK'; return v; }

  H.aksi.tambahKaryawan = function (nilai, selesai) {
    UI.pilihanKaryawan().then(function (pil) {
      UI.formModal({ judul: 'Tambah Karyawan', sub: 'NIP dibuat otomatis. Akun login & email selamat datang dikirim bila notifikasi aktif.', ukuran: 'lebar', def: defKaryawan(B.master(), pil, true),
        nilai: Object.assign({ status_kepegawaian: 'Kontrak', tgl_masuk: B.tglIni(), tgl_kontrak_berakhir: new Date(Date.now() + 7 * 3600e3 + 364 * 864e5).toISOString().slice(0, 10), wajib_lokasi: 'YA', onboarding: true }, nilai || {}), olah: olahKaryawan,
        kirim: function (v) { return T('karyawan.simpan', v); },
        selesai: function (r) {
          if (r.sandiAwal) UI.modal({ judul: 'Karyawan ditambahkan', ukuran: 'sempit', isi: '<p>NIP: <b>' + esc(r.karyawan.nip) + '</b></p><p>Kata sandi awal akun <b>' + esc(r.karyawan.email) + '</b>:</p><div class="baris"><code class="kode" style="font-size:16px">' + esc(r.sandiAwal) + '</code><button class="btn sm garis" data-salin="' + esc(r.sandiAwal) + '">Salin</button></div><p class="muted kecil">Sandi juga dikirim lewat email/WA bila notifikasi aktif. Karyawan wajib menggantinya saat masuk pertama.</p>', tombol: [{ label: 'Selesai' }] });
          if (selesai) selesai(r); else location.hash = '#/karyawan/' + r.karyawan.id;
        } });
    });
  };

  /* ================= Daftar ================= */
  H.Router.daftar('karyawan', {
    judul: 'Data Karyawan', kerangka: 'tabel', roles: ['SA', 'HR', 'MGR'],
    muat: function (q, me) { return me && (me.peran === 'HR' || me.peran === 'SA') ? [['karyawan.list', {}], ['karyawan.perubahanList', {}]] : [['karyawan.list', {}]]; },
    render: function (ctx) {
      if (ctx.params[0]) return detail(ctx, ctx.params[0]);
      var hr = B.isHR(), tab = hr ? B.tab(ctx, 'daftar', [['daftar'], ['perubahan']]) : 'daftar';
      var minta = [Q('karyawan.list', {})].concat(hr ? [Q('karyawan.perubahanList', {})] : []);
      return Promise.all(minta).then(function (h) {
        if (ctx.basi()) return;
        var d = h[0], ubah = h[1] || [], st = ctx.st, m = B.master();
        var aktif = d.rows.filter(function (r) { return r.status_aktif !== 'Nonaktif'; }).length;
        ctx.el.innerHTML = B.ph(hr ? 'Data Karyawan' : 'Tim Saya', 'Kelola ' + aktif + ' karyawan aktif, status kepegawaian, dan riwayat jabatan.',
          (hr ? '<button class="btn garis" data-aksi="impor">' + ikon('file-up', 's') + ' Impor</button>' : '') + '<button class="btn garis" data-aksi="ekspor">' + ikon('download', 's') + ' Ekspor</button>' +
          (hr ? '<button class="btn" data-cepat="tambahKaryawan">' + ikon('user-plus', 's') + ' Tambah Karyawan</button>' : '')) +
          (hr ? UI.tabsHtml([['daftar', 'Daftar Karyawan', 'users'], ['perubahan', 'Pengajuan Perubahan Data', 'pencil', ubah.length || '']], tab) : '') +
          (tab === 'perubahan' ? '<div id="kr-ubah"></div>' :
            '<div class="kartu mb pad-s"><div class="filter">' + B.cari('Cari nama, NIP, email…') + B.select('departemen', m.departemen, st.departemen, 'Semua departemen') +
            B.select('status', m.statusKepegawaian, st.status, 'Semua status') + B.select('aktif', ['Aktif', 'Nonaktif'], st.aktif == null ? 'Aktif' : st.aktif, 'Aktif & nonaktif') + '</div></div><div class="kartu pad-0" id="kr-tabel"></div>');
        if (tab === 'perubahan') return daftarPerubahan(ctx, ubah);
        var tbl = UI.tabel($('#kr-tabel', ctx.el), { per: 12, satuan: 'karyawan', cariDi: ['nama', 'nip', 'email', 'jabatan', 'departemen'], urut: 'nama',
          klik: function (r) { location.hash = '#/karyawan/' + r.id; },
          kolom: [
            { k: 'nama', l: 'Karyawan', r: function (r) { return '<div class="orang">' + H.avatar(r.nama, r.foto_url) + '<div><b>' + esc(r.nama) + '</b><small>' + esc(r.nip) + ' · ' + esc(r.email) + '</small></div></div>'; } },
            { k: 'jabatan', l: 'Jabatan', r: function (r) { return '<b style="font-weight:500">' + esc(r.jabatan) + '</b><div class="muted kecil">' + esc(r.departemen) + '</div>'; } },
            { k: 'status_kepegawaian', l: 'Status', r: function (r) { return UI.bdg(r.status_kepegawaian); } },
            { k: 'tgl_masuk', l: 'Tgl Masuk', r: function (r) { return F.tgl(r.tgl_masuk); } },
            { k: 'tgl_kontrak_berakhir', l: 'Kontrak/Probation', r: function (r) { var t = r.tgl_kontrak_berakhir || r.tgl_akhir_probation; return t ? F.tgl(t) : '<span class="muted">–</span>'; } },
            { k: 'status_aktif', l: 'Aktif', r: function (r) { return UI.bdg(r.status_aktif); } },
            { l: '', aksi: true, urut: false, r: function (r) { return '<a class="ikon-btn" href="#/karyawan/' + esc(r.id) + '" aria-label="Detail">' + ikon('chev-right', 's') + '</a>'; } }
          ] });
        function saring() {
          var f = B.ambilFilter(ctx.el); Object.assign(st, f);
          tbl.set(d.rows.filter(function (r) { return (!f.departemen || r.departemen === f.departemen) && (!f.status || r.status_kepegawaian === f.status) && (!f.aktif || r.status_aktif === f.aktif); }));
        }
        ctx.on('change', '[data-filter]', saring);
        ctx.on('input', '[data-cari]', H.debounce(function (e, x) { tbl.cari(e.target.value); }, 200));
        saring();
        ctx.aksi('ekspor', function () {
          B.ekspor('Data-Karyawan', 'Data Karyawan', [['nip', 'NIP'], ['nama', 'Nama'], ['email', 'Email'], ['no_hp', 'No HP'], ['jabatan', 'Jabatan'], ['departemen', 'Departemen'], ['divisi', 'Divisi'], ['level', 'Level'], ['status_kepegawaian', 'Status Kepegawaian'], ['tgl_masuk', 'Tgl Masuk'], ['tgl_kontrak_berakhir', 'Kontrak Berakhir'], ['nama_atasan', 'Atasan'], ['status_aktif', 'Aktif']], tbl.tampil);
        });
        ctx.aksi('impor', impor);
      });
    }
  });
  H.Router.daftar('profil', {
    judul: 'Profil Saya', kerangka: 'kartu',
    muat: function (q, me) { return me && me.id_karyawan ? [['karyawan.detail', { id: me.id_karyawan }]] : []; },
    render: function (ctx) { var me = H.Sesi.me; if (!me.id_karyawan) { ctx.el.innerHTML = B.ph('Profil', '') + UI.kosongHtml('user', 'Akun ini tidak terhubung ke data karyawan', 'Akun Superadmin/akses darurat tidak memiliki profil karyawan.'); return; } return detail(ctx, me.id_karyawan, true); }
  });

  /* ================= Detail / Profil ================= */
  function detail(ctx, id, diri) {
    var tab = B.tab(ctx, 'ringkasan', [['ringkasan'], ['dokumen'], ['riwayat'], ['kompetensi'], ['kontak'], ['tim']]);
    return Q('karyawan.detail', { id: id }).then(function (d) {
      if (ctx.basi()) return;
      var k = d.karyawan, hr = d.bisaUbah, sendiri = d.bisaAjukan || diri;
      var tabs = [['ringkasan', 'Ringkasan', 'user'], ['dokumen', 'Dokumen', 'file', (d.dokumen || []).length || ''], ['riwayat', 'Riwayat Jabatan', 'history'], ['kompetensi', 'Kompetensi & Sertifikat', 'award'], ['kontak', 'Kontak Darurat', 'phone']];
      if ((d.tim || []).length) tabs.push(['tim', 'Tim', 'network', d.tim.length]);
      var sisaKontrak = k.tgl_kontrak_berakhir ? Math.round((new Date(k.tgl_kontrak_berakhir) - new Date(B.tglIni())) / 864e5) : null;
      var h = (diri ? '' : '<div class="jejak"><a href="#/karyawan">Data Karyawan</a> ' + ikon('chev-right', 'xs') + ' <b>' + esc(k.nama) + '</b></div>') +
        '<div class="kartu mb"><div class="profil-h"><div style="position:relative">' + H.avatar(k.nama, k.foto_url, 'xl') + ((hr || sendiri) ? '<label class="ikon-btn" style="position:absolute;right:-4px;bottom:-4px;background:#fff;box-shadow:var(--sh)" title="Ganti foto">' + ikon('camera', 's') + '<input type="file" accept="image/*" hidden data-foto></label>' : '') + '</div>' +
        '<div style="flex:1;min-width:240px"><h2>' + esc(k.nama) + ' ' + UI.bdg(k.status_aktif) + ' ' + UI.bdg(k.status_kepegawaian) + '</h2><div class="jab">' + esc(k.jabatan) + ' · ' + esc(k.departemen) + (k.divisi ? ' · ' + esc(k.divisi) : '') + '</div>' +
        '<div class="baris">' + [['badge', k.nip], ['mail', k.email], ['phone', k.no_hp || '–'], ['calendar', 'Masuk ' + F.tgl(k.tgl_masuk)], ['user', 'Atasan: ' + (k.nama_atasan || '–')]].map(function (x) { return '<span class="info-pil">' + ikon(x[0], 's') + esc(x[1]) + '</span>'; }).join('') + '</div></div>' +
        '<div class="ph-aksi">' + (hr ? '<button class="btn garis" data-aksi="ubah">' + ikon('pencil', 's') + ' Ubah Data</button><button class="btn garis" data-aksi="mutasi">' + ikon('arrow-up', 's') + ' Mutasi/Promosi</button>' +
          '<button class="btn ' + (k.status_aktif === 'Nonaktif' ? '' : 'bahaya-garis') + '" data-aksi="aktif">' + ikon(k.status_aktif === 'Nonaktif' ? 'user-check' : 'user-x', 's') + (k.status_aktif === 'Nonaktif' ? ' Aktifkan' : ' Nonaktifkan') + '</button>' : '') +
        (sendiri && !hr ? '<button class="btn" data-aksi="ajukan">' + ikon('pencil', 's') + ' Ajukan Perubahan Data</button>' : '') + '</div></div></div>';
      h += '<div class="grid g4 mb">' + B.kpi('Sisa Cuti ' + (d.saldoCuti ? d.saldoCuti.tahun : ''), d.saldoCuti ? d.saldoCuti.sisa + ' hari' : '–', 'calendar-check', '', d.saldoCuti ? 'Terpakai ' + d.saldoCuti.terpakai + ' hari' : '') +
        B.kpi('Masa Kerja', masaKerja(k.tgl_masuk), 'briefcase', 'info', 'Sejak ' + F.tgl(k.tgl_masuk)) +
        B.kpi(k.tgl_kontrak_berakhir ? 'Kontrak Berakhir' : 'Level', k.tgl_kontrak_berakhir ? F.tgl(k.tgl_kontrak_berakhir) : esc(k.level || '–'), 'hourglass', sisaKontrak != null && sisaKontrak < 45 ? 'warn' : 'ungu', sisaKontrak != null ? (sisaKontrak >= 0 ? sisaKontrak + ' hari lagi' : 'Sudah lewat') : esc(k.status_kepegawaian), sisaKontrak != null && sisaKontrak < 45 ? 'warn' : '') +
        B.kpi('Kinerja Terakhir', (d.kinerja || [])[0] ? esc((d.kinerja[0].predikat || d.kinerja[0].status)) : '–', 'trend', 'ok', (d.kinerja || [])[0] ? esc(d.kinerja[0].periode || '') : 'Belum ada penilaian') + '</div>';
      h += UI.tabsHtml(tabs, tab) + '<div id="kr-isi"></div>';
      ctx.el.innerHTML = h;
      var isi = $('#kr-isi', ctx.el);
      if (tab === 'ringkasan') isi.innerHTML = '<div class="grid g2">' + B.kartu('Data Pribadi', dl([['Nama lengkap', k.nama], ['Jenis kelamin', k.jenis_kelamin], ['Tempat, tgl lahir', (k.tempat_lahir || '–') + ', ' + F.tgl(k.tgl_lahir)], ['Status pernikahan', k.status_nikah], ['No. KTP', k.no_ktp], ['NPWP', k.npwp], ['Status PTKP', k.ptkp], ['Alamat', k.alamat]])) +
        B.kartu('Pekerjaan & Rekening', dl([['NIP', k.nip], ['Jabatan', k.jabatan], ['Departemen', k.departemen], ['Divisi', k.divisi], ['Level', k.level], ['Atasan', k.nama_atasan], ['Akhir probation', F.tgl(k.tgl_akhir_probation)], ['Bank', (k.bank || '–') + ' · ' + (k.no_rekening || '–')], ['Akun aplikasi', d.akun ? d.akun.email + ' (' + d.akun.peran + ', ' + d.akun.status_aktif + ')' : 'Belum ada akun']])) + '</div>' +
        ((d.perubahan || []).length ? '<div class="pita warn mt">' + ikon('hourglass', 's') + ' Ada ' + d.perubahan.length + ' pengajuan perubahan data menunggu persetujuan HR.</div>' : '');
      if (tab === 'dokumen') isi.innerHTML = B.kartu('Dokumen Pribadi', (d.dokumen || []).length ? '<div class="grid g3">' + d.dokumen.map(function (x) {
        return '<div class="berkas"><span class="tp">' + ikon('file') + '</span><div style="min-width:0;flex:1"><b>' + esc(x.jenis) + '</b><small>' + esc(x.nama_file) + (x.tgl_berlaku ? ' · berlaku s.d. ' + F.tgl(x.tgl_berlaku) : '') + '</small></div><button class="ikon-btn" data-buka-berkas="' + esc(x.file_id) + '" data-nama="' + esc(x.nama_file) + '">' + ikon('eye', 's') + '</button>' + (hr || sendiri ? '<button class="ikon-btn" data-aksi="hapusDok" data-id="' + esc(x.id) + '">' + ikon('trash', 's') + '</button>' : '') + '</div>';
      }).join('') + '</div>' : UI.kosongHtml('file', 'Belum ada dokumen', 'Unggah KTP, NPWP, ijazah, kontrak kerja, dan dokumen lain.'), { kanan: hr || sendiri ? '<button class="btn sm" data-aksi="unggahDok">' + ikon('upload', 's') + ' Unggah Dokumen</button>' : '' });
      if (tab === 'riwayat') isi.innerHTML = B.kartu('Riwayat Jabatan & Status', (d.riwayat || []).length ? '<div class="linimasa">' + d.riwayat.map(function (x) {
        return '<div><div class="baris">' + UI.bdg(x.jenis, x.jenis === 'Surat Peringatan' ? 'bad' : x.jenis === 'Promosi' ? 'ok' : 'info') + '<b>' + esc(x.ke) + '</b></div><small>Dari: ' + esc(x.dari) + ' · efektif ' + F.tgl(x.tgl_efektif) + '</small>' + (x.keterangan ? '<p class="kecil" style="margin:4px 0 0">' + esc(x.keterangan) + '</p>' : '') + (x.lampiran_id ? '<button class="tautan kecil" data-buka-berkas="' + esc(x.lampiran_id) + '">Lihat lampiran</button>' : '') + '</div>';
      }).join('') + '</div>' : UI.kosongHtml('history', 'Belum ada riwayat', ''), { kanan: hr ? '<button class="btn sm garis" data-aksi="mutasi">' + ikon('plus', 's') + ' Catat</button>' : '' });
      if (tab === 'kompetensi') isi.innerHTML = '<div class="grid g-2-1">' + B.kartu('Profil Kompetensi', (d.kompetensi || []).length ? '<div class="grafik" style="display:flex;justify-content:center">' + w.Grafik.radar(d.kompetensi.map(function (c) { return { label: c.nama, target: c.target, aktual: c.aktual }; })) + '</div><div class="baris" style="justify-content:center;gap:18px"><span class="kecil"><i style="display:inline-block;width:18px;border-top:2px dashed #6B7A8C;vertical-align:middle"></i> Target jabatan</span><span class="kecil"><i style="display:inline-block;width:18px;border-top:3px solid #0E7C86;vertical-align:middle"></i> Aktual</span></div>' +
        '<div class="tbl-wrap mt"><table class="tbl"><thead><tr><th>Kompetensi</th><th class="n">Target</th><th class="n">Aktual</th><th class="n">Gap</th></tr></thead><tbody>' + d.kompetensi.map(function (c) { return '<tr><td>' + esc(c.nama) + '<div class="muted kecil">' + esc(c.kategori) + '</div></td><td class="n">' + c.target + '</td><td class="n">' + c.aktual + '</td><td class="n">' + (c.gap > 0 ? UI.bdg('-' + c.gap, 'bad') : UI.bdg('OK', 'ok')) + '</td></tr>'; }).join('') + '</tbody></table></div>' : UI.kosongHtml('award', 'Belum ada matriks kompetensi untuk jabatan ini', ''), { kanan: '<a href="#/training?tab=gap">Analisis gap</a>' }) +
        B.kartu('Sertifikat', (d.sertifikat || []).length ? '<div class="daftar-orang">' + d.sertifikat.map(function (s) { return '<div class="it"><span class="kpi-ikon" style="width:40px;height:40px">' + ikon('award', 's') + '</span><div class="orang"><div><b>' + esc(s.nama_sertifikat) + '</b><small>' + esc(s.penerbit) + ' · s.d. ' + F.tgl(s.tgl_kedaluwarsa) + '</small></div></div><span class="kanan">' + UI.bdg(s.status_verifikasi) + '</span></div>'; }).join('') + '</div>' : UI.kosongHtml('award', 'Belum ada sertifikat', ''), { kanan: '<a href="#/training?tab=sertifikat">Kelola</a>' }) + '</div>';
      if (tab === 'kontak') isi.innerHTML = B.kartu('Kontak Darurat', '<form id="kr-kontak"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Nama</th><th>Hubungan</th><th>No. HP</th></tr></thead><tbody>' +
        [0, 1, 2].map(function (i) { var c = (d.kontak || [])[i] || {}; return '<tr><td><input name="nama' + i + '" value="' + esc(c.nama || '') + '"' + (hr || sendiri ? '' : ' readonly') + '></td><td><input name="hubungan' + i + '" value="' + esc(c.hubungan || '') + '" placeholder="Istri, Ayah…"' + (hr || sendiri ? '' : ' readonly') + '></td><td><input name="no_hp' + i + '" type="tel" value="' + esc(c.no_hp || '') + '"' + (hr || sendiri ? '' : ' readonly') + '></td></tr>'; }).join('') +
        '</tbody></table></div>' + (hr || sendiri ? '<div class="baris mt-s"><button class="btn ml-auto" data-aksi="simpanKontak">Simpan Kontak</button></div>' : '') + '</form>');
      if (tab === 'tim') isi.innerHTML = B.kartu('Anggota Tim', '<div class="daftar-orang">' + (d.tim || []).map(function (x) { return '<a class="it" href="#/karyawan/' + esc(x.id) + '">' + H.avatar(x.nama, x.foto_url) + '<div class="orang"><div><b>' + esc(x.nama) + '</b><small>' + esc(x.jabatan) + '</small></div></div><span class="kanan">' + UI.bdg(x.status_kepegawaian) + '</span></a>'; }).join('') + '</div>');

      ctx.aksi('ubah', function () {
        UI.pilihanKaryawan().then(function (pil) {
          UI.formModal({ judul: 'Ubah Data Karyawan', sub: esc(k.nama) + ' · ' + esc(k.nip), ukuran: 'lebar', def: defKaryawan(B.master(), pil.filter(function (p) { return p.id !== k.id; })), nilai: k, olah: olahKaryawan,
            kirim: function (v) { v.id = k.id; return T('karyawan.simpan', v); }, selesai: function () { ctx.segarkan(); } });
        });
      });
      ctx.aksi('mutasi', function () { formMutasi(k, ctx); });
      ctx.aksi('aktif', function () {
        var akt = k.status_aktif === 'Nonaktif';
        if (akt) return T('karyawan.nonaktifkan', { id: k.id, aktif: true }).then(function () { ctx.segarkan(); }, UI.galat);
        UI.formModal({ judul: 'Nonaktifkan Karyawan', sub: 'Akun login ' + esc(k.nama) + ' ikut dinonaktifkan dan semua sesinya diakhiri.', ukuran: 'sempit', simpan: 'Nonaktifkan',
          def: { field: [{ k: 'tgl_keluar', l: 'Tanggal keluar', t: 'date', wajib: true, def: B.tglIni() }, { k: 'alasan', l: 'Alasan', t: 'select', opsi: ['Resign', 'Kontrak berakhir', 'PHK', 'Pensiun', 'Meninggal dunia', 'Lainnya'], wajib: true }] },
          kirim: function (v) { v.id = k.id; v.aktif = false; return T('karyawan.nonaktifkan', v); }, selesai: function () { ctx.segarkan(); } });
      });
      ctx.aksi('ajukan', function () {
        UI.formModal({ judul: 'Ajukan Perubahan Data', sub: 'Perubahan diterapkan setelah disetujui HR.', def: { field: [
          { k: 'no_hp', l: 'No. HP', t: 'tel' }, { k: 'status_nikah', l: 'Status pernikahan', t: 'select', opsi: NIKAH }, { k: 'ptkp', l: 'Status PTKP', t: 'select', opsi: B.master().ptkp || [] },
          { k: 'tempat_lahir', l: 'Tempat lahir' }, { k: 'npwp', l: 'NPWP' }, { k: 'bank', l: 'Bank' }, { k: 'no_rekening', l: 'No. rekening' },
          { k: 'alamat', l: 'Alamat', t: 'textarea', baris: 2, penuh: true }, { k: 'catatan', l: 'Catatan untuk HR', t: 'textarea', baris: 2, penuh: true }] },
          nilai: k, kirim: function (v) { return T('karyawan.ajukanPerubahan', v); }, selesai: function () { ctx.segarkan(); } });
      });
      ctx.aksi('unggahDok', function () {
        UI.formModal({ judul: 'Unggah Dokumen', def: { field: [{ k: 'jenis', l: 'Jenis dokumen', t: 'select', opsi: JENIS_DOK, wajib: true }, { k: 'tgl_berlaku', l: 'Berlaku sampai', t: 'date', bantu: 'Opsional (mis. kontrak, SIM).' },
          { k: 'file_id', l: 'Berkas', t: 'berkas', tujuan: 'dokumen', idKaryawan: k.id, wajib: true, penuh: true }, { k: 'catatan', l: 'Catatan', penuh: true }] },
          kirim: function (v, m) { var lab = m.el.querySelector('[data-unggah]'); if (!v.file_id) return Promise.reject(new H.ApiError('VALIDATION', 'Unggah berkas terlebih dahulu.')); v.id_karyawan = k.id; v.nama_file = lab.dataset.nama || v.jenis; v.mime = lab.dataset.mime; v.ukuran = Number(lab.dataset.ukuran) || 0; return T('karyawan.dokumen', v); },
          selesai: function () { ctx.segarkan(); } });
      });
      ctx.aksi('hapusDok', function (b) { UI.konfirmasi('Hapus dokumen?', 'Berkas di Drive ikut dipindahkan ke sampah.', { bahaya: true, ya: 'Hapus' }).then(function (y) { if (y) T('karyawan.dokumen', { id_karyawan: k.id, hapus: b.dataset.id }).then(function () { ctx.segarkan(); }, UI.galat); }); });
      ctx.aksi('simpanKontak', function (b) {
        var v = UI.ambilForm($('#kr-kontak', ctx.el)), kontak = [0, 1, 2].map(function (i) { return { nama: v['nama' + i], hubungan: v['hubungan' + i], no_hp: v['no_hp' + i] }; }).filter(function (x) { return x.nama; });
        UI.muatTombol(b, T('karyawan.kontak', { id_karyawan: k.id, kontak: kontak })).catch(UI.galat);
      });
      ctx.on('change', '[data-foto]', function (e, inp) {
        var f = inp.files[0]; if (!f) return;
        H.kompresGambar(f, 512, .85).then(function (b) { return T('berkas.unggah', { tujuan: 'foto', id_karyawan: k.id, nama: b.nama, mime: b.mime, base64: b.base64 }, { tanpaPesan: true }); })
          .then(function (r) { return T('karyawan.foto', { id_karyawan: k.id, foto_id: r.id, foto_url: r.url }); })
          .then(function () { ctx.segarkan(); }).catch(UI.galat);
      });
    });
  }
  function dl(rows) { return '<div class="dl">' + rows.map(function (r) { return '<div class="k">' + esc(r[0]) + '</div><div class="v">' + esc(r[1] == null || r[1] === '' ? '–' : r[1]) + '</div>'; }).join('') + '</div>'; }
  function masaKerja(t) { if (!t) return '–'; var bl = Math.max(0, Math.floor((new Date(B.tglIni()) - new Date(t)) / (864e5 * 30.44))); return (bl >= 12 ? Math.floor(bl / 12) + ' th ' : '') + (bl % 12) + ' bln'; }

  function formMutasi(k, ctx) {
    var m = B.master();
    UI.pilihanKaryawan().then(function (pil) {
      UI.formModal({ judul: 'Mutasi / Promosi / Status', sub: esc(k.nama) + ' — kosongkan kolom yang tidak berubah.', ukuran: 'lebar', def: { field: [
        { k: 'jenis', l: 'Jenis', t: 'select', opsi: JENIS_MUTASI, wajib: true }, { k: 'tgl_efektif', l: 'Tanggal efektif', t: 'date', wajib: true, def: B.tglIni() },
        { k: 'jabatan', l: 'Jabatan baru', t: 'select', opsi: m.jabatan, kosong: '— Tetap: ' + k.jabatan + ' —' }, { k: 'departemen', l: 'Departemen baru', t: 'select', opsi: m.departemen, kosong: '— Tetap: ' + k.departemen + ' —' },
        { k: 'divisi', l: 'Divisi baru', t: 'select', opsi: m.divisi, kosong: '— Tetap —' }, { k: 'level', l: 'Level baru', t: 'select', opsi: m.level, kosong: '— Tetap —' },
        { k: 'status_kepegawaian', l: 'Status kepegawaian', t: 'select', opsi: m.statusKepegawaian, kosong: '— Tetap: ' + k.status_kepegawaian + ' —' }, { k: 'tgl_kontrak_berakhir', l: 'Kontrak berakhir (baru)', t: 'date' },
        { k: 'id_atasan', l: 'Atasan baru', t: 'select', opsi: B.opsiKaryawan(pil.filter(function (p) { return p.id !== k.id; })), kosong: '— Tetap —' }, { k: 'tingkat', l: 'Tingkat SP', t: 'select', opsi: ['SP1', 'SP2', 'SP3'], bantu: 'Hanya untuk Surat Peringatan.' },
        { k: 'keterangan', l: 'Keterangan', t: 'textarea', baris: 2, penuh: true }, { k: 'lampiran_id', l: 'Lampiran SK/surat (opsional)', t: 'berkas', tujuan: 'riwayat', idKaryawan: k.id, penuh: true }] },
        kirim: function (v) {
          var ke = {}; ['jabatan', 'departemen', 'divisi', 'level', 'status_kepegawaian', 'tgl_kontrak_berakhir', 'id_atasan'].forEach(function (c) { if (v[c]) ke[c] = v[c]; });
          return T('karyawan.mutasi', { id_karyawan: k.id, jenis: v.jenis, tgl_efektif: v.tgl_efektif, tingkat: v.tingkat, keterangan: v.keterangan, lampiran_id: v.lampiran_id, ke: ke });
        }, selesai: function () { ctx.segarkan(); } });
    });
  }

  function daftarPerubahan(ctx, rows) {
    var el = $('#kr-ubah', ctx.el);
    if (!rows.length) { el.innerHTML = B.kartu('', UI.kosongHtml('check-circle', 'Tidak ada pengajuan perubahan data', 'Pengajuan dari karyawan akan tampil di sini.')); return; }
    el.innerHTML = '<div class="grid g2">' + rows.map(function (r) {
      return B.kartu(r.nama, '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Data</th><th>Sebelum</th><th>Diajukan</th></tr></thead><tbody>' + Object.keys(r.data).map(function (c) { return '<tr><td><b>' + esc(c.replace(/_/g, ' ')) + '</b></td><td class="muted">' + esc(r.lama[c] || '–') + '</td><td>' + esc(r.data[c]) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        (r.catatan ? '<p class="kecil muted">Catatan: ' + esc(r.catatan) + '</p>' : '') + '<div class="baris mt-s"><button class="btn sm bahaya-garis" data-aksi="tolakUbah" data-id="' + r.id + '">Tolak</button><button class="btn sm ml-auto" data-aksi="setujuUbah" data-id="' + r.id + '">' + ikon('check', 's') + ' Setujui & Terapkan</button></div>',
        { sub: esc(r.nip) + ' · ' + F.relatif(r.tanggal) });
    }).join('') + '</div>';
    ctx.aksi('setujuUbah', function (b) { UI.muatTombol(b, T('karyawan.prosesPerubahan', { id: b.dataset.id, setuju: true })).then(function () { ctx.segarkan(); }, UI.galat); });
    ctx.aksi('tolakUbah', function (b) { UI.tanya('Tolak perubahan', 'Alasan penolakan', { wajib: true, ya: 'Tolak', bahaya: true }).then(function (a) { if (a) T('karyawan.prosesPerubahan', { id: b.dataset.id, setuju: false, catatan: a }).then(function () { ctx.segarkan(); }, UI.galat); }); });
  }

  /* ================= Impor Excel/CSV ================= */
  var KOLOM_TPL = ['Nama Lengkap', 'Email', 'No HP', 'NIK', 'Jenis Kelamin', 'Tempat Lahir', 'Tgl Lahir', 'Alamat', 'NPWP', 'PTKP', 'Divisi', 'Departemen', 'Jabatan', 'Level', 'Status Kepegawaian', 'Tgl Masuk', 'Kontrak Berakhir', 'Email Atasan', 'Bank', 'No Rekening', 'Gaji Pokok', 'Tunjangan Tetap'];
  function impor() {
    var rows = null;
    var m = UI.modal({ judul: 'Impor Karyawan dari Excel/CSV', sub: 'Kolom dibaca berdasarkan nama header. Data dicek dulu (dry-run) sebelum disimpan.', ukuran: 'lebar',
      isi: '<div class="baris mb"><button class="btn sm garis" id="im-tpl">' + ikon('download', 's') + ' Unduh template</button><span class="muted kecil">Tanggal format YYYY-MM-DD. Nomor HP & NIK sebaiknya diketik sebagai teks.</span></div>' +
        '<label class="unggah">' + ikon('sheet') + '<span><b>Pilih berkas .xlsx atau .csv</b><br><small class="muted">Maksimal 500 baris per impor</small></span><input type="file" id="im-file" accept=".xlsx,.csv" hidden></label>' +
        '<label class="cek mt-s"><input type="checkbox" id="im-akun" checked> Buatkan akun login untuk setiap karyawan</label><div id="im-hasil" class="mt"></div>',
      tombol: [{ label: 'Tutup', kelas: 'garis' }, { label: 'Jalankan Impor', aksi: function (mm, b) {
        if (!rows) { UI.toast('Pilih berkas dan tunggu hasil pemeriksaan.', 'warn'); return false; }
        return T('karyawan.impor', { rows: rows, dryRun: false, buatAkun: $('#im-akun', mm.el).checked }).then(function (r) { tampil(r); rows = null; H.Router.muatUlang(); return false; });
      } }] });
    $('#im-tpl', m.el).onclick = function () { w.XLSX.tulis([{ nama: 'Karyawan', kolom: KOLOM_TPL.map(function (k) { return [k, k]; }), rows: [{ 'Nama Lengkap': 'Contoh Nama', Email: 'nama@perusahaan.co.id', 'No HP': '081234567890', Departemen: 'Engineering', Jabatan: 'Software Engineer', 'Status Kepegawaian': 'Kontrak', 'Tgl Masuk': B.tglIni() }] }], 'Template-Impor-Karyawan.xlsx'); };
    $('#im-file', m.el).onchange = function () {
      var f = this.files[0]; if (!f) return; $('#im-hasil', m.el).innerHTML = '<div class="skel" style="height:80px"></div>';
      w.XLSX.baca(f).then(function (r) { rows = r; if (!r.length) throw new Error('Berkas kosong.'); return T('karyawan.impor', { rows: r, dryRun: true }, { tanpaPesan: true }); }).then(tampil).catch(function (e) { rows = null; $('#im-hasil', m.el).innerHTML = '<div class="pita bad">' + esc(e.message) + '</div>'; });
    };
    function tampil(r) {
      $('#im-hasil', m.el).innerHTML = '<div class="pita ' + (r.dryRun ? 'info' : 'ok') + ' mb-s">' + (r.dryRun ? 'Pemeriksaan: ' : 'Selesai: ') + '<b>' + r.berhasil + '</b> dari ' + r.total + ' baris ' + (r.dryRun ? 'siap diimpor.' : 'tersimpan.') + '</div>' +
        '<div class="tbl-wrap" style="max-height:320px;overflow:auto"><table class="tbl"><thead><tr><th>Baris</th><th>Nama</th><th>Email</th><th>Status</th><th>Keterangan</th></tr></thead><tbody>' + r.hasil.map(function (x) { return '<tr><td>' + x.baris + '</td><td>' + esc(x.nama) + '</td><td>' + esc(x.email) + '</td><td>' + UI.bdg(x.status, x.status === 'OK' ? 'ok' : x.status === 'Dilewati' ? 'warn' : 'bad') + '</td><td class="kecil">' + esc(x.nip ? 'NIP ' + x.nip : x.pesan) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }
  }
})(window);
