/* =====================================================================
 * HR-Core · Komponen UI: toast, modal, laci, konfirmasi, tabel (kartu di HP),
 * form deklaratif + validasi, unggah berkas, tab, lencana status, kerangka
 * ===================================================================== */
(function (w) {
  'use strict';
  var H = w.HR, esc = H.esc, F = H.F;
  var UI = {};

  /* ---------- Toast ---------- */
  UI.toast = function (msg, tipe) {
    var box = document.getElementById('toast'); if (!box) { box = document.createElement('div'); box.id = 'toast'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    var el = document.createElement('div'); el.className = 'tst ' + (tipe || '');
    el.innerHTML = ikon(tipe === 'galat' ? 'circle-x' : tipe === 'warn' ? 'alert' : 'check-circle', 's') + '<span>' + esc(msg) + '</span>';
    box.appendChild(el); setTimeout(function () { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(function () { el.remove(); }, 320); }, tipe === 'galat' ? 5200 : 3200);
  };
  UI.galat = function (e) { UI.toast((e && e.message) || String(e), 'galat'); };

  /* ---------- Modal ---------- */
  var tumpukan = [];
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && tumpukan.length) tumpukan[tumpukan.length - 1].tutup(); });
  UI.modal = function (o) {
    var lapis = document.createElement('div'); lapis.className = 'lapis';
    lapis.innerHTML = '<div class="modal ' + (o.ukuran || '') + '" role="dialog" aria-modal="true"><div class="modal-h"><div><h3>' + esc(o.judul || '') + '</h3>' + (o.sub ? '<p>' + o.sub + '</p>' : '') +
      '</div><button class="ikon-btn" data-tutup aria-label="Tutup">' + ikon('x') + '</button></div><div class="modal-b">' + (o.isi || '') + '</div>' +
      (o.tombol && o.tombol.length ? '<div class="modal-k"></div>' : '') + '</div>';
    var api = { el: lapis, tutup: function (nilai) { if (api._t) return; api._t = 1; lapis.remove(); tumpukan.splice(tumpukan.indexOf(api), 1); if (o.saatTutup) o.saatTutup(nilai); } };
    lapis.addEventListener('mousedown', function (e) { if (e.target === lapis && !o.wajib) api.tutup(); });
    lapis.querySelector('[data-tutup]').onclick = function () { api.tutup(); };
    (o.tombol || []).forEach(function (t) {
      var b = document.createElement('button'); b.className = 'btn ' + (t.kelas || ''); b.type = 'button'; b.innerHTML = t.label;
      b.onclick = function () {
        if (!t.aksi) return api.tutup();
        var r = t.aksi(api, b); if (r === false) return;
        if (r && r.then) { b.classList.add('memuat'); r.then(function (v) { b.classList.remove('memuat'); if (v !== false) api.tutup(v); }, function (e) { b.classList.remove('memuat'); if (e) { UI.galat(e); if (e.fields) UI.galatForm(lapis, e.fields); } }); }
        else api.tutup(r);
      };
      lapis.querySelector('.modal-k').appendChild(b);
    });
    document.body.appendChild(lapis); tumpukan.push(api);
    var f = lapis.querySelector('input:not([type=hidden]):not([readonly]), select, textarea'); if (f && !o.tanpaFokus && w.innerWidth > 767) setTimeout(function () { f.focus(); }, 50);
    if (o.saatBuka) o.saatBuka(lapis, api);
    return api;
  };
  UI.konfirmasi = function (judul, pesan, o) {
    o = o || {};
    return new Promise(function (ok) {
      UI.modal({ judul: judul, isi: '<p style="margin:0">' + pesan + '</p>', ukuran: 'sempit', saatTutup: function (v) { ok(v === true); },
        tombol: [{ label: 'Batal', kelas: 'garis' }, { label: o.ya || 'Ya, lanjutkan', kelas: o.bahaya ? 'bahaya' : '', aksi: function () { return true; } }] });
    });
  };
  UI.tanya = function (judul, label, o) {
    o = o || {};
    return new Promise(function (ok) {
      UI.modal({ judul: judul, ukuran: 'sempit', isi: '<div class="f"><label>' + esc(label) + (o.wajib ? ' <span class="wajib">*</span>' : '') + '</label>' + (o.panjang ? '<textarea id="tanya-in" rows="3"></textarea>' : '<input id="tanya-in" class="in">') + '</div>',
        saatTutup: function (v) { ok(v === undefined ? null : v); },
        tombol: [{ label: 'Batal', kelas: 'garis' }, { label: o.ya || 'Simpan', kelas: o.bahaya ? 'bahaya' : '', aksi: function (m) { var v = m.el.querySelector('#tanya-in').value.trim(); if (o.wajib && !v) { UI.toast(label + ' wajib diisi.', 'warn'); return false; } return v; } }] });
    });
  };

  /* ---------- Laci (panel geser kanan) ---------- */
  UI.laci = function (o) {
    var lapis = document.createElement('div'); lapis.className = 'laci-lapis';
    var el = document.createElement('aside'); el.className = 'laci ' + (o.lebar ? 'lebar' : ''); el.setAttribute('role', 'dialog');
    el.innerHTML = '<div class="laci-h"><h3>' + esc(o.judul || '') + '</h3><button class="ikon-btn" data-tutup aria-label="Tutup">' + ikon('x') + '</button></div><div class="laci-b">' + (o.isi || '') + '</div>' + (o.kaki ? '<div class="laci-k">' + o.kaki + '</div>' : '');
    var api = { el: el, tutup: function () { if (api._t) return; api._t = 1; el.remove(); lapis.remove(); tumpukan.splice(tumpukan.indexOf(api), 1); if (o.saatTutup) o.saatTutup(); },
      isi: function (html) { el.querySelector('.laci-b').innerHTML = html; }, kaki: function (html) { var k = el.querySelector('.laci-k'); if (!k) { k = document.createElement('div'); k.className = 'laci-k'; el.appendChild(k); } k.innerHTML = html; } };
    lapis.onclick = function () { api.tutup(); }; el.querySelector('[data-tutup]').onclick = function () { api.tutup(); };
    document.body.appendChild(lapis); document.body.appendChild(el); tumpukan.push(api);
    if (o.saatBuka) o.saatBuka(el, api);
    return api;
  };

  /* ---------- Popover ---------- */
  var popAktif = null;
  UI.popover = function (anchor, html, o) {
    UI.tutupPopover();
    var el = document.createElement('div'); el.className = 'popover ' + ((o && o.kelas) || ''); el.innerHTML = html; document.body.appendChild(el);
    var r = anchor.getBoundingClientRect(), lebar = el.offsetWidth;
    var kiri = Math.min(w.innerWidth - lebar - 12, Math.max(12, r.right - lebar)); el.style.left = kiri + 'px'; el.style.top = (r.bottom + w.scrollY + 8) + 'px';
    el.style.position = 'absolute';
    popAktif = el;
    setTimeout(function () { document.addEventListener('click', luar, true); }, 0);
    function luar(e) { if (!el.contains(e.target) || e.target.closest('[data-tutup-pop]')) { UI.tutupPopover(); document.removeEventListener('click', luar, true); } }
    return el;
  };
  UI.tutupPopover = function () { if (popAktif) { popAktif.remove(); popAktif = null; } };

  /* ---------- Kerangka & kosong ---------- */
  UI.kerangka = function (tipe) {
    var b = function (h, w2) { return '<div class="skel" style="height:' + h + 'px;width:' + (w2 || '100%') + '"></div>'; };
    var judul = '<div class="ph"><div style="width:min(420px,70%)">' + b(30, '60%') + '<div style="height:10px"></div>' + b(16) + '</div></div>';
    if (tipe === 'dashboard') return judul + '<div class="grid g4 mb">' + [1, 2, 3, 4].map(function () { return '<div class="kartu">' + b(110) + '</div>'; }).join('') + '</div><div class="grid g3">' + [1, 2, 3].map(function () { return '<div class="kartu">' + b(260) + '</div>'; }).join('') + '</div>';
    if (tipe === 'kartu') return judul + '<div class="grid g3 mb">' + [1, 2, 3].map(function () { return '<div class="kartu">' + b(90) + '</div>'; }).join('') + '</div><div class="kartu">' + b(320) + '</div>';
    return judul + '<div class="kartu mb">' + b(44) + '</div><div class="kartu">' + [1, 2, 3, 4, 5, 6].map(function () { return b(42) + '<div style="height:14px"></div>'; }).join('') + '</div>';
  };
  UI.kosongHtml = function (ik, judul, pesan, aksi) {
    return '<div class="kosong"><div class="ikon-bulat">' + ikon(ik || 'sparkles', 'l') + '</div><b>' + esc(judul) + '</b><p style="margin:4px 0 0">' + (pesan || '') + '</p>' + (aksi ? '<div class="mt-s">' + aksi + '</div>' : '') + '</div>';
  };

  /* ---------- Lencana status ---------- */
  var WARNA = { Aktif: 'ok', Hadir: 'ok', Disetujui: 'ok', Selesai: 'ok', Lunas: 'ok', Terverifikasi: 'ok', Onboarded: 'ok', Tetap: 'ok', Terbit: 'ok', Diterima: 'ok', Terkirim: 'ok', Buka: 'ok', Dibuka: 'ok', Terdaftar: 'ok', 'Sangat Baik': 'ok', Baik: 'info',
    Terlambat: 'warn', 'Menunggu Atasan': 'warn', 'Menunggu HR': 'warn', Menunggu: 'warn', Diajukan: 'warn', Probation: 'warn', Berjalan: 'warn', 'Belum Bayar': 'warn', 'Review HR': 'warn', 'Penilaian Manager': 'warn', Antri: 'warn', Draft: '', Cukup: 'warn', Berlangsung: 'warn',
    Alpa: 'bad', Ditolak: 'bad', Gagal: 'bad', Nonaktif: 'bad', Batal: 'bad', Dibatalkan: 'bad', 'Tidak Terdaftar': 'bad', Tutup: '', Ditutup: '', Kurang: 'bad', Anomali: 'bad', 'Tidak Hadir': 'bad',
    Cuti: 'info', Izin: 'info', Sakit: 'info', Kontrak: 'info', Final: 'info', 'Self Review': 'info', Wawancara: 'warn', Tes: 'info', Administrasi: '', Asesmen: 'ungu', Offering: 'info',
    Magang: 'ungu', Lembur: 'ungu', Internal: 'teal', Eksternal: 'ungu', Dikembalikan: 'ungu', Proses: 'warn' };
  UI.bdg = function (s, kelas) { if (!s) return '<span class="muted">–</span>'; return '<span class="bdg ' + (kelas || WARNA[s] || (/^Proses/.test(s) ? 'warn' : '')) + '">' + esc(s) + '</span>'; };
  UI.WARNA = WARNA;

  /* ---------- Tabel: urut, cari, paginasi, kartu di HP ---------- */
  UI.tabel = function (wadah, o) {
    var st = { data: o.data || [], hal: 1, urut: o.urut || null, arah: o.arah || 1, cari: '' }, per = o.per || 10;
    function saring() {
      var d = st.data;
      if (st.cari && o.cariDi) { var q = st.cari.toLowerCase(); d = d.filter(function (r) { return o.cariDi.some(function (k) { return String(r[k] == null ? '' : r[k]).toLowerCase().indexOf(q) > -1; }); }); }
      if (st.urut) { var k = st.urut; d = d.slice().sort(function (a, b) { var x = a[k], y = b[k]; if (typeof x === 'number' || typeof y === 'number') return ((+x || 0) - (+y || 0)) * st.arah; return String(x == null ? '' : x).localeCompare(String(y == null ? '' : y)) * st.arah; }); }
      return d;
    }
    function gambar() {
      var d = saring(), total = d.length, maxHal = Math.max(1, Math.ceil(total / per)); if (st.hal > maxHal) st.hal = maxHal;
      var hal = d.slice((st.hal - 1) * per, st.hal * per);
      var h = '<div class="tbl-wrap"><table class="tbl ' + (o.kartuHp === false ? '' : 'kartu-hp') + ' ' + (o.kelas || '') + '"><thead><tr>' + o.kolom.map(function (c) {
        return '<th class="' + (c.n ? 'n ' : '') + (c.urut !== false && c.k ? 'urut' : '') + '" data-k="' + (c.k || '') + '">' + esc(c.l || '') + (st.urut === c.k ? (st.arah > 0 ? ' ↑' : ' ↓') : '') + '</th>';
      }).join('') + '</tr></thead><tbody>';
      if (!hal.length) h += '<tr><td colspan="' + o.kolom.length + '">' + UI.kosongHtml(o.kosongIkon || 'list', o.kosong || 'Belum ada data', o.kosongSub || '') + '</td></tr>';
      hal.forEach(function (r, i) {
        h += '<tr data-i="' + ((st.hal - 1) * per + i) + '" class="' + (o.klik ? 'klik ' : '') + (o.kelasBaris ? o.kelasBaris(r) || '' : '') + '">' + o.kolom.map(function (c, ci) {
          var v = c.r ? c.r(r) : esc(r[c.k] == null || r[c.k] === '' ? '–' : r[c.k]);
          return '<td class="' + (c.n ? 'n ' : '') + (c.aksi ? 'aksi ' : '') + (ci === 0 && o.kartuHp !== false ? 'utama ' : '') + (c.kelas || '') + '" data-l="' + esc(c.l || '') + '">' + v + '</td>';
        }).join('') + '</tr>';
      });
      h += '</tbody></table></div>';
      if (total > per || o.selaluKaki) {
        var a = (st.hal - 1) * per + 1, b = Math.min(total, st.hal * per), btn = [];
        var dari = Math.max(1, st.hal - 2), ke = Math.min(maxHal, dari + 4); dari = Math.max(1, ke - 4);
        for (var p = dari; p <= ke; p++) btn.push('<button data-hal="' + p + '" class="' + (p === st.hal ? 'aktif' : '') + '">' + p + '</button>');
        h += '<div class="tbl-kaki"><span>Menampilkan ' + (total ? a + '–' + b : 0) + ' dari ' + F.angka(total) + ' ' + (o.satuan || 'data') + '</span><div class="hal"><button data-hal="' + (st.hal - 1) + '" ' + (st.hal <= 1 ? 'disabled' : '') + ' aria-label="Sebelumnya">‹</button>' + btn.join('') + '<button data-hal="' + (st.hal + 1) + '" ' + (st.hal >= maxHal ? 'disabled' : '') + ' aria-label="Berikutnya">›</button></div></div>';
      }
      wadah.innerHTML = h; api.tampil = d;
    }
    wadah.addEventListener('click', function (e) {
      var th = e.target.closest('th.urut'); if (th && th.dataset.k) { st.arah = st.urut === th.dataset.k ? -st.arah : 1; st.urut = th.dataset.k; gambar(); return; }
      var hb = e.target.closest('[data-hal]'); if (hb && !hb.disabled) { st.hal = +hb.dataset.hal; gambar(); wadah.scrollIntoView({ block: 'nearest' }); return; }
      var tr = e.target.closest('tr[data-i]'); if (tr && o.klik && !e.target.closest('button, a, input, label, select')) o.klik(api.tampil[+tr.dataset.i], tr);
    });
    var api = { set: function (d) { st.data = d || []; gambar(); }, cari: function (q) { st.cari = q; st.hal = 1; gambar(); }, gambar: gambar, st: st, tampil: [] };
    gambar(); return api;
  };

  /* ---------- Form deklaratif ---------- */
  function opsiHtml(opsi, nilai, kosong) {
    var h = kosong !== false ? '<option value="">' + esc(kosong || '— Pilih —') + '</option>' : '';
    (opsi || []).forEach(function (x) { var v = typeof x === 'object' ? x.v : x, l = typeof x === 'object' ? x.l : x; h += '<option value="' + esc(v) + '"' + (String(v) === String(nilai == null ? '' : nilai) ? ' selected' : '') + '>' + esc(l) + '</option>'; });
    return h;
  }
  UI.opsiHtml = opsiHtml;
  UI.form = function (def, nilai) {
    nilai = nilai || {};
    return '<div class="fg ' + (def.kolom3 ? 'g3' : '') + '">' + def.field.map(function (f) {
      if (f.t === 'hidden') return '<input type="hidden" name="' + f.k + '" value="' + esc(nilai[f.k] == null ? (f.def || '') : nilai[f.k]) + '">';
      if (f.t === 'judul') return '<div class="penuh" style="margin-top:6px"><b style="font-size:15px">' + esc(f.l) + '</b>' + (f.bantu ? '<div class="muted kecil">' + f.bantu + '</div>' : '') + '</div>';
      var v = nilai[f.k] == null ? (f.def == null ? '' : f.def) : nilai[f.k], id = 'f-' + f.k + '-' + Math.random().toString(36).slice(2, 7), inp;
      var attr = (f.wajib ? ' required' : '') + (f.attr || '') + (f.ro ? ' readonly' : '') + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '');
      if (f.t === 'select') inp = '<select id="' + id + '" name="' + f.k + '"' + attr + '>' + opsiHtml(typeof f.opsi === 'function' ? f.opsi() : f.opsi, v, f.kosong) + '</select>';
      else if (f.t === 'textarea') inp = '<textarea id="' + id + '" name="' + f.k + '" rows="' + (f.baris || 4) + '"' + attr + '>' + esc(v) + '</textarea>';
      else if (f.t === 'saklar') return '<div class="f ' + (f.penuh ? 'penuh' : '') + '"><label class="cek" style="justify-content:space-between;width:100%"><span><b style="font-size:13px">' + esc(f.l) + '</b>' + (f.bantu ? '<br><span class="bantu muted kecil">' + f.bantu + '</span>' : '') + '</span><span class="saklar"><input type="checkbox" name="' + f.k + '" data-tipe="saklar"' + (v === true || v === 'YA' || v === '1' ? ' checked' : '') + '><span></span></span></label></div>';
      else if (f.t === 'cek') return '<div class="f ' + (f.penuh ? 'penuh' : '') + '"><label class="cek"><input type="checkbox" name="' + f.k + '" data-tipe="cek"' + (v === true || v === 'YA' ? ' checked' : '') + '> ' + f.l + '</label>' + (f.bantu ? '<span class="bantu">' + f.bantu + '</span>' : '') + '</div>';
      else if (f.t === 'berkas') {
        inp = '<input type="hidden" name="' + f.k + '" value="' + esc(v) + '"><label class="unggah ' + (v ? 'ada' : '') + '" data-unggah="' + esc(f.tujuan) + '" data-k="' + f.k + '"' + (f.idKaryawan ? ' data-idk="' + esc(f.idKaryawan) + '"' : '') + '>' + ikon(v ? 'check-circle' : 'upload') +
          '<span><b>' + (v ? 'Berkas terunggah' : 'Pilih berkas') + '</b><br><small class="muted">' + esc(f.bantuBerkas || 'PDF/JPG/PNG, maks 5 MB') + '</small></span><input type="file" accept="' + esc(f.accept || 'application/pdf,image/jpeg,image/png') + '" hidden></label>';
      }
      else inp = '<input id="' + id + '" name="' + f.k + '" type="' + (f.t === 'uang' ? 'number' : (f.t || 'text')) + '" value="' + esc(v) + '"' + attr + (f.t === 'uang' ? ' min="0" step="1000" inputmode="numeric"' : '') + (f.min != null ? ' min="' + f.min + '"' : '') + (f.max != null ? ' max="' + f.max + '"' : '') + (f.step ? ' step="' + f.step + '"' : '') + '>';
      return '<div class="f ' + (f.penuh ? 'penuh' : '') + '" data-f="' + f.k + '"><label for="' + id + '">' + esc(f.l) + (f.wajib ? ' <span class="wajib">*</span>' : '') + '</label>' + inp + (f.bantu ? '<span class="bantu">' + f.bantu + '</span>' : '') + '<span class="galat" hidden></span></div>';
    }).join('') + '</div>';
  };
  UI.ambilForm = function (el) {
    var o = {};
    H.$$('input[name], select[name], textarea[name]', el).forEach(function (x) {
      if (x.type === 'checkbox') o[x.name] = x.dataset.tipe === 'saklar' || x.dataset.tipe === 'cek' ? x.checked : (x.checked ? x.value : o[x.name]);
      else if (x.type === 'number') o[x.name] = x.value === '' ? '' : Number(x.value);
      else o[x.name] = x.value.trim ? x.value.trim() : x.value;
    });
    return o;
  };
  UI.cekWajib = function (el) {
    var salah = {};
    H.$$('[required]', el).forEach(function (x) { if (!String(x.value || '').trim()) salah[x.name] = 'Wajib diisi.'; });
    UI.galatForm(el, salah);
    if (Object.keys(salah).length) { UI.toast('Lengkapi isian yang wajib.', 'warn'); return false; }
    return true;
  };
  UI.galatForm = function (el, fields) {
    H.$$('.f.salah', el).forEach(function (f) { f.classList.remove('salah'); var g = f.querySelector('.galat'); if (g) g.hidden = true; });
    Object.keys(fields || {}).forEach(function (k) {
      var f = el.querySelector('[data-f="' + k + '"]'); if (!f) return; f.classList.add('salah'); var g = f.querySelector('.galat'); if (g) { g.textContent = fields[k]; g.hidden = false; }
    });
    var pertama = el.querySelector('.f.salah input, .f.salah select, .f.salah textarea'); if (pertama) pertama.focus();
  };
  /* Unggah berkas otomatis saat dipilih (simpan form = 1 panggilan) */
  document.addEventListener('change', function (e) {
    var inp = e.target; if (inp.type !== 'file') return; var lab = inp.closest('[data-unggah]'); if (!lab) return;
    var file = inp.files[0]; if (!file) return;
    var tujuan = lab.dataset.unggah, hidden = lab.parentNode.querySelector('input[type=hidden][name="' + lab.dataset.k + '"]');
    lab.classList.remove('ada'); lab.querySelector('b').textContent = 'Mengunggah ' + file.name + '…';
    var proses = /^image\//.test(file.type) && file.size > 600000 ? H.kompresGambar(file, 1600, .85) : H.bacaBerkas(file, 5);
    proses.then(function (b) {
      var p = { tujuan: tujuan, nama: b.nama, mime: b.mime, base64: b.base64 }; if (lab.dataset.idk) p.id_karyawan = lab.dataset.idk;
      return H.T(lab.dataset.publik ? 'karier.unggah' : 'berkas.unggah', Object.assign(p, lab.dataset.email ? { email: (document.querySelector(lab.dataset.email) || {}).value } : {}), { tanpaPesan: true });
    }).then(function (r) {
      if (hidden) hidden.value = r.id; lab.classList.add('ada'); lab.querySelector('b').textContent = file.name; lab.querySelector('.ik use').setAttribute('href', '#i-check-circle');
      lab.dataset.nama = file.name; lab.dataset.mime = file.type; lab.dataset.ukuran = file.size;
      lab.dispatchEvent(new CustomEvent('terunggah', { bubbles: true, detail: r }));
    }).catch(function (er) { lab.querySelector('b').textContent = 'Gagal: ' + er.message; UI.galat(er); inp.value = ''; });
  });

  /* ---------- Tombol dengan status memuat ---------- */
  UI.muatTombol = function (btn, p) { if (!btn) return p; btn.classList.add('memuat'); return p.then(function (v) { btn.classList.remove('memuat'); return v; }, function (e) { btn.classList.remove('memuat'); throw e; }); };

  /* ---------- Tab ---------- */
  UI.tabsHtml = function (items, aktif) {
    return '<div class="tabs" role="tablist">' + items.map(function (t) { return '<button role="tab" data-tab="' + t[0] + '" class="' + (t[0] === aktif ? 'aktif' : '') + '">' + (t[2] ? ikon(t[2], 's') : '') + esc(t[1]) + (t[3] ? '<span class="lencana">' + t[3] + '</span>' : '') + '</button>'; }).join('') + '</div>';
  };

  /* ---------- Formulir dalam modal: validasi wajib + galat server per kolom ---------- */
  UI.formModal = function (o) {
    return UI.modal({ judul: o.judul, sub: o.sub, ukuran: o.ukuran, isi: (o.atas || '') + '<form>' + UI.form(o.def, o.nilai) + '</form>' + (o.bawah || ''), saatBuka: o.saatBuka,
      tombol: [{ label: 'Batal', kelas: 'garis' }].concat(o.tombolLain || []).concat([{ label: o.simpan || 'Simpan', aksi: function (m) {
        var f = m.el.querySelector('form'); if (!UI.cekWajib(f)) return false;
        var v = UI.ambilForm(f); if (o.olah) v = o.olah(v, m);
        if (v === false) return false;
        return o.kirim(v, m).then(function (r) { if (o.selesai) o.selesai(r); return r; }, function (e) { if (e.fields) UI.galatForm(f, e.fields); throw e; });
      } }]) });
  };

  /* ---------- Pilihan karyawan (cache) ---------- */
  UI.pilihanKaryawan = function () { return H.Q('karyawan.pilihan', {}, { ttl: 120000 }); };
  UI.salinTeks = function (t) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { UI.toast('Disalin.', 'ok'); }, function () { UI.tanya('Salin manual', 'Tekan Ctrl+C', {}); }); };

  w.UI = UI;
  H._pasang(UI, null);
})(window);
