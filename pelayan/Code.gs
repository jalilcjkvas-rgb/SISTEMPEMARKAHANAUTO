/**
 * SISTEM MARKAH TEKNOLOGI AUTOMOTIF - KV ALOR SETAR
 * Pelayan: Google Apps Script (mesti dibuka dari Google Sheets: Extensions > Apps Script)
 *
 * NOTA KESELAMATAN: fungsi yang namanya TIDAK berakhir dengan "_" boleh dipanggil dari
 * pelayar sesiapa sahaja. Hanya doGet, doPost dan api patut dicapai begitu. Fungsi menu
 * memanggil getUi() dahulu, yang gagal jika dipanggil dari web.
 */

const SKEMA_ = {
  Tetapan: ['Kunci', 'Nilai'],
  Gred: ['Min', 'Gred', 'Nilai', 'Lulus'],
  Guru: ['ID', 'Nama', 'Peranan', 'Garam', 'Hash', 'PerluTukar'],
  Pelajar: ['ID', 'Nama', 'Kelas', 'Garam', 'Hash', 'PerluTukar', 'Telefon'],
  Kursus: ['ID', 'Kod', 'Nama', 'Sesi', 'Kelas', 'GuruID', 'Jenis',
    'N1', 'M1', 'W1', 'N2', 'M2', 'W2', 'N3', 'M3', 'W3', 'N4', 'M4', 'W4', 'PaparPB', 'PaparAkhir'],
  Markah: ['KursusID', 'Matrik', 'PB1', 'PB2', 'PB3', 'PA', 'Masa', 'Oleh'],
  Sahkan: ['KursusID', 'Matrik', 'Medan', 'Markah', 'Masa'],
  Log: ['Masa', 'Oleh', 'Tindakan', 'Butiran']
};
const MEDAN_ = ['PB1', 'PB2', 'PB3', 'PA'];
const GRED_ASAL_ = [
  [90, 'A+', 4, 'YA'], [80, 'A', 4, 'YA'], [75, 'A-', 3.67, 'YA'], [70, 'B+', 3.33, 'YA'],
  [65, 'B', 3, 'YA'], [60, 'B-', 2.67, 'YA'], [55, 'C+', 2.33, 'YA'], [50, 'C', 2, 'YA'],
  [47, 'C-', 1.67, 'YA'], [44, 'D+', 1.33, 'YA'], [40, 'D', 1, 'YA'], [0, 'E', 0, 'TIDAK']
];
const TEMPOH_SESI_ = 21600; // 6 jam

/* ---------- Menu & pemasangan ---------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Sistem Markah')
    .addItem('1. Pasang sistem', 'menuPasang')
    .addItem('Tetapkan semula kata laluan admin', 'menuResetAdmin')
    .addToUi();
}

function menuPasang() {
  const ui = SpreadsheetApp.getUi();
  const kata = pasang_();
  ui.alert(kata
    ? 'Sistem siap dipasang.\n\nID guru: admin\nKata laluan: ' + kata + '\n\nCatat sekarang. Anda akan diminta menukarnya semasa log masuk pertama.'
    : 'Sistem sudah pun dipasang. Tiada data diubah.');
}

function menuResetAdmin() {
  const ui = SpreadsheetApp.getUi();
  const kata = resetAdmin_();
  ui.alert('ID guru: admin\nKata laluan baharu: ' + kata);
}

function pasang_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SKEMA_).forEach(function (nama) { if (!ss.getSheetByName(nama)) cipta_(ss, nama); });
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('LADA')) p.setProperty('LADA', Utilities.getUuid() + Utilities.getUuid());
  if (!baca_('Gred').length) {
    tulis_('Gred', GRED_ASAL_.map(function (g) { return { Min: g[0], Gred: g[1], Nilai: g[2], Lulus: g[3] }; }));
  }
  if (!baca_('Tetapan').length) {
    tulis_('Tetapan', [
      { Kunci: 'NamaKolej', Nilai: 'Kolej Vokasional Alor Setar' },
      { Kunci: 'Program', Nilai: 'Teknologi Automotif' },
      { Kunci: 'Bundar', Nilai: 'YA' }
    ]);
  }
  return baca_('Guru').length ? null : resetAdmin_();
}

function cipta_(ss, nama) {
  const h = ss.insertSheet(nama);
  const kol = SKEMA_[nama];
  // Format teks supaya angka giliran seperti 0012 tidak hilang sifar di depan
  if (nama === 'Markah') {
    h.getRange(1, 1, h.getMaxRows(), 2).setNumberFormat('@');
    h.getRange(1, 7, h.getMaxRows(), 2).setNumberFormat('@');
  } else {
    h.getRange(1, 1, h.getMaxRows(), kol.length).setNumberFormat('@');
  }
  h.getRange(1, 1, 1, kol.length).setValues([kol]).setFontWeight('bold');
  h.setFrozenRows(1);
  return h;
}

function resetAdmin_() {
  const guru = baca_('Guru');
  let a = guru.filter(function (g) { return g.ID === 'admin'; })[0];
  if (!a) { a = { ID: 'admin', Nama: 'Pentadbir' }; guru.push(a); }
  a.Peranan = 'admin';
  const kata = kataRawak_();
  setKata_(a, kata, true);
  tulis_('Guru', guru);
  return kata;
}

/* ---------- Pintu masuk web ---------- */

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Markah Automotif KV Alor Setar')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// Pintu masuk untuk portal di GitHub Pages
function doPost(e) {
  let d = {};
  try { d = JSON.parse(e.postData.contents) || {}; } catch (x) { d = {}; }
  return ContentService.createTextOutput(api(String(d.aksi || ''), d.token, d.data)).setMimeType(ContentService.MimeType.JSON);
}

