// Turn a Markdown document (typed, printed or copied) into rules/*.md files.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { rulesDir, parseFrontmatter, createRule, updateRule } from './rules.mjs';

function slugify(input) {
  const slug = String(input || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return slug;
}

function toTagList(value) {
  if (Array.isArray(value)) return value.map((t) => String(t).trim()).filter(Boolean);
  return String(value || '').split(',').map((t) => t.trim()).filter(Boolean);
}

function uniqueName(base, used) {
  let candidate = base;
  let n = 2;
  while (used.has(candidate) || existsSync(join(rulesDir, `${candidate}.md`))) {
    candidate = `${base}-${n}`;
    n += 1;
  }
  used.add(candidate);
  return candidate;
}

// Split a Markdown document into sections. Headings inside code fences are ignored.
export function splitSections(text, split = 'auto') {
  const clean = String(text || '').replace(/\r\n/g, '\n').trim();
  if (!clean) return [];
  const lines = clean.split('\n');
  let fence = false;
  const heads = [];
  lines.forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) {
      fence = !fence;
      return;
    }
    if (fence) return;
    const m = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (m) heads.push({ i, level: m[1].length, title: m[2].trim() });
  });

  let level = 0;
  if (split === 'h1') level = 1;
  else if (split === 'h2') level = 2;
  else if (split === 'none') level = 0;
  else {
    const h1Count = heads.filter((h) => h.level === 1).length;
    const h2Count = heads.filter((h) => h.level === 2).length;
    if (h1Count >= 2) level = 1;
    else if (h2Count >= 2) level = 2;
  }

  if (!level) return [{ title: '', body: clean }];

  const marks = heads.filter((h) => h.level === level);
  return marks.map((mark, k) => {
    const end = k + 1 < marks.length ? marks[k + 1].i : lines.length;
    return {
      title: mark.title,
      body: lines.slice(mark.i + 1, end).join('\n').trim(),
    };
  });
}

// Create rules/*.md from text. Returns the list of created (or updated) rules.
export function importRules(options = {}) {
  const {
    text,
    filename = '',
    name = '',
    title = '',
    priority,
    tags,
    split = 'auto',
    overwrite = false,
  } = options;

  const raw = String(text || '').replace(/\r\n/g, '\n');
  if (!raw.trim()) throw new Error('ไม่มีข้อความให้ import (text is empty)');

  const docMeta = parseFrontmatter(raw);
  const docTags = toTagList(tags).length ? toTagList(tags) : toTagList(docMeta.tags);
  const docPriority = priority !== undefined && priority !== null && priority !== ''
    ? Number(priority) || 10
    : Number(docMeta.priority) || 10;
  const fileNameBase = String(filename || '').replace(/^.*[\\/]/, '').replace(/\.(md|markdown|txt)$/i, '');

  const sections = splitSections(raw, split);
  if (!sections.length) throw new Error('ไม่พบเนื้อหาให้ import');

  const used = new Set();
  const results = [];
  const today = new Date().toISOString().slice(0, 10);

  sections.forEach((section, idx) => {
    let sectionTitle = section.title || docMeta.title || String(title || '').trim();
    if (!sectionTitle && sections.length === 1) sectionTitle = fileNameBase;
    if (!sectionTitle) {
      throw new Error(`ส่วนที่ ${idx + 1} ไม่มีหัวข้อ — ใส่ head อย่าง "# ชื่อกฎ" หรือระบุ title`);
    }

    let body = section.body.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').trim();
    if (!/^#\s+/.test(body.split('\n')[0].trim())) {
      body = `# ${sectionTitle}\n\n${body}`.trim();
    }

    const nameSlug = slugify(name);
    let base = slugify(sections.length === 1 && name ? name : sectionTitle);
    if (!base) base = sections.length > 1 && nameSlug ? `${nameSlug}-${idx + 1}` : `rule-${idx + 1}`;
    base = base.replace(/\.md$/, '');

    const existing = overwrite && sections.length === 1 && existsSync(join(rulesDir, `${base}.md`));
    const fileBase = existing ? base : uniqueName(base, used);

    const content = [
      '---',
      `id: ${fileBase}`,
      `title: ${sectionTitle}`,
      `priority: ${docPriority}`,
      `tags: [${docTags.join(', ')}]`,
      `updated: ${today}`,
      '---',
      '',
      body,
      '',
    ].join('\n');

    if (existing) {
      results.push(updateRule(`rules/${fileBase}.md`, content));
    } else {
      results.push(createRule({ file: `${fileBase}.md`, title: sectionTitle, priority: docPriority, tags: docTags, content }));
    }
  });

  return results.filter(Boolean);
}
