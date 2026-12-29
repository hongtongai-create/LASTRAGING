const $ = (id) => document.getElementById(id);

async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `HTTP ${res.status}`);
    if (res.status === 401 && data.locked) {
      err.locked = true;
      relock();
    }
    throw err;
  }
  return data;
}

function ruleId(file) {
  return String(file || '').replace(/^rules\//, '').replace(/\.md$/, '');
}

// --- Small helpers ---
const MONTHS_TH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

function thaiDate(d) {
  const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return d || '';
  return `${Number(m[3])} ${MONTHS_TH[Number(m[2]) - 1] || ''} ${Number(m[1]) + 543}`;
}

function hueOf(text) {
  let h = 0;
  for (const ch of String(text || '')) h = (h * 31 + ch.codePointAt(0)) % 360;
  return h;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function highlight(text, query) {
  const safe = escapeHtml(text || '');
  const terms = String(query || '').toLowerCase().split(/\s+/).filter((t) => t.length >= 2);
  if (!terms.length) return safe;
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return safe.replace(re, '<mark>$1</mark>');
}

function chipEl(tag) {
  const span = document.createElement('span');
  span.className = 'chip';
  span.style.setProperty('--h', hueOf(tag));
  span.textContent = tag;
  return span;
}

// --- Markdown preview (read mode) ---
function inlineMd(s) {
  let out = escapeHtml(s);
  out = out.replace(/`([^`]+)`/g, (_, code) => `<code>${code}</code>`);
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  return out;
}

function renderMarkdown(src) {
  const lines = String(src || '').replace(/\r\n?/g, '\n').split('\n');
  let i = 0;
  if (lines[0] === '---') {
    let j = 1;
    while (j < lines.length && lines[j] !== '---') j += 1;
    if (j < lines.length) i = j + 1;
  }
  const html = [];
  const listRe = /^(\s*)([-*+]|\d+\.)\s+(.*)$/;
  const hrRe = /^\s*(-{3,}|\*{3,}|_{3,})\s*$/;
  let skippedH1 = false;

  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line)) {
      const lang = line.slice(3).trim();
      const buf = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i])) {
        buf.push(lines[i]);
        i += 1;
      }
      i += 1;
      html.push(`<pre><code${lang ? ` data-lang="${escapeHtml(lang)}"` : ''}>${escapeHtml(buf.join('\n'))}</code></pre>`);
      continue;
    }
    if (!line.trim()) {
      i += 1;
      continue;
    }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      const level = h[1].length;
      if (level === 1 && !skippedH1) {
        skippedH1 = true; // the hero already shows the title
        i += 1;
        continue;
      }
      html.push(`<h${level}>${inlineMd(h[2])}</h${level}>`);
      i += 1;
      continue;
    }
    if (hrRe.test(line)) {
      html.push('<hr>');
      i += 1;
      continue;
    }
    if (/^\s*>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      html.push(`<blockquote>${inlineMd(buf.join(' '))}</blockquote>`);
      continue;
    }
    if (listRe.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && listRe.test(lines[i])) {
        const m = lines[i].match(listRe);
        items.push(`<li${m[1].length >= 2 ? ' class="sub"' : ''}>${inlineMd(m[3])}</li>`);
        i += 1;
      }
      html.push(ordered ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`);
      continue;
    }
    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const splitRow = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
      const head = splitRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|')) {
        rows.push(splitRow(lines[i]));
        i += 1;
      }
      const thead = head.map((c) => `<th>${inlineMd(c)}</th>`).join('');
      const tbody = rows.map((r) => `<tr>${r.map((c) => `<td>${inlineMd(c)}</td>`).join('')}</tr>`).join('');
      html.push(`<div class="table-wrap"><table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`);
      continue;
    }
    const buf = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,6}\s|```)/.test(lines[i]) &&
      !/^\s*([-*+]|\d+\.)\s/.test(lines[i]) &&
      !/^\s*>/.test(lines[i]) &&
      !hrRe.test(lines[i])
    ) {
      buf.push(lines[i]);
      i += 1;
    }
    if (buf.length) html.push(`<p>${inlineMd(buf.join(' '))}</p>`);
    else i += 1;
  }
  return html.join('\n');
}

// --- App state & views ---
const homeView = $('homeView');
const ruleView = $('ruleView');
const listEl = $('list');
const searchEl = $('search');
const statsEl = $('stats');
const chipsEl = $('tagChips');
const ruleTitle = $('ruleTitle');
const ruleMeta = $('ruleMeta');
const ruleFile = $('ruleFile');
const previewEl = $('rulePreview');
const contentEl = $('content');
const statusEl = $('status');
const saveBtn = $('saveBtn');
const editBtn = $('editBtn');
const cancelEditBtn = $('cancelEditBtn');
const deleteBtn = $('deleteBtn');
const newDialog = $('newDialog');

let allRules = [];
let current = null;
let currentContent = '';
let currentRefs = [];
let dirty = false;
let editing = false;
let activeTag = '';
let searchTimer = null;
let lastQuery = '';

function setStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.className = isError ? 'status error' : 'status';
}

function confirmLeave() {
  return !dirty || confirm('มีการแก้ไขที่ยังไม่บันทึก. ต้องการออกหรือไม่?');
}

function renderStats() {
  const tags = new Set(allRules.flatMap((r) => r.tags));
  const latest = allRules.map((r) => r.updated).filter(Boolean).sort().pop();
  statsEl.innerHTML = '';
  for (const [value, label] of [
    [String(allRules.length), 'กฎทั้งหมด'],
    [String(tags.size), 'หมวด (tags)'],
    [latest ? thaiDate(latest) : '—', 'อัปเดตล่าสุด'],
  ]) {
    const tile = document.createElement('div');
    tile.className = 'stat';
    const v = document.createElement('div');
    v.className = 'stat-value';
    v.textContent = value;
    const l = document.createElement('div');
    l.className = 'stat-label';
    l.textContent = label;
    tile.append(v, l);
    statsEl.append(tile);
  }
}

function renderChips() {
  const tags = [...new Set(allRules.flatMap((r) => r.tags))].sort();
  chipsEl.innerHTML = '';
  if (!tags.length) return;
  const all = document.createElement('button');
  all.type = 'button';
  all.className = 'chip chip-btn' + (activeTag === '' ? ' active' : '');
  all.textContent = 'ทั้งหมด';
  all.addEventListener('click', () => {
    activeTag = '';
    renderChips();
    refreshList();
  });
  chipsEl.append(all);
  for (const tag of tags) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip chip-btn' + (activeTag === tag ? ' active' : '');
    btn.style.setProperty('--h', hueOf(tag));
    btn.textContent = tag;
    btn.addEventListener('click', () => {
      activeTag = activeTag === tag ? '' : tag;
      renderChips();
      refreshList();
    });
    chipsEl.append(btn);
  }
}

function ruleCard(rule, query = '') {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'card';
  card.style.setProperty('--h', hueOf(rule.tags && rule.tags[0] ? rule.tags[0] : rule.title));

  const top = document.createElement('div');
  top.className = 'card-top';
  const tags = document.createElement('div');
  tags.className = 'card-tags';
  for (const t of (rule.tags || []).slice(0, 3)) tags.append(chipEl(t));
  top.append(tags);
  if (rule.priority) {
    const p = document.createElement('span');
    p.className = 'card-prio';
    p.textContent = `P${rule.priority}`;
    top.append(p);
  }

  const h = document.createElement('h3');
  h.innerHTML = highlight(rule.title || rule.file, query);
  const p = document.createElement('p');
  p.innerHTML = highlight(rule.summary || 'ยังไม่มีรายละเอียด', query);
  const foot = document.createElement('div');
  foot.className = 'card-foot';
  const name = document.createElement('span');
  name.textContent = rule.file;
  foot.append(name);
  if (rule.updated) {
    const d = document.createElement('span');
    d.textContent = `· ${thaiDate(rule.updated)}`;
    foot.append(d);
  }
  if (rule.refCount) {
    const r = document.createElement('span');
    r.textContent = `· 📎 ${rule.refCount}`;
    foot.append(r);
  }

  card.append(top, h, p, foot);
  card.addEventListener('click', () => openRule(rule.file));
  return card;
}

function renderCards(items, query = '') {
  listEl.innerHTML = '';
  if (!items.length) {
    const note = document.createElement('div');
    note.className = 'note';
    note.textContent = query
      ? `ไม่พบกฎที่ค้นหา “${query}”`
      : activeTag
        ? `ไม่มีกฎในหมวด “${activeTag}”`
        : 'ยังไม่มีกฎ — กด “+ เพิ่มกฎ” หรือ “นำเข้ากฎ”';
    listEl.append(note);
    return;
  }
  for (const r of items) listEl.append(ruleCard(r, query));
}

function renderList() {
  const items = activeTag ? allRules.filter((r) => (r.tags || []).includes(activeTag)) : allRules;
  renderCards(items, '');
}

async function runSearch(q) {
  const { hits } = await api(`/api/search?q=${encodeURIComponent(q)}`);
  const byFile = new Map(allRules.map((r) => [r.file, r]));
  let items = hits.map((h) => {
    const base = byFile.get(h.file) || { file: h.file, title: h.file.replace(/^rules\//, '').replace(/\.md$/, ''), tags: [], summary: '', priority: '', updated: '' };
    return { ...base, summary: (h.snippets[0] && h.snippets[0].line) || base.summary };
  });
  if (activeTag) items = items.filter((r) => (r.tags || []).includes(activeTag));
  renderCards(items, q);
}

function refreshList() {
  if (lastQuery) {
    runSearch(lastQuery).catch((err) => setStatus(err.message, true));
  } else {
    renderList();
  }
}

async function loadRules() {
  const { rules } = await api('/api/rules');
  allRules = rules;
  renderStats();
  renderChips();
  refreshList();
}

function showHome() {
  current = null;
  currentRefs = [];
  editing = false;
  dirty = false;
  ruleView.hidden = true;
  homeView.hidden = false;
  $('appMain').scrollTop = 0;
}

function setEditing(on) {
  editing = on;
  previewEl.hidden = on;
  contentEl.hidden = !on;
  saveBtn.hidden = !on;
  cancelEditBtn.hidden = !on;
  editBtn.hidden = on;
  if (on) {
    contentEl.value = currentContent;
    contentEl.focus();
  }
}

function renderRuleView() {
  const rule = allRules.find((r) => r.file === current) || { file: current, title: current, tags: [] };
  ruleTitle.textContent = rule.title || current;
  ruleMeta.innerHTML = '';
  for (const t of rule.tags || []) ruleMeta.append(chipEl(t));
  if (rule.updated) {
    const d = document.createElement('span');
    d.className = 'rule-file';
    d.style.marginTop = '0';
    d.textContent = `อัปเดต ${thaiDate(rule.updated)}`;
    ruleMeta.append(d);
  }
  const hero = ruleView.querySelector('.rule-hero');
  hero.style.setProperty('--h', hueOf(rule.tags && rule.tags[0] ? rule.tags[0] : rule.title));
  ruleFile.textContent = current;
  previewEl.innerHTML = renderMarkdown(currentContent);
  previewEl.hidden = editing;
  contentEl.hidden = !editing;
  saveBtn.hidden = !editing;
  cancelEditBtn.hidden = !editing;
  editBtn.hidden = editing;
  refsSection.hidden = !current;
  $('refsDir').textContent = current ? `rules/${ruleId(current)}/` : '';
  renderRefs();
}

async function openRule(file, { edit = false } = {}) {
  if (current === file) return;
  if (!confirmLeave()) return;
  try {
    const data = await api(`/api/rules/${encodeURIComponent(file.replace(/^rules\//, ''))}`);
    const { refs } = await api(`/api/rules/${encodeURIComponent(ruleId(file))}/refs`);
    current = file;
    currentContent = data.content;
    currentRefs = refs;
    dirty = false;
    setStatus('');
    homeView.hidden = true;
    ruleView.hidden = false;
    renderRuleView();
    if (edit) setEditing(true);
    $('appMain').scrollTop = 0;
  } catch (err) {
    alert(err.message);
  }
}

async function saveRule() {
  if (!current) return;
  saveBtn.disabled = true;
  try {
    await api(`/api/rules/${encodeURIComponent(current.replace(/^rules\//, ''))}`, {
      method: 'PUT',
      body: JSON.stringify({ content: contentEl.value }),
    });
    currentContent = contentEl.value;
    dirty = false;
    editing = false;
    const { rules } = await api('/api/rules');
    allRules = rules;
    renderRuleView();
    setStatus('บันทึกแล้ว');
  } catch (err) {
    setStatus(err.message, true);
  } finally {
    saveBtn.disabled = false;
  }
}

async function deleteRule() {
  if (!current) return;
  if (!confirm(`ลบ ${current}? (ยังกู้คืนได้จากปุ่ม “ประวัติ”)`)) return;
  try {
    await api(`/api/rules/${encodeURIComponent(current.replace(/^rules\//, ''))}`, { method: 'DELETE' });
    showHome();
    await loadRules();
  } catch (err) {
    setStatus(err.message, true);
  }
}

// --- Reference files for the open rule ---
const refsSection = $('refsSection');
const refsList = $('refsList');
const refDialog = $('refDialog');

function fmtSize(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function refUrl(name) {
  return `/api/rules/${encodeURIComponent(ruleId(current))}/refs/${encodeURIComponent(name)}`;
}

function renderRefs() {
  refsList.innerHTML = '';
  if (!currentRefs.length) {
    const note = document.createElement('div');
    note.className = 'refs-empty';
    note.textContent = 'ยังไม่มีไฟล์อ้างอิง — กด “+ ข้อความ” หรือ “อัปโหลดไฟล์” เพื่อเพิ่มให้กฎนี้';
    refsList.append(note);
    return;
  }
  for (const ref of currentRefs) {
    const row = document.createElement('div');
    row.className = 'ref-row';
    const info = document.createElement('div');
    info.className = 'ref-info';
    const a = document.createElement('a');
    a.className = 'ref-name';
    a.href = refUrl(ref.name);
    a.target = '_blank';
    a.rel = 'noreferrer';
    a.textContent = ref.name;
    const meta = document.createElement('span');
    meta.className = 'ref-meta';
    meta.textContent = `${fmtSize(ref.size)}${ref.text ? ' · แก้ไขได้' : ''}`;
    info.append(a, meta);
    const acts = document.createElement('div');
    acts.className = 'ref-actions';
    if (ref.text) {
      const e = document.createElement('button');
      e.type = 'button';
      e.className = 'ghost';
      e.textContent = 'แก้ไข';
      e.addEventListener('click', () => openRefEditor(ref));
      acts.append(e);
    }
    const d = document.createElement('button');
    d.type = 'button';
    d.className = 'ghost';
    d.textContent = 'ลบ';
    d.addEventListener('click', () => removeRef(ref.name));
    acts.append(d);
    row.append(info, acts);
    refsList.append(row);
  }
}

async function reloadRefs() {
  if (!current) return;
  const id = ruleId(current);
  const { refs } = await api(`/api/rules/${encodeURIComponent(id)}/refs`);
  if (!current || ruleId(current) !== id) return;
  currentRefs = refs;
  renderRefs();
  const { rules } = await api('/api/rules');
  allRules = rules;
}

async function openRefEditor(ref) {
  refDialog.dataset.mode = ref ? 'edit' : 'new';
  $('refDialogTitle').textContent = ref ? `แก้ไข ${ref.name}` : 'เพิ่มเอกสารอ้างอิง (ข้อความ)';
  $('refNameWrap').hidden = Boolean(ref);
  $('refName').value = ref ? ref.name : '';
  $('refText').value = '';
  if (ref) {
    try {
      const res = await fetch(refUrl(ref.name));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      $('refText').value = await res.text();
    } catch (err) {
      alert(`โหลดไฟล์ไม่ได้: ${err.message}`);
      return;
    }
  }
  refDialog.showModal();
  if (!ref) $('refName').focus();
  else $('refText').focus();
}

$('addRefTextBtn').addEventListener('click', () => openRefEditor(null));
$('cancelRef').addEventListener('click', () => refDialog.close());

$('refForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!current) return;
  const mode = refDialog.dataset.mode || 'new';
  const text = $('refText').value;
  try {
    if (mode === 'edit') {
      await api(refUrl($('refName').value), { method: 'PUT', body: JSON.stringify({ content: text }) });
    } else {
      let name = $('refName').value.trim();
      if (!name) {
        alert('ใส่ชื่อไฟล์ก่อน');
        return;
      }
      if (!/\.[a-z0-9]+$/i.test(name)) name += '.md';
      const overwrite = currentRefs.some((r) => r.name === name);
      if (overwrite && !confirm(`มีไฟล์ ${name} อยู่แล้ว เขียนทับ?`)) return;
      await api(`/api/rules/${encodeURIComponent(ruleId(current))}/refs`, {
        method: 'POST',
        body: JSON.stringify({ name, content: text, overwrite }),
      });
    }
    refDialog.close();
    await reloadRefs();
    setStatus('บันทึกเอกสารอ้างอิงแล้ว');
  } catch (err) {
    alert(err.message);
  }
});

$('addRefFileBtn').addEventListener('click', () => {
  $('refFileInput').value = '';
  $('refFileInput').click();
});

$('refFileInput').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file || !current) return;
  if (file.size > 2 * 1024 * 1024) {
    alert('ไฟล์ใหญ่เกิน 2 MB');
    return;
  }
  const overwrite = currentRefs.some((r) => r.name === file.name);
  if (overwrite && !confirm(`มีไฟล์ ${file.name} อยู่แล้ว เขียนทับ?`)) return;
  try {
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    await api(`/api/rules/${encodeURIComponent(ruleId(current))}/refs`, {
      method: 'POST',
      body: JSON.stringify({ name: file.name, content: btoa(bin), encoding: 'base64', overwrite }),
    });
    await reloadRefs();
    setStatus(`อัปโหลด ${file.name} แล้ว`);
  } catch (err) {
    alert(err.message);
  }
});