function api(aksi, token, data) {
  try {
    if (!Object.prototype.hasOwnProperty.call(AKSI_, aksi)) gagal_('Tindakan tidak dikenali.');
    const a = AKSI_[aksi];
    data = data || {};
    let saya = null;
    if (a.peranan !== 'awam') {
      saya = sesi_(token);
      if (saya.PerluTukar === 'YA' && aksi !== 'tukarKata' && aksi !== 'logKeluar') gagal_('Tukar kata laluan dahulu.');
      const boleh = a.peranan === 'semua' || a.peranan === saya.jenis ||
        (a.peranan === 'guru' && saya.jenis === 'admin');
      if (!boleh) gagal_('Anda tiada kebenaran untuk tindakan ini.');
    }
    let kunci = null;
    if (a.tulis) {
      kunci = LockService.getScriptLock();
      if (!kunci.tryLock(20000)) gagal_('Sistem sedang sibuk. Cuba lagi sebentar.');
    }
    try {
      return JSON.stringify({ ok: true, data: a.fn(data, saya, token) });
    } finally {
      if (kunci) { SpreadsheetApp.flush(); kunci.releaseLock(); }
    }
  } catch (e) {
    if (e && e.guna) return JSON.stringify({ ok: false, ralat: e.message, kod: e.kod || '' });
    console.error(e && e.stack || e);
    return JSON.stringify({ ok: false, ralat: 'Ralat sistem. Cuba lagi atau hubungi pentadbir.' });
  }
}

/* ---------- Tindakan ---------- */

