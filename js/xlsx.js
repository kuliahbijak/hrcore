/* =====================================================================
 * HR-Core · XLSX mini (tanpa pustaka): tulis .xlsx (ZIP store) & baca .xlsx/.csv
 * Membaca .xlsx memakai DecompressionStream('deflate-raw') (Chrome 103+, Safari 16.4+, Firefox 113+)
 * ===================================================================== */
(function (w) {
  'use strict';
  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  var enc = new TextEncoder();
  function zip(files) {
    var lokal = [], pusat = [], off = 0;
    files.forEach(function (f) {
      var nama = enc.encode(f.nama), data = typeof f.isi === 'string' ? enc.encode(f.isi) : f.isi, crc = crc32(data);
      var h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nama.length, true);
      lokal.push(new Uint8Array(h.buffer), nama, data);
      var c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nama.length, true); c.setUint32(42, off, true);
      pusat.push(new Uint8Array(c.buffer), nama); off += 30 + nama.length + data.length;
    });
    var ukP = pusat.reduce(function (s, x) { return s + x.length; }, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, ukP, true); e.setUint32(16, off, true);
    return new Blob(lokal.concat(pusat, [new Uint8Array(e.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function x(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function kol(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  /* lembar: [{nama, judul?, kolom:[[k,label]], rows:[{}], uang:[k]}] */
  function tulis(lembar, namaBerkas) {
    var files = [], sheets = '', rels = '', ct = '';
    lembar.forEach(function (L, si) {
      var baris = [], r = 1;
      if (L.judul) { baris.push('<row r="' + r + '"><c r="A' + r + '" t="inlineStr" s="1"><is><t>' + x(L.judul) + '</t></is></c></row>'); r++; if (L.sub) { baris.push('<row r="' + r + '"><c r="A' + r + '" t="inlineStr"><is><t>' + x(L.sub) + '</t></is></c></row>'); r++; } r++; }
      baris.push('<row r="' + r + '">' + L.kolom.map(function (k, i) { return '<c r="' + kol(i) + r + '" t="inlineStr" s="1"><is><t>' + x(k[1]) + '</t></is></c>'; }).join('') + '</row>'); r++;
      (L.rows || []).forEach(function (o) {
        baris.push('<row r="' + r + '">' + L.kolom.map(function (k, i) {
          var v = o[k[0]], ref = kol(i) + r;
          if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '"' + ((L.uang || []).indexOf(k[0]) > -1 ? ' s="2"' : '') + '><v>' + v + '</v></c>';
          return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + x(v) + '</t></is></c>';
        }).join('') + '</row>'); r++;
      });
      var lebar = '<cols>' + L.kolom.map(function (k, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + Math.min(48, Math.max(10, String(k[1]).length + 4)) + '" customWidth="1"/>'; }).join('') + '</cols>';
      files.push({ nama: 'xl/worksheets/sheet' + (si + 1) + '.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"/></sheetViews>' + lebar + '<sheetData>' + baris.join('') + '</sheetData></worksheet>' });
      sheets += '<sheet name="' + x(String(L.nama || 'Lembar' + (si + 1)).slice(0, 31).replace(/[\\\/?*\[\]:]/g, ' ')) + '" sheetId="' + (si + 1) + '" r:id="rId' + (si + 1) + '"/>';
      rels += '<Relationship Id="rId' + (si + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (si + 1) + '.xml"/>';
      ct += '<Override PartName="/xl/worksheets/sheet' + (si + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
    });
    var n = lembar.length;
    files.push({ nama: '[Content_Types].xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + ct + '</Types>' });
    files.push({ nama: '_rels/.rels', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' });
    files.push({ nama: 'xl/workbook.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets + '</sheets></workbook>' });
    files.push({ nama: 'xl/_rels/workbook.xml.rels', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels + '<Relationship Id="rId' + (n + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' });
    files.push({ nama: 'xl/styles.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3F4F5"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/></cellXfs></styleSheet>' });
    w.HR.unduhBlob(zip(files), namaBerkas || 'data.xlsx');
  }

  /* ---------- Baca ---------- */
  function inflate(data) {
    if (!w.DecompressionStream) return Promise.reject(new Error('Browser belum mendukung membaca .xlsx. Simpan sebagai CSV lalu unggah.'));
    var ds = new DecompressionStream('deflate-raw'), wr = ds.writable.getWriter(); wr.write(data); wr.close();
    return new Response(ds.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function unzip(buf) {
    var u = new Uint8Array(buf), dv = new DataView(buf), e = u.length - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) return Promise.reject(new Error('Berkas bukan .xlsx yang valid.'));
    var n = dv.getUint16(e + 10, true), p = dv.getUint32(e + 16, true), out = {}, tugas = [], dec = new TextDecoder();
    for (var i = 0; i < n; i++) {
      var metode = dv.getUint16(p + 10, true), ukK = dv.getUint32(p + 20, true), pn = dv.getUint16(p + 28, true), pe = dv.getUint16(p + 30, true), pk = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      var nama = dec.decode(u.subarray(p + 46, p + 46 + pn)); p += 46 + pn + pe + pk;
      var mulai = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), data = u.subarray(mulai, mulai + ukK);
      (function (nama, metode, data) { tugas.push((metode === 8 ? inflate(data) : Promise.resolve(data)).then(function (b) { out[nama] = dec.decode(b); })); })(nama, metode, data);
    }
    return Promise.all(tugas).then(function () { return out; });
  }
  function bacaXlsx(buf) {
    return unzip(buf).then(function (f) {
      var dp = new DOMParser(), ss = [];
      if (f['xl/sharedStrings.xml']) { var d = dp.parseFromString(f['xl/sharedStrings.xml'], 'application/xml'); Array.prototype.forEach.call(d.getElementsByTagName('si'), function (si) { ss.push(Array.prototype.map.call(si.getElementsByTagName('t'), function (t) { return t.textContent; }).join('')); }); }
      var nama = Object.keys(f).filter(function (k) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(k); }).sort()[0];
      if (!nama) throw new Error('Lembar kerja tidak ditemukan.');
      var doc = dp.parseFromString(f[nama], 'application/xml'), rows = [];
      Array.prototype.forEach.call(doc.getElementsByTagName('row'), function (row) {
        var arr = [];
        Array.prototype.forEach.call(row.getElementsByTagName('c'), function (c) {
          var ref = c.getAttribute('r') || '', huruf = ref.replace(/\d+/g, ''), idx = 0; for (var i = 0; i < huruf.length; i++) idx = idx * 26 + huruf.charCodeAt(i) - 64; idx--;
          var t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], val = '';
          if (t === 's') val = ss[Number(v && v.textContent)] || ''; else if (t === 'inlineStr') val = Array.prototype.map.call(c.getElementsByTagName('t'), function (z) { return z.textContent; }).join('');
          else val = v ? v.textContent : '';
          arr[idx < 0 ? arr.length : idx] = val;
        });
        rows.push(arr);
      });
      return keObjek(rows);
    });
  }
  function bacaCsv(teks) {
    var baris1 = teks.split(/\r?\n/)[0] || '', pem = (baris1.match(/;/g) || []).length > (baris1.match(/,/g) || []).length ? ';' : ',', rows = [], r = [], f = '', q = false;
    for (var i = 0; i < teks.length; i++) {
      var ch = teks[i];
      if (q) { if (ch === '"') { if (teks[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
      else if (ch === '"') q = true; else if (ch === pem) { r.push(f); f = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && teks[i + 1] === '\n') i++; r.push(f); rows.push(r); r = []; f = ''; } else f += ch;
    }
    if (f || r.length) { r.push(f); rows.push(r); }
    return keObjek(rows);
  }
  function keObjek(rows) {
    rows = rows.filter(function (r) { return r && r.some(function (v) { return String(v || '').trim(); }); });
    if (!rows.length) return [];
    var head = rows[0].map(function (h) { return String(h || '').trim(); });
    return rows.slice(1).map(function (r) { var o = {}; head.forEach(function (h, i) { if (h) o[h] = r[i] == null ? '' : String(r[i]).trim(); }); return o; });
  }
  function baca(file) {
    return new Promise(function (ok, gagal) {
      var rd = new FileReader();
      rd.onload = function () { if (/\.csv$/i.test(file.name)) ok(bacaCsv(String(rd.result))); else bacaXlsx(rd.result).then(ok, gagal); };
      rd.onerror = function () { gagal(new Error('Gagal membaca berkas.')); };
      if (/\.csv$/i.test(file.name)) rd.readAsText(file); else rd.readAsArrayBuffer(file);
    });
  }
  w.XLSX = { tulis: tulis, baca: baca, bacaCsv: bacaCsv };
})(window);