async function removeRef(name) {
  if (!current) return;
  if (!confirm(`ลบ ${name}? (ยังกู้คืนได้จากประวัติ)`)) return;
  try {
    await api(refUrl(name), { method: 'DELETE' });
    await reloadRefs();
    setStatus(`ลบ ${name} แล้ว`);
  } catch (err) {
    alert(err.message);
  }
}

// --- Rule history (backups) ---
const backupDialog = $('backupDialog');
const ACTION_TH = {
  edit: 'แก้ไขกฎ',
  delete: 'ลบกฎ',
  import: 'นำเข้า',
  'ref-add': 'เพิ่มเอกสารอ้างอิง',
  'ref-edit': 'แก้เอกสารอ้างอิง',
  'ref-delete': 'ลบเอกสารอ้างอิง',
  'before-restore': 'ก่อนย้อนกลับ',
};

function fmtDateTime(iso) {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso || '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${thaiDate(iso)} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

async function openBackups() {
  const scope = current && !ruleView.hidden ? ruleId(current) : '';
  const url = scope
    ? `/api/rules/${encodeURIComponent(scope)}/backups`
    : '/api/backups';
  try {
    const { backups } = await api(url);
    $('backupTitle').textContent = scope ? `ประวัติของ ${scope}` : 'ประวัติทั้งหมด';
    const list = $('backupList');
    list.innerHTML = '';
    if (!backups.length) {
      const note = document.createElement('div');
      note.className = 'refs-empty';
      note.textContent = 'ยังไม่มีประวัติ — ระบบจะสำรองอัตโนมัติเมื่อมีการแก้ไขหรือลบ';
      list.append(note);
    }
    for (const b of backups.slice(0, 100)) {
      const row = document.createElement('div');
      row.className = 'backup-row';
      const main = document.createElement('div');
      main.className = 'b-main';
      const id = document.createElement('div');
      id.className = 'b-id';
      id.textContent = b.ruleId + (b.hasRule ? '' : ' (ไม่มีไฟล์กฎ)');
      const meta = document.createElement('div');
      meta.className = 'b-meta';
      meta.textContent = `${fmtDateTime(b.time)} · ${ACTION_TH[b.action] || b.action}${b.refs ? ` · เอกสารอ้างอิง ${b.refs} ไฟล์` : ''}`;
      main.append(id, meta);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ghost';
      btn.textContent = 'ย้อนกลับ';
      btn.addEventListener('click', () => restoreBackup(b));
      row.append(main, btn);
      list.append(row);
    }
    backupDialog.showModal();
  } catch (err) {
    alert(err.message);
  }
}

async function restoreBackup(b) {
  const when = fmtDateTime(b.time);
  if (!confirm(`ย้อนกฎ ${b.ruleId} ไปที่ ${when}?\nข้อมูลปัจจุบันจะถูกสำรองไว้ก่อน`)) return;
  try {
    await api(`/api/rules/${encodeURIComponent(b.ruleId)}/backups/${encodeURIComponent(b.backupId)}/restore`, {
      method: 'POST',
    });
    backupDialog.close();
    dirty = false;
    editing = false;
    const { rules } = await api('/api/rules');
    allRules = rules;
    renderStats();
    renderChips();
    if (current && ruleId(current) === b.ruleId) {
      await reloadCurrent();
    } else if (current) {
      renderRuleView();
    } else {
      refreshList();
    }
    setStatus(`ย้อนกลับ ${b.ruleId} ไปที่ ${when} แล้ว`);
  } catch (err) {
    alert(err.message);
  }
}

async function reloadCurrent() {
  if (!current) return;
  const file = current;
  const data = await api(`/api/rules/${encodeURIComponent(file.replace(/^rules\//, ''))}`);
  const { refs } = await api(`/api/rules/${encodeURIComponent(ruleId(file))}/refs`);
  if (current !== file) return;
  currentContent = data.content;
  currentRefs = refs;
  renderRuleView();
}

$('historyBtn').addEventListener('click', openBackups);
$('closeBackups').addEventListener('click', () => backupDialog.close());

searchEl.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    lastQuery = searchEl.value.trim();
    refreshList();
  }, 200);
});

