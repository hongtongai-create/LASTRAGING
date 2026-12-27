// Automatic backups of rules and their reference folders (config/backups/).
// Every edit, upload or delete makes a snapshot first so the owner can restore it.
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync, cpSync, rmSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const rulesDir = join(root, 'rules');
const backupRoot = process.env.LASTRAGING_BACKUP_DIR
  ? resolve(process.env.LASTRAGING_BACKUP_DIR)
  : join(root, 'config', 'backups');
const MAX_BACKUPS = 200;

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function stamp() {
  const base = new Date().toISOString().replace(/[:.]/g, '-');
  let id = base;
  let n = 2;
  while (existsSync(join(backupRoot, id))) {
    id = `${base}-${n}`;
    n += 1;
  }
  return id;
}

function countFiles(dir) {
  if (!existsSync(dir)) return 0;
  let n = 0;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isFile() && !name.startsWith('.')) n += 1;
  }
  return n;
}

function prune() {
  if (!existsSync(backupRoot)) return;
  const dirs = readdirSync(backupRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
    .reverse();
  for (const name of dirs.slice(MAX_BACKUPS)) {
    rmSync(join(backupRoot, name), { recursive: true, force: true });
  }
}

// Save a copy of rules/<id>.md and rules/<id>/ before it changes. Returns the backup id or null.
export function snapshotRule(file, action = 'edit') {
  const id = String(file || '').replace(/^rules[\\/]/, '').split(/[\\/]/).pop().replace(/\.md$/i, '');
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(id)) return null;
  const ruleFile = join(rulesDir, `${id}.md`);
  const refsDir = join(rulesDir, id);
  if (!existsSync(ruleFile) && !existsSync(refsDir)) return null;

  const backupId = stamp();
  const dir = join(backupRoot, backupId);
  mkdirSync(join(dir, id), { recursive: true });
  const hasRule = existsSync(ruleFile);
  if (hasRule) cpSync(ruleFile, join(dir, id, 'rule.md'));
  const refs = countFiles(refsDir);
  if (refs > 0) cpSync(refsDir, join(dir, id, 'refs'), { recursive: true });
  writeFileSync(
    join(dir, 'meta.json'),
    JSON.stringify({ id, time: new Date().toISOString(), action, hasRule, refs }, null, 2),
  );
  prune();
  return backupId;
}

// List backups, newest first. Pass a rule id to show only that rule.
export function listBackups(id = null) {
  if (!existsSync(backupRoot)) return [];
  const out = [];
  const dirs = readdirSync(backupRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
    .reverse();
  for (const backupId of dirs) {
    let meta;
    try {
      meta = JSON.parse(readFileSync(join(backupRoot, backupId, 'meta.json'), 'utf8'));
    } catch {
      continue;
    }
    if (id && meta.id !== id) continue;
    out.push({
      backupId,
      ruleId: meta.id,
      time: meta.time,
      action: meta.action || 'edit',
      hasRule: Boolean(meta.hasRule),
      refs: Number(meta.refs) || 0,
    });
  }
  return out;
}

// Put a rule and its reference folder back to the state saved in a backup.
export function restoreBackup(backupId, id) {
  const bid = String(backupId || '').trim();
  const rid = String(id || '').trim();
  if (!/^[A-Za-z0-9._-]+$/.test(bid)) throw httpError('invalid backup id', 400);
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(rid)) throw httpError('invalid rule id', 400);
  const dir = join(backupRoot, bid, rid);
  if (!existsSync(dir)) throw httpError('backup not found', 404);

  // Keep the current state too, so a restore can be undone.
  snapshotRule(`rules/${rid}.md`, 'before-restore');

  const ruleFile = join(rulesDir, `${rid}.md`);
  const savedRule = join(dir, 'rule.md');
  if (existsSync(savedRule)) cpSync(savedRule, ruleFile);

  const refsDir = join(rulesDir, rid);
  const savedRefs = join(dir, 'refs');
  rmSync(refsDir, { recursive: true, force: true });
  mkdirSync(refsDir, { recursive: true });
  if (existsSync(savedRefs)) cpSync(savedRefs, refsDir, { recursive: true });
  if (countFiles(refsDir) === 0) writeFileSync(join(refsDir, '.gitkeep'), '', 'utf8');

  return { ok: true, ruleId: rid, ruleFile: existsSync(ruleFile) ? `rules/${rid}.md` : null };
}
