"use strict";
// Bagian yang dipakai bersama oleh halaman arsip dan halaman upload.
const MC = (() => {
  const KATS = [
    { id: 'Board', label: 'Per board', grp: 'Board', ph: 'mis. ESP32' },
    { id: 'Mata-Kuliah', label: 'Per mata kuliah', grp: 'Mata kuliah', ph: 'mis. Mikroprosesor' },
    { id: 'Project', label: 'Per jenis project', grp: 'Jenis project', ph: 'mis. IoT' },
  ];
  const KAT_IDS = new Set(KATS.map(k => k.id));

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const enc = p => p.split('/').map(encodeURIComponent).join('/');
  const nice = s => s.replace(/[-_]+/g, ' ');
  const slug = s => s.trim().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}._-]/gu, '').replace(/-+/g, '-').replace(/^[-.]+|[-.]+$/g, '');
  const kb = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
  const pick = a => a[Math.floor(Math.random() * a.length)];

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

  // Susun isi repo menjadi kategori → grup → project → daftar file
  function buildTree(tree) {
    const g = {};
    for (const k of KATS) g[k.id] = {};
    for (const e of tree) {
      if (e.type !== 'blob') continue;
      const p = e.path.split('/');
      if (!KAT_IDS.has(p[0]) || p.length < 3) continue;
      const grp = (g[p[0]][p[1]] ??= {});
      if (p.length < 4) continue;
      const x = (grp[p[2]] ??= { files: [], type: '', main: '' });
      x.files.push({ path: e.path, rel: p.slice(3).join('/'), size: e.size || 0 });
    }
    for (const k in g) for (const gr in g[k]) for (const pr in g[k][gr]) {
      const x = g[k][gr][pr], rels = x.files.map(f => f.rel);
      x.files.sort((a, b) => a.rel.localeCompare(b.rel));
      x.type = detectType(rels);
      x.main = pickMain(rels);
    }
    return g;
  }

  function stats(g) {
    let p = 0;
    for (const k in g) for (const gr in g[k]) p += Object.keys(g[k][gr]).length;
    return p;
  }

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

  return { KATS, KAT_IDS, esc, enc, nice, slug, kb, pick, detectType, pickMain, langOf, isImage, buildTree, stats, QUIPS, DONE };
})();