contentEl.addEventListener('input', () => {
  dirty = true;
  setStatus('ยังไม่บันทึก');
});

$('backBtn').addEventListener('click', () => {
  if (confirmLeave()) showHome();
});
editBtn.addEventListener('click', () => setEditing(true));
cancelEditBtn.addEventListener('click', () => {
  if (dirty && !confirm('ยกเลิกการแก้ไข?')) return;
  dirty = false;
  setEditing(false);
  renderRuleView();
  setStatus('');
});
saveBtn.addEventListener('click', saveRule);
deleteBtn.addEventListener('click', deleteRule);

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault();
    if (editing && !ruleView.hidden) saveRule();
  }
});

window.addEventListener('beforeunload', (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = '';
  }
});

$('newBtn').addEventListener('click', () => {
  $('newForm').reset();
  newDialog.showModal();
});
$('cancelNew').addEventListener('click', () => newDialog.close());

$('newForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const payload = {
    file: String(fd.get('file') || '').trim(),
    title: String(fd.get('title') || '').trim(),
    priority: Number(fd.get('priority')) || 10,
    tags: String(fd.get('tags') || ''),
  };
  try {
    const data = await api('/api/rules', { method: 'POST', body: JSON.stringify(payload) });
    newDialog.close();
    current = null;
    dirty = false;
    searchEl.value = '';
    lastQuery = '';
    activeTag = '';
    await loadRules();
    await openRule(data.rule.file, { edit: true });
    setStatus('สร้างกฎแล้ว — เขียนรายละเอียดต่อได้เลย');
  } catch (err) {
    alert(err.message);
  }
});