const AKSI_ = {
  info: { peranan: 'awam', fn: function () { return tetapan_(); } },

  logMasuk: {
    peranan: 'awam', fn: function (d) {
      const jenis = d.jenis === 'guru' ? 'Guru' : 'Pelajar';
      const id = idKemas_(d.id, jenis);
      if (!id || id.length > 40) gagal_('ID atau kata laluan tidak tepat.');
      const cache = CacheService.getScriptCache();
      const kGagal = 'gagal:' + jenis + ':' + id;
      const n = Number(cache.get(kGagal) || 0);
      if (n >= 5) gagal_('Terlalu banyak cubaan. Cuba lagi selepas 15 minit.');
      const u = baca_(jenis).filter(function (x) { return x.ID === id; })[0];
      if (!u || !u.Hash || cincang_(String(d.kata || ''), u.Garam) !== u.Hash) {
        cache.put(kGagal, String(n + 1), 900);
        gagal_('ID atau kata laluan tidak tepat.');
      }
      cache.remove(kGagal);
      const token = Utilities.getUuid() + Utilities.getUuid();
      simpanSesi_(token, jenis, u);
      return { token: token, saya: profil_(jenis, u) };
    }
  },

  logKeluar: {
    peranan: 'semua', fn: function (d, saya, token) {
      CacheService.getScriptCache().remove('sesi:' + token);
      return true;
    }
  },

  saya: { peranan: 'semua', fn: function (d, saya) { return profil_(saya.jadual, saya); } },

  tukarKata: {
    peranan: 'semua', tulis: true, fn: function (d, saya, token) {
      const semua = baca_(saya.jadual);
      const u = semua.filter(function (x) { return x.ID === saya.ID; })[0];
      if (cincang_(String(d.lama || ''), u.Garam) !== u.Hash) gagal_('Kata laluan semasa tidak tepat.');
      const baru = String(d.baru || '');
      if (baru.length < 8 || baru.length > 100) gagal_('Kata laluan baharu mesti sekurang-kurangnya 8 aksara.');
      if (baru === d.lama) gagal_('Kata laluan baharu mesti berbeza.');
      if (baru.toLowerCase() === u.ID.toLowerCase()) gagal_('Jangan guna ID sebagai kata laluan.');
      setKata_(u, baru, false);
      tulis_(saya.jadual, semua);
      simpanSesi_(token, saya.jadual, u);
      return profil_(saya.jadual, u);
    }
  },

  /* Pelajar: hanya markah sendiri, dan hanya yang sudah dipaparkan oleh guru */
  markahSaya: { peranan: 'pelajar', fn: function (d, saya) { return laporan_(saya); } },

  /* Guru melihat laporan tepat seperti pelajar lihat (yang disembunyikan kekal tersembunyi) */
  laporanPelajar: {
    peranan: 'guru', fn: function (d, saya) {
      const p = pelajarSaya_(d.id, saya, baca_('Pelajar'));
      return { pelajar: { id: p.ID, nama: p.Nama, kelas: p.Kelas }, kursus: laporan_(p) };
    }
  },

  /* Status pengesahan PB bagi setiap pelajar dalam kursus guru ini */
  statusSah: {
    peranan: 'guru', fn: function (d, saya) {
      const pel = baca_('Pelajar'), mk = baca_('Markah'), setuju = setuju_(function () { return true; });
      const kursus = baca_('Kursus').filter(function (k) { return milik_(k, saya); }), peta = {};
      kursus.forEach(function (k) {
        const nampak = k.PaparPB === 'YA' || k.PaparAkhir === 'YA';
        ahli_(k, pel, mk).forEach(function (a) {
          const o = peta['#' + a.p.ID] || (peta['#' + a.p.ID] = { id: a.p.ID, nama: a.p.Nama, kelas: a.p.Kelas, tel: a.p.Telefon, k: [] });
          let sah = 0, tunggu = 0;
          if (nampak) ['PB1', 'PB2', 'PB3'].forEach(function (f) {
            const v = nilai_(a.r[f]);
            if (v === '') return;
            if (masaSetuju_(setuju, k.ID, a.p.ID, f, v)) sah++; else tunggu++;
          });
          o.k.push({ id: k.ID, sah: sah, tunggu: tunggu });
        });
      });
      let pautan = '';
      try { pautan = ScriptApp.getService().getUrl() || ''; } catch (e) { pautan = ''; }
      return {
        pautan: pautan,
        kursus: kursus.map(function (k) { return { id: k.ID, kod: k.Kod, nama: k.Nama, sesi: k.Sesi, kelas: k.Kelas }; }),
        pelajar: Object.keys(peta).map(function (x) { return peta[x]; }).sort(function (a, b) { return a.nama.localeCompare(b.nama); })
      };
    }
  },

  simpanTelefon: {
    peranan: 'guru', tulis: true, fn: function (d, saya) {
      const semua = baca_('Pelajar'), p = pelajarSaya_(d.id, saya, semua);
      p.Telefon = telefon_(d.tel);
      tulis_('Pelajar', semua);
      log_(saya, 'Ubah telefon', [p.ID]);
      return { tel: p.Telefon };
    }
  },

  /* Pelajar mengesahkan satu markah PB. Nilai markah disimpan bersama, jadi pengesahan
     terbatal dengan sendirinya jika guru mengubah markah itu kemudian. */
  sahkanMarkah: {
    peranan: 'pelajar', tulis: true, fn: function (d, saya) {
      const k = baca_('Kursus').filter(function (x) { return x.ID === d.id; })[0];
      const r = baca_('Markah').filter(function (x) { return x.KursusID === d.id && x.Matrik === saya.ID; })[0];
      if (!k || !r || ['PB1', 'PB2', 'PB3'].indexOf(d.medan) < 0 || (k.PaparPB !== 'YA' && k.PaparAkhir !== 'YA')) gagal_('Markah ini tidak boleh disahkan.');
      const v = nilai_(r[d.medan]);
      if (v === '' || String(v) !== String(d.markah)) gagal_('Markah ini baru dikemas kini oleh guru. Klik Muat semula dan semak semula.');
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      if (!ss.getSheetByName('Sahkan')) cipta_(ss, 'Sahkan');
      const semua = baca_('Sahkan').filter(function (x) { return !(x.KursusID === k.ID && x.Matrik === saya.ID && x.Medan === d.medan); });
      const masa = masa_();
      semua.push({ KursusID: k.ID, Matrik: saya.ID, Medan: d.medan, Markah: String(v), Masa: masa });
      tulis_('Sahkan', semua);
      log_(saya, 'Setuju markah', [k.Kod + ' ' + k.Kelas + ' | ' + d.medan + ': ' + v]);
      return { masa: masa };
    }
  },

  senaraiKursus: {
    peranan: 'guru', fn: function (d, saya) {
      const guru = petaNama_(), pel = baca_('Pelajar'), mk = baca_('Markah');
      return {
        kursus: baca_('Kursus').filter(function (k) { return milik_(k, saya); }).map(function (k) {
          const o = kursusOut_(k);
          const ahli = ahli_(k, pel, mk), med = komponen_(k).map(function (c) { return c.medan; });
          o.namaGuru = guru[k.GuruID] || k.GuruID;
          o.bil = ahli.length;
          o.siap = ahli.filter(function (a) { return med.every(function (f) { return nilai_(a.r[f]) !== ''; }); }).length;
          return o;
        }),
        kelas: unik_(pel.map(function (p) { return p.Kelas; })),
        guru: saya.jenis === 'admin' ? baca_('Guru').map(function (g) { return { id: g.ID, nama: g.Nama }; }) : []
      };
    }
  },

  bukaKursus: {
    peranan: 'guru', fn: function (d, saya) {
      const k = kursusMilik_(d.id, saya), setuju = setuju_(function (r) { return r.KursusID === k.ID; });
      return {
        kursus: kursusOut_(k), gred: gred_(), bundar: tetapan_().Bundar === 'YA',
        pelajar: ahli_(k, baca_('Pelajar'), baca_('Markah')).map(function (a) {
          return { id: a.p.ID, nama: a.p.Nama, kelas: a.p.Kelas, m: MEDAN_.map(function (f) { return nilai_(a.r[f]); }),
            s: MEDAN_.map(function (f) { return !!masaSetuju_(setuju, k.ID, a.p.ID, f, nilai_(a.r[f])); }) };
        })
      };
    }
  },

  simpanMarkah: {
    peranan: 'guru', tulis: true, fn: function (d, saya) {
      const k = kursusMilik_(d.id, saya), komp = {};
      komponen_(k).forEach(function (c) { komp[c.medan] = c; });
      const semua = baca_('Markah'), peta = {}, sah = {}, masa = masa_(), log = [];
      semua.forEach(function (r) { if (r.KursusID === k.ID) peta[r.Matrik] = r; });
      ahli_(k, baca_('Pelajar'), semua).forEach(function (a) { sah[a.p.ID] = true; });
      (d.ubah || []).forEach(function (u) {
        const c = Object.prototype.hasOwnProperty.call(komp, u.medan) ? komp[u.medan] : null;
        if (!c || sah[u.pelajar] !== true) gagal_('Data markah tidak sah. Muat semula halaman.');
        const v = semakMarkah_(u.nilai, c);
        let r = peta[u.pelajar];
        if (!r) { r = { KursusID: k.ID, Matrik: u.pelajar, PB1: '', PB2: '', PB3: '', PA: '' }; peta[u.pelajar] = r; semua.push(r); }
        const lama = nilai_(r[u.medan]);
        if (lama === v) return;
        r[u.medan] = v; r.Masa = masa; r.Oleh = saya.ID;
        log.push(k.Kod + ' ' + k.Kelas + ' | ' + u.pelajar + ' | ' + u.medan + ': ' + (lama === '' ? 'kosong' : lama) + ' -> ' + (v === '' ? 'kosong' : v));
      });
      if (log.length) { tulis_('Markah', semua); log_(saya, 'Ubah markah', log); }
      return { bil: log.length };
    }
  },

  papar: {
    peranan: 'guru', tulis: true, fn: function (d, saya) {
      const semua = baca_('Kursus'), k = kursusMilik_(d.id, saya, semua);
      if (d.medan !== 'PaparPB' && d.medan !== 'PaparAkhir') gagal_('Tidak sah.');
      k[d.medan] = d.nilai ? 'YA' : 'TIDAK';
      tulis_('Kursus', semua);
      log_(saya, 'Paparan pelajar', [k.Kod + ' ' + k.Kelas + ' | ' + d.medan + ': ' + k[d.medan]]);
      return kursusOut_(k);
    }
  },

  simpanKursus: {
    peranan: 'guru', tulis: true, fn: function (d, saya) {
      const semua = baca_('Kursus');
      let k;
      if (d.id) k = kursusMilik_(d.id, saya, semua);
      else {
        const no = semua.reduce(function (a, x) { return Math.max(a, Number(x.ID.slice(1)) || 0); },
          Number(PropertiesService.getScriptProperties().getProperty('NOKURSUS') || 0)) + 1;
        PropertiesService.getScriptProperties().setProperty('NOKURSUS', String(no));
        k = { ID: 'K' + ('000' + no).slice(-4), GuruID: saya.ID, PaparPB: 'YA', PaparAkhir: 'TIDAK' };
        semua.push(k);
      }
      k.Kod = wajib_(d.kod, 'Kod kursus').toUpperCase();
      k.Nama = wajib_(d.nama, 'Nama kursus');
      k.Sesi = wajib_(d.sesi, 'Sesi / semester');
      k.Kelas = wajib_(d.kelas, 'Kelas').toUpperCase();
      k.Jenis = d.jenis === 'PB' ? 'PB' : 'PBPA';
      if (saya.jenis === 'admin' && d.guru) {
        if (!baca_('Guru').some(function (g) { return g.ID === d.guru; })) gagal_('Guru tidak ditemui.');
        k.GuruID = d.guru;
      }
      let jum = 0;
      const sedia = baca_('Markah').filter(function (r) { return r.KursusID === k.ID; });
      MEDAN_.forEach(function (f, i) {
        const n = i + 1, guna = f !== 'PA' || k.Jenis === 'PBPA';
        if (!guna) {
          if (sedia.some(function (r) { return nilai_(r.PA) !== ''; })) gagal_('Markah PA sudah wujud. Kosongkan markah PA dahulu sebelum menukar kepada PB sahaja.');
          k['N' + n] = 'Penilaian Akhir'; k['M' + n] = 100; k['W' + n] = 0;
          return;
        }
        const c = (d.komponen || [])[i] || {}, max = Number(c.max), w = Number(c.wajaran);
        const nama = wajib_(c.nama, 'Nama ' + f);
        if (!(max > 0 && max <= 1000)) gagal_('Markah penuh ' + nama + ' mesti lebih daripada 0.');
        if (!(w > 0 && w <= 100)) gagal_('Wajaran ' + nama + ' mesti lebih daripada 0%.');
        if (sedia.some(function (r) { const v = nilai_(r[f]); return typeof v === 'number' && v > max; })) gagal_('Ada pelajar dengan markah ' + nama + ' melebihi ' + max + '.');
        k['N' + n] = nama; k['M' + n] = max; k['W' + n] = w; jum += w;
      });
      if (Math.abs(jum - 100) > 0.001) gagal_('Jumlah wajaran mesti 100%. Sekarang ' + Math.round(jum * 100) / 100 + '%.');
      tulis_('Kursus', semua);
      log_(saya, d.id ? 'Kemas kini kursus' : 'Tambah kursus', [k.ID + ' ' + k.Kod + ' ' + k.Kelas]);
      return kursusOut_(k);
    }
  },

  padamKursus: {
    peranan: 'guru', tulis: true, fn: function (d, saya) {
      const semua = baca_('Kursus'), k = kursusMilik_(d.id, saya, semua);
      tulis_('Markah', baca_('Markah').filter(function (r) { return r.KursusID !== k.ID; }));
      buangSetuju_(function (r) { return r.KursusID !== k.ID; });
      tulis_('Kursus', semua.filter(function (x) { return x !== k; }));
      log_(saya, 'Padam kursus', [k.ID + ' ' + k.Kod + ' ' + k.Kelas]);
      return true;
    }
  },

  senaraiPengguna: {
    peranan: 'admin', fn: function (d) {
      const j = jadual_(d.jadual);
      return baca_(j).map(function (u) {
        return { id: u.ID, nama: u.Nama, kelas: u.Kelas || '', tel: u.Telefon || '', peranan: u.Peranan || '', belum: u.PerluTukar === 'YA' };
      }).sort(function (a, b) { return a.kelas.localeCompare(b.kelas) || a.nama.localeCompare(b.nama); });
    }
  },

  /* Tambah ramai sekali gus. ID sedia ada hanya dikemas kini, kata laluan kekal. */
  simpanPengguna: {
    peranan: 'admin', tulis: true, fn: function (d, saya) {
      const j = jadual_(d.jadual), semua = baca_(j), peta = {}, baru = [];
      semua.forEach(function (u) { peta['#' + u.ID] = u; });
      const senarai = d.senarai || [];
      if (!senarai.length) gagal_('Tiada rekod untuk disimpan.');
      if (senarai.length > 200) gagal_('Maksimum 200 rekod sekali simpan.');
      senarai.forEach(function (x, i) {
        const id = idKemas_(x.id, j);
        if (!/^[A-Za-z0-9._\/-]{2,40}$/.test(id)) gagal_('Baris ' + (i + 1) + ': ID "' + String(x.id || '').slice(0, 40) + '" tidak sah.');
        const nama = wajib_(x.nama, 'Baris ' + (i + 1) + ': nama');
        let u = peta['#' + id];
        if (!u) {
          u = { ID: id };
          const kata = kataRawak_();
          setKata_(u, kata, true);
          baru.push({ id: id, nama: nama, kelas: kemas_(x.kelas).toUpperCase(), kata: kata });
          peta['#' + id] = u; semua.push(u);
        }
        u.Nama = nama;
        if (j === 'Pelajar') {
          u.Kelas = wajib_(x.kelas, 'Baris ' + (i + 1) + ': kelas').toUpperCase();
          if (x.tel !== undefined && x.tel !== null) u.Telefon = telefon_(x.tel);
        } else u.Peranan = id === 'admin' || x.peranan === 'admin' ? 'admin' : 'guru';
      });
      if (j === 'Guru' && peta['#' + saya.ID].Peranan !== 'admin') gagal_('Anda tidak boleh membuang peranan admin sendiri.');
      tulis_(j, semua);
      log_(saya, 'Simpan ' + j, [senarai.length + ' rekod, ' + baru.length + ' baharu']);
      return { baru: baru, kemaskini: senarai.length - baru.length };
    }
  },

  resetKata: {
    peranan: 'admin', tulis: true, fn: function (d, saya) {
      const j = jadual_(d.jadual), semua = baca_(j);
      const u = semua.filter(function (x) { return x.ID === d.id; })[0] || gagal_('Pengguna tidak ditemui.');
      if (j === 'Guru' && u.ID === saya.ID) gagal_('Guna "Tukar kata laluan" untuk akaun sendiri.');
      const kata = kataRawak_();
      setKata_(u, kata, true);
      tulis_(j, semua);
      CacheService.getScriptCache().remove('gagal:' + j + ':' + u.ID);
      log_(saya, 'Set semula kata laluan', [j + ' ' + u.ID]);
      return { baru: [{ id: u.ID, nama: u.Nama, kelas: u.Kelas || '', kata: kata }] };
    }
  },

  padamPengguna: {
    peranan: 'admin', tulis: true, fn: function (d, saya) {
      const j = jadual_(d.jadual), semua = baca_(j);
      if (!semua.some(function (x) { return x.ID === d.id; })) gagal_('Pengguna tidak ditemui.');
      if (j === 'Guru') {
        if (d.id === saya.ID || d.id === 'admin') gagal_('Akaun ini tidak boleh dipadam.');
        if (baca_('Kursus').some(function (k) { return k.GuruID === d.id; })) gagal_('Guru ini masih ada kursus. Tukar guru kursus itu dahulu.');
      } else {
        tulis_('Markah', baca_('Markah').filter(function (r) { return r.Matrik !== d.id; }));
        buangSetuju_(function (r) { return r.Matrik !== d.id; });
      }
      tulis_(j, semua.filter(function (x) { return x.ID !== d.id; }));
      log_(saya, 'Padam ' + j, [d.id]);
      return true;
    }
  },

  bacaTetapan: { peranan: 'admin', fn: function () { return { tetapan: tetapan_(), gred: gred_() }; } },

  simpanTetapan: {
    peranan: 'admin', tulis: true, fn: function (d, saya) {
      const g = (d.gred || []).map(function (x) {
        const min = Number(x.min), nilai = Number(x.nilai);
        if (x.min === '' || !(min >= 0 && min <= 100)) gagal_('Markah minimum gred mesti antara 0 dan 100.');
        if (x.nilai === '' || !(nilai >= 0 && nilai <= 5)) gagal_('Nilai gred tidak sah.');
        return { Min: min, Gred: wajib_(x.gred, 'Gred'), Nilai: nilai, Lulus: x.lulus ? 'YA' : 'TIDAK' };
      }).sort(function (a, b) { return b.Min - a.Min; });
      if (!g.length || g[g.length - 1].Min !== 0) gagal_('Gred paling rendah mesti bermula pada markah 0.');
      if (unik_(g.map(function (x) { return String(x.Min); })).length !== g.length) gagal_('Dua gred ada markah minimum yang sama.');
      tulis_('Gred', g);
      tulis_('Tetapan', [
        { Kunci: 'NamaKolej', Nilai: wajib_(d.kolej, 'Nama kolej') },
        { Kunci: 'Program', Nilai: wajib_(d.program, 'Nama program') },
        { Kunci: 'Bundar', Nilai: d.bundar ? 'YA' : 'TIDAK' }
      ]);
      log_(saya, 'Ubah tetapan', ['gred / tetapan umum']);
      return true;
    }
  }
};

