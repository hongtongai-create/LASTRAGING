import { readdirSync, readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';
import { join, dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { snapshotRule, listBackups, restoreBackup } from './backup.mjs';
import { notifyNewData } from './auto-backup.mjs';
import {
  listRefs,
  refCount,
  ensureRefsDir,
  removeRefsDir,
  readRef,
  writeRef,
  deleteRef,
  cleanRuleId,
} from './refs.mjs';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const rulesDir = join(root, 'rules');

const IGNORED = new Set(['_template.md', 'index.md']);

// Rule files live only at the top level: rules/<id>.md. Folders rules/<id>/ hold reference files.
export function listRuleFiles() {
  if (!existsSync(rulesDir)) return [];
  return readdirSync(rulesDir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.md') && !IGNORED.has(e.name))
    .map((e) => join(rulesDir, e.name))
    .sort();
}

export function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const meta = {};
  if (!m) return meta;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_]+):\s*(.*)$/);
    if (!kv) continue;
    const [, key, raw] = kv;
    const value = raw.trim().replace(/^["']|["']$/g, '');
    meta[key] = value;
  }
  if (meta.tags) {
    meta.tags = meta.tags
      .replace(/^\[|\]$/g, '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return meta;
}

const count = (text, needle) => text.split(needle).length - 1;

export function searchRules(query, limit = 5) {
  const q = String(query || '').trim();
  if (!q) return [];
  const lowerQuery = q.toLowerCase();
  const terms = [...new Set(lowerQuery.split(/\s+/).filter(Boolean))];

  // Thai and CJK text has no spaces. Add character bigrams so a short
  // phrase can still find a rule that contains the same words.
  const bigrams = new Set();
  for (const term of terms) {
    const chars = [...term];
    if (chars.length > 2) {
      for (let i = 0; i < chars.length - 1; i += 1) {
        bigrams.add(chars[i] + chars[i + 1]);
      }
    }
  }
  const bigramList = [...bigrams];
  const needles = [...new Set([...terms, ...bigramList])];

  const hits = [];
  for (const file of listRuleFiles()) {
    const text = readFileSync(file, 'utf8');
    const lower = text.toLowerCase();
    let score = 0;

    if (lowerQuery.length > 1 && lower.includes(lowerQuery)) score += 10;
    for (const term of terms) score += count(lower, term) * 3;
    for (const b of bigramList) score += count(lower, b);
    if (score === 0) continue;

    const lines = text.split('\n');
    let fmEnd = 0;
    if (lines[0] === '---') {
      const end = lines.indexOf('---', 1);
      if (end > 0) fmEnd = end;
    }
    const matched = lines
      .map((line, i) => ({ line: line.trim(), n: i + 1 }))
      .filter(({ line, n }) => n > fmEnd && needles.some((nd) => line.toLowerCase().includes(nd)));
    const bodyMatches = matched.filter(({ line }) => !line.startsWith('#') && !/^[|>-]/.test(line));
    const snippets = (bodyMatches.length ? bodyMatches : matched).slice(0, 3);
    if (!snippets.length) continue;

    hits.push({ file: relative(root, file).split(sep).join('/'), score, snippets });
  }

  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, limit);
}

function summarize(text) {
  const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('|') || line.startsWith('```') || line === '---') continue;
    return line.replace(/^[-*+]\s+/, '').replace(/^>\s*/, '').replace(/\*\*|`/g, '').slice(0, 140);
  }
  return '';
}

export function listRules() {
  return listRuleFiles().map((p) => {
    const text = readFileSync(p, 'utf8');
    const meta = parseFrontmatter(text);
    return {
      file: relative(root, p).split(sep).join('/'),
      id: meta.id || '',
      title: meta.title || p.split(/[\\/]/).pop(),
      priority: meta.priority || '',
      tags: meta.tags || [],
      updated: meta.updated || '',
      summary: summarize(text),
      refCount: refCount(p.split(/[\\/]/).pop().replace(/\.md$/i, '')),
    };
  });
}

function rulePath(file) {
  const name = String(file || '').trim();
  if (!name) throw new Error('file is required');
  const target = resolve(root, name.replace(/^rules[\\/]/, 'rules/'));
  if (!target.startsWith(rulesDir + sep)) {
    throw new Error('file must be inside rules/');
  }
  if (!target.endsWith('.md')) {
    throw new Error('file must be a .md file');
  }
  return target;
}

export function isEditableRule(file) {
  const base = String(file || '').replace(/^rules[\\/]/, '').split(/[\\/]/).pop();
  return /^[a-z0-9][a-z0-9._-]*\.md$/.test(base) && !IGNORED.has(base);
}

export function readRule(file) {
  const target = rulePath(file);
  if (!existsSync(target)) throw new Error(`rule not found: ${file}`);
  return readFileSync(target, 'utf8');
}

export function updateRule(file, content) {
  if (!isEditableRule(file)) throw new Error('invalid rule file name');
  const target = rulePath(file);
  if (!existsSync(target)) throw new Error(`rule not found: ${file}`);
  snapshotRule(file, 'edit');
  writeFileSync(target, String(content ?? ''), 'utf8');
  rebuildIndex();
  return listRules().find((r) => r.file === relative(root, target).split(sep).join('/'));
}

export function createRule({ file, title, priority = 10, tags = [], content } = {}) {
  const name = String(file || '').trim();
  const clean = name.endsWith('.md') ? name : `${name}.md`;
  if (!isEditableRule(clean) || clean.includes('/') || clean.includes('\\')) {
    throw new Error('file name must use a-z, 0-9, -, _ and end with .md');
  }
  const heading = String(title || '').trim();
  if (!heading) throw new Error('title is required');
  const target = join(rulesDir, clean);
  if (existsSync(target)) throw new Error(`rule already exists: rules/${clean}`);
  const tagList = (Array.isArray(tags) ? tags : String(tags || '').split(','))
    .map((t) => String(t).trim())
    .filter(Boolean);
  const today = new Date().toISOString().slice(0, 10);
  const body = String(content ?? '').trim()
    ? String(content)
    : `---\nid: ${clean.replace(/\.md$/, '')}\ntitle: ${heading}\npriority: ${Number(priority) || 10}\ntags: [${tagList.join(', ')}]\nupdated: ${today}\n---\n\n# ${heading}\n\n## กฎ\n- `;
  writeFileSync(target, body, 'utf8');
  ensureRefsDir(clean.replace(/\.md$/, ''));
  rebuildIndex();
  notifyNewData('rules');
  return listRules().find((r) => r.file === `rules/${clean}`);
}

export function deleteRule(file) {
  if (!isEditableRule(file)) throw new Error('invalid rule file name');
  const target = rulePath(file);
  if (!existsSync(target)) throw new Error(`rule not found: ${file}`);
  snapshotRule(file, 'delete');
  unlinkSync(target);
  removeRefsDir(target.split(/[\\/]/).pop().replace(/\.md$/i, ''));
  rebuildIndex();
}

// --- Reference files for a rule (rules/<id>/) ---
export function listRuleRefs(id) {
  return listRefs(cleanRuleId(id));
}

export function readRuleRef(id, name) {
  const rid = cleanRuleId(id);
  return { name, data: readRef(rid, name) };
}

export function saveRuleRef(id, name, data, { overwrite = false } = {}) {
  const rid = cleanRuleId(id);
  if (!existsSync(join(rulesDir, `${rid}.md`))) {
    const err = new Error(`rule not found: rules/${rid}.md`);
    err.status = 404;
    throw err;
  }
  snapshotRule(`rules/${rid}.md`, overwrite ? 'ref-edit' : 'ref-add');
  const ref = writeRef(rid, name, data, { overwrite });
  if (!overwrite) notifyNewData('rules');
  return ref;
}

export function deleteRuleRef(id, name) {
  const rid = cleanRuleId(id);
  snapshotRule(`rules/${rid}.md`, 'ref-delete');
  deleteRef(rid, name);
}

// --- Rule history (config/backups/) ---
export function getBackups(id = null) {
  return listBackups(id ? cleanRuleId(id) : null);
}

export function restoreRuleBackup(id, backupId) {
  const rid = cleanRuleId(id);
  const result = restoreBackup(backupId, rid);
  rebuildIndex();
  return result;
}

export function rebuildIndex() {
  const rules = listRules();
  const rows = rules.length
    ? rules.map((r) => `| ${r.id || '-'} | ${r.title} | ${r.file} | ${r.tags.join(', ')} |`).join('\n')
    : '| (ยังไม่มีกฎ) | | | |';
  const md = `# สารบัญกฎ (rules index)\n\nรายการกฎทั้งหมดของ LASTRAGING. ไฟล์นี้สร้างอัตโนมัติจากหน้าเว็บ (หรือแก้มือได้).\n\n| id | หัวข้อ | ไฟล์ | tags |\n|----|-------|------|------|\n${rows}\n\n## วิธีเพิ่มกฎ\n1. เปิดหน้าเว็บ \`node web/server.mjs\` แล้วกด "เพิ่มกฎ" หรือ\n2. คัดลอก \`rules/_template.md\` เป็น \`rules/<ชื่อ>.md\` แล้วเพิ่มแถวในตาราง.\n`;
  writeFileSync(join(rulesDir, 'index.md'), md, 'utf8');
}