const importDialog = $('importDialog');
const importText = $('importText');

$('importBtn').addEventListener('click', () => {
  $('importForm').reset();
  importText.value = '';
  $('importFileInput').value = '';
  importDialog.showModal();
});
$('cancelImport').addEventListener('click', () => importDialog.close());

$('importFileInput').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  importText.value = await file.text();
  importDialog.dataset.filename = file.name;
});

$('importForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    text: importText.value,
    filename: importDialog.dataset.filename || '',
    name: $('importName').value.trim(),
    priority: Number($('importPriority').value) || 10,
    tags: $('importTags').value.trim(),
    split: $('importSplit').value,
  };
  if (!payload.text.trim()) {
    alert('เลือกไฟล์หรือวางข้อความก่อน');
    return;
  }
  try {
    const data = await api('/api/import', { method: 'POST', body: JSON.stringify(payload) });
    importDialog.close();
    current = null;
    dirty = false;
    searchEl.value = '';
    lastQuery = '';
    activeTag = '';
    await loadRules();
    if (data.rules.length) await openRule(data.rules[0].file);
    setStatus(`นำเข้าแล้ว ${data.rules.length} กฎ: ${data.rules.map((r) => r.file).join(', ')}`);
  } catch (err) {
    alert(err.message);
  }
});

// --- Model settings ---
const modelDialog = $('modelDialog');
let modelProviders = [];
let modelsTimer = null;

function currentProvider() {
  return modelProviders.find((p) => p.id === $('modelProvider').value) || modelProviders[0] || { defaultUrl: '', needsKey: true };
}

function setModelStatus(text, isError = false) {
  const el = $('modelStatus');
  el.textContent = text;
  el.className = isError ? 'status error' : 'status';
}

function fillModelOptions(models, selected = '') {
  const sel = $('modelName');
  const list = [...models];
  if (selected && !list.includes(selected)) list.unshift(selected);
  sel.innerHTML = '';
  if (!list.length) {
    const o = document.createElement('option');
    o.value = '';
    o.textContent = models.length ? '(ยังไม่มีโมเดล — กดดึงรายการโมเดล)' : '(ยังไม่มีโมเดล — กรอก API key แล้วกดดึงรายการโมเดล)';
    sel.append(o);
    return;
  }
  for (const m of list) {
    const o = document.createElement('option');
    o.value = m;
    o.textContent = m;
    sel.append(o);
  }
  sel.value = selected && list.includes(selected) ? selected : list[0];
}

async function fetchModels() {
  const prov = currentProvider();
  const apiKey = $('modelApiKey').value.trim();
  if (prov.needsKey && apiKey.length < 8) {
    setModelStatus('กรอก API key ก่อน แล้วระบบจะดึงรายการโมเดลให้อัตโนมัติ', true);
    return;
  }
  const btn = $('modelRefresh');
  btn.disabled = true;
  setModelStatus('กำลังดึงรายการโมเดล…');
  try {
    const data = await api('/api/settings/model/models', {
      method: 'POST',
      body: JSON.stringify({
        provider: prov.id,
        baseUrl: $('modelBaseUrl').value.trim(),
        apiKey,
      }),
    });
    const keep = $('modelName').value;
    fillModelOptions(data.models, keep);
    setModelStatus(`พบ ${data.models.length} โมเดล — เลือกจากรายการได้เลย`);
  } catch (err) {
    setModelStatus(err.message, true);
  } finally {
    btn.disabled = false;
  }
}

function maybeAutoFetchModels() {
  const prov = currentProvider();
  if (!prov.needsKey || $('modelApiKey').value.trim().length >= 8) fetchModels();
}

async function openModelDialog() {
  try {
    const s = await api('/api/settings/model');
    modelProviders = s.providers || [];
    const sel = $('modelProvider');
    sel.innerHTML = '';
    for (const p of modelProviders) {
      const o = document.createElement('option');
      o.value = p.id;
      o.textContent = p.label;
      sel.append(o);
    }
    sel.value = s.provider || 'openai';
    $('modelBaseUrl').value = s.baseUrl || currentProvider().defaultUrl;
    $('modelApiKey').value = '';
    $('modelKeyHint').textContent = s.hasKey
      ? `บันทึกคีย์ไว้แล้ว (${s.keyHint}) — เว้นว่างเพื่อใช้คีย์เดิม`
      : 'ยังไม่ได้บันทึก API key';
    fillModelOptions(s.model ? [s.model] : [], s.model || '');
    setModelStatus('');
    modelDialog.showModal();
    if (!s.hasKey) maybeAutoFetchModels();
  } catch (err) {
    alert(err.message);
  }
}

$('modelBtn').addEventListener('click', openModelDialog);
$('cancelModel').addEventListener('click', () => modelDialog.close());

$('modelProvider').addEventListener('change', () => {
  $('modelBaseUrl').value = currentProvider().defaultUrl;
  fillModelOptions([], '');
  setModelStatus('');
  maybeAutoFetchModels();
});

$('modelApiKey').addEventListener('input', () => {
  clearTimeout(modelsTimer);
  if ($('modelApiKey').value.trim().length >= 8) {
    modelsTimer = setTimeout(fetchModels, 800);
  }
});

$('modelRefresh').addEventListener('click', fetchModels);

$('modelTest').addEventListener('click', async () => {
  const prov = currentProvider();
  const model = $('modelName').value;
  if (!model) {
    setModelStatus('เลือกโมเดลก่อนทดสอบ', true);
    return;
  }
  const btn = $('modelTest');
  btn.disabled = true;
  setModelStatus('กำลังทดสอบ…');
  try {
    const r = await api('/api/settings/model/test', {
      method: 'POST',
      body: JSON.stringify({
        provider: prov.id,
        baseUrl: $('modelBaseUrl').value.trim(),
        apiKey: $('modelApiKey').value.trim(),
        model,
      }),
    });
    setModelStatus(`ทดสอบผ่าน: ${r.model} ตอบ "${r.reply || '(ว่าง)'}" (${r.ms} ms)`);
  } catch (err) {
    setModelStatus(`ทดสอบไม่ผ่าน: ${err.message}`, true);
  } finally {
    btn.disabled = false;
  }
});

$('modelForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/settings/model', {
      method: 'PUT',
      body: JSON.stringify({
        provider: currentProvider().id,
        baseUrl: $('modelBaseUrl').value.trim(),
        apiKey: $('modelApiKey').value.trim(),
        model: $('modelName').value,
      }),
    });
    modelDialog.close();
  } catch (err) {
    setModelStatus(err.message, true);
  }
});

