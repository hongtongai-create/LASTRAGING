// Lesson cards ("บทเรียน"): drafted from raw jobs by the worker, then viewed,
// edited and approved in the web UI. Stored in config/lessons/ (not in git).
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { root, createRule } from './rules.mjs';
import { notifyNewData } from './auto-backup.mjs';
import { redactSecrets } from './redact.mjs';
import { listJobs, getJob } from './raw.mjs';
import { delegateTask } from './model-settings.mjs';

const lessonsRoot = process.env.LASTRAGING_LESSONS_DIR
  ? resolve(process.env.LASTRAGING_LESSONS_DIR)
  : join(root, 'config', 'lessons');
const cardsDir = join(lessonsRoot, 'cards');
const screenedPath = join(lessonsRoot, 'screened.json');

const CARD_ID_RE = /^L-\d{8}-\d{6}-[0-9a-f]{4}$/;
const STATUSES = ['draft', 'approved'];
const MAX_SCREEN_JOBS = 5;
const MAX_NEW_CARDS = 8;
const PROMPT_CHAR_BUDGET = 14000;
const MAX_TITLE = 120;
const MAX_BODY = 4000;
const MAX_WHEN = 300;

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function cleanMuliline(value, max) {
  return redactSecrets(String(value ?? '').replace(/\r\n?/g, '\n')).trim().slice(0, max);
}

function oneLine(value, max) {
  return cleanMuliline(value, max * 2).replace(/\s+/g, ' ').trim().slice(0, max);
}

function strList(value, maxItems = 10, maxLen = 40) {
  const list = Array.isArray(value) ? value : value ? String(value).split(',') : [];
  return [...new Set(list.map((v) => oneLine(v, maxLen)).filter(Boolean))].slice(0, maxItems);
}

function hashOf(title, body) {
  const norm = `${String(title).toLowerCase()}\n${String(body).toLowerCase()}`.replace(/\s+/g, ' ').trim();
  return createHash('sha1').update(norm).digest('hex');
}

function newCardId(date = new Date()) {
  const p = (n, w = 2) => String(n).padStart(w, '0');
  const stamp =
    `${date.getUTCFullYear()}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}` +
    `-${p(date.getUTCHours())}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}`;
  return `L-${stamp}-${randomBytes(2).toString('hex')}`;
}

export function isLessonId(id) {
  return CARD_ID_RE.test(String(id || ''));
}

function cardPath(id) {
  if (!isLessonId(id)) throw httpError('ไม่พบบทเรียนนี้', 404);
  return join(cardsDir, `${id}.json`);
}

function readCardFile(file) {
  try {
    const card = JSON.parse(readFileSync(file, 'utf8'));
    if (!card || !isLessonId(card.id)) return null;
    if (!STATUSES.includes(card.status)) card.status = 'draft';
    card.tags = strList(card.tags);
    card.rules = strList(card.rules, 8, 80);
    card.sourceJobs = Array.isArray(card.sourceJobs) ? card.sourceJobs.map(String) : [];
    return card;
  } catch {
    return null;
  }
}

