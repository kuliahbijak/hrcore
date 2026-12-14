/* HR-Core · Pengaturan: umum, struktur, akun & peran, keamanan (SA), pembayaran, templat slip, audit log, migrasi (SA), sistem (SA) */
(function (w) {
  'use strict';
  var H = w.HR, B = H.B, esc = H.esc, F = H.F, Q = H.Q, T = H.T, $ = H.$, $$ = H.$$;
  var GRUP = [
    ['Perusahaan', ['NAMA_PERUSAHAAN', 'ALAMAT_PERUSAHAAN', 'LOGO_URL', 'ZONA_OFFSET', 'ZONA_LABEL', 'NIP_FORMAT', 'APP_URL']],
    ['Absensi', ['HARI_KERJA', 'ABSEN_GPS_WAJIB', 'ABSEN_SELFIE', 'ABSEN_TUTUP_JAM']],
    ['Cuti & Lembur', ['CUTI_JATAH_DEFAULT', 'CUTI_CARRY_OVER_MAKS', 'CUTI_MIN_MASA_KERJA_BULAN', 'LEMBUR_MAKS_JAM_HARI', 'LEMBUR_MAKS_JAM_MINGGU', 'ESKALASI_JAM']],
    ['Pengingat & Payroll', ['PENGINGAT_KONTRAK_HARI', 'SERTIFIKAT_PENGINGAT_HARI', 'PAYROLL_BATCH', 'PAYROLL_ANOMALI_PERSEN']],
    ['Rekrutmen & Login', ['PORTAL_KARIER_AKTIF', 'PORTAL_MAKS_LAMARAN_HARI', 'PELAMAR_RETENSI_BULAN', 'LOGIN_EMAIL_AKTIF', 'SESI_JAM']],
    ['Sistem', ['BACKUP_AKTIF', 'KEEP_WARM', 'CRM_SYNC_MENIT']]
  ];
  var YA_TIDAK = /^(ABSEN_GPS_WAJIB|ABSEN_SELFIE|PORTAL_KARIER_AKTIF|LOGIN_EMAIL_AKTIF|BACKUP_AKTIF)$/;

  H.Router.daftar('pengaturan', {
    judul: 'Pengaturan', kerangka: 'kartu', roles: ['SA', 'HR'],
    muat: function () { return [['pengaturan.list', {}]]; },
    render: function (ctx) {
      var sa = B.peran() === 'SA', items = [['umum', 'Umum', 'sliders'], ['struktur', 'Struktur Organisasi', 'network'], ['akun', 'Akun & Peran', 'users'], ['bayar', 'Pembayaran', 'card'], ['slip', 'Templat Slip', 'receipt'], ['audit', 'Audit Log', 'history']];
      if (sa) items.splice(3, 0, ['keamanan', 'Keamanan', 'shield']), items.push(['migrasi', 'Migrasi Data', 'database'], ['sistem', 'Sistem', 'activity']);
      var tab = B.tab(ctx, 'umum', items);
      ctx.el.innerHTML = B.ph('Pengaturan', 'Konfigurasi perusahaan, struktur organisasi, akun, integrasi, dan keamanan.') + UI.tabsHtml(items, tab) + '<div id="pg-isi"></div>';
      var isi = $('#pg-isi', ctx.el);
      return ({ umum: umum, struktur: struktur, akun: akun, keamanan: keamanan, bayar: bayar, slip: slip, audit: audit, migrasi: migrasi, sistem: sistem })[tab](ctx, isi);
    }
  });

  function umum(ctx, isi) {
    return Q('pengaturan.list', {}).then(function (rows) {
      if (ctx.basi()) return;
      var peta = {}; rows.forEach(function (r) { peta[r.kunci] = r; });
      isi.innerHTML = '<form id="pg-f"><div class="grid g2">' + GRUP.map(function (g) {
        return B.kartu(g[0], g[1].filter(function (k) { return peta[k]; }).map(function (k) {
          var r = peta[k], v = r.nilai;
          var inp = YA_TIDAK.test(k) ? '<span class="saklar"><input type="checkbox" name="' + k + '" data-yt' + (v === 'YA' ? ' checked' : '') + '><span></span></span>' :
            k === 'ZONA_OFFSET' ? '<select name="' + k + '">' + UI.opsiHtml([{ v: '7', l: 'WIB (UTC+7)' }, { v: '8', l: 'WITA (UTC+8)' }, { v: '9', l: 'WIT (UTC+9)' }], v, false) + '</select>' :
            k === 'KEEP_WARM' ? '<select name="' + k + '">' + UI.opsiHtml(['on', 'off'], v, false) + '</select>' :
            '<input name="' + k + '" value="' + esc(v) + '"' + (/^\d+$/.test(r.bawaan) ? ' inputmode="numeric"' : '') + '>';
          return '<div class="f mb-s" data-f="' + k + '"><label class="' + (YA_TIDAK.test(k) ? 'cek" style="justify-content:space-between;width:100%' : '') + '"><span>' + esc(r.keterangan) + '</span>' + (YA_TIDAK.test(k) ? inp + '</label>' : '</label>' + inp) + (k === 'LOGO_URL' ? '<button type="button" class="tautan kecil" data-aksi="unggahLogo">Unggah logo…</button>' : '') + '<span class="galat" hidden></span></div>';
        }).join(''));
      }).join('') + '</div><div class="baris mt" style="position:sticky;bottom:12px"><button class="btn ml-auto" data-aksi="simpan" style="box-shadow:var(--sh-2)">' + ikon('check', 's') + ' Simpan Pengaturan</button></div></form>';
      ctx.aksi('simpan', function (b) {
        var nilai = {};
        $$('#pg-f [name]', isi).forEach(function (e) { var v = e.dataset.yt !== undefined ? (e.checked ? 'YA' : 'TIDAK') : e.value; if (String(v) !== String((peta[e.name] || {}).nilai)) nilai[e.name] = v; });
        if (!Object.keys(nilai).length) return UI.toast('Tidak ada perubahan.', 'ok');
        UI.muatTombol(b, T('pengaturan.simpan', { nilai: nilai })).then(function () { return H.Sesi.muatBoot(); }).then(function () { H.Shell.gambarMenu(); ctx.segarkan(); }, function (e) { if (e.fields) UI.galatForm(isi, e.fields); UI.galat(e); });
      });
      ctx.aksi('unggahLogo', function () {
        var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png,image/jpeg,image/webp,image/svg+xml';
        inp.onchange = function () { var f = inp.files[0]; if (!f) return; (/svg/.test(f.type) ? H.bacaBerkas(f, 1) : H.kompresGambar(f, 400, .9)).then(function (b) { return T('berkas.unggah', { tujuan: 'logo', nama: b.nama, mime: b.mime, base64: b.base64 }, { tanpaPesan: true }); }).then(function (r) { $('[name=LOGO_URL]', isi).value = r.url; UI.toast('Logo terunggah — klik Simpan.', 'ok'); }, UI.galat); };
        inp.click();
      });
    });
  }

  function struktur(ctx, isi) {
    return Q('struktur.list', {}).then(function (rows) {
      if (ctx.basi()) return;
      var jenis = [['divisi', 'Divisi'], ['departemen', 'Departemen'], ['jabatan', 'Jabatan'], ['level', 'Level']];
      isi.innerHTML = '<div class="grid g2">' + jenis.map(function (j) {
        var list = rows.filter(function (r) { return r.jenis === j[0]; }).sort(function (a, b) { return (a.urutan || 0) - (b.urutan || 0) || String(a.nama).localeCompare(b.nama); });
        return B.kartu(j[1], '<div class="daftar-orang">' + list.map(function (r) { return '<div class="it' + (r.aktif === 'TIDAK' ? ' redup' : '') + '"><div class="orang"><div><b>' + esc(r.nama) + '</b>' + (r.induk ? '<small>' + esc(r.induk) + '</small>' : '') + '</div></div><span class="kanan baris" style="flex-direction:row"><button class="ikon-btn" data-aksi="ubah" data-id="' + r.id + '">' + ikon('pencil', 's') + '</button><button class="ikon-btn" data-aksi="hapus" data-id="' + r.id + '">' + ikon('trash', 's') + '</button></span></div>'; }).join('') + '</div>',
          { sub: list.length + ' item', kanan: '<button class="btn sm garis" data-aksi="ubah" data-jenis="' + j[0] + '">' + ikon('plus', 's') + '</button>' });
      }).join('') + '</div>';
      ctx.aksi('ubah', function (b) {
        var r = rows.filter(function (x) { return x.id === b.dataset.id; })[0] || { jenis: b.dataset.jenis, aktif: 'YA' };
        var induk = r.jenis === 'departemen' ? rows.filter(function (x) { return x.jenis === 'divisi'; }).map(function (x) { return x.nama; }) : r.jenis === 'jabatan' ? rows.filter(function (x) { return x.jenis === 'departemen'; }).map(function (x) { return x.nama; }) : [];
        UI.formModal({ judul: (r.id ? 'Ubah ' : 'Tambah ') + r.jenis, ukuran: 'sempit', def: { field: [{ k: 'nama', l: 'Nama', wajib: true, penuh: true }].concat(induk.length ? [{ k: 'induk', l: r.jenis === 'departemen' ? 'Divisi' : 'Departemen', t: 'select', opsi: induk }] : []).concat([{ k: 'urutan', l: 'Urutan', t: 'number' }, { k: 'aktif', l: 'Aktif', t: 'saklar' }]) },
          nilai: r, olah: function (v) { v.jenis = r.jenis; v.id = r.id; v.aktif = v.aktif ? 'YA' : 'TIDAK'; return v; }, kirim: function (v) { return T('struktur.simpan', v); }, selesai: function () { H.Sesi.muatBoot().then(function () { ctx.segarkan(); }); } });
      });
      ctx.aksi('hapus', function (b) { UI.konfirmasi('Hapus item struktur?', 'Item yang masih dipakai karyawan sebaiknya dinonaktifkan saja.', { bahaya: true, ya: 'Hapus' }).then(function (y) { if (y) T('struktur.hapus', { id: b.dataset.id }).then(function () { return H.Sesi.muatBoot(); }).then(function () { ctx.segarkan(); }, UI.galat); }); });
    });
  }

  function akun(ctx, isi) {
    return Promise.all([Q('akun.list', {}), UI.pilihanKaryawan()]).then(function (h) {
      if (ctx.basi()) return;
      var rows = h[0], pil = h[1], sa = B.peran() === 'SA';
      isi.innerHTML = '<div class="kartu mb pad-s"><div class="baris">' + B.cari('Cari nama/email…') + B.select('peran', [{ v: 'SA', l: 'Superadmin' }, { v: 'HR', l: 'HR Admin' }, { v: 'MGR', l: 'Manager' }, { v: 'KRY', l: 'Karyawan' }], '', 'Semua peran') + '<button class="btn ml-auto" data-aksi="baru">' + ikon('user-plus', 's') + ' Akun Baru</button></div></div><div class="kartu pad-0" id="ak-tbl"></div>' +
        '<div class="pita info mt kecil">' + ikon('info', 's') + ' Akun karyawan dibuat otomatis saat karyawan ditambahkan. Peran Superadmin hanya dapat diberikan oleh Superadmin.</div>';
      var tbl = UI.tabel($('#ak-tbl', isi), { per: 15, satuan: 'akun', cariDi: ['nama', 'email'], urut: 'nama', kolom: [
        { k: 'nama', l: 'Pengguna', r: function (a) { return '<div class="orang">' + H.avatar(a.nama, '', 's') + '<div><b>' + esc(a.nama) + '</b><small>' + esc(a.email) + '</small></div></div>'; } },
        { k: 'peran', l: 'Peran', r: function (a) { return UI.bdg({ SA: 'Superadmin', HR: 'HR Admin', MGR: 'Manager', KRY: 'Karyawan' }[a.peran], { SA: 'bad', HR: 'ungu', MGR: 'info', KRY: '' }[a.peran]); } },
        { k: 'status_aktif', l: 'Status', r: function (a) { return UI.bdg(a.status_aktif) + (a.wajibGanti ? ' ' + UI.bdg('Wajib ganti sandi', 'warn') : ''); } },
        { k: 'terakhir_login', l: 'Login terakhir', r: function (a) { return a.terakhir_login ? F.relatif(a.terakhir_login) : '<span class="muted">Belum pernah</span>'; } },
        { l: '', aksi: true, urut: false, r: function (a) { return '<button class="ikon-btn" data-aksi="ubah" data-id="' + a.id + '" title="Ubah">' + ikon('pencil', 's') + '</button><button class="ikon-btn" data-aksi="reset" data-id="' + a.id + '" title="Reset sandi">' + ikon('key', 's') + '</button>'; } }] });
      function saring() { var f = B.ambilFilter(isi); tbl.set(rows.filter(function (a) { return !f.peran || a.peran === f.peran; })); }
      saring();
      ctx.on('change', '[data-filter]', saring);
      ctx.on('input', '[data-cari]', H.debounce(function (e) { tbl.cari(e.target.value); }, 200));
      var opsiPeran = [{ v: 'KRY', l: 'Karyawan' }, { v: 'MGR', l: 'Manager' }, { v: 'HR', l: 'HR Admin' }].concat(sa ? [{ v: 'SA', l: 'Superadmin' }] : []);
      function form(a) {
        a = a || { peran: 'KRY', status_aktif: 'Aktif' };
        UI.formModal({ judul: a.id ? 'Ubah Akun' : 'Akun Baru', ukuran: 'sempit', def: { field: (a.id ? [] : [{ k: 'id_karyawan', l: 'Hubungkan ke karyawan', t: 'select', opsi: B.opsiKaryawan(pil), kosong: '— Tanpa data karyawan —' }, { k: 'nama', l: 'Nama (bila tanpa karyawan)' }, { k: 'email', l: 'Email login', t: 'email', wajib: true }])
          .concat([{ k: 'peran', l: 'Peran', t: 'select', opsi: opsiPeran, wajib: true }, { k: 'status_aktif', l: 'Status', t: 'select', opsi: ['Aktif', 'Nonaktif'] }]) },
          nilai: a, olah: function (v) { v.id = a.id; return v; }, kirim: function (v) { return T('akun.simpan', v); },
          selesai: function (r) { if (r && r.sandiAwal) UI.modal({ judul: 'Akun dibuat', ukuran: 'sempit', isi: '<p>Kata sandi awal:</p><code class="kode" style="font-size:16px">' + esc(r.sandiAwal) + '</code><p class="muted kecil">Sampaikan secara pribadi. Wajib diganti saat masuk pertama.</p>', tombol: [{ label: 'Selesai' }] }); ctx.segarkan(); } });
      }
      ctx.aksi('baru', function () { form(); });
      ctx.aksi('ubah', function (b) { form(rows.filter(function (a) { return a.id === b.dataset.id; })[0]); });
      ctx.aksi('reset', function (b) {
        var a = rows.filter(function (x) { return x.id === b.dataset.id; })[0];
        UI.konfirmasi('Reset kata sandi ' + esc(a.nama) + '?', 'Sandi baru dibuat acak, semua sesi akun ini diakhiri, dan dikirim via email/WA bila notifikasi aktif.', { ya: 'Reset' }).then(function (y) {
          if (y) T('akun.resetSandi', { id: a.id }).then(function (r) { UI.modal({ judul: 'Sandi baru', ukuran: 'sempit', isi: '<code class="kode" style="font-size:16px">' + esc(r.sandi) + '</code> <button class="btn sm garis" data-salin="' + esc(r.sandi) + '">Salin</button>', tombol: [{ label: 'Selesai' }] }); ctx.segarkan(); }, UI.galat);
        });
      });
    });
  }

  function keamanan(ctx, isi) {
    return Q('rahasia.status', {}, { paksa: true }).then(function (s) {
      if (ctx.basi()) return;
      var item = [['GOOGLE_CLIENT_ID', 'Google OAuth Client ID', 'Untuk tombol "Masuk dengan Google". Bukan rahasia, tetapi disimpan di server.', 'xxxx.apps.googleusercontent.com'],
        ['FONNTE_TOKEN', 'Token Fonnte (WhatsApp)', 'Dari fonnte.com → Device → Token.', 'Tempel token'],
        ['MIDTRANS_SERVER_KEY', 'Midtrans Server Key', 'Rahasia — untuk membuat transaksi & verifikasi webhook.', 'SB-Mid-server-XXXX / Mid-server-XXXX'],
        ['MIDTRANS_CLIENT_KEY', 'Midtrans Client Key', 'Kunci publik Snap.', 'SB-Mid-client-XXXX']];
      isi.innerHTML = '<div class="pita info mb">' + ikon('shield-check', 's') + ' Semua kunci disimpan di <b>Script Properties</b> Apps Script — tidak pernah di spreadsheet, kode, atau browser. Isian kosong = tidak berubah.</div><div class="grid g2">' +
        item.map(function (x) { var v = s[x[0]] || {}; return B.kartu(x[1], '<p class="muted kecil" style="margin-top:0">' + x[2] + '</p><div class="baris mb-s">' + (v.ada ? UI.bdg('Terpasang', 'ok') + ' <span class="kode">' + esc(v.samar) + '</span>' : UI.bdg('Belum diisi', 'warn')) + '</div><div class="baris"><input type="password" autocomplete="off" data-kunci="' + x[0] + '" placeholder="' + esc(x[3]) + '" style="flex:1"><button class="btn sm" data-aksi="simpan" data-k="' + x[0] + '">Simpan</button>' + (v.ada ? '<button class="btn sm bahaya-garis" data-aksi="hapus" data-k="' + x[0] + '">Hapus</button>' : '') + '</div>'); }).join('') +
        B.kartu('Akses Darurat (Superadmin)', '<p class="muted kecil" style="margin-top:0">Login cadangan bila semua akun lain bermasalah. Halaman: <span class="kode">/#darurat</span>. Ganti kata sandi bawaan dari log setup.</p><div class="fg"><div class="f"><label>Nama pengguna</label><input id="dr-u" value="' + esc(s.EMERGENCY_USER || 'darurat') + '"></div><div class="f"><label>Kata sandi baru</label><input id="dr-p" type="password" autocomplete="new-password" placeholder="min. 12 karakter, huruf + angka"></div></div><button class="btn mt-s" data-aksi="darurat">' + ikon('key', 's') + ' Ganti Kredensial Darurat</button>') + '</div>';
      ctx.aksi('simpan', function (b) { var inp = $('[data-kunci="' + b.dataset.k + '"]', isi), v = inp.value.trim(); if (!v) return UI.toast('Isi nilai baru terlebih dahulu.', 'warn'); UI.muatTombol(b, T('rahasia.simpan', { kunci: b.dataset.k, nilai: v })).then(function () { inp.value = ''; ctx.segarkan(); }, UI.galat); });
      ctx.aksi('hapus', function (b) { UI.konfirmasi('Hapus ' + b.dataset.k + '?', 'Integrasi terkait berhenti bekerja.', { bahaya: true, ya: 'Hapus' }).then(function (y) { if (y) T('rahasia.simpan', { kunci: b.dataset.k, nilai: '__HAPUS__' }).then(function () { ctx.segarkan(); }, UI.galat); }); });
      ctx.aksi('darurat', function (b) { UI.muatTombol(b, T('rahasia.daruratGanti', { username: $('#dr-u', isi).value.trim(), sandi: $('#dr-p', isi).value })).then(function () { $('#dr-p', isi).value = ''; }, UI.galat); });
    });
  }

  function bayar(ctx, isi) {
    return Promise.all([Q('bayar.config', {}), Q('pengaturan.list', {})]).then(function (h) {
      if (ctx.basi()) return;
      var c = h[0], set = {}; h[1].forEach(function (r) { set[r.kunci] = r.nilai; });
      var webhook = H.CFG.GAS_API_URL && !H.DEMO ? H.CFG.GAS_API_URL + '?hook=midtrans' : 'https://script.google.com/macros/s/ID_DEPLOYMENT/exec?hook=midtrans';
      isi.innerHTML = '<div class="grid g2"><div class="kartu"><div class="kartu-h"><div><h3>Midtrans Snap</h3><p>QRIS, Virtual Account bank, GoPay/ShopeePay, kartu. Pendaftaran perorangan cukup KTP.</p></div><span class="bdg ' + (c.aktif ? 'ok' : '') + '">' + (c.aktif ? 'Aktif' : 'Nonaktif') + '</span></div>' +
        '<label class="cek" style="justify-content:space-between;width:100%;font-weight:600">Aktifkan pembayaran online<span class="saklar"><input type="checkbox" id="by-aktif"' + (set.BAYAR_AKTIF === 'YA' ? ' checked' : '') + '><span></span></span></label>' +
        '<div class="fg mt"><div class="f"><label>Mode</label><select id="by-mode">' + UI.opsiHtml([{ v: 'sandbox', l: 'Sandbox (uji coba)' }, { v: 'production', l: 'Production (uang sungguhan)' }], set.MIDTRANS_MODE, false) + '</select></div><div class="f"><label>Masa berlaku tautan (jam)</label><input id="by-jam" type="number" min="1" value="' + esc(set.BAYAR_KEDALUWARSA_JAM) + '"></div></div>' +
        '<div class="baris mt-s">' + (c.serverKeyAda ? UI.bdg('Server Key terpasang', 'ok') + ' <span class="kode">' + esc(c.serverKeySamar) + '</span>' : UI.bdg('Server Key belum diisi', 'warn')) + (B.peran() === 'SA' ? ' <a class="tautan" href="#/pengaturan?tab=keamanan">Atur di Keamanan</a>' : ' <span class="muted kecil">(diisi Superadmin)</span>') + '</div>' +
        '<button class="btn mt" data-aksi="simpan">' + ikon('check', 's') + ' Simpan</button></div>' +
        B.kartu('URL Notifikasi (Webhook)', '<p class="muted kecil" style="margin-top:0">Salin ke Midtrans Dashboard → Settings → Payment → <b>Notification URL</b>.</p><div class="baris"><code class="kode" style="flex:1;overflow-wrap:anywhere;padding:10px">' + esc(webhook) + '</code><button class="btn sm garis" data-aksi="salin">' + ikon('copy', 's') + '</button></div>' +
          '<div class="pita info mt kecil">Status juga dicek ulang ke API Midtrans setiap menit (rekonsiliasi), jadi tagihan tetap lunas walau notifikasi terlewat. Tidak ada uang yang disimpan aplikasi — dana masuk ke rekening Midtrans Anda.</div>') + '</div>' +
        B.kartu('Transaksi Terakhir', c.transaksi.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Order</th><th>Tagihan</th><th>Status</th><th>Metode</th><th class="n">Nominal</th><th>Waktu</th></tr></thead><tbody>' + c.transaksi.map(function (t) { return '<tr><td class="kode">' + esc(t.order_id) + '</td><td>' + esc(t.id_tagihan || '') + '</td><td>' + UI.bdg(t.status, /settle|capture/.test(t.status) ? 'ok' : /pending/.test(t.status) ? 'warn' : 'bad') + '</td><td>' + esc(t.payment_type || '') + ' <span class="muted kecil">' + esc(t.sumber || '') + '</span></td><td class="n">' + F.rp(t.gross_amount) + '</td><td>' + F.tglJam(t.waktu) + '</td></tr>'; }).join('') + '</tbody></table></div>' : UI.kosongHtml('card', 'Belum ada transaksi', ''), { kelas: 'mt' });
      ctx.aksi('salin', function () { UI.salinTeks(webhook); });
      ctx.aksi('simpan', function (b) { UI.muatTombol(b, T('pengaturan.simpan', { nilai: { BAYAR_AKTIF: $('#by-aktif').checked ? 'YA' : 'TIDAK', MIDTRANS_MODE: $('#by-mode').value, BAYAR_KEDALUWARSA_JAM: $('#by-jam').value } })).then(function () { ctx.segarkan(); }, UI.galat); });
    });
  }

  function slip(ctx, isi) {
    return Q('slip.templat', {}).then(function (t) {
      if (ctx.basi()) return;
      isi.innerHTML = '<div class="grid g2"><div class="kartu"><div class="kartu-h"><div><h3>Templat HTML Slip Gaji</h3><p>' + (t.kustom ? 'Memakai templat kustom.' : 'Memakai templat bawaan.') + ' Placeholder: {{nama}} {{nip}} {{jabatan}} {{departemen}} {{periode}} {{pendapatan}} {{potongan}} {{total_pendapatan}} {{total_potongan}} {{gaji_bersih}} {{bank}} {{hari_hadir}} {{hari_kerja}} {{ptkp}} {{perusahaan}} {{alamat}} {{catatan}} {{dicetak}}.</p></div></div>' +
        '<textarea id="sl-t" rows="22" style="font-family:ui-monospace,monospace;font-size:12px">' + esc(t.aktif) + '</textarea><div class="baris mt-s"><button class="btn garis" data-aksi="bawaan">Pulihkan bawaan</button><button class="btn garis" data-aksi="pratinjau">' + ikon('eye', 's') + ' Pratinjau</button><button class="btn ml-auto" data-aksi="simpan">Simpan</button></div></div>' +
        '<div class="kartu"><div class="kartu-h"><h3>Pratinjau</h3></div><iframe id="sl-p" sandbox="allow-same-origin" style="width:100%;height:620px;border:1px solid var(--line);border-radius:12px;background:#fff"></iframe></div></div>';
      var contoh = { nama: 'Andi Wijaya', nip: 'EMP-20230001', periode: 'November 2026', jabatan: 'Senior Software Engineer', departemen: 'Engineering', gaji_bersih: 'Rp16.259.432', perusahaan: B.set('NAMA_PERUSAHAAN', ''), alamat: B.set('ALAMAT_PERUSAHAAN', ''),
        pendapatan: '<tr><td>Gaji Pokok</td><td style="text-align:right">Rp16.000.000</td></tr><tr><td>Tunjangan Tetap</td><td style="text-align:right">Rp1.920.000</td></tr>', potongan: '<tr><td>PPh 21</td><td style="text-align:right">Rp1.514.789</td></tr><tr><td>BPJS Kesehatan</td><td style="text-align:right">Rp120.000</td></tr>',
        total_pendapatan: 'Rp19.120.000', total_potongan: 'Rp2.860.568', bank: 'BCA · 7342912822', hari_hadir: 20, hari_kerja: 21, ptkp: 'TK/1', catatan: '', dicetak: F.tglJam(new Date(Date.now() + 7 * 3600e3).toISOString().replace('T', ' ')) };
      var pra = function () { $('#sl-p', isi).srcdoc = $('#sl-t', isi).value.replace(/\{\{(\w+)\}\}/g, function (m, k) { return contoh[k] != null ? contoh[k] : '<i style="color:#999">' + k + '</i>'; }); };
      pra();
      ctx.aksi('pratinjau', pra);
      ctx.aksi('bawaan', function () { $('#sl-t', isi).value = t.bawaan; pra(); });
      ctx.aksi('simpan', function (b) { var v = $('#sl-t', isi).value; UI.muatTombol(b, T('pengaturan.simpan', { nilai: { TEMPLAT_SLIP: v === t.bawaan ? '' : v } })).then(function () { ctx.segarkan(); }, UI.galat); });
    });
  }

  function audit(ctx, isi) {
    var f = ctx.st.fa || { batas: 300 };
    return Q('audit.list', f).then(function (d) {
      if (ctx.basi()) return;
      isi.innerHTML = '<div class="kartu mb pad-s"><div class="filter">' + B.select('modul', d.modul || [], f.modul, 'Semua modul') + '<input type="date" data-filter="dari" value="' + esc(f.dari || '') + '"><input type="date" data-filter="sampai" value="' + esc(f.sampai || '') + '">' + B.cari('Cari aksi/pengguna…') + '</div></div><div class="kartu pad-0" id="au-tbl"></div>';
      var tbl = UI.tabel($('#au-tbl', isi), { per: 25, satuan: 'catatan', cariDi: ['aksi', 'nama', 'id_objek', 'modul'], kolom: [
        { k: 'waktu', l: 'Waktu', r: function (x) { return F.tglJam(x.waktu); } }, { k: 'nama', l: 'Pengguna' }, { k: 'aksi', l: 'Aksi', r: function (x) { return '<span class="kode">' + esc(x.aksi) + '</span>'; } }, { k: 'modul', l: 'Modul' }, { k: 'id_objek', l: 'Objek', r: function (x) { return '<span class="kecil muted">' + esc(x.id_objek) + '</span>'; } },
        { k: 'nilai_sesudah', l: 'Perubahan', urut: false, r: function (x) { return x.nilai_sebelum || x.nilai_sesudah ? '<button class="tautan kecil" data-aksi="diff" data-id="' + x.id + '">Lihat</button>' : ''; } }] });
      tbl.set(d.rows);
      ctx.on('change', '[data-filter]', function () { ctx.st.fa = Object.assign({ batas: 300 }, B.ambilFilter(isi)); H.Router.tampilkan({ diam: true }); });
      ctx.on('input', '[data-cari]', H.debounce(function (e) { tbl.cari(e.target.value); }, 200));
      ctx.aksi('diff', function (b) { var x = d.rows.filter(function (r) { return r.id === b.dataset.id; })[0]; var fmt = function (s) { try { return JSON.stringify(JSON.parse(s), null, 2); } catch (e) { return s || '–'; } }; UI.modal({ judul: x.aksi, sub: F.tglJam(x.waktu) + ' · ' + esc(x.nama), ukuran: 'lebar', isi: '<div class="grid g2"><div><b>Sebelum</b><pre class="kode" style="white-space:pre-wrap;padding:12px">' + esc(fmt(x.nilai_sebelum)) + '</pre></div><div><b>Sesudah</b><pre class="kode" style="white-space:pre-wrap;padding:12px">' + esc(fmt(x.nilai_sesudah)) + '</pre></div></div>', tombol: [{ label: 'Tutup' }] }); });
    });
  }

  function migrasi(ctx, isi) {
    var st = ctx.st;
    isi.innerHTML = '<div class="grid g2"><div class="kartu"><div class="kartu-h"><div><h3>Impor dari App Lama</h3><p>Spreadsheet sumber hanya <b>dibaca</b>. Kolom dicocokkan berdasarkan nama header. Aman diulang (delta sync).</p></div></div>' +
      '<div class="f"><label>URL/ID spreadsheet sumber (pisahkan koma bila lebih dari satu)</label><textarea id="mg-src" rows="3" placeholder="https://docs.google.com/spreadsheets/d/…">' + esc(st.mgSrc || '') + '</textarea><span class="bantu">Gunakan akun Google yang sama dengan app lama agar ID berkas Drive tetap valid.</span></div>' +
      '<button class="btn garis mt-s" data-aksi="pindai">' + ikon('search', 's') + ' Pindai Sumber</button><div id="mg-tabs" class="mt"></div></div>' +
      B.kartu('Langkah Cutover', '<ol class="kecil" style="padding-left:18px;line-height:1.8"><li>Pindai → centang tab → <b>Uji (dry-run)</b>, periksa jumlah ditambah/diperbarui.</li><li><b>Jalankan Impor</b>. Akun Superadmin lama & periode payroll Final/Terbit tidak ditimpa.</li><li>Cek data karyawan, saldo cuti, akun. Uji login 1 karyawan.</li><li>Tepat sebelum pindah: <b>jalankan impor sekali lagi</b> (delta).</li><li>Umumkan alamat baru (pengumuman + blast WA). Sesi lama tidak ikut — pengguna login ulang.</li></ol>') + '</div><div id="mg-hasil" class="mt"></div>';
    function tampilTabs(r) {
      st.mgTabs = r;
      $('#mg-tabs', isi).innerHTML = '<div class="muted kecil mb-s">Sumber: ' + r.sumber.map(function (s) { return esc(s.nama); }).join(', ') + '</div><div class="daftar-orang">' + r.tabs.map(function (t) { return '<label class="it"><input type="checkbox" value="' + esc(t.tab) + '"' + (/Log|Notif/.test(t.tab) ? '' : ' checked') + '><div class="orang"><div><b>' + esc(t.tab) + '</b><small>' + t.baris + ' baris · ' + esc(t.sumber) + '</small></div></div></label>'; }).join('') + '</div>' +
        '<label class="cek mt-s"><input type="checkbox" id="mg-timpa"> Timpa data yang sudah ada (default: hanya tambah yang baru)</label><div class="baris mt-s"><button class="btn garis" data-aksi="jalan" data-dry="1">Uji (dry-run)</button><button class="btn" data-aksi="jalan">' + ikon('database', 's') + ' Jalankan Impor</button></div>';
    }
    if (st.mgTabs) tampilTabs(st.mgTabs);
    ctx.aksi('pindai', function (b) { st.mgSrc = $('#mg-src', isi).value.trim(); if (!st.mgSrc) return UI.toast('Isi URL/ID spreadsheet sumber.', 'warn'); UI.muatTombol(b, T('migrasi.pindai', { sumber: st.mgSrc }, { tanpaPesan: true })).then(tampilTabs, UI.galat); });
    ctx.aksi('jalan', function (b) {
      var tabs = $$('#mg-tabs input[type=checkbox][value]', isi).filter(function (c) { return c.checked; }).map(function (c) { return c.value; }), dry = !!b.dataset.dry;
      if (!tabs.length) return UI.toast('Pilih minimal satu tab.', 'warn');
      var jalan = function () { UI.muatTombol(b, T('migrasi.jalankan', { sumber: st.mgSrc, tabs: tabs, dryRun: dry, timpa: $('#mg-timpa', isi).checked })).then(function (r) {
        $('#mg-hasil', isi).innerHTML = B.kartu(r.dryRun ? 'Hasil Uji (tidak ada yang ditulis)' : 'Hasil Impor', '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tab</th><th class="n">Di sumber</th><th class="n">Ditambah</th><th class="n">Diperbarui</th><th class="n">Dilewati</th></tr></thead><tbody>' + Object.keys(r.laporan).map(function (t) { var x = r.laporan[t]; return '<tr><td>' + esc(t) + '</td><td class="n">' + x.sumber + '</td><td class="n">' + x.ditambah + '</td><td class="n">' + x.diperbarui + '</td><td class="n">' + x.dilewati + '</td></tr>'; }).join('') + '</tbody></table></div>' +
          (r.peringatan.length ? '<div class="pita warn mt">' + r.peringatan.map(esc).join('<br>') + '</div>' : ''));
        if (!r.dryRun) H.Sesi.muatBoot();
      }, UI.galat); };
      if (dry) jalan(); else UI.konfirmasi('Jalankan impor?', 'Data dari ' + tabs.length + ' tab akan ditulis ke database HR-Core.', { ya: 'Jalankan' }).then(function (y) { if (y) jalan(); });
    });
  }

  function sistem(ctx, isi) {
    return Promise.all([Q('sistem.info', {}, { paksa: true }), Q('job.status', {}, { paksa: true }).catch(function () { return {}; })]).then(function (h) {
      if (ctx.basi()) return;
      var s = h[0], j = h[1] || {};
      isi.innerHTML = '<div class="grid g2">' + B.kartu('Database (8 Spreadsheet)', '<div class="daftar-orang">' + Object.keys(s.database).map(function (k) { return '<div class="it"><span class="kpi-ikon ok" style="width:36px;height:36px">' + ikon('sheet', 's') + '</span><div class="orang"><div><b>' + esc(k) + '</b><small>' + (s.database[k] ? 'Terhubung' : 'Belum dibuat') + '</small></div></div>' + (s.database[k] ? '<a class="btn sm garis kanan" href="' + esc(s.database[k]) + '" target="_blank" rel="noopener">' + ikon('external', 's') + '</a>' : '') + '</div>'; }).join('') + '</div>' + (s.folder ? '<a class="btn garis mt-s" href="' + esc(s.folder) + '" target="_blank" rel="noopener">' + ikon('folder', 's') + ' Buka Folder Drive</a>' : '')) +
        B.kartu('Status', '<div class="dl">' + [['Mode', s.mode], ['Versi frontend', H.VERSI], ['Versi server', H.API.versiServer || '–'], ['Waktu respons terakhir', H.API.lastMs + ' ms'], ['Karyawan', s.jumlah.karyawan], ['Akun', s.jumlah.akun], ['Pengajuan', s.jumlah.pengajuan], ['Pelamar', s.jumlah.pelamar], ['Job antre', s.antrean.job], ['Pemicu terpasang', (j.trigger || []).join(', ') || '–']].map(function (x) { return '<div class="k">' + x[0] + '</div><div class="v">' + esc(x[1]) + '</div>'; }).join('') + '</div>' +
          '<div class="baris mt"><button class="btn garis" data-aksi="segarkan">' + ikon('refresh', 's') + ' Bersihkan Cache Server</button></div><p class="muted kecil">Gunakan setelah mengedit spreadsheet langsung, agar perubahan langsung terlihat.</p>') + '</div>';
      ctx.aksi('segarkan', function (b) { UI.muatTombol(b, T('sistem.segarkan', {})).then(function () { H.Data.hapusSemua(); ctx.segarkan(); }, UI.galat); });
    });
  }
})(window);