// --- Raw job store (คลังดิบ) ---
const rawDialog = $('rawDialog');
const storageDialog = $('storageDialog');
const RAW_STATUS_TH = { done: 'สำเร็จ', failed: 'ล้มเหลว', partial: 'บางส่วน', open: 'ยังไม่จบ' };
const EVENT_TH = { think: 'คิด', command: 'คำสั่ง', edit: 'แก้ไฟล์', error: 'error', note: 'บันทึก', result: 'ผลลัพธ์' };
let rawJobs = [];
let rawCurrentId = '';
let rawInfo = { days: 30, location: 'local' };

function locationLabel(loc) {
  return loc === 'gdrive' ? 'Google Drive' : 'ในเครื่อง (config/raw/)';
}

function renderRawInfo() {
  $('rawInfo').textContent = `เก็บ ${rawInfo.days || 30} วัน · ที่เก็บ: ${locationLabel(rawInfo.location)}`;
}

function renderRawList() {
  const list = $('rawList');
  list.innerHTML = '';
  if (!rawJobs.length) {
    const note = document.createElement('div');
    note.className = 'refs-empty';
    note.textContent = 'ยังไม่มีงานในคลังดิบ — agent บันทึกได้ด้วย tool save_job หรือ POST /api/raw/jobs';
    list.append(note);
    return;
  }
  for (const job of rawJobs) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'raw-row';
    const main = document.createElement('div');
    main.className = 'r-main';
    const task = document.createElement('div');
    task.className = 'r-task';
    task.textContent = job.task || job.id;
    const meta = document.createElement('div');
    meta.className = 'r-meta';
    const bits = [
      fmtDateTime(job.createdAt),
      job.runtime || '',
      job.model || '',
      RAW_STATUS_TH[job.status] || job.status || '',
      job.eventCount != null ? `${job.eventCount} เหตุการณ์` : '',
      job.bytes != null ? fmtSize(job.bytes) : '',
    ].filter(Boolean);
    meta.textContent = bits.join(' · ');
    main.append(task, meta);
    row.append(main);
    row.addEventListener('click', () => openRawJob(job.id));
    list.append(row);
  }
}

async function reloadRawList() {
  $('rawDetail').hidden = true;
  $('rawList').hidden = false;
  rawCurrentId = '';
  const data = await api('/api/raw/jobs');
  rawJobs = data.jobs || [];
  rawInfo = data.info || rawInfo;
  renderRawInfo();
  renderRawList();
}

async function openRaw() {
  rawDialog.showModal();
  $('rawList').innerHTML = '<div class="refs-empty">กำลังโหลด…</div>';
  try {
    await reloadRawList();
  } catch (err) {
    $('rawList').innerHTML = '';
    const note = document.createElement('div');
    note.className = 'refs-empty';
    note.textContent = `โหลดไม่ได้: ${err.message}`;
    $('rawList').append(note);
  }
}

function renderRawDetail(data) {
  const m = data.meta || {};
  const meta = $('rawDetailMeta');
  meta.innerHTML = '';
  const addChip = (text, cls = '') => {
    if (!text) return;
    const c = document.createElement('span');
    c.className = `raw-chip ${cls}`.trim();
    c.textContent = text;
    meta.append(c);
  };
  addChip(RAW_STATUS_TH[m.status] || m.status || '', `st-${m.status || 'done'}`);
  addChip(fmtDateTime(m.createdAt));
  addChip(m.runtime);
  addChip(m.model);
  addChip(m.project);
  addChip(m.language);
  addChip(m.storage === 'gdrive' ? 'Google Drive' : 'ในเครื่อง');
  if (m.expiresAt) addChip(`หมดอายุ ${thaiDate(m.expiresAt)}`);
  for (const r of m.rulesUsed || []) addChip(`กฎ: ${r}`);
  for (const t of m.tags || []) addChip(`#${t}`);
  if (m.truncated) addChip('ข้อมูลบางส่วนถูกตัด', 'warn');

  const body = $('rawDetailBody');
  body.innerHTML = '';
  const events = data.events || [];
  const evHead = document.createElement('h3');
  evHead.textContent = `เหตุการณ์ (${events.length})`;
  body.append(evHead);
  if (!events.length) {
    const note = document.createElement('div');
    note.className = 'refs-empty';
    note.textContent = 'ไม่มีเหตุการณ์';
    body.append(note);
  }
  for (const ev of events.slice(0, 400)) {
    const box = document.createElement('div');
    box.className = `ev ev-${ev.type || 'note'}`;
    const head = document.createElement('div');
    head.className = 'ev-head';
    const type = document.createElement('span');
    type.className = 'ev-type';
    type.textContent = EVENT_TH[ev.type] || ev.type || 'บันทึก';
    head.append(type);
    if (ev.path) {
      const p = document.createElement('span');
      p.className = 'ev-path';
      p.textContent = ev.path;
      head.append(p);
    }
    box.append(head);
    if (ev.text) {
      const t = document.createElement('div');
      t.className = 'ev-text';
      t.textContent = ev.text;
      box.append(t);
    }
    if (ev.output) {
      const pre = document.createElement('pre');
      pre.textContent = ev.output;
      box.append(pre);
    }
    body.append(box);
  }
  if (data.diff && data.diff.trim()) {
    const det = document.createElement('details');
    det.className = 'ev-diff';
    const sum = document.createElement('summary');
    sum.textContent = 'diff ของไฟล์ที่แก้';
    const pre = document.createElement('pre');
    pre.textContent = data.diff;
    det.append(sum, pre);
    body.append(det);
  }
  if (data.markdown) {
    const det = document.createElement('details');
    det.className = 'ev-diff';
    const sum = document.createElement('summary');
    sum.textContent = 'job.md (งานเต็ม)';
    const pre = document.createElement('pre');
    pre.textContent = data.markdown;
    det.append(sum, pre);
    body.append(det);
  }
}

async function openRawJob(id) {
  try {
    const data = await api(`/api/raw/jobs/${encodeURIComponent(id)}`);
    rawCurrentId = id;
    $('rawList').hidden = true;
    $('rawDetail').hidden = false;
    renderRawDetail(data);
    rawDialog.scrollTop = 0;
  } catch (err) {
    alert(err.message);
  }
}

$('rawBtn').addEventListener('click', openRaw);
$('closeRaw').addEventListener('click', () => rawDialog.close());
$('rawBack').addEventListener('click', () => reloadRawList().catch((err) => alert(err.message)));

$('rawDeleteOne').addEventListener('click', async () => {
  if (!rawCurrentId) return;
  if (!confirm(`ลบงาน ${rawCurrentId}? (ลบถาวร)`)) return;
  try {
    await api(`/api/raw/jobs/${encodeURIComponent(rawCurrentId)}`, { method: 'DELETE' });
    await reloadRawList();
  } catch (err) {
    alert(err.message);
  }
});

$('deleteAllRaw').addEventListener('click', async () => {
  if (!confirm('ลบงานทั้งหมดในคลังดิบ? (ลบถาวร ไม่สามารถกู้คืนได้)')) return;
  try {
    await api('/api/raw/jobs', { method: 'DELETE' });
    await reloadRawList();
  } catch (err) {
    alert(err.message);
  }
});

// --- Storage location for the raw store (local / Google Drive) ---
function currentLoc() {
  const el = document.querySelector('input[name="loc"]:checked');
  return el ? el.value : 'local';
}

function setStorageStatus(text, isError = false) {
  const el = $('storageStatus');
  el.textContent = text;
  el.className = isError ? 'status error' : 'status';
}

