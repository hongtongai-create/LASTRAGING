// Full backups of rules, lesson cards and the local raw store to a folder chosen by the owner.
// Settings live in config/auto-backup.json (not in git). API keys, PIN and storage keys are never copied.
import {
  readdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  cpSync,
  rmSync,
  statSync,
  accessSync,
  constants,
} from 'node:fs';
import { join, dirname, resolve, sep, isAbsolute } from 'node:path';
import { homedir } from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const configPath = process.env.LASTRAGING_AUTO_BACKUP_CONFIG
  ? resolve(process.env.LASTRAGING_AUTO_BACKUP_CONFIG)
  : join(root, 'config', 'auto-backup.json');
const lessonsRoot = process.env.LASTRAGING_LESSONS_DIR
  ? resolve(process.env.LASTRAGING_LESSONS_DIR)
  : join(root, 'config', 'lessons');
const rawRoot = process.env.LASTRAGING_RAW_DIR
  ? resolve(process.env.LASTRAGING_RAW_DIR)
  : join(root, 'config', 'raw');
const storageConfigPath = process.env.LASTRAGING_STORAGE_CONFIG
  ? resolve(process.env.LASTRAGING_STORAGE_CONFIG)
  : join(root, 'config', 'storage.json');

const defaultBackupDir = join(homedir(), 'LASTRAGING-backups');
const PARTS = ['rules', 'lessons', 'raw'];
const PART_TH = { rules: 'กฎ', lessons: 'บทเรียน', raw: 'คลังดิบในเครื่อง' };
const DEFAULT_INTERVAL_DAYS = 5;
const MAX_KEEP = 30;
const NEW_DATA_DELAY_MS = 1500;
const CHECK_EVERY_MS = 10 * 60 * 1000;
const BACKUP_PREFIX = 'LASTRAGING-backup-';

let chain = Promise.resolve();
let running = false;
let notifyTimer = null;
let schedulerTimer = null;

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function emptyConfig() {
  return {
    enabled: false,
    dir: '',
    intervalDays: DEFAULT_INTERVAL_DAYS,
    parts: [...PARTS],
    lastBackupAt: '',
    lastBackupPath: '',
    lastBackupReason: '',
    lastFingerprint: '',
    lastError: '',
  };
}

function cleanDays(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_INTERVAL_DAYS;
  return Math.min(365, Math.max(1, Math.round(n)));
}

function parseDays(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1 || n > 365) {
    throw httpError('จำนวนวันต้องอยู่ระหว่าง 1 ถึง 365 วัน', 400);
  }
  return Math.round(n);
}

function cleanParts(value) {
  let list;
  if (Array.isArray(value)) list = value;
  else if (typeof value === 'string') list = value.split(',');
  else if (value && typeof value === 'object') list = PARTS.filter((p) => value[p]);
  else list = [];
  const set = new Set(list.map((p) => String(p).trim()));
  return PARTS.filter((p) => set.has(p));
}

function loadConfig() {
  const base = emptyConfig();
  if (!existsSync(configPath)) return base;
  try {
    const data = JSON.parse(readFileSync(configPath, 'utf8'));
    if (!data || typeof data !== 'object') return base;
    return {
      enabled: Boolean(data.enabled),
      dir: typeof data.dir === 'string' ? data.dir : '',
      intervalDays: cleanDays(data.intervalDays),
      parts: data.parts === undefined ? [...PARTS] : cleanParts(data.parts),
      lastBackupAt: typeof data.lastBackupAt === 'string' ? data.lastBackupAt : '',
      lastBackupPath: typeof data.lastBackupPath === 'string' ? data.lastBackupPath : '',
      lastBackupReason: typeof data.lastBackupReason === 'string' ? data.lastBackupReason : '',
      lastFingerprint: typeof data.lastFingerprint === 'string' ? data.lastFingerprint : '',
      lastError: typeof data.lastError === 'string' ? data.lastError : '',
    };
  } catch {
    return base;
  }
}

