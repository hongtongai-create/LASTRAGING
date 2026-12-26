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
    document.querySelector('.layout').hidden = false;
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