function syncStorageFields() {
  const loc = currentLoc();
  $('gdriveFields').hidden = loc !== 'gdrive';
  $('localInfo').textContent = loc === 'local' ? 'เก็บที่ config/raw/ บนเครื่องนี้ (ไม่อยู่ใน git)' : '';
}

async function openStorage() {
  try {
    const s = await api('/api/settings/storage');
    for (const r of document.querySelectorAll('input[name="loc"]')) r.checked = r.value === s.location;
    $('gdriveFolder').value = s.gdrive.folderId || '';
    $('gdriveKey').value = '';
    $('gdriveKeyFile').value = '';
    $('gdriveKeyHint').textContent = s.gdrive.hasKey
      ? `บันทึกคีย์ไว้แล้ว (${s.gdrive.clientEmail}) — เว้นว่างเพื่อใช้คีย์เดิม และแชร์โฟลเดอร์ให้อีเมลนี้`
      : 'ยังไม่ได้บันทึกคีย์';
    setStorageStatus('');
    syncStorageFields();
    storageDialog.showModal();
  } catch (err) {
    alert(err.message);
  }
}

function storagePayload() {
  const payload = { location: currentLoc(), folderId: $('gdriveFolder').value.trim() };
  const key = $('gdriveKey').value.trim();
  if (key) payload.serviceAccount = key;
  return payload;
}

$('storageBtn').addEventListener('click', openStorage);
$('cancelStorage').addEventListener('click', () => storageDialog.close());
for (const r of document.querySelectorAll('input[name="loc"]')) r.addEventListener('change', syncStorageFields);

$('gdriveKeyFile').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  $('gdriveKey').value = await file.text();
});

$('storageTest').addEventListener('click', async () => {
  const btn = $('storageTest');
  btn.disabled = true;
  setStorageStatus('กำลังทดสอบ…');
  try {
    const r = await api('/api/settings/storage/test', { method: 'POST', body: JSON.stringify(storagePayload()) });
    setStorageStatus(`ทดสอบผ่าน: ${r.detail}`);
  } catch (err) {
    setStorageStatus(`ทดสอบไม่ผ่าน: ${err.message}`, true);
  } finally {
    btn.disabled = false;
  }
});

$('storageForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const saved = await api('/api/settings/storage', { method: 'PUT', body: JSON.stringify(storagePayload()) });
    storageDialog.close();
    $('gdriveKey').value = '';
    await reloadRawList();
    rawInfo = { ...rawInfo, location: saved.location };
    renderRawInfo();
  } catch (err) {
    setStorageStatus(err.message, true);
  }
});

// --- Lesson cards (บทเรียน) ---
const lessonsDialog = $('lessonsDialog');
const LESSON_STATUS_TH = { draft: 'ฉบับร่าง', approved: 'อนุมัติแล้ว' };
let lessons = [];
let lessonCounts = { total: 0, draft: 0, approved: 0 };
let lessonFilter = 'all';
let lessonCurrentId = '';
let lessonEditing = false;

function setLessonsStatus(text, isError = false) {
  const el = $('lessonsStatus');
  el.textContent = text;
  el.className = isError ? 'status error' : 'status';
}

function renderLessonsInfo() {
  $('lessonsInfo').textContent =
    `ทั้งหมด ${lessonCounts.total} ใบ · ฉบับร่าง ${lessonCounts.draft} · อนุมัติแล้ว ${lessonCounts.approved} · เก็บที่ config/lessons/ (ไม่อยู่ใน git)`;
}

function renderLessonsList() {
  const list = $('lessonsList');
  list.innerHTML = '';
  const shown = lessons.filter((c) => lessonFilter === 'all' || c.status === lessonFilter);
  if (!shown.length) {
    const note = document.createElement('div');
    note.className = 'refs-empty';
    note.textContent = lessons.length
      ? lessonFilter === 'approved'
        ? 'ยังไม่มีการ์ดที่อนุมัติ'
        : 'ไม่มีฉบับร่าง'
      : 'ยังไม่มีบทเรียน — เพิ่มงานในคลังดิบ (agent เรียก save_job) แล้วกด “คัดกรองคลังดิบ” ให้ worker ร่างการ์ดให้';
    list.append(note);
    return;
  }
  for (const card of shown) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'raw-row';
    const main = document.createElement('div');
    main.className = 'r-main';
    const title = document.createElement('div');
    title.className = 'r-task';
    title.textContent = card.title;
    const meta = document.createElement('div');
    meta.className = 'r-meta';
    const bits = [
      card.when ? `ใช้เมื่อ: ${card.when}` : '',
      fmtDateTime(card.updatedAt || card.createdAt),
      (card.tags || []).length ? card.tags.map((t) => `#${t}`).join(' ') : '',
    ].filter(Boolean);
    meta.textContent = bits.join(' · ');
    main.append(title, meta);
    const badge = document.createElement('span');
    badge.className = `raw-chip lesson-badge ${card.status === 'approved' ? 'st-approved' : 'st-draft'}`;
    badge.textContent = LESSON_STATUS_TH[card.status] || card.status;
    row.append(main, badge);
    row.addEventListener('click', () => openLesson(card.id));
    list.append(row);
  }
}

async function reloadLessons() {
  const data = await api('/api/lessons');
  lessons = data.cards || [];
  lessonCounts = data.counts || {
    total: lessons.length,
    draft: lessons.filter((c) => c.status === 'draft').length,
    approved: lessons.filter((c) => c.status === 'approved').length,
  };
  renderLessonsInfo();
  renderLessonsList();
}

async function openLessons() {
  lessonFilter = 'all';
  for (const r of document.querySelectorAll('input[name="lfilter"]')) r.checked = r.value === 'all';
  lessonCurrentId = '';
  lessonEditing = false;
  lessonsDialog.showModal();
  $('lessonDetail').hidden = true;
  $('lessonsList').hidden = false;
  $('lessonsList').innerHTML = '<div class="refs-empty">กำลังโหลด…</div>';
  setLessonsStatus('');
  try {
    await reloadLessons();
  } catch (err) {
    $('lessonsList').innerHTML = '';
    const note = document.createElement('div');
    note.className = 'refs-empty';
    note.textContent = `โหลดไม่ได้: ${err.message}`;
    $('lessonsList').append(note);
  }
}

function renderLessonDetail(card) {
  const meta = $('lessonMeta');
  meta.innerHTML = '';
  const addChip = (text, cls = '') => {
    if (!text) return;
    const c = document.createElement('span');
    c.className = `raw-chip ${cls}`.trim();
    c.textContent = text;
    meta.append(c);
  };
  addChip(LESSON_STATUS_TH[card.status] || card.status, card.status === 'approved' ? 'st-approved' : 'st-draft');
  addChip(`อัปเดต ${fmtDateTime(card.updatedAt || card.createdAt)}`);
  if (card.model) addChip(`ร่างโดย ${card.model}`);
  for (const t of card.tags || []) addChip(`#${t}`);
  for (const r of card.rules || []) addChip(`กฎ: ${r}`);
  if (card.approvedAt) addChip(`อนุมัติ ${fmtDateTime(card.approvedAt)}`);

  $('lessonTitle').textContent = card.title;
  $('lessonBody').textContent = card.body;
  $('lessonWhen').textContent = card.when || '';
  $('lessonWhen').hidden = !card.when;

  const src = $('lessonSource');
  src.innerHTML = '';
  for (const jobId of card.sourceJobs || []) {
    const link = document.createElement('button');
    link.type = 'button';
    link.className = 'raw-chip lesson-job-link';
    link.textContent = `ดูงานต้นฉบับ ${jobId}`;
    link.addEventListener('click', () => openRawJobFromLesson(jobId));
    src.append(link);
  }

  const ruleBox = $('lessonRuleBox');
  ruleBox.innerHTML = '';
  ruleBox.hidden = !card.ruleFile;
  if (card.ruleFile) {
    const link = document.createElement('button');
    link.type = 'button';
    link.className = 'raw-chip lesson-rule-link';
    link.textContent = `เปิดกฎ ${card.ruleFile}`;
    link.addEventListener('click', () => openLessonRule(card.ruleFile));
    ruleBox.append(link);
  }

  $('lessonApprove').hidden = Boolean(card.status === 'approved' && card.ruleFile);
  $('lessonApprove').textContent = 'อนุมัติเป็นกฎ';
  $('lessonView').hidden = false;
  $('lessonForm').hidden = true;
  $('lessonEdit').hidden = false;
  lessonEditing = false;
}