/* ---------- Laporan ---------- */

function laporan_(saya) {
  const gred = gred_(), bundar = tetapan_().Bundar === 'YA', guru = petaNama_();
  const m = {}, setuju = setuju_(function (r) { return r.Matrik === saya.ID; });
  baca_('Markah').forEach(function (r) { if (r.Matrik === saya.ID) m[r.KursusID] = r; });
  return baca_('Kursus').filter(function (k) { return k.Kelas === saya.Kelas || m[k.ID]; })
    .map(function (k) {
      const r = m[k.ID] || {}, pb = k.PaparPB === 'YA', akhir = k.PaparAkhir === 'YA';
      const komp = komponen_(k).map(function (c) {
        const nampak = c.medan === 'PA' ? akhir : (pb || akhir);
        const v = nampak ? nilai_(r[c.medan]) : '';
        return { medan: c.medan, setuju: nampak && v !== '' ? masaSetuju_(setuju, k.ID, saya.ID, c.medan, v) : '', nama: c.nama, max: c.max, wajaran: c.wajaran, pa: c.medan === 'PA', nampak: nampak, markah: v, sumbangan: sumbang_(v, c) };
      });
      const out = { id: k.ID, kod: k.Kod, nama: k.Nama, sesi: k.Sesi, guru: guru[k.GuruID] || '', jenis: k.Jenis, komponen: komp, akhir: null };
      if (akhir) out.akhir = kira_(k, r, gred, bundar);
      return out;
    });
}

