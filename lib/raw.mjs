// Raw job store ("คลังดิบ"): one folder per job with what the agent did.
// Secrets are removed before anything is written. Old jobs are deleted after RAW_DAYS.
// Storage location is chosen in the web UI: local (config/raw/) or Google Drive.
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { root } from './rules.mjs';
import { redactSecrets } from './redact.mjs';
import { loadStorage } from './storage.mjs';
import { notifyNewData } from './auto-backup.mjs';
import * as gd from './gdrive.mjs';

const rawRoot = process.env.LASTRAGING_RAW_DIR
  ? resolve(process.env.LASTRAGING_RAW_DIR)
  : join(root, 'config', 'raw');

function envDays() {
  const n = Number(process.env.LASTRAGING_RAW_DAYS);
  return Number.isFinite(n) && n >= 1 ? Math.min(n, 3650) : 30;
}
export const RAW_DAYS = envDays();

const MAX_JOB_BYTES = 1024 * 1024;
const MAX_DIFF_BYTES = 500 * 1024;
const MAX_EVENT_TEXT = 4000;
const MAX_OUTPUT_TAIL = 2048;
const MAX_JOBS = 200;
const MAX_TOTAL_BYTES = 100 * 1024 * 1024;
const JOB_FILES = ['meta.json', 'job.md', 'events.jsonl', 'diff.patch'];
const EVENT_TYPES = new Set(['think', 'command', 'edit', 'error', 'note', 'result']);
const JOB_ID_RE = /^\d{8}-\d{6}-[0-9a-f]{4}$/;

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function oneLine(value, max = 120) {
  const s = redactSecrets(String(value ?? '')).replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max)}…` : s;
}

// Cut to a byte limit from the start of the text without breaking a UTF-8 character.
function cutBytes(text, maxBytes) {
  const buf = Buffer.from(String(text), 'utf8');
  if (buf.length <= maxBytes) return { text: String(text), cut: false };
  let end = maxBytes;
  while (end > 0 && (buf[end] & 0xc0) === 0x80) end -= 1;
  return { text: `${buf.subarray(0, end).toString('utf8')}\n…(ตัดแล้ว)`, cut: true };
}

function tailBytes(text, maxBytes) {
  const buf = Buffer.from(String(text), 'utf8');
  if (buf.length <= maxBytes) return { text: String(text), cut: false };
  let start = buf.length - maxBytes;
  while (start < buf.length && (buf[start] & 0xc0) === 0x80) start += 1;
  return { text: `…(ตัดต้นออก)\n${buf.subarray(start).toString('utf8')}`, cut: true };
}

function strList(value, maxItems = 20, maxLen = 60) {
  const list = Array.isArray(value) ? value : value ? String(value).split(',') : [];
  return [...new Set(list.map((v) => oneLine(v, maxLen)).filter(Boolean))].slice(0, maxItems);
}

function newJobId(date = new Date()) {
  const p = (n, w = 2) => String(n).padStart(w, '0');
  const stamp =
    `${date.getUTCFullYear()}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}` +
    `-${p(date.getUTCHours())}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}`;
  return `${stamp}-${randomBytes(2).toString('hex')}`;
}

export function isJobId(id) {
  return JOB_ID_RE.test(String(id || ''));
}

function dateFolderOf(jobId) {
  return `${jobId.slice(0, 4)}-${jobId.slice(4, 6)}-${jobId.slice(6, 8)}`;
}

// --- Build one job (redact, limit, format) ---
function cleanEvents(events) {
  if (!Array.isArray(events)) return { events: [], cut: false };
  const out = [];
  let cut = false;
  for (const item of events) {
    if (item == null) continue;
    const raw = typeof item === 'string' ? { type: 'note', text: item } : item;
    if (typeof raw !== 'object') continue;
    const type = EVENT_TYPES.has(raw.type) ? raw.type : 'note';
    let text = redactSecrets(String(raw.text ?? raw.message ?? '')).replace(/\r\n?/g, '\n');
    if (text.length > MAX_EVENT_TEXT) {
      text = `${text.slice(0, MAX_EVENT_TEXT)}\n…(ตัดแล้ว)`;
      cut = true;
    }
    const ev = { type, text };
    const at = raw.at || raw.time;
    if (at) ev.at = oneLine(at, 40);
    if (type === 'edit' && (raw.path || raw.file)) ev.path = oneLine(raw.path || raw.file, 300);
    if (raw.output != null && String(raw.output).trim()) {
      const tail = tailBytes(redactSecrets(String(raw.output)).replace(/\r\n?/g, '\n'), MAX_OUTPUT_TAIL);
      ev.output = tail.text;
      if (tail.cut) cut = true;
    }
    out.push(ev);
  }
  return { events: out, cut };
}

function buildJob(input) {
  const src = input && typeof input === 'object' ? input : {};
  const task = redactSecrets(String(src.task || '').replace(/\r\n?/g, '\n').trim());
  if (!task) throw httpError('ต้องระบุ task (งานที่ทำ)', 400);

  const now = new Date();
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + RAW_DAYS * 86400000).toISOString();

  const cleaned = cleanEvents(src.events);
  let events = cleaned.events;
  let truncated = cleaned.cut;

  const rawDiff = String(src.diff ?? '').replace(/\r\n?/g, '\n');
  let diff = '';
  if (rawDiff.trim()) {
    const cut = cutBytes(redactSecrets(rawDiff), MAX_DIFF_BYTES);
    diff = cut.text;
    if (cut.cut) truncated = true;
  }

  const statusRaw = oneLine(src.status, 20) || 'done';

  const makeMeta = () => ({
    id: '',
    createdAt,
    expiresAt,
    task: oneLine(task, 300),
    runtime: oneLine(src.runtime, 60),
    model: oneLine(src.model, 80),
    project: oneLine(src.project || src.cwd, 160),
    language: strList(src.language ?? src.languages, 10, 40).join(', '),
    status: statusRaw,
    rulesUsed: strList(src.rulesUsed ?? src.rules_used, 20, 80),
    tags: strList(src.tags, 20, 40),
    eventCount: events.length,
    truncated,
    pinned: false,
  });

  const render = () => {
    const meta = makeMeta();
    const eventsJsonl = events.map((e) => JSON.stringify(e)).join('\n') + (events.length ? '\n' : '');
    const jobMd = [
      '# งาน',
      '',
      task,
      '',
      '## ข้อมูลงาน',
      `- แอป: ${meta.runtime || '-'}`,
      `- โมเดล: ${meta.model || '-'}`,
      `- โปรเจกต์: ${meta.project || '-'}`,
      `- ภาษา: ${meta.language || '-'}`,
      `- สถานะ: ${meta.status}`,
      `- เริ่ม: ${meta.createdAt}`,
      `- กฎที่ใช้: ${meta.rulesUsed.length ? meta.rulesUsed.join(', ') : '-'}`,
      `- tags: ${meta.tags.length ? meta.tags.join(', ') : '-'}`,
      ...(meta.truncated ? ['- หมายเหตุ: ข้อมูลบางส่วนถูกตัดเพราะเกินขนาดที่กำหนด'] : []),
      '',
    ].join('\n');
    return { meta, eventsJsonl, jobMd, diff };
  };

  let files = render();
  const sizeOf = () => Buffer.byteLength(JSON.stringify(files.meta)) + Buffer.byteLength(files.jobMd) + Buffer.byteLength(files.eventsJsonl) + Buffer.byteLength(files.diff);
  if (sizeOf() > MAX_JOB_BYTES && diff) {
    diff = '';
    truncated = true;
    files = render();
  }
  // Still too big: drop events from the middle, keeping the first and the newest ones.
  while (sizeOf() > MAX_JOB_BYTES && events.length > 1) {
    events = events.length > 2 ? [events[0], ...events.slice(2)] : [events[0]];
    truncated = true;
    files = render();
  }
  return { ...files, sizeBytes: sizeOf() };
}

// --- Local backend (config/raw/<YYYY-MM-DD>/<jobId>/) ---
function localJobDir(jobId) {
  return join(rawRoot, dateFolderOf(jobId), jobId);
}

function localWrite(jobId, files) {
  const dir = localJobDir(jobId);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'meta.json'), JSON.stringify(files.meta, null, 2) + '\n', 'utf8');
  writeFileSync(join(dir, 'job.md'), files.jobMd, 'utf8');
  writeFileSync(join(dir, 'events.jsonl'), files.eventsJsonl, 'utf8');
  writeFileSync(join(dir, 'diff.patch'), files.diff, 'utf8');
}

function localReadMeta(dir) {
  try {
    const meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'));
    if (!meta || !isJobId(meta.id)) return null;
    let bytes = 0;
    for (const f of JOB_FILES) {
      try {
        bytes += statSync(join(dir, f)).size;
      } catch {
        // file missing
      }
    }
    return { ...meta, bytes, storage: 'local' };
  } catch {
    return null;
  }
}

function localList() {
  if (!existsSync(rawRoot)) return [];
  const out = [];
  const dates = readdirSync(rawRoot, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort().reverse();
  for (const date of dates) {
    const dateDir = join(rawRoot, date);
    let entries = [];
    try {
      entries = readdirSync(dateDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort().reverse();
    } catch {
      continue;
    }
    for (const name of entries) {
      if (!isJobId(name)) continue;
      const meta = localReadMeta(join(dateDir, name));
      if (meta) out.push(meta);
    }
  }
  return out.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

// --- Google Drive backend (one folder per job inside the chosen parent folder) ---
function gdriveConfig() {
  const s = loadStorage();
  if (s.location !== 'gdrive') return null;
  if (!s.gdrive.folderId || !s.gdrive.serviceAccount) {
    throw httpError('ยังไม่ได้ตั้งค่าที่เก็บ Google Drive — กด “ที่เก็บข้อมูล” แล้วกรอก Folder ID กับ Service account', 400);
  }
  return { sa: s.gdrive.serviceAccount, folderId: s.gdrive.folderId };
}

function driveProps(meta) {
  const short = (s, bytes = 100) => {
    let out = '';
    for (const ch of String(s || '')) {
      if (Buffer.byteLength(out + ch, 'utf8') > bytes) break;
      out += ch;
    }
    return out;
  };
  return {
    lrCreatedAt: meta.createdAt,
    lrExpires: meta.expiresAt,
    lrStatus: short(meta.status, 30),
    lrRuntime: short(meta.runtime, 60),
    lrModel: short(meta.model, 60),
    lrTask: short(meta.task, 100),
  };
}

async function gdriveWrite(cfg, jobId, files) {
  const folder = await gd.createFolder(cfg.sa, {
    name: jobId,
    parentId: cfg.folderId,
    description: files.meta.task.slice(0, 1500),
    appProperties: driveProps(files.meta),
  });
  await gd.uploadFile(cfg.sa, { name: 'meta.json', parentId: folder.id, content: JSON.stringify(files.meta, null, 2) + '\n', mimeType: 'application/json' });
  await gd.uploadFile(cfg.sa, { name: 'job.md', parentId: folder.id, content: files.jobMd, mimeType: 'text/markdown; charset=utf-8' });
  await gd.uploadFile(cfg.sa, { name: 'events.jsonl', parentId: folder.id, content: files.eventsJsonl });
  await gd.uploadFile(cfg.sa, { name: 'diff.patch', parentId: folder.id, content: files.diff });
}

function driveFolderToMeta(folder) {
  const props = folder.appProperties || {};
  return {
    id: folder.name,
    createdAt: props.lrCreatedAt || folder.createdTime || '',
    expiresAt: props.lrExpires || '',
    task: props.lrTask || oneLine(folder.description || folder.name, 120),
    runtime: props.lrRuntime || '',
    model: props.lrModel || '',
    project: '',
    language: '',
    status: props.lrStatus || '',
    rulesUsed: [],
    tags: [],
    eventCount: null,
    truncated: false,
    pinned: false,
    bytes: null,
    storage: 'gdrive',
  };
}

async function gdriveJobFolders(cfg) {
  const folders = await gd.listFiles(cfg.sa, cfg.folderId, { foldersOnly: true });
  return folders.filter((f) => isJobId(f.name));
}

// --- Public API ---
export function rawInfo() {
  const s = loadStorage();
  return {
    days: RAW_DAYS,
    location: s.location,
    localDir: 'config/raw/',
    maxJobBytes: MAX_JOB_BYTES,
  };
}

export async function saveJob(input = {}) {
  const files = buildJob(input);
  const s = loadStorage();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const jobId = newJobId();
    files.meta.id = jobId;

    if (s.location === 'gdrive') {
      const cfg = gdriveConfig();
      const existing = await gd.findFolderByName(cfg.sa, cfg.folderId, jobId);
      if (existing) continue;
      await gdriveWrite(cfg, jobId, files);
      return { ...files.meta, bytes: files.sizeBytes, storage: 'gdrive' };
    }

    if (existsSync(localJobDir(jobId))) continue;
    localWrite(jobId, files);
    notifyNewData('raw');
    return { ...files.meta, bytes: files.sizeBytes, storage: 'local' };
  }
  throw httpError('สร้างรหัสงานไม่สำเร็จ ลองใหม่อีกครั้ง', 500);
}

export async function listJobs() {
  const s = loadStorage();
  if (s.location === 'gdrive') {
    const cfg = gdriveConfig();
    const folders = await gdriveJobFolders(cfg);
    return folders.map(driveFolderToMeta).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }
  return localList();
}

export async function getJob(id) {
  if (!isJobId(id)) throw httpError('ไม่พบงานนี้', 404);
  const s = loadStorage();

  if (s.location === 'gdrive') {
    const cfg = gdriveConfig();
    const folder = await gd.findFolderByName(cfg.sa, cfg.folderId, id);
    if (!folder) throw httpError('ไม่พบงานนี้', 404);
    const files = await gd.listFiles(cfg.sa, folder.id);
    const byName = new Map(files.map((f) => [f.name, f]));
    const read = async (name) => (byName.has(name) ? (await gd.downloadFile(cfg.sa, byName.get(name).id)).toString('utf8') : '');
    const metaText = await read('meta.json');
    let meta;
    try {
      meta = JSON.parse(metaText);
    } catch {
      meta = null;
    }
    if (!meta) meta = driveFolderToMeta(folder);
    const eventsText = await read('events.jsonl');
    return {
      meta: { ...meta, storage: 'gdrive' },
      markdown: await read('job.md'),
      events: parseEvents(eventsText),
      diff: await read('diff.patch'),
    };
  }

  const dir = localJobDir(id);
  const meta = localReadMeta(dir);
  if (!meta) throw httpError('ไม่พบงานนี้', 404);
  const read = (name) => {
    try {
      return readFileSync(join(dir, name), 'utf8');
    } catch {
      return '';
    }
  };
  return {
    meta,
    markdown: read('job.md'),
    events: parseEvents(read('events.jsonl')),
    diff: read('diff.patch'),
  };
}

function parseEvents(text) {
  const out = [];
  for (const line of String(text || '').split('\n')) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.parse(line));
    } catch {
      // skip a broken line
    }
  }
  return out;
}

export async function deleteJob(id) {
  if (!isJobId(id)) throw httpError('ไม่พบงานนี้', 404);
  const s = loadStorage();
  if (s.location === 'gdrive') {
    const cfg = gdriveConfig();
    const folder = await gd.findFolderByName(cfg.sa, cfg.folderId, id);
    if (!folder) throw httpError('ไม่พบงานนี้', 404);
    await gd.deleteFile(cfg.sa, folder.id);
    return;
  }
  const dir = localJobDir(id);
  if (!existsSync(dir)) throw httpError('ไม่พบงานนี้', 404);
  rmSync(dir, { recursive: true, force: true });
  const dateDir = join(rawRoot, dateFolderOf(id));
  try {
    if (readdirSync(dateDir).length === 0) rmSync(dateDir, { recursive: true, force: true });
  } catch {
    // date folder already gone
  }
}

export async function deleteAllJobs() {
  const s = loadStorage();
  if (s.location === 'gdrive') {
    const cfg = gdriveConfig();
    const folders = await gdriveJobFolders(cfg);
    for (const f of folders) await gd.deleteFile(cfg.sa, f.id);
    return { deleted: folders.length };
  }
  const jobs = localList();
  rmSync(rawRoot, { recursive: true, force: true });
  return { deleted: jobs.length };
}

// Delete jobs older than RAW_DAYS, then keep the newest MAX_JOBS / MAX_TOTAL_BYTES.
export async function purgeExpired() {
  const now = Date.now();
  const s = loadStorage();

  if (s.location === 'gdrive') {
    const cfg = gdriveConfig();
    const folders = await gdriveJobFolders(cfg);
    const rows = folders
      .map((f) => {
        const m = driveFolderToMeta(f);
        const created = Date.parse(m.createdAt) || 0;
        const expires = Date.parse(m.expiresAt) || created + RAW_DAYS * 86400000;
        return { driveId: f.id, created, expires };
      })
      .sort((a, b) => b.created - a.created);
    let removed = 0;
    const keep = [];
    for (const row of rows) {
      if (row.expires < now || keep.length >= MAX_JOBS) {
        await gd.deleteFile(cfg.sa, row.driveId);
        removed += 1;
      } else {
        keep.push(row);
      }
    }
    return { removed };
  }

  let removed = 0;
  const jobs = localList().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  let kept = 0;
  let totalBytes = 0;
  for (const job of jobs) {
    const created = Date.parse(job.createdAt) || 0;
    const expires = Date.parse(job.expiresAt) || created + RAW_DAYS * 86400000;
    const tooBig = kept >= MAX_JOBS || totalBytes + (job.bytes || 0) > MAX_TOTAL_BYTES;
    if ((expires < now || tooBig) && !job.pinned) {
      rmSync(localJobDir(job.id), { recursive: true, force: true });
      removed += 1;
      continue;
    }
    kept += 1;
    totalBytes += job.bytes || 0;
  }
  if (existsSync(rawRoot)) {
    for (const d of readdirSync(rawRoot, { withFileTypes: true })) {
      if (!d.isDirectory()) continue;
      const p = join(rawRoot, d.name);
      try {
        if (readdirSync(p).length === 0) rmSync(p, { recursive: true, force: true });
      } catch {
        // ignore
      }
    }
  }
  return { removed };
}
