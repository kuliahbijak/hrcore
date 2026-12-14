/* =====================================================================
 * HR-Core · Dashboard (sesuai peran) & Laporan (grafik + tabel + ekspor)
 * ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || { A: {}, env: {}, u: {}, SKEMA: {}, K: {} };

(function (CC) {
  var A = CC.A, u = CC.u;
  var R = { SEMUA: ['SA', 'HR', 'MGR', 'KRY'], HR: ['SA', 'HR'], HRM: ['SA', 'HR', 'MGR'], SA: ['SA'] };
  function G(c, m, f) { return CC.galat(c, m, f); }
  function db() { return CC.env.db; }
  function persen(a, b) { return b ? u.bulat(a / b * 100, 1) : 0; }
  function aktifPada(k, tgl) { return (!k.tgl_masuk || k.tgl_masuk <= tgl) && (!k.tgl_keluar || k.tgl_keluar >= tgl) && (k.status_aktif !== 'Nonaktif' || (k.tgl_keluar && k.tgl_keluar >= tgl)); }
  function senin(tgl) { return u.tambahHari(tgl, -((u.hari(tgl) + 6) % 7)); }

  /* Rekap kehadiran untuk sekumpulan karyawan pada rentang tanggal */
  function rekapKehadiran(ks, dari, sampai, hariIni) {
    var j = { Hadir: 0, Terlambat: 0, Alpa: 0, Cuti: 0, Izin: 0, Sakit: 0, Belum: 0, dijadwalkan: 0 };
    u.rentang(dari, sampai).forEach(function (tgl) {
      ks.forEach(function (k) {
        var st = CC.statusHarian(k, tgl, hariIni).s;
        if (st === 'Libur' || st === '-') return;
        j.dijadwalkan++; if (j[st] !== undefined) j[st]++;
      });
    });
    return j;
  }

  /* ================= Dashboard ================= */
  A['dash.data'] = { roles: R.SEMUA, fn: function (ctx, p) {
    var me = ctx.me, w = u.waktu(), hari = w.tgl;
    return CC.isHR(me) || me.peran === 'MGR' ? dashOrganisasi(me, p, hari) : dashPribadi(me, hari);
  } };

  function dashOrganisasi(me, p, hari) {
    var hr = CC.isHR(me), semua = CC.saring(me, db().all('Karyawan'), 'id');
    if (!hr && me.id_karyawan) semua = semua.filter(function (k) { return k.id !== me.id_karyawan; });   // manager: tim saja
    var aktif = semua.filter(function (k) { return aktifPada(k, hari); });
    var akhirLalu = u.tambahHari(hari.slice(0, 7) + '-01', -1), aktifLalu = semua.filter(function (k) { return aktifPada(k, akhirLalu); }).length;
    var kemarin = u.tambahHari(hari, -1);
    var rH = rekapKehadiran(aktif, hari, hari, hari), rK = rekapKehadiran(aktif.filter(function (k) { return aktifPada(k, kemarin); }), kemarin, kemarin, hari);
    var hadirH = rH.Hadir + rH.Terlambat, ekspH = rH.dijadwalkan - rH.Cuti - rH.Izin - rH.Sakit;
    var hadirK = rK.Hadir + rK.Terlambat, ekspK = rK.dijadwalkan - rK.Cuti - rK.Izin - rK.Sakit;
    var pengajuan = CC.saring(me, db().all('Pengajuan')).filter(function (x) { return /^Menunggu/.test(x.status); });
    var perlu = db().all('Pengajuan').filter(function (x) { return (x.status === 'Menunggu HR' && hr) || (x.status === 'Menunggu Atasan' && (hr || (CC.karyawan(x.id_karyawan) || {}).id_atasan === me.id_karyawan)); }).length;
    var lowongan = db().all('Lowongan').filter(function (l) { return l.status === 'Buka' && (!l.tgl_tutup || l.tgl_tutup >= hari); });
    var pelamarMinggu = db().all('Pelamar').filter(function (x) { return u.str(x.tgl_lamar).slice(0, 10) >= u.tambahHari(hari, -7); }).length;
    /* Ringkasan kehadiran (periode) + grafik minggu ini */
    var per = p.periode || 'hari', dari = per === 'minggu' ? senin(hari) : per === 'bulan' ? hari.slice(0, 7) + '-01' : hari;
    var rk = rekapKehadiran(aktif, dari, hari, hari);
    var mg = senin(hari), minggu = [];
    for (var i = 0; i < 7; i++) {
      var tg = u.tambahHari(mg, i);
      if (tg > hari) { minggu.push({ tgl: tg, persen: null }); continue; }
      var r = rekapKehadiran(aktif, tg, tg, hari), eks = r.dijadwalkan - r.Cuti - r.Izin - r.Sakit;
      minggu.push({ tgl: tg, persen: eks > 0 ? persen(r.Hadir + r.Terlambat, eks) : null, libur: r.dijadwalkan === 0 });
    }
    /* Karyawan terbaru */
    var onb = u.kelompok(db().all('Checklist_Onboarding'), function (c) { return c.id_karyawan; });
    var terbaru = aktif.slice().sort(function (a, b) { return u.str(a.tgl_masuk) < u.str(b.tgl_masuk) ? 1 : -1; }).slice(0, 5).map(function (k) {
      var it = onb[k.id] || [], sel = it.filter(function (c) { return c.status === 'Selesai'; }).length;
      return { id: k.id, nama: k.nama, jabatan: k.jabatan, foto_url: k.foto_url, tgl_masuk: k.tgl_masuk, onboarding: !it.length || sel === it.length ? 'Onboarded' : 'Proses ' + sel + '/' + it.length };
    });
    /* Distribusi departemen */
    var dep = {}; aktif.forEach(function (k) { dep[k.departemen || 'Lainnya'] = (dep[k.departemen || 'Lainnya'] || 0) + 1; });
    var out = {
      peran: me.peran, nama: me.nama, tanggal: hari,
      kpi: { totalKaryawan: aktif.length, deltaKaryawan: aktifLalu ? u.bulat((aktif.length - aktifLalu) / aktifLalu * 100, 1) : 0,
        kehadiran: persen(hadirH, ekspH), deltaKehadiran: u.bulat(persen(hadirH, ekspH) - persen(hadirK, ekspK), 1), belumAbsen: rH.Belum,
        pengajuan: pengajuan.length, perluSaya: perlu, lowongan: lowongan.length, pelamarMinggu: pelamarMinggu },
      kehadiran: { periode: per, hadir: rk.Hadir, terlambat: rk.Terlambat, absen: rk.Alpa, cuti: rk.Cuti + rk.Izin + rk.Sakit, belum: rk.Belum, minggu: minggu },
      terbaru: terbaru,
      departemen: Object.keys(dep).map(function (d) { return { nama: d, jumlah: dep[d] }; }).sort(function (a, b) { return b.jumlah - a.jumlah; }),
      pengingat: pengingat(me, hari), pengumuman: pengumumanTerbaru(me, hari)
    };
    if (hr) {
      var pel = db().all('Pelamar').filter(function (x) { return x.anonim !== '1'; }), TAHAP = CC.K.TAHAP_REKRUTMEN, maks = {};
      db().all('Tahap_Seleksi').forEach(function (t) { var i2 = TAHAP.indexOf(t.tahap); if (i2 > -1 && i2 < 6) maks[t.id_pelamar] = Math.max(maks[t.id_pelamar] || 0, i2); });
      pel.forEach(function (x) { var i3 = TAHAP.indexOf(x.tahap); if (i3 > -1 && i3 < 6) maks[x.id] = Math.max(maks[x.id] || 0, i3); });
      out.funnel = TAHAP.slice(0, 6).map(function (t, i4) { return { tahap: t, jumlah: pel.filter(function (x) { return (maks[x.id] || 0) >= i4; }).length }; });
      out.payroll = ringkasPayroll(p.bulanPayroll);
    }
    out.kinerja = ringkasKinerja(me);
    return out;
  }
  function ringkasPayroll(id) {
    var per = db().all('Periode_Payroll').filter(function (x) { return u.n(x.jumlah_karyawan) > 0; }).sort(function (a, b) { return (u.int(b.tahun) * 12 + u.int(b.bulan)) - (u.int(a.tahun) * 12 + u.int(a.bulan)); });
    var pilih = id ? per.filter(function (x) { return x.id === id; })[0] : per[0]; if (!pilih) return null;
    var lalu = per[per.indexOf(pilih) + 1], rows = db().all('Rekap_Gaji').filter(function (r) { return r.id_periode === pilih.id; });
    var bersih = u.jumlah(rows, 'gaji_bersih'), tunj = u.jumlah(rows, function (r) { return u.n(r.tunjangan_tetap) + u.n(r.tunjangan_tidak_tetap) + u.n(r.uang_makan) + u.n(r.uang_transport) + u.n(r.upah_lembur); });
    var pajak = u.jumlah(rows, 'pph21'), pot = u.jumlah(rows, function (r) { return u.n(r.bpjs_kes_kry) + u.n(r.bpjs_jht_kry) + u.n(r.bpjs_jp_kry) + u.n(r.potongan_kasbon) + u.n(r.potongan_terlambat) + u.n(r.potongan_alpa); });
    var total = u.jumlah(rows, 'total_pendapatan'), totalLalu = lalu ? u.n(lalu.total_bruto) : 0;
    return { id: pilih.id, label: CC.labelPeriode(pilih), status: pilih.status, total: total, delta: totalLalu ? u.bulat((total - totalLalu) / totalLalu * 100, 1) : 0, labelLalu: lalu ? CC.labelPeriode(lalu) : '',
      rincian: [{ label: 'Gaji Bersih', nilai: bersih }, { label: 'Tunjangan/Benefit', nilai: tunj }, { label: 'Pajak', nilai: pajak }, { label: 'Potongan', nilai: pot }],
      daftar: per.slice(0, 12).map(function (x) { return { id: x.id, label: CC.labelPeriode(x) }; }) };
  }
  function ringkasKinerja(me) {
    var pr = db().all('Periode_Penilaian').filter(function (x) { return x.status === 'Berjalan'; }).sort(function (a, b) { return a.tgl_mulai < b.tgl_mulai ? 1 : -1; })[0];
    if (!pr) return null;
    var rows = CC.saring(me, db().all('Penilaian').filter(function (x) { return x.id_periode === pr.id; }));
    var sel = rows.filter(function (x) { return x.status === 'Selesai'; }).length, jalan = rows.filter(function (x) { return x.status === 'Penilaian Manager' || x.status === 'Review HR'; }).length;
    var terbaru = rows.filter(function (x) { return x.status !== 'Self Review'; }).sort(function (a, b) { return u.str(a.updated_at) < u.str(b.updated_at) ? 1 : -1; }).slice(0, 3).map(function (x) {
      var k = CC.karyawan(x.id_karyawan) || {}; return { nama: k.nama, jabatan: k.jabatan, foto_url: k.foto_url, status: x.status === 'Selesai' ? 'Selesai' : 'Berlangsung', tanggal: u.str(x.updated_at).slice(0, 10), predikat: x.predikat };
    });
    return { periode: pr.nama, total: rows.length, selesai: sel, berjalan: jalan, menunggu: rows.length - sel - jalan, persen: persen(sel, rows.length), terbaru: terbaru };
  }
  function pengingat(me, hari) {
    var ks = CC.saring(me, db().all('Karyawan'), 'id').filter(function (k) { return k.status_aktif !== 'Nonaktif'; });
    var batasK = u.tambahHari(hari, 60), batasP = u.tambahHari(hari, 30);
    var kontrak = ks.filter(function (k) { return k.status_kepegawaian === 'Kontrak' && k.tgl_kontrak_berakhir && k.tgl_kontrak_berakhir >= hari && k.tgl_kontrak_berakhir <= batasK; });
    var prob = ks.filter(function (k) { return k.status_kepegawaian === 'Probation' && k.tgl_akhir_probation && k.tgl_akhir_probation >= hari && k.tgl_akhir_probation <= batasP; });
    var sert = CC.saring(me, db().all('Sertifikat')).filter(function (s) { return s.tgl_kedaluwarsa && s.tgl_kedaluwarsa >= hari && s.tgl_kedaluwarsa <= batasP; });
    var sesi = db().all('Sesi_Training').filter(function (s) { return s.status === 'Dibuka' && s.tgl_mulai >= hari; }).sort(function (a, b) { return a.tgl_mulai < b.tgl_mulai ? -1 : 1; })[0];
    return { kontrak: kontrak.map(function (k) { return { id: k.id, nama: k.nama, tgl: k.tgl_kontrak_berakhir }; }), probation: prob.map(function (k) { return { id: k.id, nama: k.nama, tgl: k.tgl_akhir_probation }; }),
      sertifikat: sert.map(function (s) { return { nama: CC.nama(s.id_karyawan), sertifikat: s.nama_sertifikat, tgl: s.tgl_kedaluwarsa }; }),
      training: sesi ? { judul: (db().get('Katalog_Training', sesi.id_training) || {}).judul, tgl: sesi.tgl_mulai } : null };
  }
  function pengumumanTerbaru(me, hari) {
    return db().all('Pengumuman').filter(function (p) { return (!p.tgl_terbit || p.tgl_terbit <= hari) && (!p.tgl_berakhir || p.tgl_berakhir >= hari); })
      .sort(function (a, b) { return (b.penting === 'YA') - (a.penting === 'YA') || (u.str(a.tgl_terbit) < u.str(b.tgl_terbit) ? 1 : -1); }).slice(0, 3)
      .map(function (p) { return u.pilih(p, ['id', 'judul', 'isi', 'kategori', 'tgl_terbit', 'penting']); });
  }
  function dashPribadi(me, hari) {
    var k = me.id_karyawan ? CC.karyawan(me.id_karyawan) : null;
    if (!k) return { peran: me.peran, nama: me.nama, pribadi: true, tanpaKaryawan: true, pengumuman: pengumumanTerbaru(me, hari) };
    var ym = hari.slice(0, 7), j = rekapKehadiran([k], ym + '-01', hari, hari);
    var abs = CC.absenPeta(ym)[k.id + '|' + hari] || null;
    var sh = CC.shiftKaryawan(k.id, hari);
    var pg = db().all('Pengajuan').filter(function (x) { return x.id_karyawan === k.id; });
    var tr = db().all('Peserta_Training').filter(function (x) { return x.id_karyawan === k.id && ['Diajukan', 'Disetujui'].indexOf(x.status) > -1; }).map(function (x) {
      var s = db().get('Sesi_Training', x.id_sesi) || {}, t = db().get('Katalog_Training', x.id_training) || {}; return { judul: t.judul, tgl: s.tgl_mulai, status: x.status };
    }).filter(function (x) { return u.str(x.tgl) >= hari; }).sort(function (a, b) { return a.tgl < b.tgl ? -1 : 1; });
    var perTerbit = {}; db().all('Periode_Payroll').forEach(function (x) { if (x.status === 'Terbit') perTerbit[x.id] = x; });
    var slip = db().all('Rekap_Gaji').filter(function (r) { return r.id_karyawan === k.id && perTerbit[r.id_periode]; })
      .sort(function (a, b) { var pa = perTerbit[a.id_periode], pb = perTerbit[b.id_periode]; return (u.int(pb.tahun) * 12 + u.int(pb.bulan)) - (u.int(pa.tahun) * 12 + u.int(pa.bulan)); })[0];
    var tag = db().all('Tagihan').filter(function (t) { return t.id_karyawan === k.id && (t.status === 'Belum Bayar' || t.status === 'Menunggu'); });
    var pen = db().all('Penilaian').filter(function (x) { return x.id_karyawan === k.id && x.status !== 'Selesai'; })[0];
    return { peran: me.peran, nama: me.nama, pribadi: true, tanggal: hari, karyawan: CC.ringkasKaryawan(k),
      absen: { hariIni: abs, shift: u.pilih(sh, ['nama', 'jam_masuk', 'jam_pulang']), hariKerja: CC.hariKerja(hari, sh), cuti: CC.cutiPada(k.id, hari) },
      bulanIni: { hadir: j.Hadir, terlambat: j.Terlambat, alpa: j.Alpa, cuti: j.Cuti + j.Izin + j.Sakit, dijadwalkan: j.dijadwalkan },
      saldoCuti: CC.saldoCutiBaca(k.id, Number(hari.slice(0, 4))), pengajuanMenunggu: pg.filter(function (x) { return /^Menunggu/.test(x.status); }).length,
      pengajuanTerbaru: pg.sort(function (a, b) { return u.str(a.created_at) < u.str(b.created_at) ? 1 : -1; }).slice(0, 3).map(function (x) { return { kode: x.kode, jenis: x.jenis, status: x.status, periode: CC.periodePengajuan(x) }; }),
      training: tr.slice(0, 3), slip: slip ? { id: slip.id, label: CC.labelPeriode(perTerbit[slip.id_periode]), bersih: slip.gaji_bersih } : null,
      tagihan: { jumlah: tag.length, total: u.jumlah(tag, 'nominal') }, penilaian: pen ? { status: pen.status, periode: (db().get('Periode_Penilaian', pen.id_periode) || {}).nama } : null,
      pengingat: pengingat(me, hari), pengumuman: pengumumanTerbaru(me, hari), tim: me.peran === 'MGR' };
  }

  /* ================= Laporan (FR-RPT) ================= */
  var JENIS = {
    absensi: 'Rekap Absensi', cuti: 'Rekap Cuti & Lembur', karyawan: 'Daftar & Mutasi Karyawan', kontrak: 'Kontrak Berakhir', kompetensi: 'Gap Kompetensi',
    training: 'Realisasi Training & Anggaran', kinerja: 'Rekap Penilaian Kinerja', payroll: 'Rekap Payroll', rekrutmen: 'Rekrutmen per Lowongan'
  };
  A['laporan.data'] = { roles: R.HRM, fn: function (ctx, p) {
    var me = ctx.me, jenis = JENIS[p.jenis] ? p.jenis : 'absensi', hari = u.hariIni();
    if (jenis === 'payroll' && !CC.isHR(me)) throw G('FORBIDDEN', 'Laporan payroll hanya untuk HR Admin.');
    var dari = u.validTgl(p.dari) ? p.dari : hari.slice(0, 4) + '-01-01', sampai = u.validTgl(p.sampai) ? p.sampai : hari;
    if (sampai < dari) throw G('VALIDATION', 'Rentang tanggal tidak valid.');
    var ks = CC.saring(me, db().all('Karyawan'), 'id').filter(function (k) { return !p.departemen || k.departemen === p.departemen; });
    var idSet = {}; ks.forEach(function (k) { idSet[k.id] = 1; });
    var out = LAPORAN[jenis](ks, idSet, dari, sampai, p, me, hari);
    out.jenis = jenis; out.judul = JENIS[jenis]; out.dari = dari; out.sampai = sampai; out.daftarJenis = JENIS;
    return out;
  } };
  function bulanDalam(dari, sampai) { var out = [], d = dari.slice(0, 7); while (d <= sampai.slice(0, 7) && out.length < 36) { out.push(d); d = u.tambahBulan(d + '-01', 1).slice(0, 7); } return out; }
  var LAPORAN = {
    absensi: function (ks, idSet, dari, sampai, p, me, hari) {
      if (u.selisihHari(dari, sampai) > 370) throw G('VALIDATION', 'Rentang laporan absensi maksimal 1 tahun.');
      var bulan = bulanDalam(dari, sampai), grafik = [], rows = [];
      bulan.forEach(function (ym) {
        var a = ym + '-01' < dari ? dari : ym + '-01', b0 = ym + '-' + u.hariBulan(Number(ym.slice(0, 4)), Number(ym.slice(5, 7))), b = b0 > sampai ? sampai : b0;
        if (b > hari) b = hari; if (a > b) { grafik.push({ label: ym, hadir: null, terlambat: null }); return; }
        var dep = u.kelompok(ks, function (k) { return k.departemen || 'Lainnya'; }), tot = { Hadir: 0, Terlambat: 0, eks: 0 };
        Object.keys(dep).sort().forEach(function (d) {
          var r = rekapKehadiran(dep[d], a, b, hari), eks = r.dijadwalkan - r.Cuti - r.Izin - r.Sakit;
          tot.Hadir += r.Hadir; tot.Terlambat += r.Terlambat; tot.eks += eks;
          rows.push({ periode: ym, departemen: d, karyawan: dep[d].length, hadir: r.Hadir, terlambat: r.Terlambat, absen: r.Alpa, cuti: r.Cuti + r.Izin + r.Sakit, persen: persen(r.Hadir + r.Terlambat, eks) });
        });
        grafik.push({ label: ym, hadir: persen(tot.Hadir, tot.eks), terlambat: persen(tot.Terlambat, tot.eks) });
      });
      return { grafik: { tipe: 'bar2', seri: ['Hadir tepat waktu (%)', 'Terlambat (%)'], data: grafik.map(function (g) { return { label: g.label, a: g.hadir, b: g.terlambat }; }) },
        kolom: [['periode', 'Bulan'], ['departemen', 'Departemen'], ['karyawan', 'Karyawan'], ['hadir', 'Hadir'], ['terlambat', 'Terlambat'], ['absen', 'Absen'], ['cuti', 'Cuti/Izin/Sakit'], ['persen', '% Kehadiran']], rows: rows };
    },
    cuti: function (ks, idSet, dari, sampai) {
      var rows = db().all('Pengajuan').filter(function (x) { return idSet[x.id_karyawan] && x.tgl_mulai <= sampai && x.tgl_selesai >= dari; }).map(function (x) {
        var k = CC.karyawan(x.id_karyawan) || {}; return { kode: x.kode, nama: k.nama, departemen: k.departemen, jenis: x.jenis, mulai: x.tgl_mulai, selesai: x.tgl_selesai, durasi: x.kategori === 'Lembur' ? x.durasi_jam + ' jam' : x.durasi_hari + ' hari', status: x.status };
      }).sort(function (a, b) { return a.mulai < b.mulai ? 1 : -1; });
      var per = {}; rows.forEach(function (r) { if (r.status === 'Disetujui') per[r.jenis] = (per[r.jenis] || 0) + 1; });
      return { grafik: { tipe: 'bar', seri: ['Pengajuan disetujui'], data: Object.keys(per).map(function (j) { return { label: j, a: per[j] }; }) },
        kolom: [['kode', 'Kode'], ['nama', 'Karyawan'], ['departemen', 'Departemen'], ['jenis', 'Jenis'], ['mulai', 'Mulai'], ['selesai', 'Selesai'], ['durasi', 'Durasi'], ['status', 'Status']], rows: rows };
    },
    karyawan: function (ks, idSet, dari, sampai) {
      var rows = ks.map(function (k) { return { nip: k.nip, nama: k.nama, departemen: k.departemen, jabatan: k.jabatan, status: k.status_kepegawaian, aktif: k.status_aktif || 'Aktif', masuk: k.tgl_masuk, keluar: k.tgl_keluar || '' }; })
        .sort(function (a, b) { return a.nama.localeCompare(b.nama); });
      var mutasi = db().all('Riwayat_Jabatan').filter(function (r) { return idSet[r.id_karyawan] && r.tgl_efektif >= dari && r.tgl_efektif <= sampai; });
      var bulan = bulanDalam(dari, sampai).map(function (ym) {
        var masuk = ks.filter(function (k) { return u.str(k.tgl_masuk).slice(0, 7) === ym; }).length, keluar = ks.filter(function (k) { return u.str(k.tgl_keluar).slice(0, 7) === ym; }).length;
        var akhir = ym + '-' + u.hariBulan(Number(ym.slice(0, 4)), Number(ym.slice(5, 7))), aktif = ks.filter(function (k) { return aktifPada(k, akhir); }).length;
        return { label: ym, a: masuk, b: keluar, turnover: aktif ? u.bulat(keluar / aktif * 100, 2) : 0 };
      });
      return { grafik: { tipe: 'bar2', seri: ['Masuk', 'Keluar'], data: bulan }, kolom: [['nip', 'NIP'], ['nama', 'Nama'], ['departemen', 'Departemen'], ['jabatan', 'Jabatan'], ['status', 'Status'], ['aktif', 'Keaktifan'], ['masuk', 'Tgl Masuk'], ['keluar', 'Tgl Keluar']],
        rows: rows, tambahan: { judul: 'Mutasi/Promosi/SP dalam periode', kolom: [['tgl_efektif', 'Tanggal'], ['nama', 'Karyawan'], ['jenis', 'Jenis'], ['dari', 'Dari'], ['ke', 'Ke']],
          rows: mutasi.map(function (r) { return { tgl_efektif: r.tgl_efektif, nama: CC.nama(r.id_karyawan), jenis: r.jenis, dari: r.dari, ke: r.ke }; }) } };
    },
    kontrak: function (ks, idSet, dari, sampai) {
      var rows = [];
      ks.forEach(function (k) {
        if (k.status_aktif === 'Nonaktif') return;
        if (k.status_kepegawaian === 'Kontrak' && k.tgl_kontrak_berakhir >= dari && k.tgl_kontrak_berakhir <= sampai) rows.push({ nama: k.nama, departemen: k.departemen, jabatan: k.jabatan, jenis: 'Kontrak', berakhir: k.tgl_kontrak_berakhir, sisa: u.selisihHari(u.hariIni(), k.tgl_kontrak_berakhir) });
        if (k.status_kepegawaian === 'Probation' && k.tgl_akhir_probation >= dari && k.tgl_akhir_probation <= sampai) rows.push({ nama: k.nama, departemen: k.departemen, jabatan: k.jabatan, jenis: 'Probation', berakhir: k.tgl_akhir_probation, sisa: u.selisihHari(u.hariIni(), k.tgl_akhir_probation) });
      });
      rows.sort(function (a, b) { return a.berakhir < b.berakhir ? -1 : 1; });
      var per = {}; rows.forEach(function (r) { var m = r.berakhir.slice(0, 7); per[m] = (per[m] || 0) + 1; });
      return { grafik: { tipe: 'bar', seri: ['Berakhir'], data: Object.keys(per).sort().map(function (m) { return { label: m, a: per[m] }; }) },
        kolom: [['nama', 'Karyawan'], ['departemen', 'Departemen'], ['jabatan', 'Jabatan'], ['jenis', 'Jenis'], ['berakhir', 'Berakhir'], ['sisa', 'Sisa (hari)']], rows: rows };
    },
    kompetensi: function (ks) {
      var rows = [], per = {};
      ks.forEach(function (k) { (CC.kompetensiKaryawan(k.id) || []).forEach(function (c) { if (!c.target) return; rows.push({ nama: k.nama, departemen: k.departemen, jabatan: k.jabatan, kompetensi: c.nama, target: c.target, aktual: c.aktual, gap: c.aktual - c.target });
        var x = per[c.nama] = per[c.nama] || { n: 0, gap: 0 }; x.n++; x.gap += c.aktual - c.target; }); });
      return { grafik: { tipe: 'bar', seri: ['Rata-rata gap'], data: Object.keys(per).map(function (c) { return { label: c, a: u.bulat(per[c].gap / per[c].n, 2) }; }) },
        kolom: [['nama', 'Karyawan'], ['departemen', 'Departemen'], ['jabatan', 'Jabatan'], ['kompetensi', 'Kompetensi'], ['target', 'Target'], ['aktual', 'Aktual'], ['gap', 'Gap']], rows: rows.sort(function (a, b) { return a.gap - b.gap; }) };
    },
    training: function (ks, idSet, dari, sampai) {
      var rows = db().all('Peserta_Training').filter(function (x) { return idSet[x.id_karyawan]; }).map(function (x) {
        var s = db().get('Sesi_Training', x.id_sesi) || {}, t = db().get('Katalog_Training', x.id_training || s.id_training) || {};
        return { tanggal: s.tgl_mulai, training: t.judul, jenis: t.jenis, nama: CC.nama(x.id_karyawan), status: x.status, post_test: x.post_test, lulus: x.lulus, biaya: ['Disetujui', 'Hadir', 'Selesai'].indexOf(x.status) > -1 ? u.n(t.biaya) : 0 };
      }).filter(function (r) { return r.tanggal >= dari && r.tanggal <= sampai; }).sort(function (a, b) { return a.tanggal < b.tanggal ? 1 : -1; });
      var th = Number(sampai.slice(0, 4)), ang = CC.anggaranTraining(th);
      return { grafik: { tipe: 'bar2', seri: ['Anggaran', 'Realisasi'], data: [{ label: String(th), a: ang.anggaran, b: ang.realisasi }] }, ringkas: ang,
        kolom: [['tanggal', 'Tanggal'], ['training', 'Training'], ['jenis', 'Jenis'], ['nama', 'Peserta'], ['status', 'Status'], ['post_test', 'Post-test'], ['lulus', 'Lulus'], ['biaya', 'Biaya']], rows: rows };
    },
    kinerja: function (ks, idSet, dari, sampai) {
      var per = u.peta(db().all('Periode_Penilaian'));
      var rows = db().all('Penilaian').filter(function (x) { var pr = per[x.id_periode] || {}; return idSet[x.id_karyawan] && pr.tgl_selesai >= dari && pr.tgl_mulai <= sampai; }).map(function (x) {
        var k = CC.karyawan(x.id_karyawan) || {}; return { periode: (per[x.id_periode] || {}).nama, nama: k.nama, departemen: k.departemen, kpi: x.skor_kpi, perilaku: x.skor_perilaku, kompetensi: x.skor_kompetensi, akhir: x.skor_akhir, predikat: x.predikat, keputusan: x.keputusan_hr || x.rekomendasi, status: x.status };
      });
      var prd = {}; rows.forEach(function (r) { if (r.predikat) prd[r.predikat] = (prd[r.predikat] || 0) + 1; });
      return { grafik: { tipe: 'donut', seri: ['Predikat'], data: ['Sangat Baik', 'Baik', 'Cukup', 'Kurang', 'Sangat Kurang'].filter(function (x) { return prd[x]; }).map(function (x) { return { label: x, a: prd[x] }; }) },
        kolom: [['periode', 'Periode'], ['nama', 'Karyawan'], ['departemen', 'Departemen'], ['kpi', 'KPI'], ['perilaku', 'Perilaku'], ['kompetensi', 'Kompetensi'], ['akhir', 'Skor Akhir'], ['predikat', 'Predikat'], ['keputusan', 'Keputusan'], ['status', 'Status']], rows: rows };
    },
    payroll: function (ks, idSet, dari, sampai) {
      var per = db().all('Periode_Payroll').filter(function (x) { var ym = x.tahun + '-' + ('0' + x.bulan).slice(-2); return ym >= dari.slice(0, 7) && ym <= sampai.slice(0, 7) && u.n(x.jumlah_karyawan) > 0; })
        .sort(function (a, b) { return (u.int(a.tahun) * 12 + u.int(a.bulan)) - (u.int(b.tahun) * 12 + u.int(b.bulan)); });
      var rows = per.map(function (x) {
        var r = db().all('Rekap_Gaji').filter(function (y) { return y.id_periode === x.id && idSet[y.id_karyawan]; });
        return { periode: CC.labelPeriode(x), status: x.status, karyawan: r.length, pendapatan: u.jumlah(r, 'total_pendapatan'), bpjs_perusahaan: u.jumlah(r, 'bpjs_perusahaan'), pph21: u.jumlah(r, 'pph21'), potongan: u.jumlah(r, 'total_potongan'), bersih: u.jumlah(r, 'gaji_bersih') };
      });
      return { grafik: { tipe: 'bar', seri: ['Biaya payroll (Rp)'], data: rows.map(function (r) { return { label: r.periode, a: r.pendapatan + r.bpjs_perusahaan }; }) },
        kolom: [['periode', 'Periode'], ['status', 'Status'], ['karyawan', 'Karyawan'], ['pendapatan', 'Total Pendapatan'], ['bpjs_perusahaan', 'BPJS Perusahaan'], ['pph21', 'PPh 21'], ['potongan', 'Total Potongan'], ['bersih', 'Gaji Bersih']], rows: rows, uang: ['pendapatan', 'bpjs_perusahaan', 'pph21', 'potongan', 'bersih'] };
    },
    rekrutmen: function (ks, idSet, dari, sampai) {
      var TAHAP = CC.K.TAHAP_REKRUTMEN;
      var rows = db().all('Lowongan').filter(function (l) { return (l.tgl_buka || '') <= sampai && (l.tgl_tutup || '9999') >= dari; }).map(function (l) {
        var pel = db().all('Pelamar').filter(function (x) { return x.id_lowongan === l.id; }), o = { kode: l.kode, posisi: l.judul, departemen: l.departemen, status: l.status, total: pel.length };
        TAHAP.forEach(function (t) { o[t] = pel.filter(function (x) { return x.tahap === t; }).length; }); return o;
      });
      return { grafik: { tipe: 'bar', seri: ['Pelamar'], data: rows.map(function (r) { return { label: r.posisi, a: r.total }; }) },
        kolom: [['kode', 'Kode'], ['posisi', 'Posisi'], ['departemen', 'Departemen'], ['status', 'Status'], ['total', 'Total']].concat(TAHAP.map(function (t) { return [t, t]; })), rows: rows };
    }
  };

  /* PDF laporan: HTML dirakit di peramban (kop + tabel) → dikonversi server */
  A['laporan.pdf'] = { roles: R.HRM, tulis: 'manual', fn: function (ctx, p) {
    var html = u.str(p.html); if (html.length > 3e6) throw G('VALIDATION', 'Laporan terlalu besar untuk PDF. Saring datanya atau unduh Excel.');
    html = html.replace(/<script[\s\S]*?<\/script>/gi, '');
    var pdf = CC.env.pdfDariHtml(html, u.bersih(p.nama || 'Laporan', 80));
    return pdf ? { base64: pdf.base64, nama: u.bersih(p.nama || 'Laporan', 80) + '.pdf' } : { html: html };
  } };
})(CC);
