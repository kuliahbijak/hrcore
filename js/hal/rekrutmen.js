/* HR-Core · Rekrutmen: lowongan, kanban pelamar (seret-lepas), penilaian, jadikan karyawan, onboarding */
(function (w) {
  'use strict';
  var H = w.HR, B = H.B, esc = H.esc, F = H.F, Q = H.Q, T = H.T, $ = H.$, $$ = H.$$;
  var WARNA_TAHAP = { Administrasi: '#6B7A8C', Tes: '#2F80ED', Wawancara: '#F5A524', Asesmen: '#7C5CD6', Offering: '#0E7C86', Diterima: '#22A06B', Ditolak: '#E5484D' };

  function formLowongan(l, selesai) {
    var m = B.master();
    UI.pilihanKaryawan().then(function (pil) {
      UI.formModal({ judul: l && l.id ? 'Ubah Lowongan' : 'Buat Lowongan', ukuran: 'lebar', def: { field: [
        { k: 'judul', l: 'Judul posisi', wajib: true, penuh: true },
        { k: 'divisi', l: 'Divisi', t: 'select', opsi: m.divisi }, { k: 'departemen', l: 'Departemen', t: 'select', opsi: m.departemen, wajib: true },
        { k: 'jabatan', l: 'Jabatan', t: 'select', opsi: m.jabatan, wajib: true }, { k: 'jumlah_kebutuhan', l: 'Jumlah kebutuhan', t: 'number', min: 1, def: 1 },
        { k: 'jenis_kerja', l: 'Jenis kerja', t: 'select', opsi: ['Full-time', 'Part-time', 'Kontrak', 'Magang'], def: 'Full-time' }, { k: 'mode_kerja', l: 'Mode kerja', t: 'select', opsi: ['On-site', 'Hybrid', 'Remote'], def: 'On-site' },
        { k: 'lokasi', l: 'Lokasi', def: 'Jakarta' }, { k: 'id_pewawancara', l: 'Pewawancara (Manager)', t: 'select', opsi: B.opsiKaryawan(pil), kosong: '— Pilih —' },
        { k: 'tgl_buka', l: 'Tanggal buka', t: 'date', wajib: true, def: B.tglIni() }, { k: 'tgl_tutup', l: 'Tanggal tutup', t: 'date', wajib: true },
        { k: 'status', l: 'Status', t: 'select', opsi: ['Draft', 'Buka', 'Tutup'], def: 'Buka' },
        { k: 'deskripsi', l: 'Deskripsi pekerjaan', t: 'textarea', baris: 4, wajib: true, penuh: true },
        { k: 'kualifikasi', l: 'Kualifikasi (satu per baris)', t: 'textarea', baris: 4, penuh: true }] },
        nilai: l || {}, olah: function (v) { v.id = l && l.id; return v; }, kirim: function (v) { return T('lowongan.simpan', v); }, selesai: selesai || function () { H.Router.muatUlang(); } });
    });
  }
  H.aksi.buatLowongan = function () { formLowongan(null, function () { H.HST().rekrutmen = Object.assign(H.HST().rekrutmen || {}, { tab: 'lowongan' }); B.keAtauMuat('#/rekrutmen'); }); };

  H.Router.daftar('rekrutmen', {
    judul: 'Rekrutmen', kerangka: 'kartu', roles: ['SA', 'HR', 'MGR'],
    muat: function () { return [['rekrutmen.data', {}]]; },
    render: function (ctx) {
      var hr = B.isHR(), tab = B.tab(ctx, 'kanban', [['kanban'], ['lowongan'], ['onboarding']]);
      var idL = ctx.st.lowongan || '';
      return Q('rekrutmen.data', {}).then(function (d) {
        if (ctx.basi()) return;
        var aktif = d.lowongan.filter(function (l) { return l.aktif; }).length, portal = location.origin + location.pathname.replace(/index\.html$/, '').replace(/\/$/, '') + '/karier.html';
        ctx.el.innerHTML = B.ph('Rekrutmen', aktif + ' lowongan aktif · ' + d.pelamar.length + ' pelamar. Kelola alur seleksi dari administrasi hingga onboarding.',
          '<a class="btn garis" href="' + portal + '" target="_blank" rel="noopener">' + ikon('external', 's') + ' Portal Karier</a>' + (hr ? '<button class="btn" data-cepat="buatLowongan">' + ikon('plus', 's') + ' Buat Lowongan</button>' : '')) +
          UI.tabsHtml([['kanban', 'Pelamar', 'kanban', d.pelamar.filter(function (p) { return p.tahap === 'Administrasi'; }).length || ''], ['lowongan', 'Lowongan', 'briefcase', aktif], ['onboarding', 'Onboarding', 'list-checks']], tab) + '<div id="rk-isi"></div>';
        var isi = $('#rk-isi', ctx.el);
        if (tab === 'lowongan') return lowongan(ctx, isi, d, hr);
        if (tab === 'onboarding') return onboarding(ctx, isi, hr);
        kanban(ctx, isi, d, idL, hr);
      });
    }
  });

  function kanban(ctx, isi, d, idL, hr) {
    var cari = (ctx.st.cariPel || '').toLowerCase();
    var pel = d.pelamar.filter(function (p) { return (!idL || p.id_lowongan === idL) && (!cari || (p.nama + ' ' + p.posisi + ' ' + p.kota + ' ' + p.kode_pelacakan).toLowerCase().indexOf(cari) > -1); });
    var tahapTampil = d.tahap.filter(function (t) { return t !== 'Ditolak' || ctx.st.tampilTolak; });
    isi.innerHTML = '<div class="kartu mb pad-s"><div class="filter"><select data-filter="lowongan">' + UI.opsiHtml(d.lowongan.map(function (l) { return { v: l.id, l: l.judul + ' (' + (l.hitung.total || 0) + ')' }; }), idL, 'Semua lowongan') + '</select>' +
      '<div class="cari-in">' + ikon('search', 's') + '<input type="search" placeholder="Cari pelamar…" data-cari value="' + esc(ctx.st.cariPel || '') + '"></div>' +
      '<label class="cek" style="flex:0 0 auto"><input type="checkbox" data-tolak' + (ctx.st.tampilTolak ? ' checked' : '') + '> Tampilkan ditolak</label></div></div>' +
      '<div class="kanban">' + tahapTampil.map(function (t) {
        var kol = pel.filter(function (p) { return p.tahap === t; }).sort(function (a, b) { return (b.skor || 0) - (a.skor || 0); });
        return '<div class="kb-kol" data-tahap="' + t + '"><h4><i style="background:' + WARNA_TAHAP[t] + '"></i>' + t + '<span>' + kol.length + '</span></h4>' + kol.map(function (p) {
          return '<div class="kb-kartu" draggable="' + (hr ? 'true' : 'false') + '" data-id="' + p.id + '"><div class="orang">' + H.avatar(p.nama, '', 's') + '<div><b>' + esc(p.nama) + '</b><small>' + esc(p.posisi) + '</small></div></div>' +
            '<div class="baris mt-s" style="gap:6px">' + (p.skor ? UI.bdg('Skor ' + p.skor, p.skor >= 80 ? 'ok' : p.skor >= 60 ? 'warn' : 'bad') : '') + '<span class="bdg">' + esc(p.pendidikan_terakhir || '') + '</span><span class="bdg">' + (p.pengalaman_tahun || 0) + ' th</span></div>' +
            (p.jadwal ? '<div class="kecil mt-s" style="color:var(--warn-d)">' + ikon('calendar', 'xs') + ' ' + esc(p.jadwal) + '</div>' : '') +
            '<div class="kaki"><span>' + ikon('pin', 'xs') + ' ' + esc(p.kota || '–') + '</span><span>' + F.relatif(p.tgl_lamar) + '</span></div></div>';
        }).join('') + (kol.length ? '' : '<div class="muted kecil" style="text-align:center;padding:18px 0">Kosong</div>') + '</div>';
      }).join('') + '</div>' + (hr ? '<p class="muted kecil mt-s">' + ikon('info', 'xs') + ' Seret kartu ke kolom lain untuk memindah tahap, atau klik kartu untuk detail & penilaian.</p>' : '');
    ctx.on('change', '[data-filter="lowongan"]', function (e, s) { ctx.st.lowongan = s.value; H.Router.tampilkan({ diam: true }); });
    ctx.on('change', '[data-tolak]', function (e, c) { ctx.st.tampilTolak = c.checked; H.Router.tampilkan({ diam: true }); });
    ctx.on('input', '[data-cari]', H.debounce(function (e) { ctx.st.cariPel = e.target.value; H.Router.tampilkan({ diam: true }); }, 300));
    ctx.on('click', '.kb-kartu', function (e, k) { laciPelamar(k.dataset.id, ctx, hr); });
    if (!hr) return;
    var seret = null;
    ctx.on('dragstart', '.kb-kartu', function (e, k) { seret = k; k.classList.add('seret'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', k.dataset.id); });
    ctx.on('dragend', '.kb-kartu', function (e, k) { k.classList.remove('seret'); $$('.kb-kol.seret', ctx.el).forEach(function (x) { x.classList.remove('seret'); }); });
    ctx.on('dragover', '.kb-kol', function (e, kol) { e.preventDefault(); kol.classList.add('seret'); });
    ctx.on('dragleave', '.kb-kol', function (e, kol) { if (!kol.contains(e.relatedTarget)) kol.classList.remove('seret'); });
    ctx.on('drop', '.kb-kol', function (e, kol) {
      e.preventDefault(); kol.classList.remove('seret'); if (!seret) return;
      var p = d.pelamar.filter(function (x) { return x.id === seret.dataset.id; })[0], ke = kol.dataset.tahap; if (!p || p.tahap === ke) return;
      if (ke === 'Diterima') return formJadikan(p, ctx);
      formPindah(p, ke, ctx, seret, kol);
    });
  }
  function formPindah(p, ke, ctx, kartu, kol) {
    UI.formModal({ judul: 'Pindahkan ke ' + ke, sub: esc(p.nama) + ' · ' + esc(p.posisi), ukuran: 'sempit', simpan: 'Pindahkan', def: { field: [
      { k: 'catatan', l: 'Catatan', t: 'textarea', baris: 2, wajib: ke === 'Ditolak', penuh: true },
      { k: 'jadwal', l: 'Jadwal ' + (ke === 'Wawancara' ? 'wawancara' : ke === 'Tes' ? 'tes' : 'berikutnya'), t: 'datetime-local', penuh: true },
      { k: 'kirimNotif', l: 'Kirim email/WA ke pelamar', t: 'saklar', def: 'YA', penuh: true },
      { k: 'pesanPelamar', l: 'Pesan tambahan untuk pelamar (opsional)', t: 'textarea', baris: 2, penuh: true }] },
      kirim: function (v) {
        if (kartu && kol) kol.appendChild(kartu);    // optimistis
        return T('pelamar.pindah', { id: p.id, tahap: ke, catatan: v.catatan, jadwal: v.jadwal ? v.jadwal.replace('T', ' ') : '', kirimNotif: v.kirimNotif, pesanPelamar: v.pesanPelamar });
      }, selesai: function () { ctx.segarkan(); }, saatTutup: function () { }
    });
  }
  function formJadikan(p, ctx) {
    var m = B.master();
    Promise.all([UI.pilihanKaryawan(), Q('pelamar.detail', { id: p.id })]).then(function (h) {
      var l = h[1].lowongan || {};
      UI.formModal({ judul: 'Terima & Jadikan Karyawan', sub: esc(p.nama) + ' — data pelamar disalin ke Data Karyawan, NIP & akun dibuat otomatis, checklist onboarding dibuat.', ukuran: 'lebar', simpan: 'Jadikan Karyawan', def: { field: [
        { k: 'divisi', l: 'Divisi', t: 'select', opsi: m.divisi }, { k: 'departemen', l: 'Departemen', t: 'select', opsi: m.departemen, wajib: true },
        { k: 'jabatan', l: 'Jabatan', t: 'select', opsi: m.jabatan, wajib: true }, { k: 'level', l: 'Level', t: 'select', opsi: m.level },
        { k: 'status_kepegawaian', l: 'Status kepegawaian', t: 'select', opsi: m.statusKepegawaian, wajib: true, def: 'Probation' }, { k: 'tgl_masuk', l: 'Tanggal mulai kerja', t: 'date', wajib: true },
        { k: 'tgl_akhir_probation', l: 'Akhir probation', t: 'date' }, { k: 'tgl_kontrak_berakhir', l: 'Kontrak berakhir', t: 'date' },
        { k: 'id_atasan', l: 'Atasan', t: 'select', opsi: B.opsiKaryawan(h[0]) }, { k: 'gaji_pokok', l: 'Gaji pokok', t: 'uang' },
        { k: 'buatAkun', l: 'Buat akun login & kirim email selamat datang', t: 'saklar', def: 'YA', penuh: true }] },
        nilai: { divisi: l.divisi, departemen: l.departemen, jabatan: l.jabatan, status_kepegawaian: 'Probation' },
        kirim: function (v) { v.id = p.id; return T('pelamar.jadikanKaryawan', v); },
        selesai: function (r) { UI.toast('Karyawan ' + ((r && r.karyawan) ? r.karyawan.nip : '') + ' dibuat. Lanjutkan onboarding.', 'ok'); ctx.st.tab = 'onboarding'; ctx.segarkan(); } });
    });
  }
  function laciPelamar(id, ctx, hr) {
    var l = UI.laci({ judul: 'Detail Pelamar', lebar: true, isi: '<div class="skel" style="height:140px"></div><div class="skel mt" style="height:240px"></div>' });
    Q('pelamar.detail', { id: id }).then(function (d) {
      var p = d.pelamar, lw = d.lowongan || {};
      l.isi('<div class="orang mb">' + H.avatar(p.nama, '', 'l') + '<div><b style="font-size:20px">' + esc(p.nama) + '</b><small>' + esc(lw.judul || '') + ' · ' + esc(p.kode_pelacakan) + '</small></div></div>' +
        '<div class="baris mb">' + UI.bdg(p.tahap) + (p.skor ? UI.bdg('Skor ' + p.skor, 'teal') : '') + '<span class="info-pil">' + ikon('mail', 's') + esc(p.email) + '</span><span class="info-pil">' + ikon('phone', 's') + esc(p.no_hp) + '</span></div>' +
        '<div class="dl mb">' + [['Kota', p.kota], ['Tgl lahir', F.tgl(p.tgl_lahir)], ['Pendidikan', (p.pendidikan_terakhir || '') + ' · ' + (p.institusi || '') + (p.jurusan ? ' — ' + p.jurusan : '')], ['Pengalaman', (p.pengalaman_tahun || 0) + ' tahun'], ['Melamar', F.tglJam(p.tgl_lamar)]].map(function (x) { return '<div class="k">' + x[0] + '</div><div class="v">' + esc(x[1] || '–') + '</div>'; }).join('') + '</div>' +
        (p.pengalaman ? '<p class="kecil" style="white-space:pre-wrap">' + esc(p.pengalaman) + '</p>' : '') +
        '<div class="grid g2 mb">' + (p.cv_id ? B.berkasHtml(p.cv_id, 'CV ' + p.nama, 'Curriculum vitae') : '<div class="berkas"><span class="tp">' + ikon('file') + '</span><div><b>CV</b><small>Tidak ada berkas</small></div></div>') + (p.berkas_id ? B.berkasHtml(p.berkas_id, 'Berkas pendukung', 'Portofolio/sertifikat') : '') + '</div>' +
        '<h4 class="mb-s">Riwayat Seleksi</h4><div class="linimasa">' + (d.riwayat || []).map(function (r) { return '<div><div class="baris">' + UI.bdg(r.tahap) + (r.hasil ? UI.bdg(r.hasil, r.hasil === 'Lanjut' ? 'ok' : r.hasil === 'Tidak Lanjut' ? 'bad' : '') : '') + (r.skor ? '<b>' + r.skor + '</b>' : '') + '</div><small>' + F.tglJam(r.tanggal) + ' · ' + esc(r.nama_penilai || '') + (r.jadwal ? ' · jadwal ' + esc(r.jadwal) : '') + '</small>' + (r.catatan ? '<p class="kecil" style="margin:4px 0 0">' + esc(r.catatan) + '</p>' : '') + '</div>'; }).join('') + '</div>');
      var tahap = B.master().tahap || [], i = tahap.indexOf(p.tahap), lanjut = tahap[i + 1];
      l.kaki('<button class="btn garis" data-l="nilai">' + ikon('star', 's') + ' Beri Nilai</button>' + (d.bisaPindah && p.tahap !== 'Ditolak' && p.tahap !== 'Diterima' ? '<button class="btn bahaya-garis" data-l="tolak">Tolak</button>' + (lanjut && lanjut !== 'Ditolak' ? '<button class="btn" data-l="lanjut">Lanjut ke ' + lanjut + ' ' + ikon('arrow-right', 's') + '</button>' : '') : ''));
      l.el.querySelector('.laci-k').onclick = function (e) {
        var b = e.target.closest('[data-l]'); if (!b) return;
        if (b.dataset.l === 'nilai') UI.formModal({ judul: 'Penilaian Tahap ' + p.tahap, ukuran: 'sempit', def: { field: [{ k: 'skor', l: 'Skor (0–100)', t: 'number', min: 0, max: 100, wajib: true }, { k: 'hasil', l: 'Rekomendasi', t: 'select', opsi: ['Lanjut', 'Pertimbangkan', 'Tidak Lanjut'], wajib: true }, { k: 'catatan', l: 'Catatan penilaian', t: 'textarea', baris: 3, penuh: true }] },
          kirim: function (v) { v.id = p.id; return T('pelamar.nilai', v); }, selesai: function () { l.tutup(); ctx.segarkan(); } });
        if (b.dataset.l === 'tolak') { l.tutup(); formPindah(p, 'Ditolak', ctx); }
        if (b.dataset.l === 'lanjut') { l.tutup(); if (lanjut === 'Diterima') formJadikan(p, ctx); else formPindah(p, lanjut, ctx); }
      };
    }).catch(function (e) { l.isi('<div class="pita bad">' + esc(e.message) + '</div>'); });
  }

  function lowongan(ctx, isi, d, hr) {
    isi.innerHTML = d.lowongan.length ? '<div class="grid g3">' + d.lowongan.map(function (l) {
      var hit = l.hitung || {};
      return '<div class="kartu"><div class="baris jauh mb-s">' + UI.bdg(l.aktif ? 'Buka' : l.status, l.aktif ? 'ok' : '') + '<span class="kode">' + esc(l.kode) + '</span></div><h3 style="font-size:18px">' + esc(l.judul) + '</h3><p class="muted kecil" style="margin:4px 0 12px">' + esc(l.departemen) + ' · ' + esc(l.lokasi) + ' · ' + esc(l.mode_kerja) + ' · ' + esc(l.jenis_kerja) + '</p>' +
        '<div class="grid g3 mb" style="gap:8px">' + [['Pelamar', hit.total || 0], ['Kebutuhan', l.jumlah_kebutuhan], ['Tutup', F.tgl(l.tgl_tutup).replace(/ \d{4}$/, '')]].map(function (x) { return '<div><small class="muted">' + x[0] + '</small><div style="font-weight:700">' + x[1] + '</div></div>'; }).join('') + '</div>' +
        '<div class="baris">' + Object.keys(hit).filter(function (k) { return k !== 'total'; }).map(function (k) { return '<span class="bdg">' + esc(k) + ' ' + hit[k] + '</span>'; }).join('') + '</div>' +
        '<div class="baris mt">' + '<button class="btn sm garis" data-aksi="lihatPel" data-id="' + l.id + '">' + ikon('users', 's') + ' Pelamar</button>' + (hr ? '<button class="btn sm garis ml-auto" data-aksi="ubahLow" data-id="' + l.id + '">' + ikon('pencil', 's') + ' Ubah</button>' : '') + '</div></div>';
    }).join('') + '</div>' : B.kartu('', UI.kosongHtml('briefcase', 'Belum ada lowongan', 'Buat lowongan pertama — otomatis tampil di portal karier publik.', hr ? '<button class="btn" data-cepat="buatLowongan">Buat Lowongan</button>' : ''));
    ctx.aksi('lihatPel', function (b) { ctx.st.lowongan = b.dataset.id; ctx.st.tab = 'kanban'; H.Router.tampilkan({ diam: true }); });
    ctx.aksi('ubahLow', function (b) { formLowongan(d.lowongan.filter(function (x) { return x.id === b.dataset.id; })[0]); });
  }

  function onboarding(ctx, isi, hr) {
    return Q('onboarding.list', {}).then(function (rows) {
      if (ctx.basi()) return;
      isi.innerHTML = rows.length ? '<div class="grid g2">' + rows.map(function (o) {
        var pr = o.total ? Math.round(o.selesai / o.total * 100) : 0;
        return '<div class="kartu"><div class="baris jauh mb"><a class="orang" href="#/karyawan/' + esc(o.id_karyawan) + '">' + H.avatar(o.nama) + '<div><b>' + esc(o.nama) + '</b><small>' + esc(o.jabatan) + ' · mulai ' + F.tgl(o.tgl_masuk) + '</small></div></a>' + UI.bdg(o.selesai + '/' + o.total, pr === 100 ? 'ok' : 'warn') + '</div>' +
          '<div class="prog mb ' + (pr === 100 ? 'ok' : '') + '"><i style="width:' + pr + '%"></i></div><div class="daftar-orang">' + o.items.map(function (it) {
            return '<label class="it" style="cursor:' + (hr ? 'pointer' : 'default') + '"><input type="checkbox" data-ob="' + it.id + '"' + (it.status === 'Selesai' ? ' checked' : '') + (hr ? '' : ' disabled') + ' style="width:18px;height:18px"><div class="orang"><div><b style="' + (it.status === 'Selesai' ? 'text-decoration:line-through;color:var(--ink-3)' : '') + '">' + esc(it.item) + '</b><small>PIC ' + esc(it.pic || '–') + (it.tgl_target ? ' · target ' + F.tgl(it.tgl_target) : '') + (it.tgl_selesai ? ' · selesai ' + F.tgl(it.tgl_selesai) : '') + '</small></div></div></label>';
          }).join('') + '</div>' + (hr ? '<button class="btn sm garis mt-s" data-aksi="tambahOb" data-id="' + esc(o.id_karyawan) + '">' + ikon('plus', 's') + ' Tambah item</button>' : '') + '</div>';
      }).join('') + '</div>' : B.kartu('', UI.kosongHtml('list-checks', 'Tidak ada onboarding berjalan', 'Checklist dibuat otomatis saat pelamar dijadikan karyawan atau karyawan baru ditambahkan.'));
      ctx.on('change', '[data-ob]', function (e, c) { T('onboarding.update', { id: c.dataset.ob, status: c.checked ? 'Selesai' : 'Proses' }, { tanpaPesan: true }).then(function () { ctx.segarkan(); }, function (er) { c.checked = !c.checked; UI.galat(er); }); });
      ctx.aksi('tambahOb', function (b) { UI.formModal({ judul: 'Tambah Item Onboarding', ukuran: 'sempit', def: { field: [{ k: 'item', l: 'Item', wajib: true, penuh: true }, { k: 'pic', l: 'PIC', def: 'HR' }, { k: 'tgl_target', l: 'Target', t: 'date' }] }, kirim: function (v) { v.baru = true; v.id_karyawan = b.dataset.id; return T('onboarding.update', v); }, selesai: function () { ctx.segarkan(); } }); });
    });
  }
})(window);
