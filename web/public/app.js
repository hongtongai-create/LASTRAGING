const $ = (id) => document.getElementById(id);
const listEl = $('list');
const searchEl = $('search');
const emptyEl = $('empty');
const panelEl = $('editorPanel');
const titleEl = $('ruleTitle');
const fileEl = $('ruleFile');
const contentEl = $('content');
const statusEl = $('status');
const saveBtn = $('saveBtn');
const deleteBtn = $('deleteBtn');
const newDialog = $('newDialog');

let current = null;
let dirty = false;
let searchTimer = null;

async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function setStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.className = isError ? 'status error' : 'status';
}

function confirmLeave() {
  return !dirty || confirm('มีการแก้ไขที่ยังไม่บันทึก. ต้องการออกหรือไม่?');
}

function renderList(items) {
  listEl.innerHTML = '';
  if (!items.length) {
    const note = document.createElement('div');
    note.className = 'note';
    note.textContent = searchEl.value.trim() ? 'ไม่พบกฎที่ค้นหา' : 'ยังไม่มีกฎ — กด “เพิ่มกฎ”';
    listEl.append(note);
    return;
  }
  for (const item of items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'item' + (current && current === item.file ? ' active' : '');
    const t = document.createElement('div');
    t.className = 't';
    t.textContent = item.title;
    const f = document.createElement('div');
    f.className = 'f';
    f.textContent = item.file;
    btn.append(t, f);
    if (item.snippet) {
      const s = document.createElement('div');
      s.className = 's';
      s.textContent = item.snippet;
      btn.append(s);
    }
    btn.addEventListener('click', () => openRule(item.file));
    listEl.append(btn);
  }
}

async function loadRules() {
  const { rules } = await api('/api/rules');
  renderList(rules);
}

async function loadSearch(q) {
  const { hits } = await api(`/api/search?q=${encodeURIComponent(q)}`);
  const rules = hits.map((h) => ({
    file: h.file,
    title: h.file.replace(/^rules\//, '').replace(/\.md$/, ''),
    snippet: (h.snippets[0] && h.snippets[0].line) || '',
  }));
  renderList(rules);
}

async function openRule(file) {
  if (current === file) return;
  if (!confirmLeave()) return;
  try {
    const data = await api(`/api/rules/${encodeURIComponent(file.replace(/^rules\//, ''))}`);
    current = file;
    dirty = false;
    emptyEl.hidden = true;
    panelEl.hidden = false;
    titleEl.textContent = file.replace(/^rules\//, '').replace(/\.md$/, '');
    fileEl.textContent = file;
    contentEl.value = data.content;
    setStatus('');
    document.querySelectorAll('.item').forEach((el) => {
      el.classList.toggle('active', el.querySelector('.f').textContent === file);
    });
    if (searchEl.value.trim()) loadSearch(searchEl.value.trim());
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
    dirty = false;
    setStatus('บันทึกแล้ว');
    const meta = contentEl.value.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    const titleMatch = meta && meta[1].match(/^title:\s*(.+)$/m);
    if (titleMatch) titleEl.textContent = titleMatch[1].trim().replace(/^["']|["']$/g, '');
    if (searchEl.value.trim()) loadSearch(searchEl.value.trim());
  } catch (err) {
    setStatus(err.message, true);
  } finally {
    saveBtn.disabled = false;
  }
}

async function deleteRule() {
  if (!current) return;
  if (!confirm(`ลบ ${current} ถาวร?`)) return;
  try {
    await api(`/api/rules/${encodeURIComponent(current.replace(/^rules\//, ''))}`, { method: 'DELETE' });
    current = null;
    dirty = false;
    panelEl.hidden = true;
    emptyEl.hidden = false;
    searchEl.value = '';
    loadRules();
  } catch (err) {
    setStatus(err.message, true);
  }
}

searchEl.addEventListener('input', () => {
  clearTimeout(searchTimer);
  const q = searchEl.value.trim();
  searchTimer = setTimeout(() => {
    if (q) {
      loadSearch(q).catch((err) => setStatus(err.message, true));
    } else {
      loadRules();
    }
  }, 200);
});

contentEl.addEventListener('input', () => {
  dirty = true;
  setStatus('ยังไม่บันทึก');
});

saveBtn.addEventListener('click', saveRule);
deleteBtn.addEventListener('click', deleteRule);

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault();
    saveRule();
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
    await loadRules();
    await openRule(data.rule.file);
    contentEl.focus();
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
    setStatus('บันทึกการตั้งค่าโมเดลแล้ว');
  } catch (err) {
    setModelStatus(err.message, true);
  }
});

loadRules().catch((err) => {
  listEl.innerHTML = `<div class="note">โหลดไม่ได้: ${err.message}</div>`;
});

// Installable app (PWA): cache the app shell when the page is served over HTTPS or localhost.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