function writeConfig(cfg) {
  mkdirSync(dirname(configPath), { recursive: true });
  writeFileSync(configPath, JSON.stringify(cfg, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
}

function rawIsGdrive() {
  try {
    const data = JSON.parse(readFileSync(storageConfigPath, 'utf8'));
    return Boolean(data && data.location === 'gdrive');
  } catch {
    return false;
  }
}

// Accept ~, a relative path (from the project folder) or an absolute path.
// The backup folder must stay outside the project so it never copies itself or lands in git.
function resolveDirInput(input) {
  let text = String(input ?? '').trim();
  if (!text) return '';
  if (text === '~') text = homedir();
  else if (text.startsWith('~/') || text.startsWith('~\\')) text = join(homedir(), text.slice(2));
  const abs = isAbsolute(text) ? resolve(text) : resolve(root, text);
  if (abs === root || abs.startsWith(root + sep)) {
    throw httpError(`ห้ามเลือกโฟลเดอร์ในโปรเจกต์ — เลือกพาธนอกโฟลเดอร์ LASTRAGING เช่น ${defaultBackupDir}`, 400);
  }
  return abs;
}

function ensureWritable(dir) {
  if (!dir) throw httpError('ยังไม่ได้เลือกโฟลเดอร์สำรอง', 400);
  try {
    mkdirSync(dir, { recursive: true });
    accessSync(dir, constants.W_OK);
  } catch (err) {
    throw httpError(`สร้างหรือเขียนโฟลเดอร์สำรองไม่ได้: ${dir} (${err.code || err.message})`, 400);
  }
}

function sources(parts) {
  const list = [];
  if (parts.includes('rules')) {
    list.push({ part: 'rules', src: join(root, 'rules'), dest: 'rules' });
  }
  if (parts.includes('lessons')) {
    list.push({ part: 'lessons', src: lessonsRoot, dest: join('config', 'lessons') });
  }
  if (parts.includes('raw') && !rawIsGdrive()) {
    list.push({ part: 'raw', src: rawRoot, dest: join('config', 'raw') });
  }
  return list;
}

function walkFiles(dir, base = '', out = []) {
  if (!existsSync(dir)) return out;
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = join(dir, entry.name);
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) walkFiles(full, rel, out);
    else if (entry.isFile()) {
      try {
        const st = statSync(full);
        out.push({ rel, size: st.size, mtimeMs: st.mtimeMs });
      } catch {
        // skip files that disappeared
      }
    }
  }
  return out;
}

function inspect(parts) {
  const srcList = sources(parts);
  const hash = createHash('sha256');
  let files = 0;
  let bytes = 0;
  for (const s of srcList) {
    for (const f of walkFiles(s.src)) {
      files += 1;
      bytes += f.size;
      hash.update(`${s.part}:${f.rel}:${f.size}:${Math.round(f.mtimeMs)}\n`);
    }
  }
  return { srcList, fingerprint: hash.digest('hex'), files, bytes };
}

function folderStamp(date = new Date()) {
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return (
    `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}` +
    `-${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}`
  );
}

function uniqueBackupDir(dest) {
  const base = `${BACKUP_PREFIX}${folderStamp()}`;
  let name = base;
  let n = 2;
  while (existsSync(join(dest, name))) {
    name = `${base}-${n}`;
    n += 1;
  }
  return { name, dir: join(dest, name) };
}

function prune(dest) {
  let names;
  try {
    names = readdirSync(dest, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name.startsWith(BACKUP_PREFIX))
      .map((d) => d.name)
      .sort()
      .reverse();
  } catch {
    return;
  }
  for (const name of names.slice(MAX_KEEP)) {
    rmSync(join(dest, name), { recursive: true, force: true });
  }
}

function publicState(cfg = loadConfig()) {
  const interval = cleanDays(cfg.intervalDays);
  let nextDueAt = '';
  if (cfg.enabled && cfg.lastBackupAt) {
    const t = Date.parse(cfg.lastBackupAt);
    if (Number.isFinite(t)) nextDueAt = new Date(t + interval * 86400000).toISOString();
  }
  return {
    enabled: Boolean(cfg.enabled),
    dir: cfg.dir || '',
    defaultDir: defaultBackupDir,
    intervalDays: interval,
    parts: cfg.parts,
    partLabels: PART_TH,
    maxKeep: MAX_KEEP,
    lastBackupAt: cfg.lastBackupAt || '',
    lastBackupPath: cfg.lastBackupPath || '',
    lastBackupReason: cfg.lastBackupReason || '',
    lastError: cfg.lastError || '',
    nextDueAt,
    running,
    rawOnGdrive: rawIsGdrive(),
    newDataDelaySec: NEW_DATA_DELAY_MS / 1000,
  };
}

export function getAutoBackupState() {
  return publicState();
}

function enqueue(fn) {
  const run = chain.then(fn);
  chain = run.then(
    () => {},
    () => {},
  );
  return run;
}

function runBackup(reason, { skipIfSame = false, force = false, throwOnError = false } = {}) {
  return enqueue(async () => {
    const cfg = loadConfig();
    const dest = cfg.dir ? resolveDirInput(cfg.dir) : defaultBackupDir;
    const info = inspect(cfg.parts);

    if (!info.srcList.length) {
      const err = httpError('ไม่มีข้อมูลให้สำรอง — คลังดิบเก็บอยู่บน Google Drive', 400);
      if (throwOnError) throw err;
      cfg.lastError = err.message;
      writeConfig(cfg);
      return { ok: false, skipped: true, error: err.message, state: publicState(cfg) };
    }

    if (skipIfSame && !force && cfg.lastFingerprint === info.fingerprint && cfg.lastBackupPath && existsSync(cfg.lastBackupPath)) {
      return { ok: true, skipped: true, reason, state: publicState(cfg) };
    }

    running = true;
    try {
      ensureWritable(dest);
      const { name, dir } = uniqueBackupDir(dest);
      mkdirSync(dir, { recursive: true });
      for (const s of info.srcList) {
        if (!existsSync(s.src)) continue;
        cpSync(s.src, join(dir, s.dest), { recursive: true });
      }
      const meta = {
        app: 'LASTRAGING',
        createdAt: new Date().toISOString(),
        reason,
        parts: cfg.parts,
        files: info.files,
        bytes: info.bytes,
        note: 'คัดลอกโฟลเดอร์ rules/ และ config/ กลับไปที่โปรเจกต์เพื่อกู้คืน',
      };
      writeFileSync(join(dir, 'backup.json'), JSON.stringify(meta, null, 2) + '\n', 'utf8');
      prune(dest);

      cfg.dir = dest;
      cfg.lastBackupAt = meta.createdAt;
      cfg.lastBackupPath = dir;
      cfg.lastBackupReason = reason;
      cfg.lastFingerprint = info.fingerprint;
      cfg.lastError = '';
      writeConfig(cfg);
      return {
        ok: true,
        created: true,
        name,
        backupPath: dir,
        reason,
        files: info.files,
        bytes: info.bytes,
        meta,
        state: publicState(cfg),
      };
    } catch (err) {
      cfg.lastError = err.message || String(err);
      writeConfig(cfg);
      if (throwOnError) throw httpError(`สำรองข้อมูลไม่สำเร็จ: ${cfg.lastError}`, err.status || 500);
      return { ok: false, created: false, error: cfg.lastError, state: publicState(cfg) };
    } finally {
      running = false;
    }
  });
}