// Guru hanya boleh membuka pelajar yang ada dalam kursusnya sendiri
function pelajarSaya_(id, saya, pelajar) {
  const p = pelajar.filter(function (x) { return x.ID === id; })[0];
  const mk = baca_('Markah');
  const boleh = p && (saya.jenis === 'admin' || baca_('Kursus').some(function (k) {
    return milik_(k, saya) && (k.Kelas === p.Kelas || mk.some(function (r) { return r.KursusID === k.ID && r.Matrik === p.ID; }));
  }));
  if (!boleh) gagal_('Pelajar tidak ditemui.');
  return p;
}

// Simpan dalam format antarabangsa untuk WhatsApp: 012-345 6789 menjadi 60123456789
function telefon_(x) {
  let t = String(x === null || x === undefined ? '' : x).replace(/\D/g, '');
  if (!t) return '';
  if (t[0] === '0') t = '6' + t;
  else if (t[0] === '1' && t.length <= 10) t = '60' + t;
  if (!/^(60\d{8,10}|(?!60)[2-9]\d{9,14})$/.test(t)) gagal_('Nombor telefon "' + String(x).slice(0, 25) + '" tidak sah. Contoh: 012-3456789.');
  return t;
}

/* ---------- Pengiraan ---------- */

function komponen_(k) {
  return MEDAN_.filter(function (f) { return f !== 'PA' || k.Jenis === 'PBPA'; }).map(function (f) {
    const n = MEDAN_.indexOf(f) + 1;
    return { medan: f, nama: k['N' + n], max: Number(k['M' + n]), wajaran: Number(k['W' + n]) };
  });
}

