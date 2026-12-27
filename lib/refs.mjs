// Reference files for each rule. Rule rules/<id>.md keeps its documents in rules/<id>/.
import {
  readdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  statSync,
  unlinkSync,
  rmSync,
} from 'node:fs';
import { join, extname, sep, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const refsRoot = join(root, 'rules');

export const MAX_REF_BYTES = 2 * 1024 * 1024;

const TEXT_EXT = new Set([
  'md', 'markdown', 'txt', 'json', 'jsonc', 'yaml', 'yml', 'csv', 'tsv', 'xml', 'html', 'htm',
  'css', 'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'py', 'sh', 'bash', 'zsh', 'sql', 'ini',
  'toml', 'env', 'svg', 'log', 'gitignore', 'prompt', 'mdc', 'template', 'example',
]);

const MIME = {
  md: 'text/markdown; charset=utf-8',
  markdown: 'text/markdown; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  json: 'application/json; charset=utf-8',
  jsonc: 'application/json; charset=utf-8',
  yaml: 'text/plain; charset=utf-8',
  yml: 'text/plain; charset=utf-8',
  csv: 'text/csv; charset=utf-8',
  html: 'text/html; charset=utf-8',
  htm: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  xml: 'application/xml; charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  ico: 'image/x-icon',
  pdf: 'application/pdf',
};

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export function cleanRuleId(id) {
  const rid = String(id || '').trim();
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(rid)) throw httpError('invalid rule id', 400);
  return rid;
}

function cleanRefName(name) {
  const n = String(name || '').trim();
  if (!n) throw httpError('ต้องระบุชื่อไฟล์', 400);
  if (n.length > 120) throw httpError('ชื่อไฟล์ยาวเกิน 120 ตัวอักษร', 400);
  if (n.startsWith('.') || /[\\/\u0000-\u001f]/.test(n)) {
    throw httpError('ชื่อไฟล์ต้องไม่มี / \\ และไม่ขึ้นต้นด้วยจุด', 400);
  }
  return n;
}

export function refsDir(id) {
  return join(refsRoot, cleanRuleId(id));
}

function refPath(id, name) {
  const dir = refsDir(id);
  const target = join(dir, cleanRefName(name));
  if (!target.startsWith(dir + sep)) throw httpError('invalid file name', 400);
  return target;
}

function extOf(name) {
  return extname(String(name || '')).slice(1).toLowerCase();
}

export function isTextRef(name) {
  return TEXT_EXT.has(extOf(name));
}

export function refContentType(name) {
  return MIME[extOf(name)] || 'application/octet-stream';
}

export function ensureRefsDir(id) {
  const dir = refsDir(id);
  mkdirSync(dir, { recursive: true });
  if (readdirSync(dir).length === 0) writeFileSync(join(dir, '.gitkeep'), '', 'utf8');
  return dir;
}

export function removeRefsDir(id) {
  const dir = refsDir(id);
  // Only the reference folder rules/<id>/, never the rule file rules/<id>.md.
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
}

export function listRefs(id) {
  const dir = refsDir(id);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => {
      const st = statSync(join(dir, e.name));
      return {
        name: e.name,
        size: st.size,
        updated: st.mtime.toISOString(),
        text: isTextRef(e.name),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function refCount(id) {
  const dir = join(refsRoot, String(id || ''));
  if (!existsSync(dir)) return 0;
  return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith('.')).length;
}

export function readRef(id, name) {
  const target = refPath(id, name);
  if (!existsSync(target)) throw httpError('ไม่พบไฟล์อ้างอิง', 404);
  return readFileSync(target);
}

export function writeRef(id, name, data, { overwrite = false } = {}) {
  const cleanName = cleanRefName(name);
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(String(data ?? ''), 'utf8');
  if (buf.length > MAX_REF_BYTES) throw httpError('ไฟล์ใหญ่เกิน 2 MB', 413);
  const target = refPath(id, cleanName);
  const exists = existsSync(target);
  if (exists && !overwrite) throw httpError(`มีไฟล์ชื่อนี้แล้ว: ${cleanName}`, 409);
  ensureRefsDir(id);
  writeFileSync(target, buf);
  const st = statSync(target);
  return { name: cleanName, size: st.size, updated: st.mtime.toISOString(), text: isTextRef(cleanName) };
}

export function deleteRef(id, name) {
  const target = refPath(id, name);
  if (!existsSync(target)) throw httpError('ไม่พบไฟล์อ้างอิง', 404);
  unlinkSync(target);
}
