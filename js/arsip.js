"use strict";
{
const R = 'bariqpriyadi/Microcontroller-Bariq', BR = 'main';
const { ROOT, FIELDS, esc, enc, nice, kb, pick, langOf, isImage, buildProjects, parseIndex, decodeBlob, QUIPS } = MC;
const $ = id => document.getElementById(id);
const raw = p => `https://raw.githubusercontent.com/${R}/${BR}/${enc(p)}`;
const api = p => fetch('https://api.github.com' + p, { headers: { Accept: 'application/vnd.github+json' } });

let projects = {}, index = {}, tab = FIELDS[0].id, cur = null, curFile = null, ticket = 0, imgUrl = null;
const cache = new Map();

$('quip').textContent = pick(QUIPS);

async function getBuf(p) {
  if (cache.has(p)) return cache.get(p);
  const r = await fetch(raw(p));
  if (!r.ok) throw new Error('gagal mengambil ' + p.split('/').pop());
  const b = await r.arrayBuffer();
  cache.set(p, b);
  return b;
}
function save(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
async function pool(items, n, fn) { let i = 0; const run = async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } }; await Promise.all(Array.from({ length: Math.min(n, items.length) }, run)); }
const info = p => index[p] || {};
const count = f => Object.keys(projects).filter(p => info(p)[f]).length;
// Label kecil di kartu: kolom lain selain tab yang sedang dibuka, plus jenis toolchain
const tags = (p, skip) => FIELDS.filter(f => f.id !== skip && info(p)[f.id]).map(f => `<i class="tag">${esc(info(p)[f.id])}</i>`).join('');

function renderTabs() {
  $('tabs').innerHTML = FIELDS.map(f => `<button type="button" data-t="${f.id}" aria-pressed="${f.id === tab}">${esc(f.tab)} <i>${count(f.id)}</i></button>`).join('');
}

function renderLib() {
  const q = $('q').value.trim().toLowerCase();
  const F = FIELDS.find(f => f.id === tab);
  const names = Object.keys(projects).filter(p => !q || [nice(p), projects[p].type, ...FIELDS.map(f => info(p)[f.id] || '')].join(' ').toLowerCase().includes(q));
  const by = {};
  for (const p of names) (by[info(p)[tab] || ''] ??= []).push(p);
  const keys = Object.keys(by).filter(Boolean).sort((a, b) => a.localeCompare(b));
  if (by['']) keys.push('');
  const html = keys.map(g => {
    const ps = by[g].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    return `<section class="grp"><h2>${g ? esc(g) : `${esc(F.label)} belum diisi`} <small>${ps.length} project</small></h2><div class="grid">${ps.map(p =>
      `<button type="button" class="card" data-p="${esc(p)}"><b>${esc(nice(p))}</b><span><i class="tag t">${esc(projects[p].type)}</i>${tags(p, tab)}<i class="tag">${projects[p].files.length} file</i></span></button>`
    ).join('')}</div></section>`;
  }).join('');
  $('lib').innerHTML = html || (Object.keys(projects).length ? '<p class="muted">Tidak ada project yang cocok.</p>' : '<p class="muted">Belum ada kode. Bariq lagi sibuk nyolder ❤️⭐</p>');
}

function renderTree(x) {
  let lastDir = null;
  $('tree').innerHTML = x.files.map(f => {
    const i = f.rel.lastIndexOf('/'), dir = i < 0 ? '' : f.rel.slice(0, i), name = f.rel.slice(i + 1);
    const head = dir !== lastDir && dir ? `<div class="dir">${esc(dir)}/</div>` : '';
    lastDir = dir;
    return `${head}<button type="button" data-f="${esc(f.rel)}" title="${esc(f.rel)}">${esc(name)}</button>`;
  }).join('');
}

async function showFile(rel, my) {
  const f = cur.x.files.find(f => f.rel === rel) || cur.x.files[0];
  curFile = f;
  for (const b of $('tree').querySelectorAll('button')) b.setAttribute('aria-current', b.dataset.f === f.rel);
  $('fName').textContent = f.rel;
  $('copyCode').hidden = true;
  if (imgUrl) { URL.revokeObjectURL(imgUrl); imgUrl = null; }
  if (f.size > 1.5 * 1048576) { $('fBody').innerHTML = `<p class="note">File ini besar (${kb(f.size)}). Pakai tombol Unduh file.</p>`; return; }
  $('fBody').innerHTML = '<p class="note">Memuat…</p>';
  const buf = await getBuf(f.path);
  if (my !== ticket || curFile !== f) return;
  if (isImage(f.rel)) {
    imgUrl = URL.createObjectURL(new Blob([buf]));
    $('fBody').innerHTML = '';
    const img = new Image(); img.src = imgUrl; img.alt = f.rel; $('fBody').append(img);
    return;
  }
  const text = new TextDecoder().decode(buf);
  if (text.slice(0, 8000).includes('\u0000')) { $('fBody').innerHTML = '<p class="note">Ini file biner, tidak bisa ditampilkan. Pakai tombol Unduh file.</p>'; return; }
  const lang = langOf(f.rel);
  // hljs meng-escape isi kode, jadi hasilnya aman dimasukkan sebagai HTML
  const html = lang && text.length < 300000 && window.hljs && hljs.getLanguage(lang)
    ? hljs.highlight(text, { language: lang, ignoreIllegals: true }).value
    : esc(text);
  const n = text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
  $('fBody').innerHTML = `<div class="code"><pre class="ln" aria-hidden="true">${Array.from({ length: Math.max(n, 1) }, (_, i) => i + 1).join('\n')}</pre><pre><code class="hljs">${html}</code></pre></div>`;
  $('copyCode').hidden = false;
}

