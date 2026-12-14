/* =====================================================================
 * HR-Core · Penggajian (Payroll)
 *  Draft → Terverifikasi → Final (terkunci, kasbon dipotong) → Terbit (slip PDF + email)
 *  Proses per batch (aman dari batas 6 menit). Parameter BPJS/PPh 21 dari tabel.
 *  CATATAN: rumus wajib diverifikasi HR/konsultan pajak & diuji paralel 1 siklus.
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var A = CC.A, u = CC.u;
  var R = { SEMUA: ['SA', 'HR', 'MGR', 'KRY'], HR: ['SA', 'HR'], HRM: ['SA', 'HR', 'MGR'], SA: ['SA'] };
  function G(c, m, f) { return CC.galat(c, m, f); }
  function db() { return CC.env.db; }
  var P = function (k) { return CC.paramN(k); };

  /* ---------- PPh 21 ---------- */
  CC.kategoriTer = function (ptkp) { ptkp = u.str(ptkp || 'TK/0').toUpperCase(); return ['TK/0', 'TK/1', 'K/0'].indexOf(ptkp) > -1 ? 'A' : ptkp === 'K/3' ? 'C' : 'B'; };
  CC.tarifTer = function (kat, bruto) {
    var tab = u.json(CC.param('TER_' + kat), []);
    for (var i = 0; i < tab.length; i++) { if (!tab[i][0] || bruto <= tab[i][0]) return u.n(tab[i][1]); }
    return tab.length ? u.n(tab[tab.length - 1][1]) : 0;
  };
  CC.ptkpTahun = function (ptkp) {
    var s = u.str(ptkp || 'TK/0').toUpperCase(), n = Math.min(3, u.int(s.split('/')[1]));
    return P('PTKP_DASAR') + (s.indexOf('K/') === 0 ? P('PTKP_KAWIN') : 0) + n * P('PTKP_TANGGUNGAN');
  };
  CC.pasal17 = function (pkp) {
    var lap = u.json(CC.param('PASAL17'), []), sisa = Math.max(0, pkp), bawah = 0, pajak = 0;
    for (var i = 0; i < lap.length && sisa > 0; i++) {
      var atas = lap[i][0] || Infinity, lebar = atas - bawah, kena = Math.min(sisa, lebar);
      pajak += kena * u.n(lap[i][1]) / 100; sisa -= kena; bawah = atas;
    }
    return Math.floor(pajak);
  };

  /* ---------- Hitung satu karyawan untuk satu periode ---------- */
  CC.hitungGaji = function (k, komp, per, bantu) {
    var th = u.int(per.tahun), bl = u.int(per.bulan), ym = th + '-' + ('0' + bl).slice(-2), n = u.hariBulan(th, bl);
    var awal = ym + '-01', akhir = ym + '-' + ('0' + n).slice(-2), hariIni = u.hariIni(), batasHitung = akhir < hariIni ? akhir : hariIni;
    var sh = CC.shiftKaryawan(k.id, awal);
    var hk = 0, hkAktif = 0, hadir = 0, alpa = 0, cuti = 0, telat = 0;
    u.rentang(awal, akhir).forEach(function (tgl) {
      if (!CC.hariKerja(tgl, CC.shiftKaryawan(k.id, tgl))) return;
      hk++;
      if ((k.tgl_masuk && tgl < k.tgl_masuk) || (k.tgl_keluar && tgl > k.tgl_keluar)) return;
      hkAktif++;
      if (tgl > batasHitung) return;
      var st = CC.statusHarian(k, tgl, hariIni);
      if (st.s === 'Hadir' || st.s === 'Terlambat') { hadir++; telat += st.r ? u.n(st.r.menit_terlambat) : 0; }
      else if (st.s === 'Alpa') alpa++;
      else if (st.s === 'Cuti' || st.s === 'Izin' || st.s === 'Sakit') cuti++;
    });
    var faktor = hk ? Math.min(1, hkAktif / hk) : 1;                       // prorata karyawan baru/keluar
    var gp = Math.round(u.n(komp.gaji_pokok) * faktor), tt = Math.round(u.n(komp.tunjangan_tetap) * faktor), ttt = u.n(komp.tunjangan_tidak_tetap);
    var makan = u.n(komp.uang_makan_per_hari) * hadir, transport = u.n(komp.uang_transport_per_hari) * hadir;
    /* Lembur disetujui pada bulan ini */
    var lembur = db().all('Pengajuan').filter(function (p) { return p.id_karyawan === k.id && p.kategori === 'Lembur' && p.status === 'Disetujui' && u.str(p.tgl_mulai).slice(0, 7) === ym; });
    var jamLembur = 0, upahLembur = 0, upahJam = (u.n(komp.gaji_pokok) + u.n(komp.tunjangan_tetap)) / 173;
    lembur.forEach(function (p) {
      var j = u.n(p.durasi_jam); jamLembur += j;
      if (CC.param('LEMBUR_MODE') === 'FLAT') { upahLembur += j * P('LEMBUR_FLAT_PER_JAM'); return; }
      var kerja = CC.hariKerja(p.tgl_mulai, CC.shiftKaryawan(k.id, p.tgl_mulai)), x = 0;
      if (kerja) x = Math.min(j, 1) * 1.5 + Math.max(0, j - 1) * 2;
      else x = Math.min(j, 8) * 2 + Math.min(Math.max(0, j - 8), 1) * 3 + Math.max(0, j - 9) * 4;
      upahLembur += x * upahJam;
    });
    upahLembur = Math.round(upahLembur);
    /* Potongan absensi */
    var potTelat = Math.round(telat * P('POTONGAN_TERLAMBAT_PER_MENIT'));
    var potAlpa = u.ya(CC.param('POTONGAN_ALPA')) && hk ? Math.round(u.n(komp.gaji_pokok) / hk * alpa) : 0;
    /* BPJS */
    var upah = gp + tt, ikutKes = komp.ikut_bpjs_kes !== 'TIDAK', ikutTk = komp.ikut_bpjs_tk !== 'TIDAK';
    var dasarKes = Math.min(upah, P('BPJS_KES_BATAS') || upah), dasarJp = Math.min(upah, P('BPJS_JP_BATAS') || upah);
    var kesK = ikutKes ? Math.round(dasarKes * P('BPJS_KES_KRY') / 100) : 0, kesP = ikutKes ? Math.round(dasarKes * P('BPJS_KES_PRS') / 100) : 0;
    var jhtK = ikutTk ? Math.round(upah * P('BPJS_JHT_KRY') / 100) : 0, jhtP = ikutTk ? Math.round(upah * P('BPJS_JHT_PRS') / 100) : 0;
    var jpK = ikutTk ? Math.round(dasarJp * P('BPJS_JP_KRY') / 100) : 0, jpP = ikutTk ? Math.round(dasarJp * P('BPJS_JP_PRS') / 100) : 0;
    var jkk = ikutTk ? Math.round(upah * P('BPJS_JKK_PRS') / 100) : 0, jkm = ikutTk ? Math.round(upah * P('BPJS_JKM_PRS') / 100) : 0;
    var premi = jkk + jkm + kesP;                                           // premi dibayar perusahaan = penghasilan (objek PPh)
    var pendapatan = gp + tt + ttt + makan + transport + upahLembur;
    var bruto = Math.max(0, pendapatan + premi - potTelat - potAlpa);
    /* PPh 21: TER Jan–Nov; Desember tarif Pasal 17 setahun dikurangi yang sudah dipotong */
    var kat = CC.kategoriTer(k.ptkp), tarif = 0, pph = 0, catatan = [];
    if (CC.param('PPH_METODE') !== 'NONE') {
      var lalu = (bantu.ytd && bantu.ytd[k.id]) || { bruto: 0, pph: 0, iuran: 0, bulan: 0 };
      var awalTh = k.tgl_masuk && k.tgl_masuk > th + '-01-01' ? k.tgl_masuk : th + '-01-01';
      var bulanSeharusnya = bl === 12 ? Math.max(0, 11 - Number(awalTh.slice(5, 7)) + 1) : 0;   // bulan Jan–Nov yang seharusnya tercatat
      if (bl < 12 || lalu.bulan < bulanSeharusnya) {
        tarif = CC.tarifTer(kat, bruto); pph = Math.floor(bruto * tarif / 100);
        if (bl === 12) catatan.push('Data Jan–Nov di aplikasi belum lengkap (' + lalu.bulan + '/' + bulanSeharusnya + ' bln): PPh Desember dihitung TER — lakukan rekonsiliasi tahunan manual');
      } else {
        var brutoTh = lalu.bruto + bruto, iuranTh = lalu.iuran + jhtK + jpK, bulanKerja = lalu.bulan + 1;
        var bj = Math.min(brutoTh * P('PPH_BIAYA_JABATAN_PERSEN') / 100, P('PPH_BIAYA_JABATAN_MAKS_TAHUN') * bulanKerja / 12);
        var netto = brutoTh - bj - iuranTh, pkp = Math.max(0, Math.floor((netto - CC.ptkpTahun(k.ptkp)) / 1000) * 1000);
        pph = CC.pasal17(pkp) - lalu.pph; tarif = brutoTh ? u.bulat(pph / bruto * 100, 2) : 0;
        catatan.push('PPh Des = Pasal 17 atas PKP ' + u.rp(pkp) + ' dikurangi PPh Jan–Nov ' + u.rp(lalu.pph));
        if (pph < 0) catatan.push('Lebih potong ' + u.rp(-pph) + ' dikembalikan');
      }
    }
    /* Kasbon aktif: cicilan per bulan */
    var kasbon = (bantu.kasbon[k.id] || []).map(function (x) { return { id: x.id, potong: Math.min(u.n(x.cicilan_per_bulan), u.n(x.sisa)) }; }).filter(function (x) { return x.potong > 0; });
    var potKasbon = u.jumlah(kasbon, 'potong');
    var potongan = potTelat + potAlpa + potKasbon + kesK + jhtK + jpK + pph;
    var bersih = pendapatan - potongan;
    /* Deteksi anomali terhadap bulan lalu */
    var anomali = '', prev = bantu.prev[k.id], batas = u.n(CC.set('PAYROLL_ANOMALI_PERSEN', '20'));
    if (prev && u.n(prev.gaji_bersih) > 0) {
      var d = (bersih - u.n(prev.gaji_bersih)) / u.n(prev.gaji_bersih) * 100;
      if (Math.abs(d) >= batas) anomali = (d > 0 ? 'Naik ' : 'Turun ') + Math.round(Math.abs(d)) + '%';
    } else if (!prev && bantu.adaPrev) anomali = 'Baru';
    if (!u.n(komp.gaji_pokok)) anomali = anomali ? anomali + ' · Gaji pokok 0' : 'Gaji pokok 0';
    if (faktor < 1) catatan.push('Prorata ' + hkAktif + '/' + hk + ' hari kerja');
    return { id_karyawan: k.id, nip: k.nip, nama: k.nama, departemen: k.departemen, jabatan: k.jabatan, hari_kerja: hkAktif, hari_hadir: hadir, hari_alpa: alpa, hari_cuti: cuti,
      menit_terlambat: telat, jam_lembur: u.bulat(jamLembur, 2), gaji_pokok: gp, tunjangan_tetap: tt, tunjangan_tidak_tetap: ttt, uang_makan: makan, uang_transport: transport,
      upah_lembur: upahLembur, premi_perusahaan: premi, bruto_pajak: bruto, potongan_terlambat: potTelat, potongan_alpa: potAlpa, potongan_kasbon: potKasbon,
      bpjs_kes_kry: kesK, bpjs_jht_kry: jhtK, bpjs_jp_kry: jpK, bpjs_perusahaan: kesP + jhtP + jpP + jkk + jkm, pph21: pph, ter_kategori: kat, ter_tarif: tarif,
      total_pendapatan: pendapatan, total_potongan: potongan, gaji_bersih: bersih, anomali: anomali, catatan: catatan.join(' · '), rincian: JSON.stringify({ kasbon: kasbon, lembur: lembur.length }) };
  };
  function bantuPeriode(per) {
    var th = u.int(per.tahun), bl = u.int(per.bulan), kasbon = {}, prev = {}, ytd = {};
    db().all('Kasbon').forEach(function (x) { if (x.status === 'Aktif' && u.n(x.sisa) > 0) (kasbon[x.id_karyawan] = kasbon[x.id_karyawan] || []).push(x); });
    var pPrev = db().all('Periode_Payroll').filter(function (p) { var pb = u.int(p.bulan) - 1, pt = u.int(p.tahun); return (bl === 1 ? pt === th - 1 && pb === 11 : pt === th && pb === bl - 2); })[0];
    if (pPrev) db().all('Rekap_Gaji').forEach(function (r) { if (r.id_periode === pPrev.id) prev[r.id_karyawan] = r; });
    if (bl === 12) {
      var ids = {}; db().all('Periode_Payroll').forEach(function (p) { if (u.int(p.tahun) === th && u.int(p.bulan) < 12 && (p.status === 'Final' || p.status === 'Terbit')) ids[p.id] = 1; });
      db().all('Rekap_Gaji').forEach(function (r) { if (!ids[r.id_periode]) return; var y = ytd[r.id_karyawan] = ytd[r.id_karyawan] || { bruto: 0, pph: 0, iuran: 0, bulan: 0 }; y.bruto += u.n(r.bruto_pajak); y.pph += u.n(r.pph21); y.iuran += u.n(r.bpjs_jht_kry) + u.n(r.bpjs_jp_kry); y.bulan++; });
    }
    return { kasbon: kasbon, prev: prev, adaPrev: !!pPrev, ytd: ytd };
  }
  function pesertaPeriode(per) {
    var th = u.int(per.tahun), bl = u.int(per.bulan), awal = th + '-' + ('0' + bl).slice(-2) + '-01', akhir = th + '-' + ('0' + bl).slice(-2) + '-' + u.hariBulan(th, bl);
    return db().all('Karyawan').filter(function (k) { return (!k.tgl_masuk || k.tgl_masuk <= akhir) && (!k.tgl_keluar || k.tgl_keluar >= awal) && (k.status_aktif !== 'Nonaktif' || (k.tgl_keluar && k.tgl_keluar >= awal)); })
      .sort(function (a, b) { return u.str(a.nip).localeCompare(u.str(b.nip)); });
  }
  function komponenMap() { var m = {}; db().all('Komponen_Gaji').forEach(function (c) { m[c.id_karyawan] = c; }); return m; }
  function totalPeriode(per) {
    var rows = db().all('Rekap_Gaji').filter(function (r) { return r.id_periode === per.id; });
    return { total_bruto: u.jumlah(rows, 'total_pendapatan'), total_potongan: u.jumlah(rows, 'total_potongan'), total_bersih: u.jumlah(rows, 'gaji_bersih'),
      total_perusahaan: u.jumlah(rows, function (r) { return u.n(r.total_pendapatan) + u.n(r.bpjs_perusahaan); }), jumlah_karyawan: rows.length };
  }
  function labelPeriode(p) { return u.BULAN[u.int(p.bulan) - 1] + ' ' + p.tahun; }
  CC.labelPeriode = labelPeriode;

  /* ---------- Layar penggajian ---------- */
  A['payroll.periode'] = { roles: R.HR, fn: function (ctx, p) {
    var semua = db().all('Periode_Payroll').sort(function (a, b) { return (u.int(b.tahun) * 12 + u.int(b.bulan)) - (u.int(a.tahun) * 12 + u.int(a.bulan)); });
    var per = p.id ? semua.filter(function (x) { return x.id === p.id; })[0] : semua[0];
    if (!per) return { periode: semua.map(function (x) { return Object.assign({ label: labelPeriode(x) }, x); }), aktif: null, rows: [] };
    var rows = db().all('Rekap_Gaji').filter(function (r) { return r.id_periode === per.id; });
    var bank = {}; db().all('Karyawan').forEach(function (k) { bank[k.id] = { bank: k.bank, no_rekening: k.no_rekening, foto_url: k.foto_url, status_kepegawaian: k.status_kepegawaian }; });
    rows = rows.map(function (r) { return Object.assign({}, r, bank[r.id_karyawan] || {}, { rincian: u.json(r.rincian, {}) }); }).sort(function (a, b) { return u.str(a.nama).localeCompare(u.str(b.nama)); });
    var idx = semua.indexOf(per), lalu = semua[idx + 1];
    return { periode: semua.map(function (x) { return Object.assign({ label: labelPeriode(x) }, x); }), aktif: Object.assign({ label: labelPeriode(per), peserta: pesertaPeriode(per).length }, per),
      rows: rows, lalu: lalu ? Object.assign({ label: labelPeriode(lalu) }, lalu) : null };
  } };
  A['payroll.buatPeriode'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var bl = u.int(p.bulan), th = u.int(p.tahun);
    if (bl < 1 || bl > 12 || th < 2020) throw G('VALIDATION', 'Bulan/tahun tidak valid.');
    var ada = db().all('Periode_Payroll').filter(function (x) { return u.int(x.bulan) === bl && u.int(x.tahun) === th; })[0];
    if (ada) return ada;
    var r = CC.baru('Periode_Payroll', { bulan: bl, tahun: th, status: 'Draft', progres: 0, jumlah_karyawan: 0 }, ctx.me);
    ctx.audit('PAYROLL_PERIODE_BUAT', 'Penggajian', r.id, null, { periode: labelPeriode(r) });
    ctx.pesan = 'Periode ' + labelPeriode(r) + ' dibuat.'; return r;
  } };
  /* Proses per batch: klien memanggil berulang sampai selesai (indikator progres) */
  A['payroll.proses'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var per = CC.wajibAda('Periode_Payroll', p.id, 'Periode');
    if (per.status !== 'Draft') throw G('VALIDATION', 'Periode ' + per.status + ' terkunci. Kembalikan ke Draft untuk memproses ulang.');
    var peserta = pesertaPeriode(per), mulai = Math.max(0, u.int(p.mulai)), batch = Math.max(5, Math.min(100, u.int(CC.set('PAYROLL_BATCH', '40'))));
    var bagian = peserta.slice(mulai, mulai + batch), komp = komponenMap(), bantu = bantuPeriode(per);
    var ada = {}; db().all('Rekap_Gaji').forEach(function (r) { if (r.id_periode === per.id) ada[r.id_karyawan] = r; });
    if (mulai === 0) Object.keys(ada).forEach(function (idK) { if (!peserta.some(function (k) { return k.id === idK; })) CC.hapus('Rekap_Gaji', ada[idK].id); });
    bagian.forEach(function (k) {
      var h = CC.hitungGaji(k, komp[k.id] || {}, per, bantu); h.id_periode = per.id;
      var lama = ada[k.id];
      if (lama) CC.ubah('Rekap_Gaji', lama.id, h, ctx.me);                // proses ulang menimpa koreksi manual (lakukan koreksi setelah proses)
      else CC.baru('Rekap_Gaji', Object.assign(h, { status_slip: '' }), ctx.me);
    });
    var selesai = Math.min(peserta.length, mulai + bagian.length), tuntas = selesai >= peserta.length;
    var patch = { progres: peserta.length ? Math.round(selesai / peserta.length * 100) : 100, diproses_oleh: ctx.me.nama, tgl_proses: u.waktu().lokal };
    if (tuntas) Object.assign(patch, totalPeriode(per));
    CC.ubah('Periode_Payroll', per.id, patch, ctx.me);
    if (tuntas) ctx.audit('PAYROLL_PROSES', 'Penggajian', per.id, null, { periode: labelPeriode(per), karyawan: peserta.length, total_bersih: patch.total_bersih });
    return { selesai: selesai, total: peserta.length, berikut: tuntas ? null : selesai, progres: patch.progres };
  } };
  /* Koreksi manual satu baris (hanya Draft) */
  A['payroll.koreksi'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var r = CC.wajibAda('Rekap_Gaji', p.id, 'Baris gaji'), per = CC.wajibAda('Periode_Payroll', r.id_periode, 'Periode');
    if (per.status !== 'Draft') throw G('VALIDATION', 'Hanya periode Draft yang dapat dikoreksi.');
    u.wajib(p, { alasan: 'Alasan koreksi' });
    var patch = {}; ['tunjangan_tidak_tetap', 'potongan_kasbon', 'pph21'].forEach(function (c) { if (p[c] !== undefined && p[c] !== '') patch[c] = u.n(p[c]); });
    var b = Object.assign({}, r, patch);
    patch.total_pendapatan = u.n(b.gaji_pokok) + u.n(b.tunjangan_tetap) + u.n(b.tunjangan_tidak_tetap) + u.n(b.uang_makan) + u.n(b.uang_transport) + u.n(b.upah_lembur);
    patch.total_potongan = u.n(b.potongan_terlambat) + u.n(b.potongan_alpa) + u.n(b.potongan_kasbon) + u.n(b.bpjs_kes_kry) + u.n(b.bpjs_jht_kry) + u.n(b.bpjs_jp_kry) + u.n(b.pph21);
    patch.gaji_bersih = patch.total_pendapatan - patch.total_potongan;
    patch.catatan = u.bersih((r.catatan ? r.catatan + ' · ' : '') + 'Koreksi manual: ' + p.alasan, 500);
    CC.ubah('Rekap_Gaji', r.id, patch, ctx.me);
    CC.ubah('Periode_Payroll', per.id, totalPeriode(per), ctx.me);
    ctx.audit('PAYROLL_KOREKSI', 'Penggajian', r.id, u.pilih(r, Object.keys(patch)), patch);
    ctx.pesan = 'Baris gaji ' + r.nama + ' dikoreksi.'; return true;
  } };
  /* Alur status: Draft ⇄ Terverifikasi → Final (terkunci) → Terbit */
  A['payroll.status'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var per = CC.wajibAda('Periode_Payroll', p.id, 'Periode'), ke = p.ke, dari = per.status;
    var boleh = { Draft: ['Terverifikasi'], Terverifikasi: ['Draft', 'Final'], Final: ['Terbit'], Terbit: [] };
    if ((boleh[dari] || []).indexOf(ke) < 0) throw G('VALIDATION', 'Tidak dapat mengubah status dari ' + dari + ' ke ' + ke + '.');
    var rows = db().all('Rekap_Gaji').filter(function (r) { return r.id_periode === per.id; });
    if (ke === 'Terverifikasi' && (u.n(per.progres) < 100 || !rows.length)) throw G('VALIDATION', 'Proses payroll belum tuntas.');
    var patch = { status: ke };
    if (ke === 'Final') {
      patch.kunci_at = u.waktu().lokal;
      rows.forEach(function (r) {                                  // potong sisa kasbon sesuai cicilan yang dibayar lewat gaji
        (u.json(r.rincian, {}).kasbon || []).forEach(function (x) {
          var kb = db().get('Kasbon', x.id); if (!kb) return;
          var sisa = Math.max(0, u.n(kb.sisa) - u.n(x.potong));
          CC.ubah('Kasbon', kb.id, { sisa: sisa, status: sisa <= 0 ? 'Lunas' : 'Aktif' }, ctx.me);
        });
      });
    }
    if (ke === 'Terbit') {
      var jobs = rows.map(function (r) { return { id: u.id('Antrean_Job'), jenis: 'SLIP_PDF', ref: r.id, payload: JSON.stringify({ kirim: p.kirimEmail !== false }), status: 'Antri', percobaan: 0, respon: '', dibuat: u.waktu().lokal, selesai: '' }; });
      if (jobs.length) { db().append('Antrean_Job', jobs); CC.env.antreanBaru(jobs.length); }
      rows.forEach(function (r) { CC.ubah('Rekap_Gaji', r.id, { status_slip: 'Antri' }, ctx.me); });
      var akunK = CC.akunPerKaryawan();
      CC.notifApp(rows.map(function (r) { return (akunK[r.id_karyawan] || {}).id; }), 'Slip gaji ' + labelPeriode(per) + ' terbit', 'Lihat & unduh di menu Slip Gaji', '#/slip');
    }
    CC.ubah('Periode_Payroll', per.id, patch, ctx.me);
    ctx.audit('PAYROLL_STATUS', 'Penggajian', per.id, { status: dari }, { status: ke });
    ctx.pesan = 'Periode ' + labelPeriode(per) + ' → ' + ke + (ke === 'Terbit' ? '. Slip PDF dibuat & dikirim bertahap oleh server.' : '.');
    return Object.assign({}, per, patch);
  } };

  /* ---------- Komponen gaji, parameter, kasbon ---------- */
  A['komponen.list'] = { roles: R.HR, fn: function () {
    var m = komponenMap();
    return db().all('Karyawan').filter(function (k) { return k.status_aktif !== 'Nonaktif'; }).map(function (k) {
      return Object.assign({ id_karyawan: k.id, nama: k.nama, nip: k.nip, departemen: k.departemen, jabatan: k.jabatan, ptkp: k.ptkp || 'TK/0' }, u.pilih(m[k.id] || {}, ['id', 'gaji_pokok', 'tunjangan_tetap', 'tunjangan_tidak_tetap', 'uang_makan_per_hari', 'uang_transport_per_hari', 'ikut_bpjs_kes', 'ikut_bpjs_tk', 'catatan']));
    }).sort(function (a, b) { return a.nama.localeCompare(b.nama); });
  } };
  A['komponen.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { id_karyawan: 'Karyawan' }); var k = CC.wajibAda('Karyawan', p.id_karyawan, 'Karyawan');
    var o = { id_karyawan: k.id, gaji_pokok: u.n(p.gaji_pokok), tunjangan_tetap: u.n(p.tunjangan_tetap), tunjangan_tidak_tetap: u.n(p.tunjangan_tidak_tetap),
      uang_makan_per_hari: u.n(p.uang_makan_per_hari), uang_transport_per_hari: u.n(p.uang_transport_per_hari), ikut_bpjs_kes: p.ikut_bpjs_kes === 'TIDAK' ? 'TIDAK' : 'YA',
      ikut_bpjs_tk: p.ikut_bpjs_tk === 'TIDAK' ? 'TIDAK' : 'YA', catatan: u.bersih(p.catatan, 200) };
    if (o.gaji_pokok < 0) throw G('VALIDATION', 'Gaji pokok tidak boleh negatif.');
    var ada = db().all('Komponen_Gaji').filter(function (c) { return c.id_karyawan === k.id; })[0];
    var sebelum = ada ? u.pilih(ada, Object.keys(o)) : null;
    if (ada) CC.ubah('Komponen_Gaji', ada.id, o, ctx.me); else CC.baru('Komponen_Gaji', o, ctx.me);
    if (p.ptkp && CC.K.PTKP.indexOf(p.ptkp) > -1 && p.ptkp !== k.ptkp) CC.ubah('Karyawan', k.id, { ptkp: p.ptkp }, ctx.me);
    ctx.audit('KOMPONEN_GAJI_UBAH', 'Penggajian', k.id, sebelum, o);
    ctx.pesan = 'Komponen gaji ' + k.nama + ' disimpan.'; return true;
  } };
  A['parameter.list'] = { roles: R.HR, fn: function () {
    var m = u.peta(db().all('Parameter_Pajak_BPJS'));
    return CC.K.PARAMETER.map(function (d) { var r = m[d[0]] || {}; return { id: d[0], nama_parameter: d[1], nilai: r.nilai !== undefined && r.nilai !== '' ? r.nilai : d[2], bawaan: d[2], catatan: d[3], berlaku_mulai: r.berlaku_mulai || '' }; });
  } };
  A['parameter.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    var d = CC.K.PARAMETER.filter(function (x) { return x[0] === p.id; })[0]; if (!d) throw G('VALIDATION', 'Parameter tidak dikenal.');
    var v = u.str(p.nilai).trim();
    if (/^(TER_|PASAL17)/.test(p.id)) { var arr = u.json(v, null); if (!Array.isArray(arr) || !arr.every(function (x) { return Array.isArray(x) && x.length === 2; })) throw G('VALIDATION', 'Format tabel: [[batas, tarif%], …]. Baris terakhir [0, tarif] untuk tanpa batas.'); }
    else if (['PPH_METODE', 'LEMBUR_MODE', 'POTONGAN_ALPA'].indexOf(p.id) < 0 && !isFinite(Number(v))) throw G('VALIDATION', 'Nilai harus angka (gunakan titik untuk desimal).');
    var ada = db().get('Parameter_Pajak_BPJS', p.id), sebelum = ada ? ada.nilai : d[2];
    if (ada) CC.ubah('Parameter_Pajak_BPJS', p.id, { nilai: v, berlaku_mulai: u.validTgl(p.berlaku_mulai) ? p.berlaku_mulai : u.hariIni() }, ctx.me);
    else CC.baru('Parameter_Pajak_BPJS', { id: p.id, nama_parameter: d[1], nilai: v, berlaku_mulai: u.hariIni(), catatan: d[3] }, ctx.me);
    ctx.audit('PARAMETER_PAJAK_UBAH', 'Penggajian', p.id, { nilai: sebelum }, { nilai: v });
    ctx.pesan = d[1] + ' diperbarui.'; return true;
  } };
  A['kasbon.list'] = { roles: R.HR, fn: function () {
    return db().all('Kasbon').map(function (x) { var k = CC.karyawan(x.id_karyawan) || {}; return Object.assign({ nama: k.nama, nip: k.nip }, x); }).sort(function (a, b) { return u.str(a.tanggal) < u.str(b.tanggal) ? 1 : -1; });
  } };
  A['kasbon.simpan'] = { roles: R.HR, tulis: true, fn: function (ctx, p) {
    u.wajib(p, { id_karyawan: 'Karyawan', total: 'Total kasbon', cicilan_per_bulan: 'Cicilan per bulan' });
    CC.wajibAda('Karyawan', p.id_karyawan, 'Karyawan');
    var total = u.n(p.total), cic = u.n(p.cicilan_per_bulan);
    if (total <= 0 || cic <= 0) throw G('VALIDATION', 'Total dan cicilan harus lebih dari 0.');
    var o = { id_karyawan: p.id_karyawan, tanggal: u.validTgl(p.tanggal) ? p.tanggal : u.hariIni(), total: total, cicilan_per_bulan: Math.min(cic, total), keterangan: u.bersih(p.keterangan, 200) };
    var r;
    if (p.id) { var lama = CC.wajibAda('Kasbon', p.id, 'Kasbon'); o.sisa = p.sisa !== undefined && p.sisa !== '' ? u.n(p.sisa) : u.n(lama.sisa); o.status = o.sisa <= 0 ? 'Lunas' : (p.status === 'Batal' ? 'Batal' : 'Aktif'); r = CC.ubah('Kasbon', p.id, o, ctx.me); ctx.audit('KASBON_UBAH', 'Penggajian', p.id, u.pilih(lama, Object.keys(o)), o); }
    else { o.sisa = total; o.status = 'Aktif'; r = CC.baru('Kasbon', o, ctx.me); ctx.audit('KASBON_BUAT', 'Penggajian', r.id, null, o); }
    ctx.pesan = 'Kasbon disimpan.'; return r;
  } };

  /* ---------- Slip gaji karyawan (hanya milik sendiri, periode Terbit) ---------- */
  A['slip.saya'] = { roles: R.SEMUA, fn: function (ctx, p) {
    var idK = p.id_karyawan && CC.isHR(ctx.me) ? p.id_karyawan : ctx.me.id_karyawan;
    if (!idK) return [];
    var per = {}; db().all('Periode_Payroll').forEach(function (x) { if (x.status === 'Terbit') per[x.id] = x; });
    return db().all('Rekap_Gaji').filter(function (r) { return r.id_karyawan === idK && per[r.id_periode]; }).map(function (r) {
      var pr = per[r.id_periode]; return Object.assign({}, r, { label: labelPeriode(pr), bulan: pr.bulan, tahun: pr.tahun, rincian: u.json(r.rincian, {}) });
    }).sort(function (a, b) { return (u.int(b.tahun) * 12 + u.int(b.bulan)) - (u.int(a.tahun) * 12 + u.int(a.bulan)); });
  } };
  function slipBoleh(me, r) {
    if (CC.isHR(me)) return true;
    if (r.id_karyawan !== me.id_karyawan) return false;
    var pr = db().get('Periode_Payroll', r.id_periode); return pr && pr.status === 'Terbit';
  }
  /* Templat slip HTML (bisa diganti dari Pengaturan → TEMPLAT_SLIP) */
  CC.slipHtml = function (r) {
    var pr = db().get('Periode_Payroll', r.id_periode) || {}, k = CC.karyawan(r.id_karyawan) || {};
    var baris = function (l, v, neg) { return u.n(v) ? '<tr><td>' + l + '</td><td class="n">' + (neg ? '−' : '') + u.rp(Math.abs(u.n(v))) + '</td></tr>' : ''; };
    var pend = baris('Gaji Pokok', r.gaji_pokok) + baris('Tunjangan Tetap', r.tunjangan_tetap) + baris('Tunjangan Tidak Tetap', r.tunjangan_tidak_tetap) +
      baris('Uang Makan (' + r.hari_hadir + ' hari)', r.uang_makan) + baris('Uang Transport', r.uang_transport) + baris('Upah Lembur (' + r.jam_lembur + ' jam)', r.upah_lembur);
    var pot = baris('BPJS Kesehatan', r.bpjs_kes_kry, 1) + baris('BPJS JHT', r.bpjs_jht_kry, 1) + baris('BPJS Jaminan Pensiun', r.bpjs_jp_kry, 1) +
      baris('PPh 21 (TER ' + r.ter_kategori + ' ' + r.ter_tarif + '%)', r.pph21, 1) + baris('Cicilan Kasbon', r.potongan_kasbon, 1) + baris('Keterlambatan (' + r.menit_terlambat + ' mnt)', r.potongan_terlambat, 1) + baris('Alpa (' + r.hari_alpa + ' hari)', r.potongan_alpa, 1);
    var v = { perusahaan: u.esc(CC.set('NAMA_PERUSAHAAN')), alamat: u.esc(CC.set('ALAMAT_PERUSAHAAN', '')), logo: CC.set('LOGO_URL', ''), periode: labelPeriode(pr), nama: u.esc(r.nama), nip: u.esc(r.nip),
      jabatan: u.esc(r.jabatan), departemen: u.esc(r.departemen), ptkp: u.esc(k.ptkp || 'TK/0'), bank: u.esc((k.bank || '') + ' ' + CC.samarRek(k.no_rekening)), hari_kerja: r.hari_kerja, hari_hadir: r.hari_hadir,
      pendapatan: pend, potongan: pot, total_pendapatan: u.rp(r.total_pendapatan), total_potongan: u.rp(r.total_potongan), gaji_bersih: u.rp(r.gaji_bersih), dicetak: u.waktu().lokal, catatan: u.esc(r.catatan || '') };
    var tpl = CC.set('TEMPLAT_SLIP', '') || TEMPLAT_SLIP;
    return tpl.replace(/\{\{(\w+)\}\}/g, function (m, kk) { return v[kk] == null ? '' : String(v[kk]); });
  };
  var TEMPLAT_SLIP = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:Arial,Helvetica,sans-serif;color:#1F2D3D;font-size:11px;margin:28px}' +
    '.kop{display:flex;justify-content:space-between;border-bottom:3px solid #0E7C86;padding-bottom:10px;margin-bottom:14px}.kop h1{font-size:18px;margin:0;color:#0B2B40}.kop p{margin:2px 0;color:#6B7A8C}' +
    '.judul{font-size:14px;font-weight:bold;color:#0E7C86;text-align:right}table{width:100%;border-collapse:collapse}td{padding:4px 6px}.n{text-align:right;white-space:nowrap}' +
    '.info td{padding:2px 6px}.kol{width:49%;display:inline-block;vertical-align:top}.kol h3{font-size:12px;background:#E3F4F5;color:#0E7C86;padding:6px;margin:12px 0 4px}' +
    '.kol tr td{border-bottom:1px solid #eef2f5}.tot td{font-weight:bold;border-top:2px solid #1F2D3D}.bersih{margin-top:16px;background:#0B2B40;color:#fff;padding:12px;font-size:15px;display:flex;justify-content:space-between}' +
    '.kaki{margin-top:18px;color:#6B7A8C;font-size:9px}</style></head><body>' +
    '<div class="kop"><div><h1>{{perusahaan}}</h1><p>{{alamat}}</p></div><div class="judul">SLIP GAJI<br><span style="font-size:12px;color:#1F2D3D">{{periode}}</span></div></div>' +
    '<table class="info"><tr><td>Nama</td><td><b>{{nama}}</b></td><td>Departemen</td><td>{{departemen}}</td></tr><tr><td>NIP</td><td>{{nip}}</td><td>Jabatan</td><td>{{jabatan}}</td></tr>' +
    '<tr><td>Status PTKP</td><td>{{ptkp}}</td><td>Rekening</td><td>{{bank}}</td></tr><tr><td>Hari kerja</td><td>{{hari_kerja}}</td><td>Hari hadir</td><td>{{hari_hadir}}</td></tr></table>' +
    '<div class="kol"><h3>PENDAPATAN</h3><table>{{pendapatan}}<tr class="tot"><td>Total Pendapatan</td><td class="n">{{total_pendapatan}}</td></tr></table></div> ' +
    '<div class="kol" style="float:right"><h3>POTONGAN</h3><table>{{potongan}}<tr class="tot"><td>Total Potongan</td><td class="n">{{total_potongan}}</td></tr></table></div>' +
    '<div style="clear:both"></div><div class="bersih"><span>GAJI BERSIH DITERIMA</span><b>{{gaji_bersih}}</b></div>' +
    '<p class="kaki">{{catatan}}<br>Dokumen ini dibuat otomatis oleh HR-Core pada {{dicetak}} dan sah tanpa tanda tangan. Bersifat rahasia.</p></body></html>';
  CC.TEMPLAT_SLIP_BAWAAN = TEMPLAT_SLIP;
  A['slip.html'] = { roles: R.SEMUA, fn: function (ctx, p) {
    var r = CC.wajibAda('Rekap_Gaji', p.id, 'Slip'); if (!slipBoleh(ctx.me, r)) throw G('FORBIDDEN', 'Anda tidak dapat melihat slip ini.');
    return { html: CC.slipHtml(r), nama: 'Slip-' + r.nip + '-' + (labelPeriode(db().get('Periode_Payroll', r.id_periode) || {})).replace(' ', '-') };
  } };
  A['slip.pdf'] = { roles: R.SEMUA, tulis: 'manual', fn: function (ctx, p) {
    var r = CC.wajibAda('Rekap_Gaji', p.id, 'Slip'); if (!slipBoleh(ctx.me, r)) throw G('FORBIDDEN', 'Anda tidak dapat mengunduh slip ini.');
    var nama = 'Slip-' + r.nip + '-' + labelPeriode(db().get('Periode_Payroll', r.id_periode) || {}).replace(' ', '-');
    if (r.slip_id) { try { var b = CC.env.ambilBerkas(r.slip_id); return { base64: b.base64, nama: nama + '.pdf' }; } catch (e) { /* buat ulang */ } }
    var pdf = CC.env.pdfDariHtml(CC.slipHtml(r), nama);
    return pdf ? { base64: pdf.base64, nama: nama + '.pdf' } : { html: CC.slipHtml(r), nama: nama };
  } };
})(CC);
