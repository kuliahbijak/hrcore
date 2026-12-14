/* =====================================================================
 * HR-Core · Inti logika bersama (server GAS + mode demo peramban)
 *
 * Kontrak adaptor CC.env (disediakan Kode.gs di server, demo.js di peramban):
 *   db: { all(t), get(t,id), insert(t,rows), update(t,id,patch), hapus(t,id), append(t,rows), tail(t,n), ada(t) }
 *   now() → Date · uuid() · hmac(str) → base64url HMAC-SHA256(SESSION_SECRET)
 *   hmacKey(str,key) → base64 · sha512hex(str) · b64url(str) · unb64url(str)
 *   prop(k) · setProp(k,v) · delProp(k) · adaRahasia(k) · seq(nama) → bilangan berikutnya
 *   cacheGet(k) · cachePut(k,v,detik) · cacheDel(k) · antreanBaru() · lock(fn) · sleep(ms)
 *   simpanBerkas({nama,mime,base64,folder,publik}) → {id,url} · ambilBerkas(id) → {nama,mime,base64}
 *   pdfDariHtml(html,nama) → {base64} | null · http({url,method,headers,payload,json}) → {code,body}
 *   mode: 'server' | 'demo'
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var u = CC.u, K = CC.K;
  CC.APP = 'HR-Core';

  /* ================== Galat ================== */
  CC.galat = function (code, message, fields) { var e = new Error(message); e.code = code; if (fields) e.fields = fields; return e; };
  function G(code, msg, f) { return CC.galat(code, msg, f); }

  /* ================== Utilitas umum ================== */
  u.n = function (v) { var x = Number(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isFinite(x) ? x : 0; };
  u.int = function (v) { return Math.round(u.n(v)); };
  u.str = function (v) { return v == null ? '' : String(v); };
  u.bersih = function (v, maks) {
    var s = u.str(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
    return s.length > (maks || 500) ? s.slice(0, maks || 500) : s;
  };
  u.esc = function (s) { return u.str(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  u.ya = function (v) { v = u.str(v).toUpperCase(); return v === 'YA' || v === '1' || v === 'TRUE' || v === 'Y'; };
  u.json = function (s, def) { try { var o = typeof s === 'string' ? JSON.parse(s) : s; return o == null ? def : o; } catch (e) { return def; } };
  u.pilih = function (o, keys) { var r = {}; keys.forEach(function (k) { if (o && o[k] !== undefined) r[k] = o[k]; }); return r; };
  u.kelompok = function (arr, f) { var m = {}; arr.forEach(function (x) { var k = f(x); (m[k] = m[k] || []).push(x); }); return m; };
  u.peta = function (arr, k) { var m = {}; arr.forEach(function (x) { m[x[k || 'id']] = x; }); return m; };
  u.jumlah = function (arr, f) { var s = 0; arr.forEach(function (x) { s += u.n(typeof f === 'function' ? f(x) : x[f]); }); return s; };
  u.bulat = function (x, d) { var p = Math.pow(10, d || 0); return Math.round(u.n(x) * p) / p; };
  u.rp = function (n) {
    var neg = n < 0, s = String(Math.round(Math.abs(u.n(n)))), out = '';
    while (s.length > 3) { out = '.' + s.slice(-3) + out; s = s.slice(0, -3); }
    return (neg ? '-Rp' : 'Rp') + s + out;
  };
  u.isi = function (tpl, v) { return u.str(tpl).replace(/\{(\w+)\}/g, function (m, k) { return v[k] == null ? '' : String(v[k]); }); };
  u.samaAman = function (a, b) {
    a = u.str(a); b = u.str(b); if (a.length !== b.length) return false;
    var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0;
  };
  u.acak = function (n, huruf) {
    huruf = huruf || 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    var s = '';
    while (s.length < n) {
      var h = CC.env.uuid().replace(/-/g, '');
      for (var i = 0; i + 1 < h.length && s.length < n; i += 2) s += huruf[parseInt(h.substr(i, 2), 16) % huruf.length];
    }
    return s;
  };
  u.sandiAcak = function (n) { var s = u.acak(n || 10); return /\d/.test(s) && /[A-Za-z]/.test(s) ? s : u.sandiAcak(n); };
  u.hashSandi = function (pass, salt) { var h = String(pass); for (var i = 0; i < 300; i++) h = CC.env.hmacKey(h + salt, salt); return h; };

  /* ID: PREFIX-XXXXXXXXXX (heksadesimal acak) */
  K.PREFIX = { Karyawan: 'KRY', Riwayat_Jabatan: 'RJB', Kontak_Darurat: 'KDR', Dokumen_Karyawan: 'DOK', Perubahan_Data: 'PRB',
    Jadwal_Shift: 'SHF', Penugasan_Shift: 'PSF', Lokasi_Kantor: 'LOK', Hari_Libur: 'LBR', Pengajuan: 'PGJ', Saldo_Cuti: 'SLD',
    Master_Jenis_Cuti: 'JCT', Master_Kompetensi: 'KMP', Matriks_Target: 'MTX', Penilaian_Kompetensi: 'PKM', Katalog_Training: 'TRN',
    Sesi_Training: 'SSI', Peserta_Training: 'PST', Sertifikat: 'SRT', Anggaran_Training: 'ANG', Periode_Penilaian: 'PRD',
    Penilaian: 'PNL', Feedback_1on1: 'FDB', Lowongan: 'LWG', Pelamar: 'PLM', Tahap_Seleksi: 'THP', Checklist_Onboarding: 'ONB',
    Komponen_Gaji: 'KGJ', Master_Komponen: 'MKP', Kasbon: 'KSB', Periode_Payroll: 'PAY', Rekap_Gaji: 'RKG', Tagihan: 'TGH',
    Transaksi_Gateway: 'TRX', Master_Struktur: 'STR', Akun_Pengguna: 'AKN', Pengumuman: 'PNG', Pustaka_Kebijakan: 'KBJ',
    Konfirmasi_Baca: 'KFB', Notifikasi: 'NTF', Audit_Log: 'LOG', AntrianNotif: 'ANT', BlastWA: 'BLW', CRM_Kontak: 'KTK',
    CRM_Interaksi: 'INT', Antrean_Job: 'JOB', Absensi: 'ABS' };
  u.id = function (tab) {
    var p = K.PREFIX[tab] || (/^Absensi_/.test(tab) ? 'ABS' : String(tab).slice(0, 3).toUpperCase());
    return p + '-' + CC.env.uuid().replace(/-/g, '').slice(0, 10).toUpperCase();
  };
  u.kodeUrut = function (prefix, digit) {        // mis. CT-2612-0007 (nomor urut per bulan)
    var w = u.waktu(), ym = w.tgl.slice(2, 4) + w.tgl.slice(5, 7), n = CC.env.seq(prefix + ym);
    return prefix + '-' + ym + '-' + ('000000' + n).slice(-(digit || 4));
  };

  /* ================== Waktu (zona tetap dari Pengaturan, sama di server & peramban) ================== */
  u.offset = function () { var o = Number(CC.set('ZONA_OFFSET', '7')); return isFinite(o) ? o : 7; };
  u.waktu = function (d) {
    d = d || CC.env.now();
    var l = new Date(d.getTime() + u.offset() * 3600e3).toISOString();
    return { ts: d.getTime(), iso: d.toISOString(), tgl: l.slice(0, 10), jam: l.slice(11, 19), hm: l.slice(11, 16), lokal: l.slice(0, 10) + ' ' + l.slice(11, 19) };
  };
  u.hariIni = function () { return u.waktu().tgl; };
  u.tglD = function (tgl) { return new Date(String(tgl).slice(0, 10) + 'T00:00:00Z'); };
  u.tglS = function (d) { return d.toISOString().slice(0, 10); };
  u.tambahHari = function (tgl, n) { var d = u.tglD(tgl); d.setUTCDate(d.getUTCDate() + n); return u.tglS(d); };
  u.tambahBulan = function (tgl, n) { var d = u.tglD(tgl); d.setUTCMonth(d.getUTCMonth() + n); return u.tglS(d); };
  u.selisihHari = function (a, b) { return Math.round((u.tglD(b) - u.tglD(a)) / 864e5); };
  u.hari = function (tgl) { return u.tglD(tgl).getUTCDay(); };
  u.validTgl = function (s) { return /^\d{4}-\d{2}-\d{2}$/.test(u.str(s)) && !isNaN(u.tglD(s)); };
  u.validJam = function (s) { return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(u.str(s)); };
  u.menit = function (hm) { var p = u.str(hm).split(':'); return u.n(p[0]) * 60 + u.n(p[1]) + u.n(p[2]) / 60; };
  u.hariBulan = function (tahun, bulan) { return new Date(Date.UTC(tahun, bulan, 0)).getUTCDate(); };
  u.rentang = function (a, b) { var out = [], d = a; var guard = 0; while (d <= b && guard++ < 800) { out.push(d); d = u.tambahHari(d, 1); } return out; };
  u.BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  u.tglIndo = function (tgl) { if (!u.validTgl(tgl)) return u.str(tgl); var p = tgl.split('-'); return Number(p[2]) + ' ' + u.BULAN[Number(p[1]) - 1] + ' ' + p[0]; };
  u.jarak = function (la1, lo1, la2, lo2) {        // meter (haversine)
    var R = 6371000, r = Math.PI / 180, dLa = (la2 - la1) * r, dLo = (lo2 - lo1) * r;
    var a = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  };

  /* ================== Validasi ================== */
  u.hp08 = function (v) {
    var s = u.str(v).trim().replace(/\.0+$/, '').replace(/[^0-9+]/g, '').replace(/^\+/, '');
    if (!s) return '';
    if (s.indexOf('62') === 0) s = '0' + s.substring(2); else if (s.indexOf('8') === 0) s = '0' + s;
    return s;
  };
  u.hp62 = function (v) { var s = u.hp08(v); return s ? (s[0] === '0' ? '62' + s.substring(1) : s) : ''; };
  u.hpValid = function (v) { return /^08\d{8,12}$/.test(u.hp08(v)); };
  u.emailValid = function (e) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(u.str(e).trim()); };
  u.wajib = function (p, peta) {
    var f = {};
    Object.keys(peta).forEach(function (k) { if (p[k] === undefined || p[k] === null || u.str(p[k]).trim() === '') f[k] = peta[k] + ' wajib diisi.'; });
    if (Object.keys(f).length) throw G('VALIDATION', 'Lengkapi isian yang wajib.', f);
  };
  u.cekEmail = function (p, k) { if (p[k] && !u.emailValid(p[k])) { var f = {}; f[k] = 'Format email tidak valid.'; throw G('VALIDATION', 'Format email tidak valid.', f); } };
  u.cekHp = function (p, k) { if (p[k] && !u.hpValid(p[k])) { var f = {}; f[k] = 'Nomor HP tidak valid (contoh 0812xxxxxxxx).'; throw G('VALIDATION', 'Nomor HP tidak valid.', f); } };
  u.cekTgl = function (p, k, label) { if (p[k] && !u.validTgl(p[k])) { var f = {}; f[k] = (label || 'Tanggal') + ' tidak valid.'; throw G('VALIDATION', (label || 'Tanggal') + ' tidak valid.', f); } };

  /* Redaksi rahasia untuk log/audit */
  var POLA_RAHASIA = /(token|password|passwd|sandi|secret|rahasia|credential|kredensial|api[_-]?key|apikey|hash|salt|authorization|otp|pin|server_key|signature)/i;
  u.redaksi = function (o, d) {
    d = d || 0;
    if (o === null || typeof o !== 'object' || d > 4) return o;
    if (Array.isArray(o)) return o.map(function (x) { return u.redaksi(x, d + 1); });
    var out = {};
    Object.keys(o).forEach(function (k) { out[k] = POLA_RAHASIA.test(k) ? '[DISAMARKAN]' : (/^(base64|data|foto|selfie)$/i.test(k) && u.str(o[k]).length > 200 ? '[berkas]' : u.redaksi(o[k], d + 1)); });
    return out;
  };
  u.ringkas = function (o, maks) { if (o == null || o === '') return ''; try { var s = typeof o === 'string' ? o : JSON.stringify(u.redaksi(o)); return s.length > (maks || 900) ? s.slice(0, (maks || 900) - 1) + '…' : s; } catch (e) { return ''; } };

  /* ================== Memo per eksekusi ================== */
  CC._m = {};
  CC.resetMemo = function () { CC._m = {}; };
  function memo(k, f) { if (!(k in CC._m)) CC._m[k] = f(); return CC._m[k]; }
  CC.memo = memo;
  /* Hapus memo yang bergantung pada tabel t (kunci memo berawalan 'Tabel|') */
  CC.invalidasi = function (t) { var p = String(t) + '|'; Object.keys(CC._m).forEach(function (k) { if (k.indexOf(p) === 0) delete CC._m[k]; }); };

  /* ================== Pengaturan & parameter ================== */
  CC.set = function (k, def) {
    var m = memo('Pengaturan|set', function () { var o = {}, rows = []; try { rows = CC.env.db.all('Pengaturan'); } catch (e) { rows = []; } rows.forEach(function (r) { o[r.id] = r.nilai; }); return o; });
    var v = m[k];
    if (v === undefined || v === null || v === '') {
      if (def !== undefined) return def;
      var d = K.PENGATURAN.filter(function (x) { return x[0] === k; })[0];
      return d ? d[1] : '';
    }
    return String(v);
  };
  CC.setSimpan = function (k, v) {
    var ada = CC.env.db.get('Pengaturan', k);
    if (ada) CC.env.db.update('Pengaturan', k, { nilai: String(v) });
    else {
      var d = K.PENGATURAN.filter(function (x) { return x[0] === k; })[0];
      CC.env.db.insert('Pengaturan', [{ id: k, nilai: String(v), keterangan: d ? d[2] : '' }]);
    }
    CC.invalidasi('Pengaturan');
  };
  CC.param = function (k) {
    var m = memo('Parameter_Pajak_BPJS|param', function () { var o = {}; CC.env.db.all('Parameter_Pajak_BPJS').forEach(function (r) { o[r.id] = r.nilai; }); return o; });
    if (m[k] !== undefined && m[k] !== '') return String(m[k]);
    var d = K.PARAMETER.filter(function (x) { return x[0] === k; })[0];
    return d ? d[2] : '';
  };
  CC.paramN = function (k) { return u.n(CC.param(k)); };

  /* ================== Data bantu (memo) ================== */
  CC.kmap = function () { return memo('Karyawan|kmap', function () { return u.peta(CC.env.db.all('Karyawan')); }); };
  CC.karyawan = function (id) { return CC.kmap()[id] || null; };
  CC.akunPerKaryawan = function () { return memo('Akun_Pengguna|akunK', function () { var m = {}; CC.env.db.all('Akun_Pengguna').forEach(function (a) { if (a.id_karyawan) m[a.id_karyawan] = a; }); return m; }); };
  CC.nama = function (idK) { var k = CC.karyawan(idK); return k ? k.nama : ''; };
  CC.timIds = function (me) {
    return memo('Karyawan|tim_' + me.id_karyawan, function () {
      var s = {}; if (!me.id_karyawan) return s;
      CC.env.db.all('Karyawan').forEach(function (k) { if (k.id_atasan === me.id_karyawan && k.status_aktif !== 'Nonaktif') s[k.id] = 1; });
      return s;
    });
  };
  CC.isHR = function (me) { return me && (me.peran === 'SA' || me.peran === 'HR'); };
  /* Bolehkah 'me' melihat data karyawan idK? */
  CC.boleh = function (me, idK) {
    if (!me) return false;
    if (CC.isHR(me)) return true;
    if (idK && idK === me.id_karyawan) return true;
    if (me.peran === 'MGR') return !!CC.timIds(me)[idK];
    return false;
  };
  CC.wajibBoleh = function (me, idK) { if (!CC.boleh(me, idK)) throw G('FORBIDDEN', 'Anda tidak memiliki akses ke data karyawan ini.'); };
  /* Daftar id karyawan dalam lingkup 'me' (null = semua) */
  CC.lingkup = function (me) {
    if (CC.isHR(me)) return null;
    var s = {}; if (me.id_karyawan) s[me.id_karyawan] = 1;
    if (me.peran === 'MGR') Object.keys(CC.timIds(me)).forEach(function (k) { s[k] = 1; });
    return s;
  };
  CC.saring = function (me, rows, kolom) { var l = CC.lingkup(me); if (!l) return rows; kolom = kolom || 'id_karyawan'; return rows.filter(function (r) { return l[r[kolom]]; }); };
  CC.wajibKaryawan = function (me) { if (!me.id_karyawan) throw G('VALIDATION', 'Akun Anda belum terhubung ke data karyawan. Hubungi HR.'); return CC.karyawan(me.id_karyawan); };

  /* ================== CRUD bantu ================== */
  function adaMeta(t) { var s = CC.skema(t); return s && s.cols.indexOf('updated_at') > -1; }
  CC.baru = function (t, obj, me) {
    obj.id = obj.id || u.id(t);
    if (adaMeta(t)) { var w = u.waktu().lokal; obj.created_at = obj.created_at || w; obj.updated_at = w; obj.updated_by = me ? me.email || me.id : 'sistem'; }
    CC.env.db.insert(t, [obj]);
    CC.invalidasi(t);
    return obj;
  };
  CC.ubah = function (t, id, patch, me) {
    if (adaMeta(t)) { patch.updated_at = u.waktu().lokal; patch.updated_by = me ? me.email || me.id : 'sistem'; }
    CC.env.db.update(t, id, patch);
    CC.invalidasi(t);
    return CC.env.db.get(t, id);
  };
  CC.hapus = function (t, id) { CC.env.db.hapus(t, id); CC.invalidasi(t); };
  CC.wajibAda = function (t, id, label) { var r = CC.env.db.get(t, id); if (!r) throw G('NOT_FOUND', (label || 'Data') + ' tidak ditemukan.'); return r; };

  /* ================== Audit ================== */
  CC.audit = function (me, aksi, modul, idObj, sebelum, sesudah) {
    CC.env.db.append('Audit_Log', [{ id: u.id('Audit_Log'), waktu: u.waktu().lokal, id_pengguna: me ? me.id : 'publik', nama: me ? me.nama : 'Publik',
      aksi: aksi, modul: modul, id_objek: idObj || '', nilai_sebelum: u.ringkas(sebelum), nilai_sesudah: u.ringkas(sesudah) }]);
  };

  /* ================== Notifikasi ================== */
  CC.notifApp = function (idAkunList, judul, pesan, tautan) {
    var w = u.waktu().lokal, rows = [];
    (idAkunList || []).forEach(function (id) { if (id) rows.push({ id: u.id('Notifikasi'), id_akun: id, judul: u.bersih(judul, 120), pesan: u.bersih(pesan, 300), tautan: tautan || '', dibaca: '', waktu: w }); });
    if (rows.length) CC.env.db.append('Notifikasi', rows);
  };
  CC.matriksNotif = function () {
    var simpan = u.json(CC.set('NOTIF_MATRIKS', '{}'), {}) || {}, out = {};
    Object.keys(K.NOTIF_EVENTS).forEach(function (k) {
      var d = K.NOTIF_EVENTS[k], s = simpan[k] || {};
      out[k] = { kode: k, label: d.label, wa: s.wa !== undefined ? !!s.wa : d.wa, email: s.email !== undefined ? !!s.email : d.email,
        subjek: s.subjek || d.subjek, pesan: s.pesan || d.pesan, subjekDefault: d.subjek, pesanDefault: d.pesan };
    });
    return out;
  };
  CC.waAktif = function () { return CC.set('NOTIF_WA_AKTIF', 'TIDAK') === 'YA' && CC.env.adaRahasia('FONNTE_TOKEN'); };
  CC.emailAktif = function () { return CC.set('NOTIF_EMAIL_AKTIF', 'YA') === 'YA'; };
  CC.barisAntrian = function (kanal, tujuan, nama, subjek, pesan, event, refId, blastId, lampiran) {
    return { id: u.id('AntrianNotif'), kanal: kanal, tujuan: tujuan, nama_penerima: nama || '', subjek: subjek || '', pesan: pesan, event: event || '',
      ref_id: refId || '', blast_id: blastId || '', status: 'Antri', percobaan: 0, respon: '', dibuat: u.waktu().lokal, dikirim: '', lampiran: lampiran || '' };
  };
  /* daftar: [{penerima:{nama,hp,email}, vars:{}, refId, lampiran}] — tidak pernah melempar galat */
  CC.notifKirim = function (event, daftar) {
    try {
      var waOn = CC.waAktif(), emOn = CC.emailAktif();
      if (!waOn && !emOn) return 0;
      var m = CC.matriksNotif()[event];
      if (!m || (!m.wa && !m.email)) return 0;
      var dasar = { institusi: CC.set('NAMA_PERUSAHAAN'), link: CC.set('APP_URL', ''), app: CC.APP }, rows = [];
      daftar.forEach(function (d) {
        var p = d.penerima || {}, v = Object.assign({}, dasar, { nama: p.nama || 'Bapak/Ibu' }, d.vars || {});
        if (waOn && m.wa && u.hpValid(p.hp)) rows.push(CC.barisAntrian('WA', u.hp62(p.hp), p.nama, '', u.isi(m.pesan, v), event, d.refId, '', ''));
        if (emOn && m.email && u.emailValid(p.email)) rows.push(CC.barisAntrian('EMAIL', u.str(p.email).trim(), p.nama, u.isi(m.subjek, v), u.isi(m.pesan, v), event, d.refId, '', d.lampiran || ''));
      });
      if (!rows.length) return 0;
      CC.env.db.append('AntrianNotif', rows);
      CC.env.antreanBaru(rows.length);
      return rows.length;
    } catch (e) { return 0; }
  };
  /* Beri tahu karyawan: notifikasi dalam aplikasi + WA/email sesuai matriks */
  CC.beriTahu = function (idKaryawanList, event, varsFn, app) {
    var akunK = CC.akunPerKaryawan(), daftar = [], akunIds = [];
    (idKaryawanList || []).forEach(function (idK) {
      var k = CC.karyawan(idK); if (!k) return;
      var a = akunK[idK]; if (a) akunIds.push(a.id);
      var v = typeof varsFn === 'function' ? varsFn(k) : (varsFn || {});
      daftar.push({ penerima: { nama: k.nama, hp: k.no_hp, email: k.email || (a && a.email) }, vars: v, refId: app && app.ref, lampiran: app && app.lampiran });
    });
    if (app && app.judul) CC.notifApp(akunIds, app.judul, app.pesan || '', app.tautan || '');
    if (event) CC.notifKirim(event, daftar);
  };
  CC.idHR = function () { return CC.env.db.all('Akun_Pengguna').filter(function (a) { return (a.peran === 'HR' || a.peran === 'SA') && a.status_aktif === 'Aktif'; }); };
  CC.beriTahuHR = function (event, vars, app) {
    var hr = CC.idHR();
    CC.notifApp(hr.map(function (a) { return a.id; }), app.judul, app.pesan || '', app.tautan || '');
    if (event) CC.notifKirim(event, hr.map(function (a) { var k = a.id_karyawan ? CC.karyawan(a.id_karyawan) : null;
      return { penerima: { nama: a.nama, hp: k ? k.no_hp : '', email: a.email }, vars: vars || {} }; }));
  };

  /* ================== Token sesi HMAC (tanpa penyimpanan) ================== */
  CC.buatToken = function (akun, darurat) {
    var now = CC.env.now().getTime(), jam = Number(CC.set('SESI_JAM', '72')) || 72;
    var p = { u: akun.id, r: akun.peran, i: now, x: now + jam * 3600e3 }; if (darurat) p.d = 1;
    var body = CC.env.b64url(JSON.stringify(p));
    return body + '.' + CC.env.hmac(body);
  };
  CC.verifikasiToken = function (tok, sesi) {
    if (!tok) return null;
    var parts = String(tok).split('.'); if (parts.length !== 2) return null;
    if (!u.samaAman(CC.env.hmac(parts[0]), parts[1])) return null;
    var p; try { p = JSON.parse(CC.env.unb64url(parts[0])); } catch (e) { return null; }
    var now = CC.env.now().getTime(); if (!p.x || p.x < now) return null;
    var me;
    if (p.d) {
      if (p.i < Number(CC.env.prop('REV_darurat') || 0)) return null;
      me = { id: 'darurat', peran: 'SA', nama: 'Akses Darurat', email: 'darurat', id_karyawan: '', darurat: true };
    } else {
      var a = CC.env.db.get('Akun_Pengguna', p.u);
      if (!a || a.status_aktif !== 'Aktif' || a.peran !== p.r) return null;
      if (a.rev_at && p.i < Number(a.rev_at)) return null;
      me = { id: a.id, peran: a.peran, nama: a.nama, email: a.email, id_karyawan: a.id_karyawan, wajibGanti: u.ya(a.wajib_ganti_sandi) };
    }
    if (sesi && now - p.i > (p.x - p.i) / 2) sesi.tokenBaru = CC.buatToken({ id: me.id, peran: me.peran }, p.d);
    return me;
  };

  /* ================== Dispatcher (RBAC + kunci untuk aksi tulis) ==================
   * Registrasi aksi: CC.A['modul.aksi'] = { roles:[...], tulis:true|false|'manual', publik:bool, fn(ctx,p) }
   *  - tulis:true     → seluruh fn dijalankan di dalam kunci (lock pendek), lalu flush
   *  - tulis:'manual' → fn memanggil ctx.kunci(fn2) sendiri (untuk kerja jaringan di luar kunci)
   */
  function gagal(code, message, fields) { var r = { ok: false, error: { code: code, message: message } }; if (fields) r.error.fields = fields; return r; }
  CC.gagal = gagal;
  CC.handle = function (req) {
    CC.resetMemo();
    var a = CC.A[req.action];
    if (!a) return gagal('VALIDATION', 'Aksi tidak dikenal: ' + req.action);
    var p = req.payload || {}, sesi = {};
    var ctx = { me: null, pesan: null, sesi: sesi, token: req.token,
      audit: function (aksi, modul, id, sbl, ssd) { CC.audit(ctx.me, aksi, modul, id, sbl, ssd); },
      kunci: function (fn) { return CC.env.lock(function () { CC.resetMemo(); return fn(); }); } };
    try {
      if (!a.publik) {
        var me = CC.verifikasiToken(req.token, sesi);
        if (!me) return gagal('AUTH_REQUIRED', 'Sesi Anda berakhir. Silakan masuk kembali.');
        if (a.roles && a.roles.indexOf(me.peran) < 0) return gagal('FORBIDDEN', 'Anda tidak memiliki akses ke fitur ini.');
        ctx.me = me;
      }
      var data = a.tulis === true ? ctx.kunci(function () { return a.fn(ctx, p); }) : a.fn(ctx, p);
      /* Galat "lunak": perubahan tetap tersimpan (mis. penghitung gagal) tetapi respons berupa galat */
      if (data && data.__galat) return gagal(data.__galat.code, data.__galat.message, data.__galat.fields);
      var res = { ok: true, data: data === undefined ? null : data };
      if (ctx.pesan) res.pesan = ctx.pesan;
      if (sesi.tokenBaru) res.tokenBaru = sesi.tokenBaru;
      return res;
    } catch (e) {
      if (e && e.code) return gagal(e.code, e.message, e.fields);
      if (typeof console !== 'undefined') console.error('[' + req.action + '] ' + (e && e.stack || e));
      return gagal('SERVER', 'Terjadi kesalahan di server: ' + (e && e.message || e));
    }
  };
  /* Aksi yang hanya membaca (untuk batch & cache) */
  CC.aksiBaca = function (nama) { var a = CC.A[nama]; return !!a && !a.tulis; };

  /* ================== Hari kerja & shift ================== */
  CC.libur = function () { return memo('Hari_Libur|libur', function () { var m = {}; CC.env.db.all('Hari_Libur').forEach(function (r) { m[r.tanggal] = r; }); return m; }); };
  CC.shiftKaryawan = function (idK, tgl) {
    var peta = memo('Penugasan_Shift|peta', function () { var m = {}; CC.env.db.all('Penugasan_Shift').forEach(function (p) { (m[p.id_karyawan] = m[p.id_karyawan] || []).push(p); }); return m; });
    var asg = (peta[idK] || []).filter(function (p) { return (!p.tgl_mulai || p.tgl_mulai <= tgl) && (!p.tgl_selesai || p.tgl_selesai >= tgl); });
    var id = asg.length ? asg[asg.length - 1].id_shift : (CC.karyawan(idK) || {}).id_shift;
    var sh = id ? CC.env.db.get('Jadwal_Shift', id) : null;
    if (!sh) sh = memo('Jadwal_Shift|bawaan', function () { return CC.env.db.all('Jadwal_Shift').filter(function (s) { return u.ya(s.aktif); })[0] || null; });
    return sh || { id: '', nama: 'Reguler', jam_masuk: '08:00', jam_pulang: '17:00', toleransi_menit: 10, hari_kerja: CC.set('HARI_KERJA') };
  };
  CC.hariKerja = function (tgl, shift) {
    var hkS = u.str((shift && shift.hari_kerja) || CC.set('HARI_KERJA'));
    return hkS.indexOf(String(u.hari(tgl))) > -1 && !CC.libur()[tgl];
  };
  CC.hitungHariKerja = function (mulai, selesai, shift) { return u.rentang(mulai, selesai).filter(function (d) { return CC.hariKerja(d, shift); }).length; };
})(CC);
