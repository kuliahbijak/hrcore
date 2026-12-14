/* HR-Core · Cuti, Izin, Sakit & Lembur: pengajuan, persetujuan berjenjang, kalender tim, saldo, jenis cuti */
(function (w) {
  'use strict';
  var H = w.HR, B = H.B, esc = H.esc, F = H.F, Q = H.Q, T = H.T, $ = H.$;
  var WARNA_KAT = { Cuti: 'teal', Izin: 'info', Sakit: 'ungu', Lembur: 'warn' };

  function formAjukan(kategori, opsi) {
    opsi = opsi || {};
    var jenis = (B.master().jenisCuti || []).filter(function (j) { return !kategori || (kategori === 'Lembur' ? j.kategori === 'Lembur' : j.kategori !== 'Lembur'); });
    var hr = B.isHR();
    Promise.all([hr ? UI.pilihanKaryawan() : Promise.resolve([]), H.Sesi.me.id_karyawan ? Q('cuti.ringkas', {}) : Promise.resolve({})]).then(function (h) {
      var pil = h[0], rk = h[1] || {}, s = rk.saldo;
      var m = UI.formModal({ judul: kategori === 'Lembur' ? 'Ajukan Lembur' : 'Ajukan Cuti / Izin / Sakit', ukuran: 'lebar',
        sub: s ? 'Sisa cuti tahunan Anda: <b>' + s.sisa + ' hari</b> (dipakai ' + s.terpakai + ' dari ' + (s.jatah + s.carry_over) + ')' : '',
        def: { field: (hr ? [{ k: 'id_karyawan', l: 'Untuk karyawan', t: 'select', opsi: B.opsiKaryawan(pil), kosong: '— Diri saya —', penuh: true }] : []).concat([
          { k: 'jenis', l: 'Jenis', t: 'select', opsi: jenis.map(function (j) { return { v: j.id, l: j.nama + ' (' + j.kategori + ')' }; }), wajib: true },
          { k: 'tgl_mulai', l: kategori === 'Lembur' ? 'Tanggal' : 'Tanggal mulai', t: 'date', wajib: true, def: B.tglIni() },
          { k: 'tgl_selesai', l: 'Tanggal selesai', t: 'date', def: B.tglIni() },
          { k: 'jam_mulai', l: 'Jam mulai', t: 'time' }, { k: 'jam_selesai', l: 'Jam selesai', t: 'time' },
          { k: 'alasan', l: 'Alasan / keterangan', t: 'textarea', baris: 3, wajib: true, penuh: true },
          { k: 'lampiran_id', l: 'Lampiran (surat dokter / bukti)', t: 'berkas', tujuan: 'lampiran_cuti', penuh: true }]) },
        nilai: { jenis: opsi.jenis || (jenis[0] || {}).id },
        atas: '<div id="cu-info" class="pita info mb-s" hidden></div>',
        saatBuka: function (el) {
          var sel = el.querySelector('[name=jenis]'), mulai = el.querySelector('[name=tgl_mulai]'), akhir = el.querySelector('[name=tgl_selesai]');
          function perbarui() {
            var j = jenis.filter(function (x) { return x.id === sel.value; })[0] || {}, lb = j.kategori === 'Lembur';
            el.querySelector('[data-f="tgl_selesai"]').hidden = lb; el.querySelector('[data-f="jam_mulai"]').hidden = !lb; el.querySelector('[data-f="jam_selesai"]').hidden = !lb;
            var lamp = el.querySelector('[data-unggah]').closest('.f'), butuh = j.butuh_lampiran === 'YA';
            var info = $('#cu-info', el), dur = B.durasiHari(mulai.value, akhir.value);
            var teks = [];
            if (!lb && dur > 0) teks.push('Durasi kalender ' + dur + ' hari (hari kerja dihitung otomatis, libur & akhir pekan tidak dihitung).');
            if (butuh) teks.push('Lampiran wajib' + (Number(j.batas_tanpa_lampiran) ? ' bila lebih dari ' + j.batas_tanpa_lampiran + ' hari' : '') + '.');
            if (j.potong_saldo === 'YA') teks.push('Memotong saldo cuti tahunan.');
            info.hidden = !teks.length; info.innerHTML = ikon('info', 's') + ' ' + teks.join(' ');
          }
          sel.onchange = perbarui; mulai.onchange = function () { if (!akhir.value || akhir.value < mulai.value) akhir.value = mulai.value; perbarui(); }; akhir.onchange = perbarui; perbarui();
        },
        olah: function (v) { var j = jenis.filter(function (x) { return x.id === v.jenis; })[0] || {}; if (j.kategori === 'Lembur') v.tgl_selesai = v.tgl_mulai; if (!v.tgl_selesai) v.tgl_selesai = v.tgl_mulai; if (!v.id_karyawan) delete v.id_karyawan; return v; },
        simpan: 'Kirim Pengajuan',
        kirim: function (v) { return T('cuti.ajukan', v); },
        selesai: function () { if (/^#\/cuti/.test(location.hash)) H.Router.muatUlang(); }
      });
      return m;
    });
  }
  H.aksi.ajukanCuti = function () { formAjukan('Cuti'); };
  H.aksi.ajukanLembur = function () { formAjukan('Lembur'); };

  H.Router.daftar('cuti', {
    judul: 'Cuti, Izin & Lembur', kerangka: 'kartu',
    muat: function (q, me) { var l = me && me.id_karyawan ? 'saya' : 'perlu'; return [['cuti.ringkas', {}], ['cuti.list', { lingkup: l, status: '', kategori: '' }]]; },
    render: function (ctx) {
      var me = H.Sesi.me, p = me.peran, hr = B.isHR(), items = [];
      if (me.id_karyawan) items.push(['saya', 'Pengajuan Saya', 'user']);
      if (p !== 'KRY') items.push(['perlu', 'Perlu Persetujuan', 'check-circle', (H.Sesi.boot.badge || {}).cuti || '']);
      if (p === 'MGR') items.push(['tim', 'Tim Saya', 'users']);
      if (hr) items.push(['semua', 'Semua Pengajuan', 'list']);
      items.push(['kalender', 'Kalender Tim', 'calendar-days']);
      if (hr) items.push(['saldo', 'Saldo Cuti', 'coins'], ['jenis', 'Jenis Cuti', 'sliders']);
      var tab = B.tab(ctx, items[0][0], items);
      return Q('cuti.ringkas', {}).then(function (rk) {
        if (ctx.basi()) return;
        var s = rk.saldo;
        var h = B.ph('Cuti, Izin & Lembur', 'Ajukan dan kelola cuti, izin, sakit, serta lembur dengan persetujuan berjenjang.',
          '<button class="btn garis" data-cepat="ajukanLembur">' + ikon('clock', 's') + ' Ajukan Lembur</button><button class="btn" data-cepat="ajukanCuti">' + ikon('plus', 's') + ' Ajukan Cuti/Izin</button>') +
          '<div class="grid g4 mb">' + B.kpi('Sisa Cuti Tahunan', s ? s.sisa + ' <small style="font-size:16px;color:var(--ink-2)">hari</small>' : '–', 'calendar-check', '', s ? 'Jatah ' + (s.jatah + s.carry_over) + ' · terpakai ' + s.terpakai : (me.id_karyawan ? 'Belum dibentuk HR' : 'Khusus karyawan')) +
          B.kpi('Pengajuan Saya Menunggu', rk.menunggu || 0, 'hourglass', 'warn', 'Sedang diproses') +
          B.kpi('Perlu Persetujuan Saya', rk.menungguSaya || 0, 'check-circle', 'ungu', p === 'KRY' ? 'Khusus atasan/HR' : 'Tindak lanjuti segera', rk.menungguSaya ? 'warn' : '') +
          B.kpi('Disetujui Bulan Ini', rk.disetujuiBulanIni || 0, 'calendar-days', 'ok', 'Bulan lalu: ' + (rk.disetujuiBulanLalu || 0)) + '</div>' + UI.tabsHtml(items, tab) + '<div id="cu-isi"></div>';
        ctx.el.innerHTML = h;
        var isi = $('#cu-isi', ctx.el);
        if (tab === 'kalender') return kalender(ctx, isi);
        if (tab === 'saldo') return saldo(ctx, isi);
        if (tab === 'jenis') return jenisCuti(ctx, isi);
        return daftar(ctx, isi, tab);
      });
    }
  });

  function daftar(ctx, isi, lingkup) {
    var f = ctx.st['f_' + lingkup] || {};
    return Q('cuti.list', { lingkup: lingkup, status: f.status || '', kategori: f.kategori || '' }).then(function (d) {
      if (ctx.basi()) return;
      isi.innerHTML = '<div class="kartu mb pad-s"><div class="filter">' + B.cari('Cari nama, kode, jenis…') + (lingkup === 'perlu' ? '' : B.select('status', ['Menunggu Atasan', 'Menunggu HR', 'Disetujui', 'Ditolak', 'Dibatalkan'], f.status, 'Semua status')) +
        B.select('kategori', ['Cuti', 'Izin', 'Sakit', 'Lembur'], f.kategori, 'Semua kategori') + (lingkup !== 'saya' ? '<div class="baris" style="flex:0 0 auto"><button class="btn garis" data-aksi="ekspor">' + ikon('download', 's') + ' Ekspor</button></div>' : '') + '</div></div><div class="kartu pad-0" id="cu-tbl"></div>';
      var tbl = UI.tabel($('#cu-tbl', isi), { per: 12, satuan: 'pengajuan', cariDi: ['nama', 'kode', 'jenis', 'departemen'], kosong: lingkup === 'perlu' ? 'Tidak ada yang perlu disetujui' : 'Belum ada pengajuan', kosongIkon: 'check-circle',
        klik: function (r) { detail(r, ctx); },
        kolom: [{ k: 'kode', l: 'Pengajuan', r: function (r) { return '<b>' + esc(r.jenis) + '</b> ' + UI.bdg(r.kategori, WARNA_KAT[r.kategori]) + '<div class="muted kecil">' + esc(r.kode) + ' · ' + F.relatif(r.created_at) + '</div>'; } }]
          .concat(lingkup === 'saya' ? [] : [{ k: 'nama', l: 'Karyawan', r: function (r) { return '<div class="orang">' + H.avatar(r.nama, '', 's') + '<div><b>' + esc(r.nama) + '</b><small>' + esc(r.departemen) + '</small></div></div>'; } }])
          .concat([{ k: 'tgl_mulai', l: 'Periode', r: function (r) { return esc(r.periode) + '<div class="muted kecil">' + (r.kategori === 'Lembur' ? esc(r.durasi_jam || '') + ' jam' : r.durasi_hari + ' hari kerja') + '</div>'; } },
            { k: 'status', l: 'Status', r: function (r) { return UI.bdg(r.status) + (r.nama_approver_1 && r.status === 'Menunggu HR' ? '<div class="muted kecil">✓ ' + esc(r.nama_approver_1) + '</div>' : ''); } },
            { l: '', aksi: true, urut: false, r: function (r) { return r.bisaSetujui ? '<div class="baris" style="flex-wrap:nowrap"><button class="btn sm bahaya-garis" data-aksi="tolak" data-id="' + r.id + '">Tolak</button><button class="btn sm" data-aksi="setuju" data-id="' + r.id + '">Setujui</button></div>' : r.bisaBatal && lingkup === 'saya' ? '<button class="btn sm garis" data-aksi="batal" data-id="' + r.id + '">Batalkan</button>' : ''; } }]) });
      tbl.set(d.rows);
      ctx.on('change', '[data-filter]', function () { ctx.st['f_' + lingkup] = B.ambilFilter(isi); H.Router.tampilkan({ diam: true }); });
      ctx.on('input', '[data-cari]', H.debounce(function (e) { tbl.cari(e.target.value); }, 200));
      var cari = function (id) { return d.rows.filter(function (x) { return x.id === id; })[0]; };
      ctx.aksi('setuju', function (b) { UI.muatTombol(b, T('cuti.setujui', { id: b.dataset.id, setuju: true })).then(function () { ctx.segarkan(); }, UI.galat); });
      ctx.aksi('tolak', function (b) { tolak(cari(b.dataset.id), ctx); });
      ctx.aksi('batal', function (b) { batal(cari(b.dataset.id), ctx); });
      ctx.aksi('ekspor', function () { B.ekspor('Pengajuan-Cuti', 'Pengajuan Cuti/Izin/Lembur', [['kode', 'Kode'], ['nama', 'Karyawan'], ['departemen', 'Departemen'], ['jenis', 'Jenis'], ['kategori', 'Kategori'], ['tgl_mulai', 'Mulai'], ['tgl_selesai', 'Selesai'], ['durasi_hari', 'Hari'], ['alasan', 'Alasan'], ['status', 'Status'], ['nama_approver_1', 'Atasan'], ['nama_approver_2', 'HR']], tbl.tampil); });
    });
  }
  function tolak(r, ctx) { UI.tanya('Tolak ' + r.jenis, 'Alasan penolakan (dikirim ke ' + r.nama + ')', { wajib: true, panjang: true, ya: 'Tolak', bahaya: true }).then(function (a) { if (a) T('cuti.setujui', { id: r.id, setuju: false, catatan: a }).then(function () { ctx.segarkan(); }, UI.galat); }); }
  function batal(r, ctx) { UI.tanya('Batalkan pengajuan?', 'Alasan pembatalan', { ya: 'Batalkan', bahaya: true }).then(function (a) { if (a !== null) T('cuti.batal', { id: r.id, alasan: a }).then(function () { ctx.segarkan(); }, UI.galat); }); }
  function detail(r, ctx) {
    var tombol = [{ label: 'Tutup', kelas: 'garis' }];
    if (r.bisaBatal) tombol.push({ label: 'Batalkan', kelas: 'bahaya-garis', aksi: function () { batal(r, ctx); } });
    if (r.bisaSetujui) tombol.push({ label: 'Tolak', kelas: 'bahaya-garis', aksi: function () { tolak(r, ctx); } }, { label: 'Setujui', aksi: function () { return T('cuti.setujui', { id: r.id, setuju: true }).then(function () { ctx.segarkan(); }); } });
    UI.modal({ judul: r.jenis + ' · ' + r.kode, sub: UI.bdg(r.status), tombol: tombol,
      isi: '<div class="dl">' + [['Karyawan', esc(r.nama) + ' · ' + esc(r.jabatan || '')], ['Periode', esc(r.periode)], ['Durasi', r.kategori === 'Lembur' ? esc(r.durasi_jam || '') + ' jam' : r.durasi_hari + ' hari kerja'], ['Alasan', esc(r.alasan)],
        ['Atasan', r.nama_approver_1 ? esc(r.nama_approver_1) + ' · ' + F.tglJam(r.tgl_approver_1) : '–'], ['HR', r.nama_approver_2 ? esc(r.nama_approver_2) + ' · ' + F.tglJam(r.tgl_approver_2) : '–'], ['Catatan', esc(r.catatan_approver || r.catatan || '–')],
        ['Lampiran', r.lampiran_id ? '<button class="tautan" data-buka-berkas="' + esc(r.lampiran_id) + '">Lihat lampiran</button>' : '–']].map(function (x) { return '<div class="k">' + x[0] + '</div><div class="v">' + x[1] + '</div>'; }).join('') + '</div>' });
  }

  function kalender(ctx, isi) {
    var bulan = ctx.st.bulanKal || B.bulanIni(), p = bulan.split('-'), n = new Date(Date.UTC(+p[0], +p[1], 0)).getUTCDate(), dari = bulan + '-01', sampai = bulan + '-' + ('0' + n).slice(-2);
    return Q('cuti.kalender', { dari: dari, sampai: sampai }).then(function (rows) {
      if (ctx.basi()) return;
      var per = {}; rows.forEach(function (r) { for (var t = r.tgl_mulai; t <= r.tgl_selesai; t = new Date(new Date(t + 'T00:00:00Z').getTime() + 864e5).toISOString().slice(0, 10)) { if (t >= dari && t <= sampai) (per[t] = per[t] || []).push(r); } });
      var awal = new Date(dari + 'T00:00:00Z').getUTCDay(), kini = H.hariIni();
      var h = '<div class="kartu"><div class="kartu-h"><div><h3>' + F.bulan(bulan) + '</h3><p>' + rows.length + ' cuti/izin disetujui</p></div><div class="baris"><button class="ikon-btn" data-geser="-1">' + ikon('chev-left', 's') + '</button><button class="btn sm garis" data-geser="0">Bulan ini</button><button class="ikon-btn" data-geser="1">' + ikon('chev-right', 's') + '</button></div></div><div class="kal">' +
        ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(function (x) { return '<div class="kh">' + x + '</div>'; }).join('');
      for (var i = 0; i < awal; i++) h += '<div class="kd kosong-h"></div>';
      for (var dd = 1; dd <= n; dd++) {
        var t = bulan + '-' + ('0' + dd).slice(-2), g = (awal + dd - 1) % 7, x = per[t] || [];
        h += '<div class="kd ' + (g === 0 || g === 6 ? 'libur ' : '') + (t === kini ? 'kini' : '') + '" style="align-items:stretch;justify-content:flex-start;padding:6px;min-height:84px"><span style="text-align:center">' + dd + '</span>' +
          x.slice(0, 3).map(function (r) { return '<span class="bdg ' + (WARNA_KAT[r.kategori] || 'info') + '" title="' + esc(r.nama + ' · ' + r.jenis) + '" style="font-size:11px;padding:2px 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block">' + esc(String(r.nama).split(' ')[0]) + '</span>'; }).join('') + (x.length > 3 ? '<small class="muted" style="text-align:center">+' + (x.length - 3) + '</small>' : '') + '</div>';
      }
      h += '</div></div>';
      if (rows.length) h += B.kartu('Daftar Bulan Ini', '<div class="daftar-orang">' + rows.map(function (r) { return '<div class="it">' + H.avatar(r.nama, '', 's') + '<div class="orang"><div><b>' + esc(r.nama) + '</b><small>' + esc(r.departemen) + ' · ' + esc(r.jenis) + '</small></div></div><span class="kanan"><small>' + F.tgl(r.tgl_mulai) + (r.tgl_selesai !== r.tgl_mulai ? ' – ' + F.tgl(r.tgl_selesai) : '') + '</small></span></div>'; }).join('') + '</div>', { kelas: 'mt' });
      isi.innerHTML = h;
      ctx.on('click', '[data-geser]', function (e, b) { var n2 = Number(b.dataset.geser); ctx.st.bulanKal = n2 ? B.geserBulan(bulan, n2) : B.bulanIni(); H.Router.tampilkan({ diam: true }); });
    });
  }

  function saldo(ctx, isi) {
    var th = ctx.st.tahunSaldo || Number(B.tglIni().slice(0, 4));
    return Q('saldo.list', { tahun: th }).then(function (rows) {
      if (ctx.basi()) return;
      isi.innerHTML = '<div class="kartu mb pad-s"><div class="baris"><select data-filter="tahun" style="width:auto">' + UI.opsiHtml([th - 1, th, th + 1].map(String), String(th), false) + '</select>' + B.cari('Cari karyawan…') +
        '<button class="btn garis ml-auto" data-aksi="bentuk">' + ikon('refresh', 's') + ' Bentuk Saldo ' + th + '</button><button class="btn garis" data-aksi="ekspor">' + ikon('download', 's') + ' Ekspor</button></div></div><div class="kartu pad-0" id="sl-tbl"></div>';
      var tbl = UI.tabel($('#sl-tbl', isi), { per: 15, satuan: 'karyawan', cariDi: ['nama', 'nip', 'departemen'], urut: 'nama', kosong: 'Saldo tahun ini belum dibentuk', kosongSub: 'Klik "Bentuk Saldo" untuk membuat jatah cuti semua karyawan (prorata & carry over otomatis).',
        kolom: [{ k: 'nama', l: 'Karyawan', r: function (r) { return '<b>' + esc(r.nama) + '</b><div class="muted kecil">' + esc(r.nip) + ' · ' + esc(r.departemen) + '</div>'; } },
          { k: 'jatah', l: 'Jatah', n: true }, { k: 'carry_over', l: 'Carry over', n: true }, { k: 'terpakai', l: 'Terpakai', n: true },
          { k: 'sisa', l: 'Sisa', n: true, r: function (r) { return '<b>' + r.sisa + '</b>'; } },
          { l: '', aksi: true, urut: false, r: function (r) { return '<button class="ikon-btn" data-aksi="ubahSaldo" data-id="' + r.id_karyawan + '">' + ikon('pencil', 's') + '</button>'; } }] });
      tbl.set(rows);
      ctx.on('input', '[data-cari]', H.debounce(function (e) { tbl.cari(e.target.value); }, 200));
      ctx.on('change', '[data-filter="tahun"]', function (e, s) { ctx.st.tahunSaldo = Number(s.value); H.Router.tampilkan({ diam: true }); });
      ctx.aksi('bentuk', function (b) { UI.konfirmasi('Bentuk saldo cuti ' + th + '?', 'Saldo yang sudah ada tidak ditimpa. Karyawan baru mendapat jatah prorata, sisa tahun lalu dibawa sesuai aturan carry over.', { ya: 'Bentuk Saldo' }).then(function (y) { if (y) UI.muatTombol(b, T('saldo.bentuk', { tahun: th })).then(function () { ctx.segarkan(); }, UI.galat); }); });
      ctx.aksi('ekspor', function () { B.ekspor('Saldo-Cuti-' + th, 'Saldo Cuti ' + th, [['nip', 'NIP'], ['nama', 'Nama'], ['departemen', 'Departemen'], ['jatah', 'Jatah'], ['carry_over', 'Carry Over'], ['terpakai', 'Terpakai'], ['sisa', 'Sisa']], tbl.tampil); });
      ctx.aksi('ubahSaldo', function (b) { var r = rows.filter(function (x) { return x.id_karyawan === b.dataset.id; })[0]; UI.formModal({ judul: 'Ubah Saldo ' + th, sub: esc(r.nama), ukuran: 'sempit', def: { field: [{ k: 'jatah', l: 'Jatah', t: 'number', min: 0, wajib: true }, { k: 'carry_over', l: 'Carry over', t: 'number', min: 0 }, { k: 'terpakai', l: 'Terpakai', t: 'number', min: 0 }] }, nilai: r, kirim: function (v) { v.id_karyawan = r.id_karyawan; v.tahun = th; return T('saldo.simpan', v); }, selesai: function () { ctx.segarkan(); } }); });
    });
  }

  function jenisCuti(ctx, isi) {
    return Q('master.data', {}).then(function (m) {
      if (ctx.basi()) return;
      var list = m.jenisCuti || [];
      isi.innerHTML = B.kartu('Jenis Cuti, Izin, Sakit & Lembur', '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kode</th><th>Nama</th><th>Kategori</th><th>Potong saldo</th><th>Lampiran</th><th></th></tr></thead><tbody>' + list.map(function (j) {
        return '<tr><td><span class="kode">' + esc(j.kode) + '</span></td><td><b>' + esc(j.nama) + '</b></td><td>' + UI.bdg(j.kategori, WARNA_KAT[j.kategori]) + '</td><td>' + (j.potong_saldo === 'YA' ? 'Ya' : 'Tidak') + '</td><td>' + (j.butuh_lampiran === 'YA' ? 'Wajib' + (Number(j.batas_tanpa_lampiran) ? ' > ' + j.batas_tanpa_lampiran + ' hari' : '') : '–') + '</td><td class="aksi"><button class="ikon-btn" data-aksi="ubahJenis" data-id="' + j.id + '">' + ikon('pencil', 's') + '</button></td></tr>';
      }).join('') + '</tbody></table></div>', { sub: 'Jenis nonaktif tidak tampil di form pengajuan.', kanan: '<button class="btn sm" data-aksi="ubahJenis">' + ikon('plus', 's') + ' Jenis Baru</button>' });
      ctx.aksi('ubahJenis', function (b) {
        var j = list.filter(function (x) { return x.id === b.dataset.id; })[0] || { kategori: 'Izin', potong_saldo: 'TIDAK', butuh_lampiran: 'TIDAK', aktif: 'YA' };
        UI.formModal({ judul: j.id ? 'Ubah Jenis' : 'Jenis Baru', def: { field: [{ k: 'kode', l: 'Kode', wajib: true }, { k: 'nama', l: 'Nama', wajib: true }, { k: 'kategori', l: 'Kategori', t: 'select', opsi: ['Cuti', 'Izin', 'Sakit', 'Lembur'], wajib: true }, { k: 'jatah_default', l: 'Jatah default (hari/tahun)', t: 'number', min: 0 },
          { k: 'maks_hari', l: 'Maks. hari per pengajuan', t: 'number', min: 0 }, { k: 'batas_tanpa_lampiran', l: 'Boleh tanpa lampiran s.d. (hari)', t: 'number', min: 0 },
          { k: 'potong_saldo', l: 'Memotong saldo cuti tahunan', t: 'saklar' }, { k: 'butuh_lampiran', l: 'Wajib lampiran', t: 'saklar' }, { k: 'aktif', l: 'Aktif', t: 'saklar', def: 'YA' }] },
          nilai: j, olah: function (v) { ['potong_saldo', 'butuh_lampiran', 'aktif'].forEach(function (k) { v[k] = v[k] ? 'YA' : 'TIDAK'; }); v.id = j.id; return v; },
          kirim: function (v) { return T('jenisCuti.simpan', v); }, selesai: function () { H.Sesi.muatBoot().then(function () { ctx.segarkan(); }); } });
      });
    });
  }
})(window);