// '' = belum diisi, 'TH' = tidak hadir (dikira 0)
function nilai_(v) {
  if (v === '' || v === null || v === undefined) return '';
  if (String(v).toUpperCase() === 'TH') return 'TH';
  const n = Number(v);
  return isNaN(n) ? '' : n;
}

function sumbang_(v, c) {
  if (v === '') return null;
  return v === 'TH' ? 0 : Math.round(v / c.max * c.wajaran * 100) / 100;
}

function kira_(k, r, gred, bundar) {
  let jum = 0, lengkap = true;
  komponen_(k).forEach(function (c) {
    const v = nilai_(r[c.medan]);
    if (v === '') lengkap = false;
    else if (v !== 'TH') jum += v / c.max * c.wajaran;
  });
  jum = bundar ? Math.round(jum + 1e-9) : Math.round(jum * 100 + 1e-7) / 100;
  if (!lengkap) return { lengkap: false, jumlah: jum };
  const g = gred.filter(function (x) { return jum >= x.min; })[0];
  return { lengkap: true, jumlah: jum, gred: g.gred, nilai: g.nilai, lulus: g.lulus };
}

function semakMarkah_(x, c) {
  const s = String(x === null || x === undefined ? '' : x).trim().toUpperCase();
  if (s === '' || s === 'TH') return s;
  if (!/^\d+(\.\d{1,2})?$/.test(s) || Number(s) > c.max) gagal_('Markah ' + c.nama + ' mesti antara 0 dan ' + c.max + ', atau TH.');
  return Number(s);
}

