#!/usr/bin/env node
// Import a Markdown file (or piped/printed text) into rules/*.md.
import { readFileSync, existsSync } from 'node:fs';
import { importRules } from '../lib/import.mjs';

const USAGE = `usage: node scripts/import.mjs <file.md | -> [options]

อ่านไฟล์ Markdown หรือ print/pipe ข้อความ แล้วสร้าง rules/*.md พร้อมอัปเดต rules/index.md

options:
  --title "ชื่อกฎ"     หัวข้อ เมื่อเอกสารไม่มี heading (ใช้กับกฎเดียว)
  --name slug          ชื่อไฟล์ (a-z, 0-9, -, _) เมื่อต้องการกฎเดียว
                       ถ้าแยกหลายกฎ จะใช้เป็นคำนำหน้า เช่น slug-1.md, slug-2.md
                       (หัวข้อภาษาไทยจะได้ชื่อไฟล์เป็น rule-1.md; ใส่ --name เพื่อตั้งชื่อ)
  --priority 10        ค่า priority ของทุกกฎ (ค่าเริ่มต้น 10)
  --tags "a,b"         tags ของทุกกฎ
  --split auto|h1|h2|none
                       auto (ค่าเริ่มต้น): แยกตาม h1 ถ้ามี >= 2, ตาม h2 ถ้ามี >= 2, ไม่งั้นทั้งไฟล์เป็นกฎเดียว
  --overwrite          เขียนทับไฟล์เดิมเมื่อชื่อซ้ำ (เฉพาะโหมดกฎเดียว)
  --dry-run            แสดงว่าจะได้กฎอะไร โดยไม่เขียนไฟล์
  -h, --help           แสดงข้อความนี้

ตัวอย่าง:
  node scripts/import.mjs กฎ-lifestyle.md
  cat notes.md | node scripts/import.mjs -
  pbpaste | node scripts/import.mjs - --title "กฎหลัก" --name lifestyle
`;

function parseArgs(argv) {
  const opts = { file: '', title: '', name: '', priority: undefined, tags: '', split: 'auto', overwrite: false, dryRun: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '-h' || a === '--help') { console.log(USAGE); process.exit(0); }
    else if (a === '--title') opts.title = next() || '';
    else if (a === '--name') opts.name = next() || '';
    else if (a === '--priority') opts.priority = next();
    else if (a === '--tags') opts.tags = next() || '';
    else if (a === '--split') opts.split = next() || 'auto';
    else if (a === '--overwrite') opts.overwrite = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (!a.startsWith('--') && !opts.file) opts.file = a;
    else { console.error(`unknown option: ${a}\n`); console.error(USAGE); process.exit(1); }
  }
  if (!['auto', 'h1', 'h2', 'none'].includes(opts.split)) {
    console.error(`--split ต้องเป็น auto, h1, h2 หรือ none`);
    process.exit(1);
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
if (!opts.file) {
  console.error(USAGE);
  process.exit(1);
}

let text = '';
if (opts.file === '-') {
  text = readFileSync(0, 'utf8');
} else {
  if (!existsSync(opts.file)) {
    console.error(`ไม่พบไฟล์: ${opts.file}`);
    process.exit(1);
  }
  text = readFileSync(opts.file, 'utf8');
}

try {
  if (opts.dryRun) {
    const { splitSections } = await import('../lib/import.mjs');
    const sections = splitSections(text, opts.split);
    console.log(`จะได้ ${sections.length} กฎ:`);
    for (const s of sections) console.log(`- ${s.title || opts.title || opts.name || '(ไม่มีหัวข้อ)'} (${s.body.split('\n').length} บรรทัด)`);
    process.exit(0);
  }
  const rules = importRules({
    text,
    filename: opts.file === '-' ? '' : opts.file,
    name: opts.name,
    title: opts.title,
    priority: opts.priority,
    tags: opts.tags,
    split: opts.split,
    overwrite: opts.overwrite,
  });
  console.log(`สร้าง/อัปเดต ${rules.length} กฎ:`);
  for (const r of rules) console.log(`- ${r.file} — ${r.title}`);
  console.log('อัปเดต rules/index.md แล้ว.');
} catch (err) {
  console.error(`ผิดพลาด: ${err.message}`);
  process.exit(1);
}