// Back up now when the interval has passed, or when no backup exists yet.
export async function checkAutoBackupDue() {
  const cfg = loadConfig();
  if (!cfg.enabled) return publicState(cfg);
  const last = Date.parse(cfg.lastBackupAt || '');
  const due =
    !Number.isFinite(last) ||
    !cfg.lastBackupPath ||
    !existsSync(cfg.lastBackupPath) ||
    Date.now() - last >= cleanDays(cfg.intervalDays) * 86400000;
  if (!due) return publicState(cfg);
  const res = await runBackup(cfg.lastBackupAt ? 'schedule' : 'first', { skipIfSame: false });
  return res.state || publicState();
}

export async function saveAutoBackupConfig(input = {}) {
  const old = loadConfig();
  const enabled = input.enabled === undefined ? old.enabled : Boolean(input.enabled);
  const dirText = input.dir === undefined ? old.dir : input.dir;
  let dir = resolveDirInput(dirText);
  if (enabled && !dir) dir = defaultBackupDir;
  const intervalDays = input.intervalDays === undefined ? cleanDays(old.intervalDays) : parseDays(input.intervalDays);
  const parts = input.parts === undefined ? old.parts : cleanParts(input.parts);
  if (enabled && !parts.length) throw httpError('เลือกข้อมูลที่จะสำรองอย่างน้อย 1 อย่าง', 400);
  if (enabled) ensureWritable(dir);

  const targetChanged = dir !== old.dir || parts.join(',') !== old.parts.join(',');
  const next = { ...old, enabled, dir, intervalDays, parts };
  if (enabled && (!old.enabled || targetChanged)) {
    // New target: forget the previous fingerprint so a fresh backup runs right away.
    next.lastFingerprint = '';
    next.lastBackupAt = '';
    next.lastBackupPath = '';
    next.lastBackupReason = '';
  }
  if (!enabled) next.lastError = '';
  writeConfig(next);
  if (!enabled) return publicState(next);
  return checkAutoBackupDue();
}

// "สำรองเดี๋ยวนี้": save the current form (dir / parts / days / enabled) and back up at once.
export async function runManualAutoBackup(input = {}) {
  const old = loadConfig();
  const enabled = input.enabled === undefined ? old.enabled : Boolean(input.enabled);
  const dir = resolveDirInput(input.dir !== undefined ? input.dir : old.dir) || defaultBackupDir;
  const intervalDays = input.intervalDays === undefined ? cleanDays(old.intervalDays) : parseDays(input.intervalDays);
  const parts = input.parts === undefined ? old.parts : cleanParts(input.parts);
  if (!parts.length) throw httpError('เลือกข้อมูลที่จะสำรองอย่างน้อย 1 อย่าง', 400);
  ensureWritable(dir);
  writeConfig({ ...old, enabled, dir, intervalDays, parts, lastError: '' });
  return runBackup('manual', { force: true, throwOnError: true });
}

// Called after new data is added (new rule, imported rule, ref file, lesson card, raw job).
export function notifyNewData(kind) {
  if (!PARTS.includes(kind)) return;
  const cfg = loadConfig();
  if (!cfg.enabled) return;
  if (!cfg.parts.includes(kind)) return;
  if (kind === 'raw' && rawIsGdrive()) return;
  if (notifyTimer) clearTimeout(notifyTimer);
  notifyTimer = setTimeout(() => {
    notifyTimer = null;
    runBackup('new-data', { skipIfSame: true }).catch(() => {});
  }, NEW_DATA_DELAY_MS);
}

// Check once on start and every 10 minutes while the server is running.
export function startAutoBackupScheduler() {
  if (schedulerTimer) return;
  const tick = () => {
    checkAutoBackupDue().catch((err) => console.error(`สำรองอัตโนมัติ: ${err.message}`));
  };
  setTimeout(tick, 2000).unref?.();
  schedulerTimer = setInterval(tick, CHECK_EVERY_MS);
  schedulerTimer.unref?.();
}
