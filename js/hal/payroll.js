/* HR-Core · Penggajian (HR) + Slip Gaji Saya: periode & stepper, proses batch, koreksi, verifikasi→final→terbit, komponen, parameter PPh/BPJS, kasbon, ekspor bank */
(function (w) {
  'use strict';
  var H = w.HR, B = H.B, esc = H.esc, F = H.F, Q = H.Q, T = H.T, $ = H.$;
  var ALUR = [['Draft', 'Draft & Proses'], ['Terverifikasi', 'Verifikasi'], ['Final', 'Final (terkunci)'], ['Terbit', 'Slip Terbit']];

  H.Router.daftar('payroll', {
    judul: 'Penggajian', kerangka: 'kartu', roles: ['SA', 'HR'],
    muat: function () { return [['payroll.periode', {}]]; },
    render: function (ctx) {
      var tab = B.tab(ctx, 'rekap', [['rekap'], ['komponen'], ['parameter'], ['kasbon']]);
      return Q('payroll.periode', ctx.st.idPer ? { id: ctx.st.idPer } : {}).then(function (d) {
        if (ctx.basi()) return;
        var a = d.aktif, lalu = d.lalu;
        ctx.el.innerHTML = B.ph('Penggajian', 'Proses gaji bulanan dengan PPh 21 TER, BPJS, lembur, potongan, dan slip PDF otomatis.',
          (d.periode.length ? '<select data-filter="per" style="width:auto">' + UI.opsiHtml(d.periode.map(function (p) { return { v: p.id, l: p.label + ' · ' + p.status }; }), a && a.id, false) + '</select>' : '') +
          '<button class="btn" data-aksi="baru">' + ikon('plus', 's') + ' Periode Baru</button>') +
          UI.tabsHtml([['rekap', 'Rekap Gaji', 'wallet'], ['komponen', 'Komponen Gaji', 'layers'], ['parameter', 'Parameter PPh & BPJS', 'sliders'], ['kasbon', 'Kasbon', 'banknote']], tab) + '<div id="py-isi"></div>';
        var isi = $('#py-isi', ctx.el);
        ctx.on('change', '[data-filter="per"]', function (e, s) { ctx.st.idPer = s.value; H.Router.tampilkan({ diam: true }); });
        ctx.aksi('baru', function () {
          var n = new Date(Date.now() + 7 * 3600e3);
          UI.formModal({ judul: 'Periode Payroll Baru', ukuran: 'sempit', def: { field: [{ k: 'bulan', l: 'Bulan', t: 'select', opsi: F.BULAN.map(function (b, i) { return { v: i + 1, l: b }; }), wajib: true }, { k: 'tahun', l: 'Tahun', t: 'number', wajib: true }] },
            nilai: { bulan: n.getUTCMonth() + 1, tahun: n.getUTCFullYear() }, olah: function (v) { v.bulan = Number(v.bulan); return v; },
            kirim: function (v) { return T('payroll.buatPeriode', v); }, selesai: function (r) { ctx.st.idPer = r.id; ctx.st.tab = 'rekap'; ctx.segarkan(); } });
        });
        if (tab === 'komponen') return komponen(ctx, isi);
        if (tab === 'parameter') return parameter(ctx, isi);
        if (tab === 'kasbon') return kasbon(ctx, isi);
        if (!a) { isi.innerHTML = B.kartu('', UI.kosongHtml('wallet', 'Belum ada periode payroll', 'Klik "Periode Baru" untuk mulai menghitung gaji bulan ini.')); return; }
        rekap(ctx, isi, d, a, lalu);
      });
    }
  });

  function rekap(ctx, isi, d, a, lalu) {
    var idx = ALUR.map(function (x) { return x[0]; }).indexOf(a.status), rows = d.rows, kunci = a.status !== 'Draft';
    var tot = { bruto: 0, pot: 0, bersih: 0, prsh: 0 }; rows.forEach(function (r) { tot.bruto += r.total_pendapatan; tot.pot += r.total_potongan; tot.bersih += r.gaji_bersih; tot.prsh += r.total_pendapatan + r.bpjs_perusahaan; });
    var anom = rows.filter(function (r) { return r.anomali; }), dl = function (x, y) { return y ? B.tren(Math.round((x - y) / y * 1000) / 10, 'vs ' + esc(lalu.label), true) : ''; };
    var h = '<div class="kartu pad-0 mb"><div class="stepper">' + ALUR.map(function (x, i) { return (i ? '<div class="gar ' + (i <= idx ? 'selesai' : '') + '"></div>' : '') + '<div class="lgk ' + (i < idx || a.status === 'Terbit' ? 'selesai' : i === idx ? 'aktif' : '') + '"><span class="bul">' + (i < idx || a.status === 'Terbit' ? ikon('check', 's') : i + 1) + '</span><div><b>' + x[1] + '</b><small>' + (i === 0 ? (a.progres || 0) + '% diproses' : i === idx ? 'Tahap saat ini' : '') + '</small></div></div>'; }).join('') + '</div></div>';
    h += '<div class="grid g4 mb">' + B.kpi('Total Pendapatan (Bruto)', F.rpRingkas(tot.bruto), 'banknote', '', lalu && rows.length ? dl(tot.bruto, lalu.total_bruto) : rows.length + ' karyawan') + B.kpi('Total Potongan', F.rpRingkas(tot.pot), 'receipt', 'bad', 'PPh 21, BPJS, kasbon, absen') +
      B.kpi('Total Gaji Bersih (Transfer)', F.rpRingkas(tot.bersih), 'wallet', 'ok', rows.length + ' dari ' + (a.peserta || rows.length) + ' karyawan') + B.kpi('Biaya Perusahaan', F.rpRingkas(tot.prsh), 'building', 'ungu', 'Termasuk BPJS porsi perusahaan') + '</div>';
    var tombol = '';
    if (a.status === 'Draft') tombol = '<button class="btn garis" data-aksi="proses">' + ikon('refresh', 's') + (rows.length ? ' Proses Ulang' : ' Proses Payroll') + '</button>' + (a.progres >= 100 && rows.length ? '<button class="btn" data-aksi="ke" data-ke="Terverifikasi">' + ikon('check-circle', 's') + ' Tandai Terverifikasi</button>' : '');
    if (a.status === 'Terverifikasi') tombol = '<button class="btn garis" data-aksi="ke" data-ke="Draft">' + ikon('undo', 's') + ' Kembali ke Draft</button><button class="btn" data-aksi="ke" data-ke="Final">' + ikon('lock', 's') + ' Finalisasi & Kunci</button>';
    if (a.status === 'Final') tombol = '<button class="btn" data-aksi="ke" data-ke="Terbit">' + ikon('send', 's') + ' Terbitkan Slip</button>';
    h += '<div class="kartu mb pad-s"><div class="baris">' + B.cari('Cari nama/NIP…') + '<label class="cek"><input type="checkbox" data-anom' + (ctx.st.anom ? ' checked' : '') + '> Hanya anomali (' + anom.length + ')</label><div class="ml-auto baris">' + tombol +
      (rows.length ? '<button class="btn garis" data-aksi="eksporBank">' + ikon('download', 's') + ' File Bank</button><button class="btn garis" data-aksi="eksporRekap">' + ikon('sheet', 's') + ' Rekap</button>' : '') + '</div></div></div>' +
      (anom.length && a.status === 'Draft' ? '<div class="pita warn mb">' + ikon('alert', 's') + ' ' + anom.length + ' baris terdeteksi anomali (kenaikan/penurunan > 25% vs bulan lalu). Periksa sebelum verifikasi.</div>' : '') +
      (a.status === 'Draft' ? '' : '<div class="pita info mb">' + ikon('lock', 's') + ' Periode ' + esc(a.status) + ' — data terkunci' + (a.status === 'Terbit' ? '. Slip PDF dibuat di latar dan dikirim ke email karyawan.' : '.') + '</div>') + '<div class="kartu pad-0" id="py-tbl"></div>';
    isi.innerHTML = h;
    var tbl = UI.tabel($('#py-tbl', isi), { per: 15, satuan: 'karyawan', cariDi: ['nama', 'nip', 'departemen'], urut: 'nama', kosong: 'Belum diproses', kosongSub: 'Klik "Proses Payroll" untuk menghitung gaji semua karyawan aktif.',
      klik: function (r) { lihatSlip(r.id, r.nama); }, kelasBaris: function (r) { return r.anomali ? 'sorot' : ''; },
      kolom: [{ k: 'nama', l: 'Karyawan', r: function (r) { return '<b>' + esc(r.nama) + '</b><div class="muted kecil">' + esc(r.nip) + ' · ' + esc(r.departemen) + '</div>'; } },
        { k: 'hari_hadir', l: 'Hadir', n: true, r: function (r) { return r.hari_hadir + '/' + r.hari_kerja + (r.jam_lembur ? '<div class="muted kecil">+' + r.jam_lembur + ' j lembur</div>' : ''); } },
        { k: 'total_pendapatan', l: 'Pendapatan', n: true, r: function (r) { return F.rp(r.total_pendapatan); } },
        { k: 'pph21', l: 'PPh 21', n: true, r: function (r) { return F.rp(r.pph21) + '<div class="muted kecil">TER ' + esc(r.ter_kategori) + ' ' + r.ter_tarif + '%</div>'; } },
        { k: 'total_potongan', l: 'Potongan', n: true, r: function (r) { return F.rp(r.total_potongan); } },
        { k: 'gaji_bersih', l: 'Gaji Bersih', n: true, r: function (r) { return '<b>' + F.rp(r.gaji_bersih) + '</b>' + (r.anomali ? '<div>' + UI.bdg(r.anomali, 'warn') + '</div>' : ''); } },
        { l: '', aksi: true, urut: false, r: function (r) { return '<button class="ikon-btn" data-aksi="slip" data-id="' + r.id + '" title="Lihat slip">' + ikon('eye', 's') + '</button>' + (a.status === 'Draft' ? '<button class="ikon-btn" data-aksi="koreksi" data-id="' + r.id + '" title="Koreksi">' + ikon('pencil', 's') + '</button>' : ''); } }] });
    function saring() { tbl.set(ctx.st.anom ? anom : rows); }
    saring();
    ctx.on('change', '[data-anom]', function (e, c) { ctx.st.anom = c.checked; saring(); });
    ctx.on('input', '[data-cari]', H.debounce(function (e) { tbl.cari(e.target.value); }, 200));
    var cari = function (id) { return rows.filter(function (x) { return x.id === id; })[0]; };
    ctx.aksi('slip', function (b) { var r = cari(b.dataset.id); lihatSlip(r.id, r.nama); });
    ctx.aksi('proses', function (b) { prosesBatch(a, ctx, b); });
    ctx.aksi('ke', function (b) {
      var ke = b.dataset.ke, pesan = { Terverifikasi: 'Rekap gaji akan ditandai terverifikasi.', Final: 'Periode dikunci, cicilan kasbon dipotong dari saldo, dan data tidak bisa diubah lagi.', Terbit: 'Slip PDF dibuat untuk semua karyawan dan dikirim ke email/aplikasi.', Draft: 'Periode dikembalikan ke Draft untuk koreksi.' }[ke];
      UI.modal({ judul: 'Ubah status ke ' + ke + '?', ukuran: 'sempit', isi: '<p>' + pesan + '</p>' + (ke === 'Terbit' ? '<label class="cek"><input type="checkbox" id="py-email" checked> Kirim slip ke email karyawan</label>' : ''),
        tombol: [{ label: 'Batal', kelas: 'garis' }, { label: 'Ya, ' + ke, aksi: function (m) { var em = m.el.querySelector('#py-email'); return T('payroll.status', { id: a.id, ke: ke, kirimEmail: em ? em.checked : true }).then(function () { ctx.segarkan(); }); } }] });
    });
    ctx.aksi('koreksi', function (b) {
      var r = cari(b.dataset.id);
      UI.formModal({ judul: 'Koreksi Gaji', sub: esc(r.nama) + ' — total dihitung ulang otomatis', ukuran: 'sempit', def: { field: [{ k: 'tunjangan_tidak_tetap', l: 'Tunjangan tidak tetap / bonus', t: 'uang' }, { k: 'potongan_kasbon', l: 'Potongan kasbon', t: 'uang' }, { k: 'pph21', l: 'PPh 21', t: 'uang' }, { k: 'alasan', l: 'Alasan koreksi', t: 'textarea', baris: 2, wajib: true, penuh: true }] },
        nilai: r, kirim: function (v) { v.id = r.id; return T('payroll.koreksi', v); }, selesai: function () { ctx.segarkan(); } });
    });
    ctx.aksi('eksporBank', function () {
      B.ekspor('Transfer-Gaji-' + a.label.replace(' ', '-'), 'Transfer Gaji ' + a.label, [['no', 'No'], ['nama', 'Nama Penerima'], ['bank', 'Bank'], ['no_rekening', 'No Rekening'], ['gaji_bersih', 'Nominal'], ['ket', 'Keterangan']],
        rows.map(function (r, i) { return { no: i + 1, nama: r.nama, bank: r.bank || '', no_rekening: r.no_rekening || '', gaji_bersih: r.gaji_bersih, ket: 'Gaji ' + a.label }; }), ['gaji_bersih']);
    });
    ctx.aksi('eksporRekap', function () {
      B.ekspor('Rekap-Gaji-' + a.label.replace(' ', '-'), 'Rekap Gaji ' + a.label, [['nip', 'NIP'], ['nama', 'Nama'], ['departemen', 'Departemen'], ['hari_kerja', 'Hari Kerja'], ['hari_hadir', 'Hadir'], ['gaji_pokok', 'Gaji Pokok'], ['tunjangan_tetap', 'Tunj. Tetap'], ['tunjangan_tidak_tetap', 'Tunj. Tidak Tetap'], ['uang_makan', 'Uang Makan'], ['uang_transport', 'Transport'], ['upah_lembur', 'Lembur'],
        ['total_pendapatan', 'Total Pendapatan'], ['bpjs_kes_kry', 'BPJS Kes'], ['bpjs_jht_kry', 'JHT'], ['bpjs_jp_kry', 'JP'], ['pph21', 'PPh 21'], ['potongan_kasbon', 'Kasbon'], ['potongan_alpa', 'Pot. Alpa'], ['potongan_terlambat', 'Pot. Terlambat'], ['total_potongan', 'Total Potongan'], ['gaji_bersih', 'Gaji Bersih'], ['bpjs_perusahaan', 'BPJS Perusahaan']], rows,
        ['gaji_pokok', 'tunjangan_tetap', 'tunjangan_tidak_tetap', 'uang_makan', 'uang_transport', 'upah_lembur', 'total_pendapatan', 'bpjs_kes_kry', 'bpjs_jht_kry', 'bpjs_jp_kry', 'pph21', 'potongan_kasbon', 'potongan_alpa', 'potongan_terlambat', 'total_potongan', 'gaji_bersih', 'bpjs_perusahaan']);
    });
  }
  function prosesBatch(a, ctx, btn) {
    var m = UI.modal({ judul: 'Memproses Payroll ' + a.label, wajib: true, ukuran: 'sempit', isi: '<p class="muted">Menghitung gaji, PPh 21 TER, BPJS, lembur & potongan per kelompok karyawan…</p><div class="prog mb-s"><i id="pb-bar" style="width:0%"></i></div><div class="baris jauh kecil"><span id="pb-teks">Memulai…</span><b id="pb-p">0%</b></div>' });
    m.el.querySelector('[data-tutup]').hidden = true;
    function langkah(mulai) {
      return T('payroll.proses', { id: a.id, mulai: mulai }, { diam: true, tanpaPesan: true }).then(function (r) {
        var p = r.total ? Math.round(r.selesai / r.total * 100) : 100;
        $('#pb-bar', m.el).style.width = p + '%'; $('#pb-p', m.el).textContent = p + '%'; $('#pb-teks', m.el).textContent = r.selesai + ' dari ' + r.total + ' karyawan';
        return r.berikut === null || r.berikut === undefined ? r : langkah(r.berikut);
      });
    }
    langkah(0).then(function (r) { m.tutup(); UI.toast('Payroll diproses: ' + r.total + ' karyawan.', 'ok'); ctx.segarkan(); }, function (e) { m.tutup(); UI.galat(e); ctx.segarkan(); });
  }

  function lihatSlip(id, nama) {
    var m = UI.modal({ judul: 'Slip Gaji' + (nama ? ' · ' + nama : ''), ukuran: 'lebar', isi: '<div class="skel" style="height:480px"></div>',
      tombol: [{ label: 'Tutup', kelas: 'garis' }, { label: ikon('printer', 's') + ' Cetak', kelas: 'garis', aksi: function () { if (m.html) H.cetakHtml(m.html, 'Slip Gaji'); return false; } }, { label: ikon('download', 's') + ' Unduh PDF', aksi: function () { return unduhSlip(id).then(function () { return false; }); } }] });
    Q('slip.html', { id: id }).then(function (r) {
      m.html = r.html; var f = document.createElement('iframe'); f.style.cssText = 'width:100%;height:min(70vh,760px);border:1px solid var(--line);border-radius:12px;background:#fff'; f.setAttribute('sandbox', 'allow-same-origin allow-modals');
      var b = m.el.querySelector('.modal-b'); b.innerHTML = ''; b.appendChild(f); f.srcdoc = r.html;
    }).catch(function (e) { m.el.querySelector('.modal-b').innerHTML = '<div class="pita bad">' + esc(e.message) + '</div>'; });
  }
  function unduhSlip(id) {
    return T('slip.pdf', { id: id }, { tanpaPesan: true }).then(function (r) { if (r.base64) H.unduhBase64(r.base64, r.nama, 'application/pdf'); else H.cetakHtml(r.html, r.nama); }).catch(UI.galat);
  }
  H.lihatSlip = lihatSlip;

  function komponen(ctx, isi) {
    return Q('komponen.list', {}).then(function (rows) {
      if (ctx.basi()) return;
      isi.innerHTML = '<div class="kartu mb pad-s"><div class="baris">' + B.cari('Cari karyawan…') + '<span class="muted kecil ml-auto">Gaji pokok & tunjangan per karyawan. Perubahan berlaku pada proses payroll berikutnya.</span></div></div><div class="kartu pad-0" id="km-tbl"></div>';
      var tbl = UI.tabel($('#km-tbl', isi), { per: 15, satuan: 'karyawan', cariDi: ['nama', 'nip', 'departemen', 'jabatan'], urut: 'nama', klik: function (r) { ubah(r); }, kolom: [
        { k: 'nama', l: 'Karyawan', r: function (r) { return '<b>' + esc(r.nama) + '</b><div class="muted kecil">' + esc(r.jabatan) + ' · ' + esc(r.ptkp || '–') + '</div>'; } },
        { k: 'gaji_pokok', l: 'Gaji Pokok', n: true, r: function (r) { return F.rp(r.gaji_pokok); } }, { k: 'tunjangan_tetap', l: 'Tunj. Tetap', n: true, r: function (r) { return F.rp(r.tunjangan_tetap); } },
        { k: 'uang_makan_per_hari', l: 'Makan/hari', n: true, r: function (r) { return F.rp(r.uang_makan_per_hari); } }, { k: 'uang_transport_per_hari', l: 'Transport/hari', n: true, r: function (r) { return F.rp(r.uang_transport_per_hari); } },
        { k: 'ikut_bpjs_kes', l: 'BPJS', r: function (r) { return (r.ikut_bpjs_kes === 'YA' ? UI.bdg('Kes', 'ok') : '') + ' ' + (r.ikut_bpjs_tk === 'YA' ? UI.bdg('TK', 'ok') : ''); } },
        { l: '', aksi: true, urut: false, r: function () { return ikon('pencil', 's'); } }] });
      tbl.set(rows);
      ctx.on('input', '[data-cari]', H.debounce(function (e) { tbl.cari(e.target.value); }, 200));
      function ubah(r) {
        UI.formModal({ judul: 'Komponen Gaji', sub: esc(r.nama) + ' · ' + esc(r.nip), def: { field: [{ k: 'gaji_pokok', l: 'Gaji pokok', t: 'uang', wajib: true }, { k: 'tunjangan_tetap', l: 'Tunjangan tetap', t: 'uang' }, { k: 'tunjangan_tidak_tetap', l: 'Tunjangan tidak tetap (rutin)', t: 'uang' }, { k: 'ptkp', l: 'Status PTKP', t: 'select', opsi: B.master().ptkp },
          { k: 'uang_makan_per_hari', l: 'Uang makan per hari hadir', t: 'uang' }, { k: 'uang_transport_per_hari', l: 'Transport per hari hadir', t: 'uang' }, { k: 'ikut_bpjs_kes', l: 'Ikut BPJS Kesehatan', t: 'saklar' }, { k: 'ikut_bpjs_tk', l: 'Ikut BPJS Ketenagakerjaan', t: 'saklar' }, { k: 'catatan', l: 'Catatan', penuh: true }] },
          nilai: r, olah: function (v) { v.ikut_bpjs_kes = v.ikut_bpjs_kes ? 'YA' : 'TIDAK'; v.ikut_bpjs_tk = v.ikut_bpjs_tk ? 'YA' : 'TIDAK'; v.id_karyawan = r.id_karyawan; return v; },
          kirim: function (v) { return T('komponen.simpan', v); }, selesai: function () { ctx.segarkan(); } });
      }
    });
  }
  function parameter(ctx, isi) {
    return Q('parameter.list', {}).then(function (rows) {
      if (ctx.basi()) return;
      isi.innerHTML = '<div class="pita warn mb">' + ikon('alert', 's') + ' Tarif PPh 21 (TER PP 58/2023), PTKP, dan batas upah BPJS adalah parameter yang dapat berubah oleh regulasi. Verifikasi dengan konsultan pajak/BPJS sebelum dipakai.</div>' +
        B.kartu('Parameter Perhitungan', '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Parameter</th><th>Nilai</th><th>Berlaku</th><th></th></tr></thead><tbody>' + rows.map(function (p) {
          var json = /^\s*[\[{]/.test(p.nilai);
          return '<tr><td><b>' + esc(p.nama_parameter) + '</b><div class="muted kecil"><span class="kode">' + esc(p.id) + '</span> ' + esc(p.catatan || '') + '</div></td><td>' + (json ? '<span class="muted kecil">Tabel (' + String(p.nilai).length + ' karakter)</span>' : '<b>' + esc(p.nilai) + '</b>') + (String(p.nilai) !== String(p.bawaan) ? ' ' + UI.bdg('Diubah', 'warn') : '') + '</td><td>' + F.tgl(p.berlaku_mulai) + '</td><td class="aksi"><button class="ikon-btn" data-aksi="ubahPar" data-id="' + esc(p.id) + '">' + ikon('pencil', 's') + '</button></td></tr>';
        }).join('') + '</tbody></table></div>');
      ctx.aksi('ubahPar', function (b) {
        var p = rows.filter(function (x) { return x.id === b.dataset.id; })[0], json = /^\s*[\[{]/.test(p.nilai);
        UI.formModal({ judul: p.nama_parameter, sub: '<span class="kode">' + esc(p.id) + '</span> · bawaan: ' + esc(json ? 'tabel' : p.bawaan), ukuran: json ? 'lebar' : 'sempit', def: { field: [{ k: 'nilai', l: 'Nilai', t: json ? 'textarea' : 'text', baris: 10, wajib: true, penuh: true }, { k: 'berlaku_mulai', l: 'Berlaku mulai', t: 'date' }] }, nilai: p,
          tombolLain: [{ label: 'Pulihkan bawaan', kelas: 'garis', aksi: function (m) { m.el.querySelector('[name=nilai]').value = p.bawaan; return false; } }],
          olah: function (v) { if (json) { try { JSON.parse(v.nilai); } catch (e) { UI.toast('Format JSON tidak valid.', 'galat'); return false; } } v.id = p.id; return v; }, kirim: function (v) { return T('parameter.simpan', v); }, selesai: function () { ctx.segarkan(); } });
      });
    });
  }
  function kasbon(ctx, isi) {
    return Promise.all([Q('kasbon.list', {}), UI.pilihanKaryawan()]).then(function (h) {
      if (ctx.basi()) return;
      var rows = h[0], pil = h[1];
      isi.innerHTML = '<div class="kartu pad-0" id="kb-tbl"></div>';
      var tbl = UI.tabel($('#kb-tbl', isi), { per: 12, satuan: 'kasbon', selaluKaki: true, kosong: 'Belum ada kasbon', kolom: [
        { k: 'nama', l: 'Karyawan', r: function (r) { return '<b>' + esc(r.nama) + '</b><div class="muted kecil">' + esc(r.nip) + ' · ' + F.tgl(r.tanggal) + '</div>'; } },
        { k: 'total', l: 'Total', n: true, r: function (r) { return F.rp(r.total); } }, { k: 'cicilan_per_bulan', l: 'Cicilan/bulan', n: true, r: function (r) { return F.rp(r.cicilan_per_bulan); } },
        { k: 'sisa', l: 'Sisa', n: true, r: function (r) { return '<b>' + F.rp(r.sisa) + '</b><div class="prog" style="width:100px;margin-left:auto"><i style="width:' + (r.total ? (1 - r.sisa / r.total) * 100 : 0) + '%"></i></div>'; } },
        { k: 'status', l: 'Status', r: function (r) { return UI.bdg(r.status, r.status === 'Lunas' ? 'ok' : 'warn'); } }, { k: 'keterangan', l: 'Keterangan' },
        { l: '', aksi: true, urut: false, r: function (r) { return '<button class="ikon-btn" data-aksi="ubahKb" data-id="' + r.id + '">' + ikon('pencil', 's') + '</button>'; } }] });
      tbl.set(rows);
      isi.insertAdjacentHTML('afterbegin', '<div class="baris mb"><span class="muted kecil">Cicilan dipotong otomatis saat periode payroll difinalisasi. Pelunasan lewat gateway: buat tagihan "Cicilan Kasbon".</span><button class="btn ml-auto" data-aksi="ubahKb">' + ikon('plus', 's') + ' Kasbon Baru</button></div>');
      ctx.aksi('ubahKb', function (b) {
        var k = rows.filter(function (x) { return x.id === b.dataset.id; })[0] || { tanggal: B.tglIni(), status: 'Aktif' };
        UI.formModal({ judul: k.id ? 'Ubah Kasbon' : 'Kasbon Baru', def: { field: [{ k: 'id_karyawan', l: 'Karyawan', t: 'select', opsi: B.opsiKaryawan(pil), wajib: true, penuh: true, attr: k.id ? ' disabled' : '' }, { k: 'tanggal', l: 'Tanggal', t: 'date', wajib: true }, { k: 'total', l: 'Total pinjaman', t: 'uang', wajib: true },
          { k: 'cicilan_per_bulan', l: 'Cicilan per bulan', t: 'uang', wajib: true }].concat(k.id ? [{ k: 'sisa', l: 'Sisa', t: 'uang' }, { k: 'status', l: 'Status', t: 'select', opsi: ['Aktif', 'Lunas', 'Dibatalkan'] }] : []).concat([{ k: 'keterangan', l: 'Keterangan', penuh: true }]) },
          nilai: k, olah: function (v) { v.id = k.id; if (k.id) v.id_karyawan = k.id_karyawan; return v; }, kirim: function (v) { return T('kasbon.simpan', v); }, selesai: function () { ctx.segarkan(); } });
      });
    });
  }

  /* ================= Slip Gaji Saya ================= */
  H.Router.daftar('slip', {
    judul: 'Slip Gaji Saya', kerangka: 'kartu',
    muat: function () { return [['slip.saya', {}]]; },
    render: function (ctx) {
      return Q('slip.saya', {}).then(function (rows) {
        if (ctx.basi()) return;
        var ak = rows[0];
        ctx.el.innerHTML = B.ph('Slip Gaji Saya', 'Slip gaji yang sudah diterbitkan HR. Unduh sebagai PDF atau cetak.') + (ak ? '<div class="grid g3 mb">' + B.kpi('Gaji Bersih ' + ak.label, F.rp(ak.gaji_bersih), 'wallet', 'ok', 'Ditransfer ke ' + esc(ak.bank || 'rekening Anda')) + B.kpi('Total Pendapatan', F.rp(ak.total_pendapatan), 'banknote', '', 'Gaji pokok + tunjangan + lembur') + B.kpi('Total Potongan', F.rp(ak.total_potongan), 'receipt', 'bad', 'PPh 21 ' + F.rp(ak.pph21) + ' · BPJS ' + F.rp(ak.bpjs_kes_kry + ak.bpjs_jht_kry + ak.bpjs_jp_kry)) + '</div>' : '') +
          (rows.length ? '<div class="grid g3">' + rows.map(function (r) {
            return '<div class="kartu"><div class="baris jauh mb-s"><b style="font-size:17px">' + esc(r.label) + '</b><span class="kpi-ikon" style="width:40px;height:40px">' + ikon('receipt', 's') + '</span></div><div class="muted kecil">Gaji bersih</div><div style="font-size:24px;font-weight:700;margin-bottom:12px">' + F.rp(r.gaji_bersih) + '</div>' +
              '<div class="rincian">' + [['Pendapatan', r.total_pendapatan], ['Potongan', -r.total_potongan], ['Hadir', r.hari_hadir + '/' + r.hari_kerja + ' hari']].map(function (x) { return '<div><span>' + x[0] + '</span><b>' + (typeof x[1] === 'number' ? F.rp(x[1]) : esc(x[1])) + '</b><em></em></div>'; }).join('') + '</div>' +
              '<div class="baris mt"><button class="btn sm garis" data-aksi="lihat" data-id="' + r.id + '">' + ikon('eye', 's') + ' Lihat</button><button class="btn sm ml-auto" data-aksi="pdf" data-id="' + r.id + '">' + ikon('download', 's') + ' PDF</button></div></div>';
          }).join('') + '</div>' : B.kartu('', UI.kosongHtml('receipt', 'Belum ada slip gaji terbit', 'Slip muncul setelah HR menerbitkan payroll bulanan.')));
        ctx.aksi('lihat', function (b) { lihatSlip(b.dataset.id); });
        ctx.aksi('pdf', function (b) { UI.muatTombol(b, unduhSlip(b.dataset.id)); });
      });
    }
  });
})(window);
