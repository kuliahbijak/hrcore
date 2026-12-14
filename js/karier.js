/* =====================================================================
 * HR-Core · Portal Karier Publik: daftar lowongan, detail, lamar (unggah CV), cek status
 * ===================================================================== */
(function (w) {
  'use strict';
  var H = w.HR, esc = H.esc, F = H.F, $ = H.$, $$ = H.$$, T = H.T;
  var data = { rows: [], departemen: [] }, f = { q: '', dep: '', mode: '' };
  var root = document.getElementById('karier');
  var PENDIDIKAN = ['SMA/SMK', 'D3', 'D4', 'S1', 'S2', 'S3'];

  function kepala(nama, logo) {
    return '<header class="k-head"><a href="#" class="baris" style="color:#fff;gap:12px"><span class="logo-kotak">' + (logo ? '<img src="' + esc(logo) + '" alt="">' : ikon('network', 'l')) + '</span><b style="font-size:18px">' + esc(nama) + ' <span style="font-weight:500;color:#7cd4df">Karier</span></b></a>' +
      '<nav><a href="#lowongan">Lowongan</a><a href="#status">Cek Status</a><a class="teal" href="index.html">' + ikon('lock', 's') + ' Masuk Karyawan</a></nav></header>';
  }
  function gambar() {
    var q = f.q.toLowerCase(), rows = data.rows.filter(function (l) { return (!q || (l.judul + ' ' + l.departemen + ' ' + l.lokasi + ' ' + l.deskripsi).toLowerCase().indexOf(q) > -1) && (!f.dep || l.departemen === f.dep) && (!f.mode || l.mode_kerja === f.mode); });
    $('#k-daftar').innerHTML = rows.length ? rows.map(function (l) {
      var sisa = Math.ceil((new Date(l.tgl_tutup) - new Date(H.hariIni())) / 864e5);
      return '<article class="k-kartu"><div class="baris jauh"><span class="bdg teal">' + esc(l.departemen) + '</span>' + (sisa <= 7 ? '<span class="bdg warn">Tutup ' + (sisa <= 0 ? 'hari ini' : sisa + ' hari lagi') + '</span>' : '') + '</div><h3>' + esc(l.judul) + '</h3>' +
        '<div class="meta"><span>' + ikon('pin', 's') + esc(l.lokasi) + ' · ' + esc(l.mode_kerja) + '</span><span>' + ikon('briefcase', 's') + esc(l.jenis_kerja) + ' · ' + l.jumlah_kebutuhan + ' posisi</span><span>' + ikon('calendar', 's') + 'Dibuka s.d. ' + F.tgl(l.tgl_tutup) + '</span></div>' +
        '<p class="muted" style="margin:0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">' + esc(l.deskripsi) + '</p><div class="baris mt-s"><button class="btn garis" data-detail="' + l.id + '">Lihat Detail</button><button class="btn ml-auto" data-lamar="' + l.id + '">Lamar ' + ikon('arrow-right', 's') + '</button></div></article>';
    }).join('') : UI.kosongHtml('briefcase', data.aktif === false ? 'Portal karier sedang ditutup' : 'Belum ada lowongan yang cocok', data.aktif === false ? 'Silakan kembali lagi nanti.' : 'Coba kata kunci lain atau lihat semua lowongan.');
    $('#k-jumlah').textContent = rows.length + ' lowongan tersedia';
  }
  function cari(id) { return data.rows.filter(function (l) { return l.id === id; })[0]; }
  function detail(l) {
    UI.modal({ judul: l.judul, sub: esc(l.departemen) + ' · ' + esc(l.lokasi) + ' · ' + esc(l.mode_kerja), ukuran: 'lebar',
      isi: '<div class="baris mb">' + ['briefcase|' + l.jenis_kerja, 'users|' + l.jumlah_kebutuhan + ' posisi', 'calendar|Tutup ' + F.tgl(l.tgl_tutup), 'tag|' + l.kode].map(function (x) { var p = x.split('|'); return '<span class="info-pil">' + ikon(p[0], 's') + esc(p[1]) + '</span>'; }).join('') + '</div>' +
        '<h4>Deskripsi Pekerjaan</h4><p style="white-space:pre-wrap">' + esc(l.deskripsi) + '</p>' + (l.kualifikasi ? '<h4>Kualifikasi</h4><p style="white-space:pre-wrap">' + esc(l.kualifikasi) + '</p>' : ''),
      tombol: [{ label: 'Tutup', kelas: 'garis' }, { label: 'Lamar Posisi Ini', aksi: function () { setTimeout(function () { lamar(l); }, 10); } }] });
  }
  function lamar(l) {
    var m = UI.modal({ judul: 'Lamar: ' + l.judul, sub: 'Lengkapi data di bawah. Kode pelacakan dikirim ke email Anda.', ukuran: 'lebar',
      isi: '<form id="k-form"><div class="fg">' +
        fld('nama', 'Nama lengkap', 'text', true) + fld('email', 'Email', 'email', true) + fld('no_hp', 'No. HP / WhatsApp', 'tel', true, '08…') + fld('kota', 'Kota domisili', 'text', true) +
        fld('tgl_lahir', 'Tanggal lahir', 'date') + '<div class="f" data-f="pendidikan_terakhir"><label>Pendidikan terakhir <span class="wajib">*</span></label><select name="pendidikan_terakhir" required>' + UI.opsiHtml(PENDIDIKAN, '', '— Pilih —') + '</select><span class="galat" hidden></span></div>' +
        fld('institusi', 'Institusi / kampus', 'text', true) + fld('jurusan', 'Jurusan') + fld('pengalaman_tahun', 'Pengalaman kerja (tahun)', 'number', true) +
        '<div class="f penuh" data-f="pengalaman"><label>Ringkasan pengalaman</label><textarea name="pengalaman" rows="3" placeholder="Posisi, perusahaan, pencapaian utama…"></textarea></div>' +
        unggah('cv_id', 'CV (PDF, maks 5 MB)', true) + unggah('berkas_id', 'Portofolio / sertifikat (opsional)', false) +
        '<div class="penuh" style="position:absolute;left:-9999px" aria-hidden="true"><label>Website</label><input name="website" tabindex="-1" autocomplete="off"></div>' +
        '<div class="f penuh" data-f="persetujuan"><label class="cek"><input type="checkbox" name="persetujuan" data-tipe="cek"> Saya menyetujui data saya diproses untuk keperluan rekrutmen sesuai UU Pelindungan Data Pribadi, dan dihapus/dianonimkan bila tidak diterima.</label><span class="galat" hidden></span></div></div></form>',
      tombol: [{ label: 'Batal', kelas: 'garis' }, { label: ikon('send', 's') + ' Kirim Lamaran', aksi: function (mm) {
        var fm = mm.el.querySelector('#k-form'); if (!UI.cekWajib(fm)) return false;
        var v = UI.ambilForm(fm); v.id_lowongan = l.id;
        if (!v.persetujuan) { UI.galatForm(fm, { persetujuan: 'Persetujuan wajib dicentang.' }); return false; }
        if (!v.cv_id) { UI.toast('Unggah CV terlebih dahulu.', 'warn'); return false; }
        return T('karier.lamar', v, { tanpaPesan: true }).then(function (r) { setTimeout(function () { sukses(r, v.email); }, 10); }, function (e) { if (e.fields) UI.galatForm(fm, e.fields); throw e; });
      } }] });
    return m;
  }
  function fld(k, l, t, wajib, ph) { return '<div class="f" data-f="' + k + '"><label>' + esc(l) + (wajib ? ' <span class="wajib">*</span>' : '') + '</label><input name="' + k + '" type="' + (t || 'text') + '"' + (wajib ? ' required' : '') + (ph ? ' placeholder="' + ph + '"' : '') + (t === 'number' ? ' min="0" max="50"' : '') + '><span class="galat" hidden></span></div>'; }
  function unggah(k, l, wajib) { return '<div class="f penuh"><input type="hidden" name="' + k + '"><label class="unggah" data-unggah="cv" data-publik="1" data-email="#k-form [name=email]" data-k="' + k + '">' + ikon('upload') + '<span><b>' + esc(l) + (wajib ? ' *' : '') + '</b><br><small class="muted">Isi email terlebih dahulu · PDF/JPG/PNG</small></span><input type="file" accept="application/pdf,image/jpeg,image/png" hidden></label></div>'; }
  function sukses(r, email) {
    UI.modal({ judul: 'Lamaran terkirim 🎉', ukuran: 'sempit', tombol: [{ label: 'Selesai' }],
      isi: '<p>Terima kasih, <b>' + esc(r.nama) + '</b>. Lamaran Anda untuk posisi <b>' + esc(r.posisi) + '</b> sudah kami terima.</p><p>Kode pelacakan:</p><div class="baris"><code class="kode" style="font-size:20px;padding:8px 12px">' + esc(r.kode) + '</code><button class="btn sm garis" data-salin="' + esc(r.kode) + '">Salin</button></div><p class="muted kecil">Simpan kode ini. Cek status kapan saja di bagian "Cek Status" dengan kode dan email <b>' + esc(email) + '</b>.</p>' });
    $('#s-kode').value = r.kode; $('#s-email').value = email;
  }
  function cekStatus(btn) {
    var kode = $('#s-kode').value.trim(), email = $('#s-email').value.trim(), out = $('#s-hasil');
    if (!kode || !email) return UI.toast('Isi kode pelacakan dan email.', 'warn');
    UI.muatTombol(btn, T('karier.status', { kode: kode, email: email }, { tanpaPesan: true })).then(function (r) {
      out.innerHTML = '<div class="kartu mt"><b style="font-size:18px">' + esc(r.posisi) + '</b><div class="muted kecil mb">' + esc(r.nama) + ' · melamar ' + F.tgl(r.tgl_lamar) + '</div>' +
        (r.ditolak ? '<div class="pita warn mb">Terima kasih atas minat Anda. Saat ini lamaran belum dapat kami lanjutkan. Semoga sukses dan silakan melamar posisi lain.</div>' : '') +
        '<div class="langkah-status">' + r.langkah.map(function (x, i) { return '<div class="' + x.status + '"><i>' + (x.status === 'selesai' ? '✓' : i + 1) + '</i><div><b>' + esc(x.tahap) + '</b><small class="muted" style="display:block">' + ({ selesai: 'Selesai', aktif: 'Sedang berlangsung', menunggu: 'Menunggu', lewat: '–' })[x.status] + '</small></div></div>'; }).join('') + '</div></div>';
    }, function (e) { out.innerHTML = '<div class="pita bad mt">' + esc(e.message) + '</div>'; });
  }

  function mulai() {
    root.innerHTML = kepala('Karier', '') + '<section class="k-hero"><span class="login-pil">Kami sedang merekrut</span><h1>Bangun karier Anda bersama kami</h1><p>Temukan posisi yang sesuai dengan keahlian dan ambisi Anda.</p>' +
      '<div class="k-cari"><div class="cari-in">' + ikon('search', 's') + '<input type="search" id="k-q" placeholder="Posisi, kata kunci…"></div><select id="k-dep"><option value="">Semua departemen</option></select><select id="k-mode">' + UI.opsiHtml(['On-site', 'Hybrid', 'Remote'], '', 'Semua mode kerja') + '</select><button class="btn" id="k-cari">' + ikon('search', 's') + ' Cari</button></div></section>' +
      '<main class="k-isi" id="lowongan"><div class="baris jauh mb"><h2 style="font-size:26px;margin:0">Lowongan Terbuka</h2><span class="muted" id="k-jumlah"></span></div><div class="grid g3" id="k-daftar">' + [1, 2, 3].map(function () { return '<div class="k-kartu"><div class="skel" style="height:180px"></div></div>'; }).join('') + '</div>' +
      '<section id="status" style="margin-top:64px;max-width:640px"><h2 style="font-size:26px">Cek Status Lamaran</h2><p class="muted">Masukkan kode pelacakan dari email konfirmasi dan email yang Anda gunakan saat melamar.</p><div class="kartu"><div class="fg"><div class="f"><label>Kode pelacakan</label><input id="s-kode" placeholder="RC-2612-0001XX" style="text-transform:uppercase"></div><div class="f"><label>Email</label><input id="s-email" type="email"></div></div><button class="btn mt-s" id="s-cek">Cek Status</button><div id="s-hasil"></div></div></section></main>' +
      '<footer class="k-kaki"><span id="k-hak">© ' + new Date().getFullYear() + '</span><span>Didukung HR-Core · Data Anda dilindungi sesuai UU PDP</span></footer>';
    $('#k-cari').onclick = function () { f.q = $('#k-q').value; f.dep = $('#k-dep').value; f.mode = $('#k-mode').value; gambar(); document.getElementById('lowongan').scrollIntoView({ behavior: 'smooth' }); };
    $('#k-q').oninput = H.debounce(function () { f.q = $('#k-q').value; gambar(); }, 250);
    $('#k-dep').onchange = $('#k-mode').onchange = function () { f.dep = $('#k-dep').value; f.mode = $('#k-mode').value; gambar(); };
    $('#s-cek').onclick = function () { cekStatus(this); };
    root.addEventListener('click', function (e) { var d = e.target.closest('[data-detail]'), l = e.target.closest('[data-lamar]'); if (d) detail(cari(d.dataset.detail)); if (l) lamar(cari(l.dataset.lamar)); });
    T('karier.lowongan', {}, { tanpaPesan: true }).then(function (d) {
      data = d; document.title = 'Karier · ' + d.perusahaan;
      root.querySelector('.k-head').outerHTML = kepala(d.perusahaan, d.logo);
      $('#k-hak').textContent = '© ' + new Date().getFullYear() + ' ' + d.perusahaan;
      $('#k-dep').innerHTML = UI.opsiHtml(d.departemen || [], '', 'Semua departemen');
      gambar();
      var kode = (location.hash.match(/kode=([\w-]+)/) || [])[1]; if (kode) { $('#s-kode').value = kode; document.getElementById('status').scrollIntoView(); }
    }).catch(function (e) { $('#k-daftar').innerHTML = UI.kosongHtml('offline', 'Gagal memuat lowongan', esc(e.message), '<button class="btn" data-muat-ulang>Coba lagi</button>'); });
  }
  (H.DEMO && w.Demo ? w.Demo.siapkan() : Promise.resolve()).then(mulai);
})(window);
