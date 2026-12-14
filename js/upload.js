"use strict";
// Tolak ditampilkan di dalam frame situs lain (anti-clickjacking)
if (window.top !== window.self) { document.documentElement.innerHTML = ''; throw new Error('framed'); }
{
const { ROOT, INDEX, FIELDS, esc, enc, nice, slug, kb, pick, clean, buildProjects, parseIndex, decodeBlob, values, QUIPS, DONE } = MC;
const $ = id => document.getElementById(id);
// Hasil build yang tidak perlu disimpan
const JUNK = /(^|\/)(\.pio|\.pioenvs|\.piolibdeps|build|Debug|Release|__pycache__|cmake-build-[^/]*|\.vscode\/ipch)(\/|$)|\.(o|d|su|obj|elf|map|lst|pyc)$/i;
const SKIP = /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|\.git)(\/|$)/;
// Path file harus relatif dan tidak boleh keluar dari folder project
const safePath = p => !!p && !p.startsWith('/') && !p.includes('\\') && !/[\u0000-\u001f]/.test(p) && p.split('/').every(s => s && s !== '.' && s !== '..');

let files = [], projects = {}, index = {}, branchNow = 'main';
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };

$('quip').textContent = pick(QUIPS);
// Pakai token yang tersimpan; kalau belum ada, coba token dari situs laprak (origin yang sama)
const saved = store.get('mc_token') || store.get('lp_token');
if (saved) { $('token').value = saved; $('remember').checked = true; }
if (store.get('mc_repo')) $('repo').value = store.get('mc_repo');
if (!$('token').value) $('acct').open = true;

const log = (t, cls) => { const d = document.createElement('div'); if (cls) d.className = cls; d.textContent = t; $('log').append(d); $('log').scrollTop = 1e9; };
const isJunk = p => $('junk').checked && JUNK.test(p);
const keep = () => files.filter(f => !isJunk(f.path));
const repoName = () => $('repo').value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/+$/, '');
const projVal = () => slug($('proj').value);
const fieldVal = id => clean($('f_' + id).value === '__new' ? $('n_' + id).value : $('f_' + id).value);
const infoNow = () => { const o = {}; for (const f of FIELDS) { const v = fieldVal(f.id); if (v) o[f.id] = v; } return o; };

async function gh(path, opt = {}) {
  const token = $('token').value.trim();
  const h = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  if (token) h.Authorization = 'Bearer ' + token;
  if (opt.body) h['Content-Type'] = 'application/json';
  const r = await fetch('https://api.github.com' + path, { method: opt.method || 'GET', headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined });
  const t = await r.text(); let j = {}; try { j = t ? JSON.parse(t) : {}; } catch {}
  if (!r.ok) { const e = new Error(j.message || ('HTTP ' + r.status)); e.status = r.status; throw e; }
  return j;
}

// Tiga dropdown: nilai yang sudah pernah dipakai, "tidak diisi", atau isi baru
function renderFields() {
  $('fields').innerHTML = FIELDS.map(f => `<div><label for="f_${f.id}">${esc(f.label)}</label><select id="f_${f.id}"></select><input type="text" id="n_${f.id}" hidden style="margin-top:8px" placeholder="${esc(f.ph)}" aria-label="${esc(f.label)} baru"></div>`).join('');
  fillFields();
}
function fillFields(set) {
  for (const f of FIELDS) {
    const sel = $('f_' + f.id), cur = set ? (set[f.id] || '') : fieldVal(f.id);
    const vs = values(index, f.id);
    sel.innerHTML = `<option value="">Tidak diisi</option>` + vs.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('') + `<option value="__new">+ ${esc(f.label)} baru…</option>`;
    if (!cur) sel.value = '';
    else if (vs.includes(cur)) sel.value = cur;
    else { sel.value = '__new'; $('n_' + f.id).value = cur; }
    $('n_' + f.id).hidden = sel.value !== '__new';
  }
  $('projList').innerHTML = Object.keys(projects).sort().map(p => `<option value="${esc(nice(p))}"></option>`).join('');
  update();
}