function open(p, f, push) {
  const x = projects[p];
  if (!x) return close(false);
  cur = { p, x }; const my = ++ticket;
  $('home').hidden = true; $('view').hidden = false;
  $('vTitle').textContent = nice(p);
  $('vSub').textContent = [...FIELDS.map(F => info(p)[F.id]).filter(Boolean), x.type].join(' · ');
  $('gh').href = `https://github.com/${R}/tree/${BR}/${enc(ROOT + '/' + p)}`;
  document.title = `${nice(p)} · MICROCODES BARIQ ⚡`;
  renderTree(x);
  const rel = f && x.files.some(z => z.rel === f) ? f : x.main;
  if (push) history.pushState(null, '', '?p=' + encodeURIComponent(p));
  scrollTo(0, 0);
  showFile(rel, my).catch(e => { if (my === ticket) $('fBody').innerHTML = `<p class="note err">Gagal memuat: ${esc(e.message)}</p>`; });
}
function close(push) {
  ticket++; cur = null; curFile = null;
  $('view').hidden = true; $('home').hidden = false;
  document.title = 'MICROCODES BARIQ ⚡';
  if (push) history.pushState(null, '', location.pathname);
  renderTabs(); renderLib();
}
function route() {
  const s = new URLSearchParams(location.search), v = s.get('p');
  if (v) open(v, s.get('f'), false); else close(false);
}

async function withBtn(btn, fn) {
  const t = btn.textContent; btn.disabled = true;
  try { await fn(s => btn.textContent = s); btn.textContent = t; }
  catch { btn.textContent = 'Gagal, coba lagi'; setTimeout(() => btn.textContent = t, 2500); }
  btn.disabled = false;
}
async function copy(btn, text) {
  const t = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = 'Tersalin ✓'; }
  catch { btn.textContent = 'Gagal menyalin'; }
  setTimeout(() => btn.textContent = t, 2000);
}

$('tabs').addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (!b) return; tab = b.dataset.t; renderTabs(); renderLib(); });
$('lib').addEventListener('click', e => { const c = e.target.closest('.card'); if (c) open(c.dataset.p, null, true); });
$('tree').addEventListener('click', e => {
  const b = e.target.closest('button[data-f]'); if (!b || !cur) return;
  history.replaceState(null, '', '?p=' + encodeURIComponent(cur.p) + '&f=' + encodeURIComponent(b.dataset.f));
  showFile(b.dataset.f, ticket).catch(err => $('fBody').innerHTML = `<p class="note err">Gagal memuat: ${esc(err.message)}</p>`);
});
$('q').addEventListener('input', renderLib);
$('back').addEventListener('click', () => close(true));
addEventListener('popstate', route);
$('copyCode').addEventListener('click', async () => copy($('copyCode'), new TextDecoder().decode(await getBuf(curFile.path))));
$('copyLink').addEventListener('click', () => copy($('copyLink'), location.origin + location.pathname + '?p=' + encodeURIComponent(cur.p)));
$('dlFile').addEventListener('click', () => { const f = curFile; withBtn($('dlFile'), async s => { s('Mengunduh…'); save(new Blob([await getBuf(f.path)]), f.rel.split('/').pop()); }); });
$('dlZip').addEventListener('click', () => { const { p, x } = cur; withBtn($('dlZip'), async s => {
  const z = new JSZip(); let n = 0;
  await pool(x.files, 4, async f => { z.file(f.rel, await getBuf(f.path)); s(`Mengunduh ${++n}/${x.files.length}`); });
  s('Membuat ZIP…'); save(await z.generateAsync({ type: 'blob' }), `${p}.zip`);
}); });

(async () => {
  try {
    const r = await api(`/repos/${R}/git/trees/${BR}?recursive=1`);
    if (!r.ok && r.status !== 409 && r.status !== 404) throw new Error(r.status === 403 || r.status === 429 ? 'batas akses GitHub tercapai, coba lagi beberapa menit lagi.' : 'HTTP ' + r.status);
    const built = buildProjects(r.ok ? (await r.json()).tree : []);
    projects = built.projects;
    if (built.indexSha) {
      const b = await api(`/repos/${R}/git/blobs/${built.indexSha}`);
      if (b.ok) index = parseIndex(decodeBlob((await b.json()).content));
    }
    tab = FIELDS.find(f => count(f.id))?.id || FIELDS[0].id;
    const n = Object.keys(projects).length;
    $('stat').textContent = n ? `${n} project · dan masih bertambah ❤️⭐` : '';
    route();
  } catch (e) { $('lib').innerHTML = `<p class="err">Gagal memuat: ${esc(e.message)}</p>`; }
})();
}
