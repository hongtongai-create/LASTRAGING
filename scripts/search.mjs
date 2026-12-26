#!/usr/bin/env node
import { searchRules } from '../lib/rules.mjs';

const query = process.argv.slice(2).join(' ').trim();

if (!query) {
  console.error('usage: node scripts/search.mjs "<query>"');
  process.exit(1);
}

const hits = searchRules(query, 5);
if (hits.length === 0) {
  console.log('ไม่พบกฎที่เกี่ยวข้อง. ให้ถามเจ้าของก่อน.');
  process.exit(0);
}

for (const hit of hits) {
  console.log(`\n${hit.file} (score ${hit.score})`);
  for (const s of hit.snippets) console.log(`  L${s.n}: ${s.line}`);
}