function update() {
  const k = keep(), p = projVal(), exists = !!projects[p];
  $('files').innerHTML = files.length ? `<b>${k.length} file akan di-push</b>${files.length > k.length ? ` <span class="muted">(${files.length - k.length} diabaikan)</span>` : ''}<ul id="list">${files.map(f => `<li class="${isJunk(f.path) ? 'junk' : ''}"><span>${esc(f.path)}</span><span>${kb(f.data.length)}</span></li>`).join('')}</ul>` : '';
  $('projHint').textContent = !p ? '' : exists ? (k.length ? 'Project ini sudah ada: file-nya akan diperbarui.' : 'Project ini sudah ada. Tanpa file baru, hanya kategorinya yang disimpan.') : '';
  const tags = Object.values(infoNow());
  $('path').textContent = p ? `Disimpan di: ${ROOT}/${p}/${tags.length ? '  ·  ' + tags.join(' · ') : ''}` : '';
  $('msg').placeholder = p ? (k.length ? nice(p) : `Ubah kategori ${nice(p)}`) : 'Otomatis diisi';
  $('go').disabled = !(p && (k.length || exists));
}

function stripCommonTop(out) {
  const tops = new Set(out.map(x => x.path.split('/')[0]));
  if (tops.size === 1 && out.every(x => x.path.includes('/'))) {
    const top = [...tops][0];
    out.forEach(x => x.path = x.path.slice(top.length + 1));
    return top;
  }
  return null;
}

async function load(list, fromFolder) {
  files = []; $('log').textContent = '';
  let name = null;
  for (const f of list) {
    const rel = fromFolder ? f.webkitRelativePath : f.name;
    if (!fromFolder && /\.zip$/i.test(f.name)) {
      const z = await JSZip.loadAsync(f); const out = [];
      for (const [p, e] of Object.entries(z.files)) if (!e.dir && !SKIP.test(p) && safePath(p)) out.push({ path: p, data: await e.async('uint8array') });
      stripCommonTop(out);
      files.push(...out);
      name ??= f.name.replace(/\.zip$/i, '');
    } else if (!SKIP.test(rel) && safePath(rel)) {
      // Lewati folder hasil build besar sebelum dibaca, supaya tidak berat
      if (fromFolder && $('junk').checked && JUNK.test(rel)) continue;
      files.push({ path: rel, data: new Uint8Array(await f.arrayBuffer()) });
    }
  }
  if (fromFolder) name = stripCommonTop(files) || name;
  if (!$('proj').value && name) { $('proj').value = name.replace(/[-_]+/g, ' ').trim(); onProj(); }
  files.sort((a, b) => a.path.localeCompare(b.path));
  update();
}

// Kalau nama project yang diketik sudah ada, isi kategorinya dari data tersimpan
function onProj() {
  const p = projVal();
  if (projects[p] && FIELDS.every(f => !fieldVal(f.id))) fillFields(index[p] || {});
  else update();
}

function renderLib() {
  const R = repoName(), base = `https://github.com/${enc(R)}`;
  const ps = Object.keys(projects).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (!ps.length) { $('lib').innerHTML = '<p class="muted">Belum ada kode. Saatnya upload project pertama ❤️⭐</p>'; return; }
  $('lib').innerHTML = `<ul>${ps.map(p => {
    const x = projects[p], i = index[p] || {};
    const tags = FIELDS.map(f => i[f.id] ? `<i class="tag">${esc(i[f.id])}</i>` : '').join('');
    return `<li><span>${esc(nice(p))}<small>${esc(x.type)} · ${x.files.length} file</small></span><span class="acts"><a href="./?p=${encodeURIComponent(p)}" target="_blank" rel="noopener">Lihat</a><a href="${base}/tree/${enc(branchNow)}/${enc(ROOT + '/' + p)}" target="_blank" rel="noopener">GitHub</a><button type="button" class="sm" data-p="${esc(p)}">Perbarui</button></span><span class="tags">${tags || '<i class="tag">Kategori belum diisi</i>'}</span></li>`;
  }).join('')}</ul>`;
}

async function readIndex(R, sha) {
  if (!sha) return {};
  return parseIndex(decodeBlob((await gh(`/repos/${R}/git/blobs/${sha}`)).content));
}