function openLesson(id) {
  const card = lessons.find((c) => c.id === id);
  if (!card) return;
  lessonCurrentId = id;
  $('lessonsList').hidden = true;
  $('lessonDetail').hidden = false;
  setLessonsStatus('');
  renderLessonDetail(card);
  lessonsDialog.scrollTop = 0;
}

function showLessonList() {
  lessonCurrentId = '';
  lessonEditing = false;
  $('lessonDetail').hidden = true;
  $('lessonsList').hidden = false;
  reloadLessons().catch((err) => setLessonsStatus(`โหลดไม่ได้: ${err.message}`, true));
}

function enterLessonEdit(card) {
  lessonEditing = true;
  $('lessonView').hidden = true;
  $('lessonForm').hidden = false;
  $('lessonEdit').hidden = true;
  $('lessonEditTitle').value = card.title;
  $('lessonEditBody').value = card.body;
  $('lessonEditWhen').value = card.when || '';
  $('lessonEditTags').value = (card.tags || []).join(', ');
  $('lessonEditRules').value = (card.rules || []).join(', ');
  $('lessonEditTitle').focus();
}

async function runScreen(btn, { goLessons = false } = {}) {
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'กำลังคัดกรอง…';
  let res = null;
  let error = null;
  try {
    res = await api('/api/raw/screen', { method: 'POST', body: JSON.stringify({}) });
  } catch (err) {
    error = err;
  } finally {
    btn.disabled = false;
    btn.textContent = label;
  }
  if (goLessons && rawDialog.open) rawDialog.close();
  if (goLessons || !lessonsDialog.open) await openLessons();
  else await reloadLessons().catch(() => {});
  if (error) {
    setLessonsStatus(`คัดกรองไม่ผ่าน: ${error.message}`, true);
    return;
  }
  if (!res.screened || !res.screened.length) {
    setLessonsStatus(res.message || 'คัดกรองครบทุกงานในคลังดิบแล้ว ไม่มีงานใหม่');
    return;
  }
  const parts = [`คัดกรอง ${res.screened.length} งานแล้ว: ร่างการ์ดใหม่ ${res.created} ใบ`];
  if (res.skipped) parts.push(`ข้ามการ์ดซ้ำ ${res.skipped} ใบ`);
  if (res.model) parts.push(res.model);
  setLessonsStatus(parts.join(' · '));
}

// Open the original raw job behind a card link.
async function openRawJobFromLesson(jobId) {
  if (approveDialog.open) approveDialog.close();
  if (lessonsDialog.open) lessonsDialog.close();
  if (!rawDialog.open) rawDialog.showModal();
  $('rawList').hidden = true;
  $('rawDetail').hidden = false;
  await openRawJob(jobId);
}

// Open the rule created from an approved card.
async function openLessonRule(file) {
  if (approveDialog.open) approveDialog.close();
  if (lessonsDialog.open) lessonsDialog.close();
  await loadRules().catch(() => {});
  await openRule(file);
}

// Approve a card and save it as a rule in rules/ (only after the owner confirms).
const approveDialog = $('approveDialog');
let approveCardId = '';

function setApproveStatus(text, isError = false) {
  const el = $('approveStatus');
  el.textContent = text;
  el.className = isError ? 'status error' : 'status';
}

function suggestedRuleFile(card) {
  const stamp = card.id.replace(/^L-/, '').slice(0, 13).toLowerCase();
  return `lesson-${stamp}`;
}

function syncApprovePreview() {
  const file = $('approveFile').value.trim().replace(/\.md$/i, '').toLowerCase();
  $('approvePreview').textContent = file
    ? `จะสร้างไฟล์ rules/${file}.md และเพิ่มในสารบัญ (rules/index.md)`
    : 'ตั้งชื่อไฟล์กฎก่อนอนุมัติ';
}

function openApprove(card) {
  approveCardId = card.id;
  $('approveFile').value = card.ruleFile
    ? card.ruleFile.replace(/^rules\//, '').replace(/\.md$/, '')
    : suggestedRuleFile(card);
  $('approveTitle').value = card.title;
  $('approvePriority').value = '20';
  $('approveTags').value = (card.tags || []).join(', ');
  setApproveStatus('');
  syncApprovePreview();
  approveDialog.showModal();
}

$('lessonApprove').addEventListener('click', () => {
  const card = lessons.find((c) => c.id === lessonCurrentId);
  if (card) openApprove(card);
});
$('cancelApprove').addEventListener('click', () => approveDialog.close());
$('approveFile').addEventListener('input', syncApprovePreview);

$('approveForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!approveCardId) return;
  const submit = $('approveForm').querySelector('button[type="submit"]');
  if (submit) submit.disabled = true;
  setApproveStatus('กำลังบันทึกกฎ…');
  try {
    const { card } = await api(`/api/lessons/${encodeURIComponent(approveCardId)}/approve`, {
      method: 'POST',
      body: JSON.stringify({
        file: $('approveFile').value.trim(),
        title: $('approveTitle').value.trim(),
        priority: Number($('approvePriority').value),
        tags: $('approveTags').value,
      }),
    });
    approveDialog.close();
    await reloadLessons();
    if (lessonCurrentId === card.id) renderLessonDetail(card);
    setLessonsStatus(`อนุมัติและบันทึกเป็นกฎ ${card.ruleFile} แล้ว`);
    loadRules().catch(() => {});
  } catch (err) {
    setApproveStatus(`อนุมัติไม่ผ่าน: ${err.message}`, true);
  } finally {
    if (submit) submit.disabled = false;
  }
});

$('lessonsBtn').addEventListener('click', openLessons);
$('closeLessons').addEventListener('click', () => lessonsDialog.close());
$('lessonBack').addEventListener('click', showLessonList);
$('screenBtn').addEventListener('click', (e) => runScreen(e.currentTarget));
$('screenRawBtn').addEventListener('click', (e) => runScreen(e.currentTarget, { goLessons: true }));
for (const r of document.querySelectorAll('input[name="lfilter"]')) {
  r.addEventListener('change', () => {
    lessonFilter = r.value;
    renderLessonsList();
  });
}

$('lessonEdit').addEventListener('click', () => {
  const card = lessons.find((c) => c.id === lessonCurrentId);
  if (card) enterLessonEdit(card);
});
$('lessonCancelEdit').addEventListener('click', () => {
  const card = lessons.find((c) => c.id === lessonCurrentId);
  if (card) renderLessonDetail(card);
});

$('lessonForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const card = lessons.find((c) => c.id === lessonCurrentId);
  if (!card) return;
  try {
    const { card: saved } = await api(`/api/lessons/${encodeURIComponent(card.id)}`, {
      method: 'PUT',
      body: JSON.stringify({
        title: $('lessonEditTitle').value,
        body: $('lessonEditBody').value,
        when: $('lessonEditWhen').value,
        tags: $('lessonEditTags').value,
        rules: $('lessonEditRules').value,
      }),
    });
    await reloadLessons();
    renderLessonDetail(saved);
    setLessonsStatus('บันทึกการแก้ไขแล้ว');
  } catch (err) {
    setLessonsStatus(`บันทึกไม่ผ่าน: ${err.message}`, true);
  }
});