/* ---------- Bantuan data ---------- */

function helaian_(nama) {
  const h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nama);
  if (!h) gagal_('Sistem belum dipasang. Buka Google Sheets > menu Sistem Markah > Pasang sistem.');
  return h;
}

function baca_(nama) {
  const h = helaian_(nama), kol = SKEMA_[nama], n = h.getLastRow() - 1;
  if (n < 1) return [];
  return h.getRange(2, 1, n, kol.length).getValues().filter(function (r) { return String(r[0]) !== ''; }).map(function (r) {
    const o = {};
    kol.forEach(function (c, i) {
      o[c] = nama === 'Markah' && MEDAN_.indexOf(c) >= 0 ? r[i] : String(r[i]);
    });
    return o;
  });
}

// Tulis data baharu dahulu, kemudian kosongkan lebihan baris, supaya data tidak hilang jika terputus
function tulis_(nama, objek) {
  const h = helaian_(nama), kol = SKEMA_[nama], lama = h.getLastRow() - 1, n = objek.length;
  // Sistem lama belum ada lajur terakhir (Telefon): sediakan sebagai teks supaya sifar tidak hilang
  if (nama === 'Pelajar' && String(h.getRange(1, kol.length, 1, 1).getValues()[0][0]) !== kol[kol.length - 1]) {
    h.getRange(1, kol.length, h.getMaxRows(), 1).setNumberFormat('@');
    h.getRange(1, kol.length, 1, 1).setValues([[kol[kol.length - 1]]]).setFontWeight('bold');
  }
  if (n + 1 > h.getMaxRows()) h.insertRowsAfter(h.getMaxRows(), n + 101 - h.getMaxRows());
  if (n) h.getRange(2, 1, n, kol.length).setValues(objek.map(function (o) {
    return kol.map(function (c) { return o[c] === undefined || o[c] === null ? '' : o[c]; });
  }));
  if (lama > n) h.getRange(2 + n, 1, lama - n, kol.length).clearContent();
}