function writeCard(card) {
  mkdirSync(cardsDir, { recursive: true });
  writeFileSync(cardPath(card.id), JSON.stringify(card, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
}

function loadScreened() {
  try {
    const data = JSON.parse(readFileSync(screenedPath, 'utf8'));
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

function saveScreened(map) {
  mkdirSync(lessonsRoot, { recursive: true });
  writeFileSync(screenedPath, JSON.stringify(map, null, 2) + '\n', 'utf8');
}

export function listLessons() {
  if (!existsSync(cardsDir)) return [];
  const out = [];
  for (const name of readdirSync(cardsDir)) {
    if (!name.endsWith('.json')) continue;
    const card = readCardFile(join(cardsDir, name));
    if (card) out.push(card);
  }
  return out.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

function getLesson(id) {
  if (!isLessonId(id)) throw httpError('ไม่พบบทเรียนนี้', 404);
  const card = existsSync(cardPath(id)) ? readCardFile(cardPath(id)) : null;
  if (!card) throw httpError('ไม่พบบทเรียนนี้', 404);
  return card;
}

export function updateLesson(id, input = {}) {
  const card = getLesson(id);
  const title = input.title !== undefined ? oneLine(input.title, MAX_TITLE) : card.title;
  const body = input.body !== undefined ? cleanMuliline(input.body, MAX_BODY) : card.body;
  if (!title || !body) throw httpError('ต้องมีหัวข้อและเนื้อหาบทเรียน', 400);
  card.title = title;
  card.body = body;
  if (input.when !== undefined) card.when = oneLine(input.when, MAX_WHEN);
  if (input.tags !== undefined) card.tags = strList(input.tags);
  if (input.rules !== undefined) card.rules = strList(input.rules, 8, 80);
  card.hash = hashOf(card.title, card.body);
  card.updatedAt = new Date().toISOString();
  writeCard(card);
  return card;
}

function cleanSlug(value) {
  const s = String(value || '').trim().replace(/\.md$/i, '').toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(s) || s.length > 60) {
    throw httpError('ชื่อไฟล์กฎต้องใช้ a-z, 0-9, - หรือ _ (ไม่เกิน 60 ตัว)', 400);
  }
  return s;
}

function ruleMarkdown({ file, title, priority, tags, body, when, card }) {
  const date = new Date().toISOString().slice(0, 10);
  const lines = [
    '---',
    `id: ${file}`,
    `title: ${title}`,
    `priority: ${priority}`,
    `tags: [${tags.join(', ')}]`,
    `updated: ${date}`,
    '---',
    '',
    `# ${title}`,
    '',
    '## กฎ',
    ...body
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => (/^([-*+]|\d+\.)\s+/.test(l) ? l : `- ${l}`)),
  ];
  if (when) lines.push('', '## ใช้เมื่อไหร่', `- ${when}`);
  lines.push(
    '',
    '## ที่มา',
    `- การ์ดบทเรียน ${card.id}`,
    `- งานต้นทาง: ${(card.sourceJobs || []).join(', ') || '-'}`,
    '',
  );
  return lines.join('\n');
}

// Approve a card and save it as a rule in rules/. Nothing is written to rules/ before this step.
export function approveLesson(id, input = {}) {
  const card = getLesson(id);
  if (card.status === 'approved' && card.ruleFile) {
    throw httpError(`การ์ดนี้บันทึกเป็นกฎแล้ว: ${card.ruleFile}`, 400);
  }
  const file = cleanSlug(input.file);
  const title = oneLine(input.title, MAX_TITLE) || card.title;
  const num = Number(input.priority);
  const priority = Number.isFinite(num) && num >= 1 && num <= 100 ? Math.round(num) : 20;
  const tags = input.tags !== undefined ? strList(input.tags, 10, 40) : card.tags;
  let rule;
  try {
    rule = createRule({
      file,
      title,
      priority,
      tags,
      content: ruleMarkdown({ file, title, priority, tags, body: card.body, when: card.when, card }),
    });
  } catch (err) {
    const msg = err.message || '';
    if (/already exists/.test(msg)) {
      throw httpError(`มีไฟล์กฎชื่อนี้อยู่แล้ว: rules/${file}.md — เปลี่ยนชื่อไฟล์`, 400);
    }
    throw httpError(msg, 400);
  }
  const now = new Date().toISOString();
  card.status = 'approved';
  card.approvedAt = now;
  card.updatedAt = now;
  card.ruleFile = rule ? rule.file : `rules/${file}.md`;
  card.ruleTitle = title;
  writeCard(card);
  notifyNewData('lessons');
  return card;
}

export function deleteLesson(id) {
  const file = cardPath(id);
  if (!existsSync(file)) throw httpError('ไม่พบบทเรียนนี้', 404);
  unlinkSync(file);
}

// --- Screening: worker reads unscreened raw jobs and drafts cards ---
const SCREEN_SYSTEM = [
  'You review raw work records from coding agents and draft reusable lesson cards for a shared knowledge base.',
  'Reply with JSON only. Never include secrets, API keys, tokens or passwords.',
  'Write each card in the language of the job (Thai when the job is Thai).',
].join(' ');

const SCREEN_TASK = [
  'อ่านคลังดิบด้านล่าง (งานของ agent หลายงาน) แล้วร่าง "การ์ดบทเรียน" ที่นำกลับมาใช้ได้จริง',
  'เกณฑ์:',
  '- สร้างเฉพาะบทเรียนที่ใช้ซ้ำได้ เช่น กฎการทำงาน วิธีแก้ปัญหาที่เกิดซ้ำ ข้อควรระวัง หรือขั้นตอนที่ได้ผล',
  '- ไม่ต้องสรุปงานเฉพาะหน้า และไม่คัดลอกโค้ดยาว',
  '- การ์ดละ 1 บทเรียน ชัดเจน สั้น ใช้ได้จริง',
  '- ตอบเป็น JSON array เท่านั้น ไม่มีข้อความอื่น รูปแบบ:',
  '[{"title":"หัวข้อสั้น","body":"บทเรียน (สั้น 1-4 บรรทัด)","when":"ใช้เมื่อไหร่","tags":["..."],"rules":["ชื่อกฎที่เกี่ยวข้องถ้ามี"],"jobs":["รหัสงานต้นทาง"]}]',
  '- ถ้าไม่มีอะไรคุ้มค่าเป็นบทเรียน ให้ตอบ []',
  `- ตอบได้ไม่เกิน ${MAX_NEW_CARDS} การ์ด`,
].join('\n');

function jobExcerpt(job, data, budget) {
  const m = (data && data.meta) || job || {};
  const lines = [
    `### งาน ${m.id || job.id}`,
    `งาน: ${m.task || '-'}`,
    `แอป: ${m.runtime || '-'} · โมเดล: ${m.model || '-'} · สถานะ: ${m.status || '-'}`,
  ];
  if (m.tags && m.tags.length) lines.push(`tags: ${m.tags.join(', ')}`);
  if (m.rulesUsed && m.rulesUsed.length) lines.push(`กฎที่ใช้: ${m.rulesUsed.join(', ')}`);
  lines.push('ขั้นตอน:');
  for (const ev of ((data && data.events) || []).slice(0, 40)) {
    const text = String(ev.text || '').replace(/\s+/g, ' ').slice(0, 400);
    lines.push(`- [${ev.type || 'note'}] ${text}${ev.path ? ` (${ev.path})` : ''}`);
  }
  if (data && data.diff && data.diff.trim()) {
    lines.push('diff (ย่อ):', data.diff.trim().slice(0, 1200));
  }
  return lines.join('\n').slice(0, budget);
}

function parseCards(text) {
  let s = String(text || '').trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  const start = s.indexOf('[');
  const end = s.lastIndexOf(']');
  if (start < 0 || end <= start) {
    throw httpError('worker ตอบกลับไม่ใช่ JSON ตามรูปแบบ — ลองกดคัดกรองอีกครั้ง', 502);
  }
  let data;
  try {
    data = JSON.parse(s.slice(start, end + 1));
  } catch {
    throw httpError('worker ตอบกลับไม่ใช่ JSON ตามรูปแบบ — ลองกดคัดกรองอีกครั้ง', 502);
  }
  if (!Array.isArray(data)) throw httpError('worker ตอบกลับไม่ใช่รายการการ์ด — ลองกดคัดกรองอีกครั้ง', 502);
  return data;
}

function buildCard(raw, validJobs, model, provider) {
  if (!raw || typeof raw !== 'object') return null;
  const title = oneLine(raw.title, MAX_TITLE);
  const body = cleanMuliline(raw.body, MAX_BODY);
  if (!title || !body) return null;
  const jobSet = new Set(validJobs);
  const picked = (Array.isArray(raw.jobs) ? raw.jobs : [])
    .map((j) => String(j).trim())
    .filter((j) => jobSet.has(j));
  // Every card must link back to its original job(s). If the worker did not say which,
  // use the screened jobs themselves.
  const sourceJobs = picked.length ? picked : validJobs.slice(0, 10);
  const now = new Date().toISOString();
  return {
    id: newCardId(),
    title,
    body,
    when: oneLine(raw.when, MAX_WHEN),
    tags: strList(raw.tags, 8, 40),
    rules: strList(raw.rules, 8, 80),
    sourceJobs: [...new Set(sourceJobs)].slice(0, 10),
    status: 'draft',
    hash: hashOf(title, body),
    createdAt: now,
    updatedAt: now,
    approvedAt: '',
    model: oneLine(model, 80),
    provider: oneLine(provider, 40),
  };
}

export async function screenRaw({ jobIds, maxJobs } = {}) {
  const jobs = await listJobs(); // newest first
  const screened = loadScreened();
  let picked;
  if (Array.isArray(jobIds) && jobIds.length) {
    const wanted = new Set(jobIds.map(String));
    picked = jobs.filter((j) => wanted.has(j.id));
  } else {
    picked = jobs.filter((j) => !screened[j.id]);
  }
  const limit = Math.min(Math.max(Number(maxJobs) || MAX_SCREEN_JOBS, 1), 20);
  picked = picked.slice(0, limit);
  if (!picked.length) {
    return {
      ok: true,
      created: 0,
      cards: [],
      skipped: 0,
      screened: [],
      message: 'คัดกรองครบทุกงานในคลังดิบแล้ว ไม่มีงานใหม่',
    };
  }

  const excerpts = [];
  let used = 0;
  for (const job of picked) {
    const remaining = PROMPT_CHAR_BUDGET - used;
    if (excerpts.length && remaining < 600) break;
    let data;
    try {
      data = await getJob(job.id);
    } catch {
      data = { meta: job, events: [], diff: '' };
    }
    const part = jobExcerpt(job, data, Math.max(remaining, 600));
    excerpts.push(part);
    used += part.length;
  }

  const r = await delegateTask({
    task: SCREEN_TASK,
    context: excerpts.join('\n\n'),
    system: SCREEN_SYSTEM,
    maxTokens: 3000,
  });

  const validJobs = picked.map((j) => j.id);
  const candidates = parseCards(r.reply);
  const seen = new Set(listLessons().map((c) => c.hash).filter(Boolean));
  const created = [];
  let skipped = 0;
  for (const cand of candidates) {
    const card = buildCard(cand, validJobs, r.model, r.provider);
    if (!card) continue;
    if (seen.has(card.hash)) {
      skipped += 1;
      continue;
    }
    seen.add(card.hash);
    writeCard(card);
    created.push(card);
    if (created.length >= MAX_NEW_CARDS) break;
  }

  const map = loadScreened();
  const at = new Date().toISOString();
  for (const id of validJobs) map[id] = { at, cards: created.filter((c) => c.sourceJobs.includes(id)).length };
  saveScreened(map);
  if (created.length) notifyNewData('lessons');

  return {
    ok: true,
    created: created.length,
    cards: created,
    skipped,
    screened: validJobs,
    model: r.model,
    provider: r.provider,
    ms: r.ms,
  };
}