async function loadLib() {
  const R = repoName();
  if (!/^[\w.-]+\/[\w.-]+$/.test(R)) { $('lib').innerHTML = '<p class="err">Format repo harus pemilik/nama.</p>'; return; }
  $('lib').innerHTML = '<p class="muted">Memuat…</p>';
  try {
    const info = await gh(`/repos/${R}`);
    branchNow = $('branch').value.trim() || info.default_branch;
    let t;
    try { t = await gh(`/repos/${R}/git/trees/${enc(branchNow)}?recursive=1`); }
    catch (e) { if (e.status === 409 || e.status === 404) t = { tree: [] }; else throw e; }
    const built = buildProjects(t.tree);
    projects = built.projects;
    index = await readIndex(R, built.indexSha);
    renderLib(); fillFields();
    const n = Object.keys(projects).length;
    $('stat').textContent = n ? `${n} project · dan masih bertambah ❤️⭐` : '';
  } catch (e) { $('lib').innerHTML = `<p class="err">Gagal memuat: ${esc(e.status === 404 ? 'repo tidak ditemukan (atau token tidak punya akses).' : e.message)}</p>`; }
}

async function checkAcct() {
  if (!$('token').value.trim()) { $('acctState').textContent = 'belum terhubung'; return; }
  try { const u = await gh('/user'); $('acctState').textContent = 'terhubung: ' + u.login; }
  catch { $('acctState').textContent = 'token tidak valid'; }
}

const utf8 = s => new TextEncoder().encode(s);
function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
async function pool(items, n, fn) { let i = 0; const run = async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } }; await Promise.all(Array.from({ length: Math.min(n, items.length) }, run)); }

