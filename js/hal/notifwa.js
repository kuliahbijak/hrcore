/* HR-Core · WhatsApp & Notifikasi (blast per batch, antrean, konfigurasi + matriks) dan CRM Kontak */
(function (w) {
  'use strict';
  var H = w.HR, B = H.B, esc = H.esc, F = H.F, Q = H.Q, T = H.T, $ = H.$, $$ = H.$$;
  var penerimaPra = null;      // diisi dari CRM "Blast ke terpilih"
  var autoTimer = null;
  w.addEventListener('hashchange', function () { clearTimeout(autoTimer); });

  function waBdg(s) { return s === 'Terdaftar' ? '<span class="bdg ok">✓ WA</span>' : s === 'Tidak Terdaftar' ? '<span class="bdg bad">✕ bukan WA</span>' : '<span class="bdg">? belum dicek</span>'; }
  function isiTpl(t, v) { return String(t || '').replace(/\{(\w+)\}/g, function (m, k) { return v[k] == null ? '' : v[k]; }); }
  function tebal(t) { return esc(t).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/_([^_\n]+)_/g, '<i>$1</i>'); }

  H.Router.daftar('notifwa', {
    judul: 'WhatsApp & Notifikasi', kerangka: 'kartu', roles: ['SA', 'HR'],
    muat: function () { return [['notif.config', {}], ['wa.blastList', {}]]; },
    render: function (ctx) {
      var tab = B.tab(ctx, penerimaPra ? 'blast' : 'blast', [['blast'], ['antrean'], ['konfig']]);
      return Promise.all([Q('notif.config', {}), Q('wa.blastList', {})]).then(function (h) {
        if (ctx.basi()) return;
        var c = h[0], blast = h[1], jalan = blast.filter(function (b) { return b.status === 'Berjalan'; });
        ctx.el.innerHTML = B.ph('WhatsApp & Notifikasi', 'Notifikasi otomatis via WhatsApp (Fonnte) & email, blast massal per batch, dan antrean pengiriman.',
          '<span class="bdg ' + (c.waAktif ? 'ok' : '') + '">WA ' + (c.waAktif ? 'aktif' : 'nonaktif') + '</span><span class="bdg ' + (c.emailAktif ? 'ok' : '') + '">Email ' + (c.emailAktif ? 'aktif' : 'nonaktif') + '</span>') +
          UI.tabsHtml([['blast', 'Blast WhatsApp', 'send', jalan.length || ''], ['antrean', 'Antrean & Riwayat', 'list'], ['konfig', 'Konfigurasi', 'gear']], tab) + '<div id="nw-isi"></div>';
        var isi = $('#nw-isi', ctx.el);
        if (tab === 'antrean') return antrean(ctx, isi);
        if (tab === 'konfig') return konfig(ctx, isi, c);
        blastTab(ctx, isi, c, blast);
      });
    }
  });

  /* ---------- Blast ---------- */
  function blastTab(ctx, isi, c, blast) {
    var st = ctx.st, rows = st.penerima || [], aktif = blast.filter(function (b) { return b.status === 'Berjalan'; })[0];
    if (penerimaPra) { rows = st.penerima = penerimaPra; penerimaPra = null; st.pilih = null; }
    var pilih = st.pilih || {}, hanyaWA = !!st.hanyaWA, ukuran = st.ukuran || c.batchDefault || 20, jeda = st.jeda || c.jeda || '5';
    var terpilih = rows.filter(function (r) { return r.valid && !r.ganda && !r.optOut && pilih[r.hp] !== false && (!hanyaWA || r.statusWA === 'Terdaftar'); });
    var rk = st.ringkas || {}, rata = (function () { var p = String(jeda).split('-'); return p.length > 1 ? (Number(p[0]) + Number(p[1])) / 2 : Number(p[0]); })();
    var menit = Math.ceil(terpilih.length * rata / 60) + Math.ceil(terpilih.length / ukuran) - 1;
    var h = '';
    if (aktif) h += kartuProgres(aktif);
    if (!c.waAktif) h += '<div class="pita warn mb">' + ikon('alert', 's') + ' WhatsApp belum aktif. Isi token Fonnte dan nyalakan saklar di tab <a href="#/notifwa?tab=konfig">Konfigurasi</a> sebelum mengirim blast.</div>';
    h += '<div class="grid g2 mb"><div class="kartu"><div class="kartu-h"><div><h3>1. Pilih Sasaran</h3><p>Sumber kontak dari CRM (karyawan & pelamar) atau tempel manual.</p></div></div>' +
      '<div class="filter mb-s"><select data-f="sumber">' + UI.opsiHtml([{ v: 'crm', l: 'CRM Kontak' }, { v: 'manual', l: 'Tempel manual' }], st.sumber || 'crm', false) + '</select>' +
      (st.sumber === 'manual' ? '' : '<select data-f="segmen">' + UI.opsiHtml(['Karyawan', 'Pelamar'], st.segmen || '', 'Semua segmen') + '</select><select data-f="departemen">' + UI.opsiHtml(B.master().departemen, st.departemen || '', 'Semua departemen') + '</select>') + '</div>' +
      (st.sumber === 'manual' ? '<textarea data-f="manual" rows="4" placeholder="0812xxxxxxx|Nama&#10;0813xxxxxxx|Nama lain">' + esc(st.manual || '') + '</textarea>' : '') +
      '<div class="baris mt-s"><button class="btn garis" data-aksi="muat">' + ikon('users', 's') + ' Muat Penerima</button><button class="btn garis" data-aksi="deteksi" ' + (rows.length ? '' : 'disabled') + '>' + ikon('smartphone', 's') + ' Deteksi Nomor WA</button></div>' +
      (rows.length ? '<div class="baris mt-s kecil">' + [['Total', rk.total], ['Valid', rk.valid], ['Tidak valid', rk.tidakValid], ['Ganda', rk.ganda], ['Opt-out', rk.optOut], ['Terdaftar WA', rows.filter(function (r) { return r.statusWA === 'Terdaftar'; }).length]].map(function (x) { return '<span class="chip">' + x[0] + ' <b>' + (x[1] || 0) + '</b></span>'; }).join('') + '</div>' +
        '<label class="cek mt-s"><input type="checkbox" data-hanyawa' + (hanyaWA ? ' checked' : '') + '> Kirim hanya ke nomor yang terdeteksi WhatsApp</label>' +
        '<div class="tbl-wrap mt-s" style="max-height:300px;overflow:auto"><table class="tbl"><thead><tr><th><input type="checkbox" data-semua checked></th><th>Nama</th><th>Nomor</th><th>WA</th></tr></thead><tbody>' + rows.map(function (r) {
          var mati = !r.valid || r.ganda || r.optOut;
          return '<tr class="' + (mati ? 'redup' : '') + '"><td><input type="checkbox" data-hp="' + esc(r.hp) + '"' + (mati ? ' disabled' : pilih[r.hp] === false ? '' : ' checked') + '></td><td>' + esc(r.nama) + '<div class="muted kecil">' + esc(r.departemen || r.jabatan || '') + (r.optOut ? ' · opt-out' : r.ganda ? ' · ganda' : !r.valid ? ' · nomor tidak valid' : '') + '</div></td><td class="kode">' + esc(r.hp) + '</td><td>' + waBdg(r.statusWA) + '</td></tr>';
        }).join('') + '</tbody></table></div>' : UI.kosongHtml('users', 'Belum ada penerima', 'Pilih sasaran lalu klik "Muat Penerima".')) + '</div>' +
      '<div class="kartu"><div class="kartu-h"><div><h3>2. Tulis Pesan</h3><p>Gunakan variabel agar pesan personal.</p></div></div>' +
      '<div class="f mb-s"><label>Judul internal</label><input data-f="judul" value="' + esc(st.judul || '') + '" placeholder="mis. Pengingat absensi Desember"></div>' +
      '<div class="baris mb-s">' + ['{nama}', '{departemen}', '{jabatan}', '{institusi}', '{link}'].map(function (v) { return '<button class="chip" data-sisip="' + v + '">' + v + '</button>'; }).join('') + '</div>' +
      '<textarea data-f="pesan" rows="6" placeholder="Halo {nama}, …">' + esc(st.pesan || '') + '</textarea><div class="muted kecil mt-s">*tebal* · _miring_ · ' + String(st.pesan || '').length + ' karakter</div>' +
      '<div class="wa-pratinjau mt-s"><div class="wa-gel" id="nw-prev">' + (st.pesan ? tebal(isiTpl(st.pesan, Object.assign({ institusi: B.set('NAMA_PERUSAHAAN', ''), link: c.appUrl }, terpilih[0] || { nama: 'Budi' }))) : '<span class="muted">Pratinjau pesan…</span>') + '</div></div>' +
      '<h3 class="mt" style="font-size:17px">3. Ukuran Batch & Jeda</h3><div class="baris mt-s">' + B.seg('ukuran', [['10', '10'], ['20', '20'], ['50', '50']], String(ukuran)) + '<div class="f" style="max-width:160px"><input data-f="jeda" value="' + esc(jeda) + '" placeholder="5 atau 3-8"></div><span class="muted kecil">detik antar pesan</span></div>' +
      '<p class="muted kecil">' + terpilih.length + ' penerima → ' + Math.ceil(terpilih.length / ukuran) + ' batch · perkiraan ±' + Math.max(1, menit) + ' menit. Server mengirim 1 batch per menit walau halaman ditutup.</p>' +
      '<button class="btn penuh" data-aksi="mulai" ' + (terpilih.length && !aktif && c.waAktif ? '' : 'disabled') + '>' + ikon('send', 's') + ' Mulai Blast (' + terpilih.length + ' nomor)</button>' + (aktif ? '<p class="muted kecil">Tunggu blast berjalan selesai atau hentikan dulu.</p>' : '') + '</div></div>';
    h += B.kartu('Riwayat Blast', blast.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Judul</th><th>Sasaran</th><th>Batch · jeda</th><th>Progres</th><th>Status</th><th></th></tr></thead><tbody>' + blast.map(function (b) {
      return '<tr><td><b>' + esc(b.judul) + '</b><div class="muted kecil">' + F.tglJam(b.tanggal) + ' · ' + esc(b.dibuat_oleh) + '</div></td><td class="kecil">' + esc(b.sasaran || '') + '</td><td>' + b.ukuran_batch + ' · ' + esc(b.jeda) + ' dtk</td><td style="min-width:140px"><div class="prog"><i style="width:' + b.persen + '%"></i></div><small class="muted">' + b.terkirim + ' terkirim · ' + b.gagal + ' gagal · ' + b.sisa + ' sisa</small></td><td>' + UI.bdg(b.status) + '</td><td class="aksi">' + (b.status === 'Berjalan' ? '<button class="btn sm bahaya-garis" data-aksi="stop" data-id="' + b.id + '">Hentikan</button>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>' : UI.kosongHtml('send', 'Belum ada blast', ''));
    isi.innerHTML = h;

    function simpanForm() { $$('[data-f]', isi).forEach(function (e) { st[e.dataset.f] = e.value; }); }
    ctx.on('change', 'select[data-f]', function (e, t) { simpanForm(); if (t.dataset.f === 'sumber') { st.penerima = []; st.ringkas = {}; } H.Router.tampilkan({ diam: true }); });
    ctx.on('input', 'textarea[data-f="pesan"]', H.debounce(function (e) { st.pesan = e.target.value; var p = $('#nw-prev', isi); if (p) p.innerHTML = tebal(isiTpl(st.pesan, Object.assign({ institusi: B.set('NAMA_PERUSAHAAN', ''), link: c.appUrl }, terpilih[0] || { nama: 'Budi' }))); }, 150));
    ctx.on('change', 'input[data-f], textarea[data-f]', function (e, t) { simpanForm(); if (t.dataset.f === 'jeda') H.Router.tampilkan({ diam: true }); });
    ctx.on('click', '[data-sisip]', function (e, b) { var ta = $('textarea[data-f="pesan"]', isi), s = ta.selectionStart || ta.value.length; ta.value = ta.value.slice(0, s) + b.dataset.sisip + ta.value.slice(ta.selectionEnd || s); ta.focus(); ta.dispatchEvent(new Event('input', { bubbles: true })); });
    ctx.on('click', '[data-seg="ukuran"] button', function (e, b) { simpanForm(); st.ukuran = Number(b.dataset.v); H.Router.tampilkan({ diam: true }); });
    ctx.on('change', '[data-hanyawa]', function (e, x) { simpanForm(); st.hanyaWA = x.checked; H.Router.tampilkan({ diam: true }); });
    ctx.on('change', '[data-hp]', function (e, x) { simpanForm(); st.pilih = st.pilih || {}; st.pilih[x.dataset.hp] = x.checked; H.Router.tampilkan({ diam: true }); });
    ctx.on('change', '[data-semua]', function (e, x) { simpanForm(); st.pilih = {}; rows.forEach(function (r) { st.pilih[r.hp] = x.checked; }); H.Router.tampilkan({ diam: true }); });
    ctx.aksi('muat', function (b) {
      simpanForm();
      UI.muatTombol(b, Q('wa.audience', { sumber: st.sumber || 'crm', segmen: st.segmen || '', departemen: st.departemen || '', manual: st.manual || '' }, { paksa: true })).then(function (r) { st.penerima = r.rows; st.ringkas = r.ringkas; st.pilih = {}; H.Router.tampilkan({ diam: true }); }, UI.galat);
    });
    ctx.aksi('deteksi', function (b) {
      simpanForm();
      var nomor = rows.filter(function (r) { return r.valid && !r.statusWA; }).map(function (r) { return r.hp; }), total = nomor.length, ok = 0;
      if (!total) return UI.toast('Semua nomor sudah dicek.', 'ok');
      b.classList.add('memuat');
      (function langkah() {
        var paket = nomor.splice(0, 50); if (!paket.length) { b.classList.remove('memuat'); UI.toast('Deteksi selesai: ' + ok + ' nomor dicek.', 'ok'); return H.Router.tampilkan({ diam: true }); }
        b.lastChild.textContent = ' Mengecek ' + Math.min(total, ok + paket.length) + '/' + total;
        T('wa.validate', { nomor: paket }, { tanpaPesan: true, diam: true }).then(function (r) { Object.keys(r.hasil || {}).forEach(function (hp) { rows.forEach(function (x) { if (x.hp === hp) x.statusWA = r.hasil[hp]; }); }); ok += paket.length; langkah(); }, function (e) { b.classList.remove('memuat'); UI.galat(e); H.Router.tampilkan({ diam: true }); });
      })();
    });
    ctx.aksi('mulai', function (b) {
      simpanForm();
      if (!st.judul || !st.pesan) return UI.toast('Isi judul dan pesan.', 'warn');
      UI.konfirmasi('Mulai blast ke ' + terpilih.length + ' nomor?', 'Dikirim ' + ukuran + ' per batch dengan jeda ' + esc(jeda) + ' detik. Tips anti-blokir: gunakan nomor WA yang aktif dipakai, mulai dari batch 10, dan hindari tautan yang sama ke ratusan orang dalam 1 jam.', { ya: 'Mulai Blast' }).then(function (y) {
        if (!y) return;
        var sasaran = (st.sumber === 'manual' ? 'Manual' : 'CRM' + (st.segmen ? ' · ' + st.segmen : '') + (st.departemen ? ' · ' + st.departemen : '')) + (hanyaWA ? ' · hanya WA' : '');
        UI.muatTombol(b, T('wa.blastCreate', { judul: st.judul, pesan: st.pesan, ukuranBatch: ukuran, jeda: jeda, sasaran: sasaran, penerima: terpilih.map(function (r) { return { id: r.id, nama: r.nama, hp: r.hp, departemen: r.departemen, jabatan: r.jabatan }; }) }))
          .then(function () { st.penerima = []; st.ringkas = {}; st.judul = st.pesan = ''; ctx.segarkan(); }, UI.galat);
      });
    });
    ctx.aksi('stop', function (b) { UI.konfirmasi('Hentikan blast?', 'Pesan yang belum terkirim dibatalkan.', { bahaya: true, ya: 'Hentikan' }).then(function (y) { if (y) T('wa.blastStop', { id: b.dataset.id }).then(function () { ctx.segarkan(); }, UI.galat); }); });
    ctx.aksi('batchKini', function (b) { UI.muatTombol(b, T('wa.blastProcess', { blastId: b.dataset.id }, { tanpaPesan: true })).then(function () { ctx.segarkan(); }, UI.galat); });
    ctx.on('change', '[data-otomatis]', function (e, x) { st.otomatis = x.checked; jadwalOtomatis(); });
    function jadwalOtomatis() {
      clearTimeout(autoTimer); if (!st.otomatis || !aktif) return;
      var detik = Math.max(30, Math.round(aktif.ukuran_batch * rata)), sisa = detik, el = $('#nw-hitung', isi);
      (function tik() { if (!$('#nw-hitung', isi)) return; el.textContent = 'berikutnya dalam ' + sisa + ' dtk'; if (sisa-- <= 0) { T('wa.blastProcess', { blastId: aktif.id }, { diam: true, tanpaPesan: true }).then(function () { ctx.segarkan(); }, function () { ctx.segarkan(); }); return; } autoTimer = setTimeout(tik, 1000); })();
    }
    if (aktif) jadwalOtomatis();
  }
  function kartuProgres(b) {
    return '<div class="kartu mb" style="border:2px solid var(--teal-l)"><div class="baris jauh mb-s"><div><b style="font-size:17px">' + ikon('send', 's') + ' ' + esc(b.judul) + '</b><div class="muted kecil">' + b.total + ' penerima · batch ' + b.ukuran_batch + ' · jeda ' + esc(b.jeda) + ' dtk</div></div>' + UI.bdg('Berjalan') + '</div>' +
      '<div class="prog mb-s"><i style="width:' + b.persen + '%"></i></div><div class="baris kecil"><span><b>' + b.terkirim + '</b> terkirim</span><span><b>' + b.gagal + '</b> gagal</span><span><b>' + b.sisa + '</b> sisa</span><span class="muted ml-auto" id="nw-hitung"></span></div>' +
      '<div class="baris mt-s"><button class="btn sm" data-aksi="batchKini" data-id="' + b.id + '">' + ikon('play', 's') + ' Kirim Batch Berikutnya Sekarang</button><label class="cek"><input type="checkbox" data-otomatis' + (H.HST().notifwa && H.HST().notifwa.otomatis ? ' checked' : '') + '> Otomatis</label><button class="btn sm bahaya-garis ml-auto" data-aksi="stop" data-id="' + b.id + '">' + ikon('x', 's') + ' Hentikan</button></div>' +
      '<p class="muted kecil" style="margin:8px 0 0">Server tetap mengirim 1 batch per menit walau halaman ini ditutup.</p></div>';
  }

  /* ---------- Antrean ---------- */
  function antrean(ctx, isi) {
    var f = ctx.st.fq || {};
    return Q('notif.queue', { status: f.status || '', kanal: f.kanal || '' }).then(function (d) {
      if (ctx.basi()) return;
      var r = d.ringkas || {};
      isi.innerHTML = '<div class="grid g4 mb">' + B.kpi('Menunggu', r.Antri || 0, 'hourglass', 'warn', 'Dikirim tiap menit') + B.kpi('Terkirim', r.Terkirim || 0, 'check-circle', 'ok', '') + B.kpi('Gagal', r.Gagal || 0, 'circle-x', 'bad', 'Setelah 3 percobaan') + B.kpi('Dibatalkan', r.Batal || 0, 'ban', '', '') + '</div>' +
        '<div class="kartu mb pad-s"><div class="filter">' + B.select('status', ['Antri', 'Terkirim', 'Gagal', 'Batal'], f.status, 'Semua status') + B.select('kanal', ['WA', 'EMAIL'], f.kanal, 'Semua kanal') +
        '<div class="baris" style="flex:0 0 auto"><button class="btn garis" data-aksi="proses">' + ikon('play', 's') + ' Proses Sekarang</button><button class="btn garis" data-aksi="ulang" ' + (r.Gagal ? '' : 'disabled') + '>' + ikon('refresh', 's') + ' Ulangi yang Gagal</button></div></div></div><div class="kartu pad-0" id="nq-tbl"></div>';
      UI.tabel($('#nq-tbl', isi), { per: 20, satuan: 'pesan', kosong: 'Antrean kosong', kolom: [
        { k: 'dibuat', l: 'Waktu', r: function (x) { return F.tglJam(x.dibuat) + (x.dikirim ? '<div class="muted kecil">kirim ' + esc(String(x.dikirim).slice(11, 16)) + '</div>' : ''); } },
        { k: 'kanal', l: 'Kanal', r: function (x) { return UI.bdg(x.kanal, x.kanal === 'WA' ? 'ok' : 'info'); } },
        { k: 'tujuan', l: 'Tujuan', r: function (x) { return esc(x.nama_penerima || '') + '<div class="kode">' + esc(x.tujuan) + '</div>'; } },
        { k: 'event', l: 'Event', r: function (x) { return '<span class="kode">' + esc(x.event) + '</span>'; } },
        { k: 'pesan', l: 'Pesan', r: function (x) { return '<span class="kecil">' + esc((x.subjek ? x.subjek + ': ' : '') + String(x.pesan || '').slice(0, 90)) + '…</span>'; } },
        { k: 'status', l: 'Status', r: function (x) { return UI.bdg(x.status) + (x.respon ? '<div class="muted kecil">' + esc(String(x.respon).slice(0, 60)) + '</div>' : ''); } }] }).set(d.rows);
      ctx.on('change', '[data-filter]', function () { ctx.st.fq = B.ambilFilter(isi); H.Router.tampilkan({ diam: true }); });
      ctx.aksi('proses', function (b) { UI.muatTombol(b, T('notif.processNow', {})).then(function () { ctx.segarkan(); }, UI.galat); });
      ctx.aksi('ulang', function (b) { UI.muatTombol(b, T('notif.retry', {})).then(function () { ctx.segarkan(); }, UI.galat); });
    });
  }

  /* ---------- Konfigurasi ---------- */
  function konfig(ctx, isi, c) {
    var sa = B.peran() === 'SA', m = c.matriks || {};
    isi.innerHTML = '<div class="grid g2 mb"><div class="kartu"><div class="kartu-h"><div><h3>' + ikon('chat', 's') + ' WhatsApp (Fonnte)</h3><p>Token disimpan di Script Properties, tidak pernah ke spreadsheet/browser.</p></div></div>' +
      '<label class="cek" style="justify-content:space-between;width:100%;font-weight:600">Notifikasi WhatsApp<span class="saklar"><input type="checkbox" id="k-wa"' + (c.waAktif ? ' checked' : '') + '><span></span></span></label>' +
      '<div class="f mt"><label>Token Fonnte</label>' + (sa ? '<div class="baris"><input type="password" id="k-token" autocomplete="off" placeholder="' + esc(c.tokenAda ? c.tokenSamar : 'Tempel token dari fonnte.com → Device') + '" style="flex:1"><button class="btn garis" data-aksi="simpanToken">Simpan</button></div>' : '<div class="pita ' + (c.tokenAda ? 'ok' : 'warn') + '">' + (c.tokenAda ? 'Token terpasang: <span class="kode">' + esc(c.tokenSamar) + '</span>' : 'Token belum diisi — Superadmin mengisi di sini atau Pengaturan → Keamanan.') + '</div>') + '</div>' +
      '<div class="baris mt-s"><button class="btn sm garis" data-aksi="device">' + ikon('smartphone', 's') + ' Cek Perangkat</button><button class="btn sm garis" data-aksi="tesWa">' + ikon('send', 's') + ' Kirim Tes WA</button><span id="k-dev" class="kecil muted"></span></div>' +
      '<div class="fg mt"><div class="f"><label>Batch default</label><select id="k-batch">' + UI.opsiHtml(['10', '20', '50'], String(c.batchDefault), false) + '</select></div><div class="f"><label>Jeda (detik)</label><input id="k-jeda" value="' + esc(c.jeda) + '"></div></div>' +
      '<label class="cek mt-s"><input type="checkbox" id="k-deteksi"' + (c.deteksiOtomatis ? ' checked' : '') + '> Cek otomatis nomor baru terdaftar WhatsApp</label></div>' +
      '<div class="kartu"><div class="kartu-h"><div><h3>' + ikon('mail', 's') + ' Email</h3><p>Dikirim dari akun Google pemilik Apps Script.</p></div></div>' +
      '<label class="cek" style="justify-content:space-between;width:100%;font-weight:600">Notifikasi Email<span class="saklar"><input type="checkbox" id="k-email"' + (c.emailAktif ? ' checked' : '') + '><span></span></span></label>' +
      '<div class="pita info mt kecil">Sisa kuota email hari ini: <b>' + (c.kuotaEmail == null ? '–' : c.kuotaEmail) + '</b> (Gmail ±100/hari, Workspace ±1.500/hari).</div>' +
      '<div class="f mt"><label>Nama pengirim</label><input id="k-nama" value="' + esc(c.namaPengirim) + '"></div><div class="f mt-s"><label>URL aplikasi ({link})</label><input id="k-url" value="' + esc(c.appUrl) + '" placeholder="https://hrcore.pages.dev/"><span class="bantu">Terisi otomatis saat HR login. Dipakai di tautan email/WA & kembali dari pembayaran.</span></div>' +
      '<button class="btn sm garis mt-s" data-aksi="tesEmail">' + ikon('send', 's') + ' Kirim Tes Email</button></div></div>' +
      B.kartu('Matriks Notifikasi Otomatis', '<div class="tbl-wrap"><table class="tbl" id="k-mx"><thead><tr><th>Kejadian</th><th class="c">WhatsApp</th><th class="c">Email</th><th></th></tr></thead><tbody>' + Object.keys(m).map(function (k) {
        var e = m[k];
        return '<tr data-ev="' + k + '"><td><b>' + esc(e.label) + '</b><div class="kode">' + k + '</div></td><td class="c"><span class="saklar"><input type="checkbox" data-kanal="wa"' + (e.wa ? ' checked' : '') + '><span></span></span></td><td class="c"><span class="saklar"><input type="checkbox" data-kanal="email"' + (e.email ? ' checked' : '') + '><span></span></span></td><td class="aksi"><button class="ikon-btn" data-aksi="tpl" data-ev="' + k + '">' + ikon('pencil', 's') + '</button></td></tr>';
      }).join('') + '</tbody></table></div><div class="baris mt"><button class="btn ml-auto" data-aksi="simpan">' + ikon('check', 's') + ' Simpan Konfigurasi</button></div>', { sub: 'Saklar per kejadian. Saklar utama kanal di atas tetap berlaku.' });
    var ubahTpl = {};
    ctx.aksi('tpl', function (b) {
      var e = m[b.dataset.ev], v = ubahTpl[b.dataset.ev] || {};
      UI.formModal({ judul: 'Templat · ' + e.label, ukuran: 'lebar', def: { field: [{ k: 'subjek', l: 'Subjek email', penuh: true }, { k: 'pesan', l: 'Isi pesan (WA & email)', t: 'textarea', baris: 7, penuh: true, bantu: 'Variabel: {nama} {app} {link} dan variabel khusus kejadian. *tebal* didukung.' }] }, nilai: { subjek: v.subjek || e.subjek, pesan: v.pesan || e.pesan },
        tombolLain: [{ label: 'Kembalikan bawaan', kelas: 'garis', aksi: function (mm) { mm.el.querySelector('[name=subjek]').value = e.subjekDefault; mm.el.querySelector('[name=pesan]').value = e.pesanDefault; return false; } }],
        kirim: function (x) { ubahTpl[b.dataset.ev] = x; UI.toast('Templat diubah — klik "Simpan Konfigurasi".', 'ok'); return Promise.resolve(); } });
    });
    ctx.aksi('simpan', function (b) {
      var mx = {}; $$('#k-mx tr[data-ev]', isi).forEach(function (tr) { var k = tr.dataset.ev; mx[k] = Object.assign({ wa: tr.querySelector('[data-kanal=wa]').checked, email: tr.querySelector('[data-kanal=email]').checked }, ubahTpl[k] || {}); });
      UI.muatTombol(b, T('notif.configSave', { waAktif: $('#k-wa').checked, emailAktif: $('#k-email').checked, batchDefault: Number($('#k-batch').value), jeda: $('#k-jeda').value, deteksiOtomatis: $('#k-deteksi').checked, namaPengirim: $('#k-nama').value, appUrl: $('#k-url').value, matriks: mx })).then(function () { ctx.segarkan(); }, UI.galat);
    });
    ctx.aksi('simpanToken', function (b) { var v = $('#k-token').value.trim(); if (!v) return UI.toast('Tempel token terlebih dahulu.', 'warn'); UI.muatTombol(b, T('rahasia.simpan', { kunci: 'FONNTE_TOKEN', nilai: v })).then(function () { $('#k-token').value = ''; ctx.segarkan(); }, UI.galat); });
    ctx.aksi('device', function (b) { UI.muatTombol(b, T('wa.device', {}, { tanpaPesan: true })).then(function (r) { $('#k-dev').innerHTML = r.device_status === 'connect' ? '<span class="bdg ok">Terhubung</span> ' + esc(r.device || '') + ' · ' + esc(r.package || '') + ' · kuota ' + esc(r.quota || '') : '<span class="bdg bad">' + esc(r.device_status || r.reason || 'Tidak terhubung') + '</span>'; }, UI.galat); });
    ctx.aksi('tesWa', function () { UI.tanya('Kirim tes WhatsApp', 'Nomor tujuan (08…)', { wajib: true, ya: 'Kirim' }).then(function (n) { if (n) T('wa.test', { nomor: n }).catch(UI.galat); }); });
    ctx.aksi('tesEmail', function () { UI.tanya('Kirim tes email', 'Alamat email tujuan', { wajib: true, ya: 'Kirim' }).then(function (e) { if (e) T('email.test', { email: e }).catch(UI.galat); }); });
  }
  H.blastKe = function (rows) { penerimaPra = rows; H.HST().notifwa = Object.assign(H.HST().notifwa || {}, { tab: 'blast' }); location.hash = '#/notifwa'; };

  /* ================= CRM Kontak ================= */
  H.Router.daftar('crm', {
    judul: 'CRM Kontak', kerangka: 'tabel', roles: ['SA', 'HR'],
    muat: function () { return [['crm.stats', {}], ['crm.list', { halaman: 1, per: 50 }]]; },
    render: function (ctx) {
      var st = ctx.st, f = st.f || {}, p = Object.assign({ halaman: st.hal || 1, per: 50 }, f);
      return Promise.all([Q('crm.stats', {}), Q('crm.list', p)]).then(function (h) {
        if (ctx.basi()) return;
        var s = h[0], d = h[1], pilih = st.pilih = st.pilih || {}, n = Object.keys(pilih).filter(function (k) { return pilih[k]; }).length;
        var kpi = [['Total Kontak', s.total, 'contacts', '', {}], ['WA Terverifikasi', s.terdaftarWA, 'smartphone', 'ok', { statusWA: 'Terdaftar' }], ['Email Valid', s.emailValid, 'mail', 'info', { emailValid: 'YA' }], ['Belum Dicek WA', s.belumCek, 'help', 'warn', { statusWA: 'Belum' }], ['Opt-out', s.optOut, 'ban', 'bad', { optOut: 'YA' }], ['Duplikat', s.duplikat, 'copy', 'ungu', { duplikat: '1' }]];
        ctx.el.innerHTML = B.ph('CRM Kontak', 'Satu daftar Nama · Email · WhatsApp dari karyawan & pelamar. Sinkron terakhir ' + (s.sinkronTerakhir ? F.relatif(new Date(Number(s.sinkronTerakhir) + 7 * 3600e3).toISOString().replace('T', ' ').slice(0, 19)) : 'belum pernah') + '.',
          '<button class="btn garis" data-aksi="impor">' + ikon('upload', 's') + ' Import CSV</button><button class="btn garis" data-aksi="ekspor">' + ikon('download', 's') + ' Ekspor</button><button class="btn" data-aksi="sync">' + ikon('refresh', 's') + ' Sinkron Sekarang</button>') +
          '<div class="grid mb" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">' + kpi.map(function (x) { return '<button class="kartu kpi" style="min-height:0;text-align:left;cursor:pointer;border:2px solid ' + (JSON.stringify(x[4]) === JSON.stringify(f) ? 'var(--teal)' : 'transparent') + '" data-kpi=\'' + JSON.stringify(x[4]) + '\'><div><h4>' + x[0] + '</h4><div class="angka" style="font-size:26px">' + F.angka(x[1]) + '</div></div><span class="kpi-ikon ' + x[3] + '" style="width:40px;height:40px">' + ikon(x[2], 's') + '</span></button>'; }).join('') + '</div>' +
          '<div class="baris mb">' + Object.keys(s.segmen || {}).map(function (k) { return '<button class="chip ' + (f.segmen === k ? 'aktif' : '') + '" data-segmen="' + esc(k) + '">' + esc(k) + ' <b>' + s.segmen[k] + '</b></button>'; }).join('') + '</div>' +
          '<div class="kartu mb pad-s"><div class="filter"><div class="cari-in">' + ikon('search', 's') + '<input type="search" data-cari placeholder="Cari nama, email, nomor…" value="' + esc(f.cari || '') + '"></div>' + B.select('statusWA', [{ v: 'Terdaftar', l: 'WA terdaftar' }, { v: 'Tidak Terdaftar', l: 'Bukan WA' }, { v: 'Belum', l: 'Belum dicek' }], f.statusWA, 'Status WA') +
          B.select('tag', d.tag || [], f.tag, 'Semua tag') + '</div></div>' +
          (n ? '<div class="pita info mb baris">' + n + ' kontak dipilih <button class="btn sm garis" data-bulk="deteksiWA">' + ikon('smartphone', 's') + ' Deteksi WA</button><button class="btn sm garis" data-bulk="tag">' + ikon('tag', 's') + ' Beri Tag</button><button class="btn sm garis" data-bulk="blast">' + ikon('send', 's') + ' Blast ke Terpilih</button><button class="btn sm bahaya-garis" data-bulk="optout">' + ikon('ban', 's') + ' Opt-out</button><button class="btn sm garis" data-bulk="optin">Opt-in</button><button class="tautan ml-auto" data-bulk="batal">Batal pilih</button></div>' : '') +
          '<div class="kartu pad-0"><div class="tbl-wrap"><table class="tbl kartu-hp"><thead><tr><th><input type="checkbox" data-semua></th><th>Kontak</th><th>Email</th><th>WhatsApp</th><th>Tag</th><th>Terakhir dihubungi</th><th class="n">Pesan</th><th></th></tr></thead><tbody>' +
          (d.rows.length ? d.rows.map(function (k) {
            var masalah = !k.no_wa || k.email_valid === 'TIDAK' || k.duplikat;
            return '<tr class="' + (masalah ? 'sorot' : '') + '"><td data-l=""><input type="checkbox" data-id="' + k.id + '"' + (pilih[k.id] ? ' checked' : '') + '></td><td class="utama" data-l="Kontak"><div class="orang">' + H.avatar(k.nama, '', 's') + '<div><b>' + esc(k.nama) + '</b><small>' + UI.bdg(k.segmen, 'teal') + ' ' + esc((k.info || {}).departemen || (k.info || {}).posisi || '') + (k.opt_out === 'YA' ? ' ' + UI.bdg('opt-out', 'bad') : '') + (k.duplikat ? ' ' + UI.bdg('duplikat', 'ungu') : '') + '</small></div></div></td>' +
              '<td data-l="Email">' + esc(k.email || '–') + (k.email ? (k.email_valid === 'YA' ? ' <span style="color:var(--ok)">✓</span>' : ' <span style="color:var(--warn)">⚠</span>') : '') + '</td><td data-l="WhatsApp"><span class="kode">' + esc(k.no_wa || '–') + '</span> ' + (k.no_wa ? waBdg(k.status_wa) + ' <a href="https://wa.me/' + esc(String(k.no_wa).replace(/^0/, '62')) + '" target="_blank" rel="noopener" class="tautan kecil">wa.me</a>' : '') + '</td>' +
              '<td data-l="Tag">' + String(k.tag || '').split(',').filter(Boolean).map(function (t) { return '<span class="bdg">' + esc(t) + '</span>'; }).join(' ') + '</td><td data-l="Dihubungi">' + (k.terakhir_dihubungi ? F.relatif(k.terakhir_dihubungi) : '–') + '</td><td class="n" data-l="Pesan">' + (k.jumlah_pesan || 0) + '</td><td class="aksi" data-l=""><button class="btn sm garis" data-detail="' + k.id + '">Detail</button></td></tr>';
          }).join('') : '<tr><td colspan="8">' + UI.kosongHtml('contacts', 'Tidak ada kontak', 'Klik "Sinkron Sekarang" untuk menarik kontak dari data karyawan & pelamar.') + '</td></tr>') + '</tbody></table></div>' +
          '<div class="tbl-kaki"><span>' + F.angka(d.total) + ' kontak · halaman ' + d.halaman + ' dari ' + Math.max(1, Math.ceil(d.total / d.per)) + '</span><div class="hal"><button data-hal="' + (d.halaman - 1) + '" ' + (d.halaman <= 1 ? 'disabled' : '') + '>‹</button><button data-hal="' + (d.halaman + 1) + '" ' + (d.halaman * d.per >= d.total ? 'disabled' : '') + '>›</button></div></div></div>';
        var segar = function () { H.Router.tampilkan({ diam: true }); };
        ctx.on('click', '[data-kpi]', function (e, b) { st.f = JSON.parse(b.dataset.kpi); st.hal = 1; segar(); });
        ctx.on('click', '[data-segmen]', function (e, b) { st.f = Object.assign({}, f, { segmen: f.segmen === b.dataset.segmen ? '' : b.dataset.segmen }); st.hal = 1; segar(); });
        ctx.on('change', '[data-filter]', function () { st.f = Object.assign({}, f, B.ambilFilter(ctx.el)); st.hal = 1; segar(); });
        ctx.on('input', '[data-cari]', H.debounce(function (e) { st.f = Object.assign({}, f, { cari: e.target.value }); st.hal = 1; segar(); }, 350));
        ctx.on('click', '[data-hal]', function (e, b) { if (!b.disabled) { st.hal = Number(b.dataset.hal); segar(); } });
        ctx.on('change', 'input[data-id]', function (e, c) { pilih[c.dataset.id] = c.checked; segar(); });
        ctx.on('change', '[data-semua]', function (e, c) { d.rows.forEach(function (k) { pilih[k.id] = c.checked; }); segar(); });
        ctx.on('click', '[data-detail]', function (e, b) { detailKontak(b.dataset.detail, ctx); });
        ctx.on('click', '[data-bulk]', function (e, b) {
          var ids = Object.keys(pilih).filter(function (k) { return pilih[k]; }), aksi = b.dataset.bulk;
          if (aksi === 'batal') { st.pilih = {}; return segar(); }
          if (aksi === 'blast') { var rows = d.rows.filter(function (k) { return pilih[k.id] && k.no_wa; }).map(function (k) { return { id: k.id, nama: k.nama, hp: k.no_wa, statusWA: k.status_wa, valid: true, ganda: false, optOut: k.opt_out === 'YA', departemen: (k.info || {}).departemen || '', jabatan: (k.info || {}).jabatan || '' }; }); st.pilih = {}; return H.blastKe(rows); }
          var jalan = function (nilai) { UI.muatTombol(b, T('crm.bulk', { ids: ids, aksi: aksi, nilai: nilai })).then(function () { st.pilih = {}; ctx.segarkan(); }, UI.galat); };
          if (aksi === 'tag') UI.tanya('Beri tag', 'Nama tag', { wajib: true, ya: 'Terapkan' }).then(function (t) { if (t) jalan(t); }); else jalan('');
        });
        ctx.aksi('sync', function (b) { UI.muatTombol(b, T('crm.sync', {})).then(function () { ctx.segarkan(); }, UI.galat); });
        ctx.aksi('ekspor', function (b) { UI.muatTombol(b, Q('crm.export', f, { paksa: true })).then(function (rows) { rows = rows.rows || rows; B.ekspor('CRM-Kontak', 'CRM Kontak', Object.keys(rows[0] || { Nama: '' }).map(function (k) { return [k, k]; }), rows); }, UI.galat); });
        ctx.aksi('impor', function () {
          var data = null;
          var m = UI.modal({ judul: 'Import Kontak (CSV/Excel)', sub: 'Kolom: nama, email, wa, segmen, tag. Nomor sama dilewati.', isi: '<button class="btn sm garis mb" id="ci-tpl">' + ikon('download', 's') + ' Template</button><label class="unggah">' + ikon('sheet') + '<span><b>Pilih berkas</b></span><input type="file" id="ci-f" accept=".csv,.xlsx" hidden></label><div id="ci-info" class="mt-s"></div>',
            tombol: [{ label: 'Batal', kelas: 'garis' }, { label: 'Import', aksi: function () { if (!data) { UI.toast('Pilih berkas.', 'warn'); return false; } return T('crm.import', { rows: data }).then(function () { ctx.segarkan(); }); } }] });
          $('#ci-tpl', m.el).onclick = function () { w.XLSX.tulis([{ nama: 'Kontak', kolom: [['nama', 'nama'], ['email', 'email'], ['wa', 'wa'], ['segmen', 'segmen'], ['tag', 'tag']], rows: [{ nama: 'Contoh', email: 'contoh@mail.com', wa: '081234567890', segmen: 'Mitra', tag: 'seminar' }] }], 'Template-Kontak.xlsx'); };
          $('#ci-f', m.el).onchange = function () { w.XLSX.baca(this.files[0]).then(function (r) { data = r.map(function (x) { var o = {}; Object.keys(x).forEach(function (k) { o[k.toLowerCase().trim()] = x[k]; }); return { nama: o.nama, email: o.email, wa: o.wa || o.whatsapp || o.hp || o['no hp'], segmen: o.segmen, tag: o.tag }; }); $('#ci-info', m.el).innerHTML = '<div class="pita info">' + data.length + ' baris siap diimpor.</div>'; }, UI.galat); };
        });
      });
    }
  });
  function detailKontak(id, ctx) {
    var l = UI.laci({ judul: 'Detail Kontak', lebar: true, isi: '<div class="skel" style="height:300px"></div>' });
    Q('crm.detail', { id: id }, { paksa: true }).then(function (d) {
      var k = d.kontak, info = k.info || {};
      l.isi('<div class="orang mb">' + H.avatar(k.nama, '', 'l') + '<div><b style="font-size:20px">' + esc(k.nama) + '</b><small>' + UI.bdg(k.segmen, 'teal') + ' · sumber ' + esc(k.sumber) + (k.ref_id && k.sumber === 'karyawan' ? ' · <a href="#/karyawan/' + esc(k.ref_id) + '">buka data asli</a>' : '') + '</small></div></div>' +
        '<div class="baris mb">' + (k.no_wa ? '<a class="btn sm" href="https://wa.me/' + esc(String(k.no_wa).replace(/^0/, '62')) + '" target="_blank" rel="noopener">' + ikon('chat', 's') + ' WhatsApp</a>' : '') + (k.email ? '<a class="btn sm garis" href="mailto:' + esc(k.email) + '">' + ikon('mail', 's') + ' Email</a>' : '') + '<button class="btn sm garis" data-salin="' + esc(k.no_wa || '') + '">' + ikon('copy', 's') + ' Salin nomor</button></div>' +
        '<form id="ck"><div class="fg"><div class="f"><label>Nama</label><input name="nama" value="' + esc(k.nama) + '"></div><div class="f"><label>WhatsApp</label><input name="no_wa" value="' + esc(k.no_wa || '') + '"></div><div class="f penuh"><label>Email</label><input name="email" value="' + esc(k.email || '') + '"></div>' +
        '<div class="f penuh"><label>Tag (pisahkan koma)</label><input name="tag" value="' + esc(k.tag || '') + '"></div><div class="f penuh"><label>Catatan</label><textarea name="catatan" rows="2">' + esc(k.catatan || '') + '</textarea></div><div class="f penuh"><label class="cek"><input type="checkbox" name="opt_out" data-tipe="cek"' + (k.opt_out === 'YA' ? ' checked' : '') + '> Opt-out (tidak menerima blast)</label></div></div></form>' +
        '<div class="dl mt">' + Object.keys(info).map(function (x) { return '<div class="k">' + esc(x) + '</div><div class="v">' + esc(info[x]) + '</div>'; }).join('') + '</div>' +
        '<h4 class="mt mb-s">Riwayat Interaksi</h4><div class="baris mb-s"><select id="ci-kanal" style="width:auto">' + UI.opsiHtml(['Telepon', 'WA Manual', 'Kunjungan', 'Catatan'], 'Catatan', false) + '</select><input id="ci-ring" placeholder="Ringkasan…" style="flex:1"><button class="btn sm" id="ci-catat">Catat</button></div>' +
        '<div class="linimasa">' + (d.timeline.length ? d.timeline.map(function (t) { return '<div><b class="kecil">' + esc(t.kanal) + '</b> ' + UI.bdg(t.jenis === 'manual' ? 'manual' : t.status || 'otomatis') + '<small>' + F.tglJam(t.waktu) + (t.oleh ? ' · ' + esc(t.oleh) : '') + '</small><p class="kecil" style="margin:2px 0 0">' + esc(t.ringkasan) + '</p></div>'; }).join('') : '<div><small>Belum ada interaksi</small></div>') + '</div>');
      l.kaki('<button class="btn ml-auto" id="ck-simpan">Simpan</button>');
      l.el.querySelector('#ck-simpan').onclick = function () { var v = UI.ambilForm(l.el.querySelector('#ck')); v.id = k.id; v.opt_out = v.opt_out ? 'YA' : 'TIDAK'; UI.muatTombol(this, T('crm.save', v)).then(function () { l.tutup(); ctx.segarkan(); }, UI.galat); };
      l.el.querySelector('#ci-catat').onclick = function () { var r = l.el.querySelector('#ci-ring').value.trim(); if (!r) return; UI.muatTombol(this, T('crm.interaksi', { id_kontak: k.id, kanal: l.el.querySelector('#ci-kanal').value, arah: 'Keluar', ringkasan: r })).then(function () { l.tutup(); detailKontak(id, ctx); }, UI.galat); };
    }).catch(function (e) { l.isi('<div class="pita bad">' + esc(e.message) + '</div>'); });
  }
})(window);