// Helaian Sahkan mungkin belum wujud jika sistem dipasang sebelum ciri ini ditambah
function adaSahkan_() { return !!SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Sahkan'); }

function setuju_(tapis) {
  const o = {};
  if (adaSahkan_()) baca_('Sahkan').filter(tapis).forEach(function (r) { o[r.KursusID + '|' + r.Matrik + '|' + r.Medan] = r; });
  return o;
}

function masaSetuju_(peta, kursus, pelajar, medan, v) {
  const r = peta[kursus + '|' + pelajar + '|' + medan];
  return r && v !== '' && r.Markah === String(v) ? r.Masa : '';
}

function buangSetuju_(kekal) { if (adaSahkan_()) tulis_('Sahkan', baca_('Sahkan').filter(kekal)); }

function log_(saya, tindakan, butiran) {
  const h = helaian_('Log'), masa = masa_(), mula = h.getLastRow() + 1;
  if (mula + butiran.length > h.getMaxRows()) h.insertRowsAfter(h.getMaxRows(), butiran.length + 200);
  h.getRange(mula, 1, butiran.length, 4).setValues(butiran.map(function (b) { return [masa, saya.ID, tindakan, b]; }));
}

function tetapan_() {
  const o = {};
  baca_('Tetapan').forEach(function (r) { o[r.Kunci] = r.Nilai; });
  return o;
}

function gred_() {
  return baca_('Gred').map(function (g) {
    return { min: Number(g.Min), gred: g.Gred, nilai: Number(g.Nilai), lulus: g.Lulus === 'YA' };
  }).sort(function (a, b) { return b.min - a.min; });
}

// Ahli kursus = pelajar dalam kelas itu, serta sesiapa yang sudah ada markah (contohnya sudah naik kelas)
function ahli_(k, pelajar, markah) {
  const peta = {};
  markah.forEach(function (r) { if (r.KursusID === k.ID) peta[r.Matrik] = r; });
  return pelajar.filter(function (p) { return p.Kelas === k.Kelas || peta[p.ID]; })
    .map(function (p) { return { p: p, r: peta[p.ID] || {} }; })
    .sort(function (a, b) { return a.p.Nama.localeCompare(b.p.Nama); });
}

function milik_(k, saya) { return saya.jenis === 'admin' || k.GuruID === saya.ID; }

function kursusMilik_(id, saya, semua) {
  const k = (semua || baca_('Kursus')).filter(function (x) { return x.ID === id; })[0];
  if (!k || !milik_(k, saya)) gagal_('Kursus tidak ditemui.');
  return k;
}

function kursusOut_(k) {
  return {
    id: k.ID, kod: k.Kod, nama: k.Nama, sesi: k.Sesi, kelas: k.Kelas, guru: k.GuruID, jenis: k.Jenis,
    komponen: komponen_(k), paparPB: k.PaparPB === 'YA', paparAkhir: k.PaparAkhir === 'YA'
  };
}

function petaNama_() {
  const o = {};
  baca_('Guru').forEach(function (g) { o[g.ID] = g.Nama; });
  return o;
}

function jadual_(j) { return j === 'Guru' || j === 'Pelajar' ? j : gagal_('Tidak sah.'); }
function unik_(a) { return a.filter(function (x, i) { return x && a.indexOf(x) === i; }).sort(); }
function masa_() { return Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm:ss'); }

// Buang aksara awal yang boleh menjadi formula dalam Google Sheets
function kemas_(s) { return String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim().replace(/^[=+\-@']+/, '').slice(0, 150); }
function wajib_(s, nama) { return kemas_(s) || gagal_(nama + ' perlu diisi.'); }
function idKemas_(s, jadual) { const x = kemas_(s).replace(/\s/g, ''); return jadual === 'Guru' ? x.toLowerCase() : x.toUpperCase(); }

/* ---------- Kata laluan & sesi ---------- */

function cincang_(kata, garam) {
  const lada = PropertiesService.getScriptProperties().getProperty('LADA');
  let h = garam + '|' + kata;
  for (let i = 0; i < 50; i++) h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h, lada + garam));
  return 'h' + h; // awalan huruf supaya Sheets tidak menganggapnya formula
}

function setKata_(u, kata, perluTukar) {
  u.Garam = Utilities.getUuid();
  u.Hash = cincang_(kata, u.Garam);
  u.PerluTukar = perluTukar ? 'YA' : 'TIDAK';
}

function kataRawak_() {
  const abjad = 'abcdefghjkmnpqrstuvwxyz234567892'.slice(0, 32);
  return Utilities.computeHmacSha256Signature(Utilities.getUuid(), Utilities.getUuid()).slice(0, 8)
    .map(function (b) { return abjad[(b + 256) % 32]; }).join('');
}

function simpanSesi_(token, jadual, u) {
  CacheService.getScriptCache().put('sesi:' + token, JSON.stringify({ j: jadual, id: u.ID, h: u.Hash }), TEMPOH_SESI_);
}

// Sesi tamat serta-merta jika akaun dipadam atau kata laluan ditetapkan semula
function sesi_(token) {
  const s = token && CacheService.getScriptCache().get('sesi:' + String(token).slice(0, 100));
  if (s) {
    const o = JSON.parse(s);
    const u = baca_(o.j).filter(function (x) { return x.ID === o.id && x.Hash === o.h; })[0];
    if (u) {
      u.jadual = o.j;
      u.jenis = o.j === 'Pelajar' ? 'pelajar' : (u.Peranan === 'admin' ? 'admin' : 'guru');
      return u;
    }
  }
  gagal_('Sesi tamat. Sila log masuk semula.', 'SESI');
}

function profil_(jadual, u) {
  return {
    id: u.ID, nama: u.Nama, kelas: u.Kelas || '', perluTukar: u.PerluTukar === 'YA',
    jenis: jadual === 'Pelajar' ? 'pelajar' : (u.Peranan === 'admin' ? 'admin' : 'guru')
  };
}

function gagal_(mesej, kod) {
  const e = new Error(mesej);
  e.guna = true; e.kod = kod;
  throw e;
}