async function push() {
  const token = $('token').value.trim(), R = repoName();
  if (!token) { $('acct').open = true; $('token').focus(); log('Isi token GitHub dulu.', 'err'); return; }
  if (!/^[\w.-]+\/[\w.-]+$/.test(R)) { log('Format repo harus pemilik/nama.', 'err'); return; }
  const p = projVal(), k = keep(), meta = infoNow();
  if (!p) { log('Isi nama project dulu.', 'err'); return; }
  store.set('mc_token', $('remember').checked ? token : null); store.set('mc_repo', R);
  const pre = `${ROOT}/${p}/`;
  const msg = $('msg').value.trim() || (k.length ? nice(p) : `Ubah kategori ${nice(p)}`);
  $('go').disabled = true; $('log').textContent = '';
  try {
    log('Membaca repo…');
    const repo = await gh(`/repos/${R}`);
    const branch = $('branch').value.trim() || repo.default_branch;
    if (branch !== repo.default_branch) log(`Catatan: branch default repo ini "${repo.default_branch}". Commit di "${branch}" baru dihitung kontribusi setelah di-merge.`);
    let head;
    try { head = await gh(`/repos/${R}/git/ref/heads/${branch}`); }
    catch (e) {
      if (e.status === 409) {
        log('Repo masih kosong, membuat commit pertama (README)…');
        await gh(`/repos/${R}/contents/README.md`, { method: 'PUT', body: { message: 'Inisialisasi repo', branch, content: b64(utf8(`# ${repo.name}\n\nKumpulan kode microcontroller.\n`)) } });
        head = await gh(`/repos/${R}/git/ref/heads/${branch}`);
      } else if (e.status === 404) throw new Error(`Branch "${branch}" tidak ditemukan.`);
      else throw e;
    }
    const parent = head.object.sha;
    const base = (await gh(`/repos/${R}/git/commits/${parent}`)).tree.sha;
    const t = await gh(`/repos/${R}/git/trees/${base}?recursive=1`);
    const built = buildProjects(t.tree);
    if (!k.length && !built.projects[p]) throw new Error('Project ini belum ada. Pilih file atau folder project dulu.');

    const items = new Array(k.length); let done = 0;
    await pool(k, 4, async (f, i) => {
      const b = await gh(`/repos/${R}/git/blobs`, { method: 'POST', body: { content: b64(f.data), encoding: 'base64' } });
      items[i] = { path: pre + f.path, mode: '100644', type: 'blob', sha: b.sha };
      log(`Upload ${++done}/${k.length}: ${f.path}`);
    });
    // File lama hanya dihapus kalau ada upload file baru
    if (k.length && $('sync').checked) {
      const now = new Set(items.map(x => x.path));
      for (const e of t.tree) if (e.type === 'blob' && e.path.startsWith(pre) && !now.has(e.path)) { items.push({ path: e.path, mode: e.mode, type: 'blob', sha: null }); log('Hapus: ' + e.path); }
    }
    // Perbarui indeks kategori di commit yang sama, dari versi terbaru di repo
    const idx = await readIndex(R, built.indexSha);
    idx[p] = meta;
    const sorted = Object.fromEntries(Object.keys(idx).sort().map(key => [key, idx[key]]));
    const ib = await gh(`/repos/${R}/git/blobs`, { method: 'POST', body: { content: b64(utf8(JSON.stringify(sorted, null, 1) + '\n')), encoding: 'base64' } });
    items.push({ path: INDEX, mode: '100644', type: 'blob', sha: ib.sha });

    const tree = await gh(`/repos/${R}/git/trees`, { method: 'POST', body: { base_tree: base, tree: items } });
    if (tree.sha === base) { log('Tidak ada perubahan, isi repo sudah sama. Tidak ada commit baru.', 'ok'); return; }
    const c = await gh(`/repos/${R}/git/commits`, { method: 'POST', body: { message: msg, tree: tree.sha, parents: [parent] } });
    await gh(`/repos/${R}/git/refs/heads/${branch}`, { method: 'PATCH', body: { sha: c.sha } });
    log(`Berhasil! Tersimpan di ${pre} (commit ${c.sha.slice(0, 7)}).`, 'ok');
    log(pick(DONE));
    const a = document.createElement('a'); a.href = c.html_url || `https://github.com/${R}/commit/${c.sha}`; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Lihat commit di GitHub →';
    $('log').append(a);
    files = []; $('proj').value = ''; $('msg').value = '';
    await loadLib();
    fillFields({});
  } catch (e) {
    const m = e.status === 401 ? 'Token tidak valid atau sudah kedaluwarsa.' : e.status === 403 || e.status === 404 ? 'Token tidak punya akses tulis ke repo ini (cek akses repo dan izin Contents: Read and write).' : e.message;
    log('Gagal: ' + m, 'err');
  } finally { update(); }
}

const drop = $('drop');
const onErr = err => log('Gagal membaca file: ' + err.message, 'err');
drop.addEventListener('click', () => $('pick').click());
drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('pick').click(); } });
['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', e => load([...e.dataTransfer.files], false).catch(onErr));
$('pick').addEventListener('change', e => { load([...e.target.files], false).catch(onErr); e.target.value = ''; });
$('pickFolderBtn').addEventListener('click', () => $('pickFolder').click());
$('pickFolder').addEventListener('change', e => { load([...e.target.files], true).catch(onErr); e.target.value = ''; });
$('fields').addEventListener('change', e => {
  const s = e.target.closest('select'); if (!s) return;
  const n = $('n_' + s.id.slice(2)); n.hidden = s.value !== '__new'; if (!n.hidden) n.focus();
  update();
});
$('fields').addEventListener('input', update);
$('proj').addEventListener('input', onProj);
$('junk').addEventListener('input', update);
$('token').addEventListener('change', () => { checkAcct(); loadLib(); });
$('repo').addEventListener('change', loadLib);
$('branch').addEventListener('change', loadLib);
$('reload').addEventListener('click', loadLib);
$('go').addEventListener('click', push);
$('lib').addEventListener('click', e => {
  const b = e.target.closest('button[data-p]'); if (!b) return;
  const p = b.dataset.p;
  $('proj').value = p; fillFields(index[p] || {});
  drop.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  log(`Siap memperbarui "${nice(p)}". Pilih file atau folder versi terbarunya, atau ubah kategorinya lalu klik Push.`);
});

renderFields(); checkAcct(); loadLib();
}