$('lessonDelete').addEventListener('click', async () => {
  const card = lessons.find((c) => c.id === lessonCurrentId);
  if (!card) return;
  if (!confirm(`ลบการ์ด “${card.title}”? (ลบถาวร)`)) return;
  try {
    await api(`/api/lessons/${encodeURIComponent(card.id)}`, { method: 'DELETE' });
    showLessonList();
    setLessonsStatus('ลบการ์ดแล้ว');
  } catch (err) {
    setLessonsStatus(`ลบไม่ผ่าน: ${err.message}`, true);
  }
});

// --- Vault lock screen (6-digit PIN) ---
const lockScreen = $('lockScreen');
const safeEl = $('safe');
const rollStrip = $('rollStrip');
const dialRing = $('dialRing');
const lampsEl = $('lockLamps');
const lockTitle = $('lockTitle');
const lockMsg = $('lockMsg');
const lock = { mode: 'unlock', entered: '', first: '', busy: false };
let ringAngle = 0;
let rollTimer = null;
let snapTimer = null;

// Digits 0-9 twice so the wheel can spin one full turn and land on any digit.
for (let i = 0; i < 20; i += 1) {
  const s = document.createElement('span');
  s.textContent = String(i % 10);
  rollStrip.append(s);
}

function drawLamps() {
  [...lampsEl.children].forEach((el, i) => el.classList.toggle('on', i < lock.entered.length));
}

// Roll the wheel to the pressed digit, then spring it back to 0.
function rollDigit(d) {
  clearTimeout(rollTimer);
  clearTimeout(snapTimer);
  rollStrip.style.transition = 'none';
  rollStrip.style.setProperty('--pos', '0');
  void rollStrip.offsetWidth;
  rollStrip.classList.add('spinning');
  rollStrip.style.transition = 'transform 280ms cubic-bezier(.15,.85,.3,1)';
  rollStrip.style.setProperty('--pos', String(10 + d));
  rollTimer = setTimeout(() => {
    rollStrip.style.transition = 'transform 520ms cubic-bezier(.3,1.7,.45,1)';
    rollStrip.style.setProperty('--pos', '0');
    snapTimer = setTimeout(() => rollStrip.classList.remove('spinning'), 500);
  }, 320);
}

function turnDial(deg, ms = 450) {
  ringAngle += 90 + deg * 30;
  dialRing.style.transition = `transform ${ms}ms cubic-bezier(.2,.9,.25,1)`;
  dialRing.style.transform = `rotate(${ringAngle}deg)`;
}

function setLockUi() {
  drawLamps();
  if (lock.mode === 'setup' && !lock.first) {
    lockTitle.textContent = 'ตั้งรหัสตู้เซฟ';
    lockMsg.textContent = 'ครั้งแรก: ตั้งรหัสตัวเลข 6 หลักสำหรับเข้าแอป';
  } else if (lock.mode === 'setup') {
    lockTitle.textContent = 'ยืนยันรหัสอีกครั้ง';
    lockMsg.textContent = 'ใส่รหัส 6 หลักเดิมอีกครั้ง';
  } else {
    lockTitle.textContent = 'ใส่รหัส 6 หลัก';
    lockMsg.textContent = 'ใส่ครบ 6 ตัวแล้วจะเข้าแอปทันที';
  }
  lockMsg.classList.remove('error');
}

function pressDigit(d) {
  if (lock.busy || lock.entered.length >= 6) return;
  lockMsg.classList.remove('error');
  lock.entered += d;
  rollDigit(Number(d));
  turnDial(Number(d));
  drawLamps();
  if (lock.entered.length === 6) {
    lock.busy = true;
    setTimeout(submitPin, 620); // let the last digit land, then check
  }
}

function backspace() {
  if (lock.busy || !lock.entered) return;
  lock.entered = lock.entered.slice(0, -1);
  drawLamps();
}

async function submitPin() {
  const pin = lock.entered;
  lockMsg.classList.remove('error');
  // First pass of setup: remember it, ask for the same code again.
  if (lock.mode === 'setup' && !lock.first) {
    lock.first = pin;
    lock.entered = '';
    lock.busy = false;
    setLockUi();
    return;
  }
  lockMsg.textContent = lock.mode === 'setup' ? 'กำลังบันทึกรหัส…' : 'กำลังปลดล็อก…';
  try {
    if (lock.mode === 'setup') {
      if (pin !== lock.first) {
        lock.first = '';
        throw new Error('รหัสไม่ตรงกัน เริ่มตั้งรหัสใหม่');
      }
      await api('/api/pin/setup', { method: 'POST', body: JSON.stringify({ pin }) });
    } else {
      await api('/api/pin/verify', { method: 'POST', body: JSON.stringify({ pin }) });
    }
    lock.busy = false;
    openVault();
  } catch (err) {
    const msg = /failed to fetch|networkerror/i.test(err.message)
      ? 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'
      : err.message;
    lock.entered = '';
    lock.busy = false;
    if (lock.mode === 'setup' && lock.first === '' && /ไม่ตรงกัน/.test(msg)) setLockUi();
    drawLamps();
    lockMsg.textContent = msg;
    lockMsg.classList.add('error');
    safeEl.classList.remove('shake');
    void safeEl.offsetWidth;
    safeEl.classList.add('shake');
  }
}

function relock() {
  if (!lockScreen.hidden) return;
  lock.mode = 'unlock';
  lock.entered = '';
  lock.first = '';
  lock.busy = false;
  lockScreen.classList.remove('unlocked');
  lockScreen.hidden = false;
  document.querySelector('.topbar').hidden = true;
  $('appMain').hidden = true;
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  setLockUi();
}

function openVault() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  lockMsg.textContent = 'ปลดล็อกแล้ว';
  if (!reduced) {
    lock.busy = true;
    lockScreen.classList.add('unlocked');
    rollStrip.style.transition = 'transform 900ms cubic-bezier(.2,.8,.2,1)';
    rollStrip.style.setProperty('--pos', '20');
    turnDial(36, 900);
    ringAngle += 1080;
    dialRing.style.transition = 'transform 950ms cubic-bezier(.2,.7,.2,1)';
    dialRing.style.transform = `rotate(${ringAngle}deg)`;
  }
  const finish = () => {
    lockScreen.hidden = true;
    lockScreen.classList.remove('unlocked');
    document.querySelector('.topbar').hidden = false;
    $('appMain').hidden = false;
    showHome();
    loadRules().catch((err) => {
      listEl.innerHTML = `<div class="note">โหลดไม่ได้: ${err.message}</div>`;
    });
  };
  if (reduced) finish();
  else setTimeout(finish, 1000);
}

$('keypad').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-key]');
  if (!btn) return;
  if (btn.dataset.key === 'del') backspace();
  else pressDigit(btn.dataset.key);
});

document.addEventListener('keydown', (e) => {
  if (lockScreen.hidden) return;
  if (/^[0-9]$/.test(e.key)) {
    e.preventDefault();
    pressDigit(e.key);
  } else if (e.key === 'Backspace') {
    e.preventDefault();
    backspace();
  }
});

async function boot() {
  try {
    const { isSet } = await api('/api/pin');
    lock.mode = isSet ? 'unlock' : 'setup';
  } catch {
    lock.mode = 'unlock';
  }
  setLockUi();
}

boot();

// Installable app (PWA): cache the app shell when the page is served over HTTPS or localhost.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
