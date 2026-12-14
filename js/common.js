"use strict";
// Bagian yang dipakai bersama oleh halaman arsip dan halaman upload.
//
// Struktur repo:
//   Projects/<Nama-Project>/...   isi project
//   data/projects.json            info tiap project: { "<Nama-Project>": { board, matkul, jenis } }
const MC = (() => {
  const ROOT = 'Projects', INDEX = 'data/projects.json';
  const FIELDS = [
    { id: 'board', label: 'Board', tab: 'Per board', ph: 'mis. ESP32' },
    { id: 'matkul', label: 'Mata kuliah', tab: 'Per mata kuliah', ph: 'mis. Mikroprosesor' },
    { id: 'jenis', label: 'Jenis project', tab: 'Per jenis project', ph: 'mis. IoT' },
  ];

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const enc = p => p.split('/').map(encodeURIComponent).join('/');
  const nice = s => s.replace(/[-_]+/g, ' ');
  const slug = s => s.trim().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}._-]/gu, '').replace(/-+/g, '-').replace(/^[-.]+|[-.]+$/g, '');
  const kb = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
  const pick = a => a[Math.floor(Math.random() * a.length)];
  // Nilai kategori: teks biasa, satu baris, maksimal 60 karakter
  const clean = v => typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) : '';

  // Jenis project ditebak dari file yang ada di dalamnya
  function detectType(rels) {
    const has = re => rels.some(r => re.test(r));
    if (has(/(^|\/)platformio\.ini$/i)) return 'PlatformIO';
    if (has(/\.ioc$/i) || has(/(^|\/)\.cproject$/i)) return 'STM32';
    if (has(/\.ino$/i)) return 'Arduino';
    if (has(/\.py$/i)) return 'MicroPython';
    if (has(/\.(c|cpp|cc|h|hpp)$/i)) return 'C/C++';
    return 'Lainnya';
  }

  // File yang dibuka pertama kali saat project dilihat
  function pickMain(rels) {
    const order = [
      r => /\.ino$/i.test(r) && !r.includes('/'),
      r => /\.ino$/i.test(r),
      r => /^src\/main\.(c|cpp)$/i.test(r),
      r => /(^|\/)Core\/Src\/main\.c$/i.test(r),
      r => /^main\.(py|c|cpp)$/i.test(r),
      r => /(^|\/)main\.(py|c|cpp)$/i.test(r),
      r => /\.(c|cpp|py)$/i.test(r),
      r => /^readme\.md$/i.test(r),
    ];
    for (const t of order) { const f = rels.find(t); if (f) return f; }
    return rels[0];
  }

  const LANG = { ino: 'arduino', cpp: 'cpp', cc: 'cpp', cxx: 'cpp', hpp: 'cpp', h: 'cpp', c: 'c', py: 'python', ini: 'ini', ioc: 'ini', json: 'json', yml: 'yaml', yaml: 'yaml', md: 'markdown', sh: 'bash', mk: 'makefile', cmake: 'cmake', s: 'armasm', xml: 'xml', cproject: 'xml', project: 'xml', mxproject: 'ini', txt: 'plaintext', csv: 'plaintext', ld: 'plaintext', hex: 'plaintext' };
  function langOf(rel) {
    const name = rel.split('/').pop();
    if (/^makefile$/i.test(name)) return 'makefile';
    if (/^cmakelists\.txt$/i.test(name)) return 'cmake';
    const ext = (name.includes('.') ? name.split('.').pop() : '').toLowerCase();
    return LANG[ext] || null;
  }
  const isImage = rel => /\.(png|jpe?g|gif|webp|bmp)$/i.test(rel);

  // Daftar project dari isi repo, plus sha file indeks (kalau ada)
  function buildProjects(tree) {
    const projects = {};
    let indexSha = null;
    for (const e of tree) {
      if (e.type !== 'blob') continue;
      if (e.path === INDEX) { indexSha = e.sha; continue; }
      const p = e.path.split('/');
      if (p[0] !== ROOT || p.length < 3) continue;
      const x = (projects[p[1]] ??= { files: [], type: '', main: '' });
      x.files.push({ path: e.path, rel: p.slice(2).join('/'), size: e.size || 0 });
    }
    for (const k in projects) {
      const x = projects[k], rels = x.files.map(f => f.rel);
      x.files.sort((a, b) => a.rel.localeCompare(b.rel));
      x.type = detectType(rels);
      x.main = pickMain(rels);
    }
    return { projects, indexSha };
  }

  // Isi file indeks dibaca dengan hati-hati: hanya teks, hanya tiga kolom
  function parseIndex(text) {
    let raw = {};
    try { raw = JSON.parse(text); } catch {}
    const out = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      for (const [k, v] of Object.entries(raw)) {
        if (!k || slug(k) !== k || !v || typeof v !== 'object') continue;
        const o = {};
        for (const f of FIELDS) { const c = clean(v[f.id]); if (c) o[f.id] = c; }
        out[k] = o;
      }
    }
    return out;
  }
  function decodeBlob(b64) {
    const bin = atob(b64.replace(/\n/g, ''));
    return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
  }
  // Nilai yang sudah pernah dipakai untuk satu kolom, untuk isi dropdown
  const values = (index, field) => [...new Set(Object.values(index).map(o => o[field]).filter(Boolean))].sort((a, b) => a.localeCompare(b));

  const QUIPS = [
    'Kode jalan di simulasi, gagal di board. Klasik ❤️⭐',
    'Sudah debug dua jam, ternyata lupa pilih COM port ❤️⭐',
    'delay(1000): solusi untuk semua masalah timing ❤️⭐',
    'Debugger andalan: Serial.println("sampai sini") ❤️⭐',
    'LED-nya nyala. Hidup Bariq resmi berhasil ❤️⭐',
    'Bukan bug, itu fitur yang belum didokumentasikan ❤️⭐',
    'Kabel jumper longgar: musuh abadi anak elektro ❤️⭐',
  ];
  const DONE = [
    'Kode ter-upload. Semoga yang di board juga ❤️⭐',
    'Push berhasil. Compile? Itu urusan nanti ❤️⭐',
    'Contribution +1, magic smoke 0. Aman ❤️⭐',
    'Tersimpan rapi. Bariq makin produktif (katanya) ❤️⭐',
  ];

  return { ROOT, INDEX, FIELDS, esc, enc, nice, slug, kb, pick, clean, detectType, pickMain, langOf, isImage, buildProjects, parseIndex, decodeBlob, values, QUIPS, DONE };
})();
