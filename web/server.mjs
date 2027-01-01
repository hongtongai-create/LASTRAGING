#!/usr/bin/env node
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname, resolve, sep } from 'node:path';
import {
  root,
  listRules,
  readRule,
  searchRules,
  createRule,
  updateRule,
  deleteRule,
  listRuleRefs,
  readRuleRef,
  saveRuleRef,
  deleteRuleRef,
  getBackups,
  restoreRuleBackup,
} from '../lib/rules.mjs';
import { refContentType } from '../lib/refs.mjs';
import { importRules } from '../lib/import.mjs';
import { publicSettings, saveSettings, listModels, testModel, checkKey } from '../lib/model-settings.mjs';
import { saveJob, listJobs, getJob, deleteJob, deleteAllJobs, purgeExpired, rawInfo } from '../lib/raw.mjs';
import { publicStorage, saveStorage, testStorage } from '../lib/storage.mjs';
import {
  getAutoBackupState,
  saveAutoBackupConfig,
  runManualAutoBackup,
  startAutoBackupScheduler,
} from '../lib/auto-backup.mjs';
import { listLessons, updateLesson, approveLesson, deleteLesson, screenRaw } from '../lib/lessons.mjs';
import {
  isPinSet,
  setupPin,
  verifyPin,
  createSession,
  hasSession,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
} from '../lib/pin.mjs';

const publicDir = join(root, 'web', 'public');
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

// API routes that work before the PIN is entered.
const PUBLIC_API = new Set(['/api/pin', '/api/pin/setup', '/api/pin/verify', '/api/health']);

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

function cookieValue(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return '';
      }
    }
  }
  return '';
}

function setSessionCookie(res) {
  const token = createSession();
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE}`,
  );
}

function readBody(req, limit = 4 * 1024 * 1024) {
  return new Promise((resolveBody, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolveBody({});
      try {
        resolveBody(JSON.parse(raw));
      } catch {
        reject(new Error('invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', 'rules', ...]
  const method = req.method;

  if (method === 'GET' && parts[1] === 'rules' && parts.length === 2) {
    return sendJson(res, 200, { rules: listRules() });
  }

  if (method === 'POST' && parts[1] === 'rules' && parts.length === 2) {
    const body = await readBody(req);
    const rule = createRule(body);
    return sendJson(res, 201, { rule, content: readRule(rule.file) });
  }

  // /api/rules/:id/refs  and  /api/rules/:id/refs/:name
  if (parts[1] === 'rules' && parts[3] === 'refs') {
    const id = decodeURIComponent(parts[2]);
    if (parts.length === 4) {
      if (method === 'GET') {
        return sendJson(res, 200, { refs: listRuleRefs(id) });
      }
      if (method === 'POST') {
        const body = await readBody(req);
        const hasName = typeof body.name === 'string' && body.name.trim();
        if (!hasName) return sendJson(res, 400, { error: 'ต้องระบุชื่อไฟล์' });
        const data =
          body.encoding === 'base64'
            ? Buffer.from(String(body.content || ''), 'base64')
            : Buffer.from(String(body.content ?? ''), 'utf8');
        const ref = saveRuleRef(id, body.name, data, { overwrite: Boolean(body.overwrite) });
        return sendJson(res, 201, { ref });
      }
    }
    if (parts.length === 5) {
      const name = decodeURIComponent(parts[4]);
      if (method === 'GET') {
        const { data } = readRuleRef(id, name);
        res.writeHead(200, {
          'Content-Type': refContentType(name),
          'Content-Length': data.length,
          'Cache-Control': 'no-store',
        });
        return res.end(data);
      }
      if (method === 'PUT') {
        const body = await readBody(req);
        if (typeof body.content !== 'string') {
          return sendJson(res, 400, { error: 'content is required' });
        }
        const ref = saveRuleRef(id, name, Buffer.from(body.content, 'utf8'), { overwrite: true });
        return sendJson(res, 200, { ref });
      }
      if (method === 'DELETE') {
        deleteRuleRef(id, name);
        return sendJson(res, 200, { ok: true });
      }
    }
  }

  // /api/rules/:id/backups  and  /api/rules/:id/backups/:backupId/restore
  if (parts[1] === 'rules' && parts[3] === 'backups') {
    const id = decodeURIComponent(parts[2]);
    if (method === 'GET' && parts.length === 4) {
      return sendJson(res, 200, { backups: getBackups(id) });
    }
    if (method === 'POST' && parts.length === 6 && parts[5] === 'restore') {
      const backupId = decodeURIComponent(parts[4]);
      return sendJson(res, 200, restoreRuleBackup(id, backupId));
    }
  }

  if (method === 'GET' && parts[1] === 'backups' && parts.length === 2) {
    return sendJson(res, 200, { backups: getBackups() });
  }

  if (parts[1] === 'rules' && parts.length === 3) {
    const file = `rules/${decodeURIComponent(parts[2])}`;
    if (method === 'GET') {
      return sendJson(res, 200, { file, content: readRule(file) });
    }
    if (method === 'PUT') {
      const body = await readBody(req);
      if (typeof body.content !== 'string') {
        return sendJson(res, 400, { error: 'content is required' });
      }
      const rule = updateRule(file, body.content);
      return sendJson(res, 200, { rule });
    }
    if (method === 'DELETE') {
      deleteRule(file);
      return sendJson(res, 200, { ok: true });
    }
  }

  if (method === 'POST' && parts[1] === 'import' && parts.length === 2) {
    const body = await readBody(req);
    const rules = importRules({
      text: body.text,
      filename: body.filename,
      name: body.name,
      title: body.title,
      priority: body.priority,
      tags: body.tags,
      split: body.split || 'auto',
      overwrite: Boolean(body.overwrite),
    });
    return sendJson(res, 201, { rules });
  }

  if (method === 'GET' && parts[1] === 'search') {
    const q = url.searchParams.get('q') || '';
    const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 10, 1), 50);
    return sendJson(res, 200, { hits: searchRules(q, limit) });
  }

  if (parts[1] === 'settings' && parts[2] === 'model') {
    if (method === 'GET' && parts.length === 3) {
      return sendJson(res, 200, publicSettings());
    }
    if (method === 'PUT' && parts.length === 3) {
      const body = await readBody(req);
      return sendJson(res, 200, saveSettings(body));
    }
    if (method === 'POST' && parts.length === 4 && parts[3] === 'models') {
      const body = await readBody(req);
      const models = await listModels(body);
      return sendJson(res, 200, { models });
    }
    if (method === 'POST' && parts.length === 4 && parts[3] === 'check') {
      const body = await readBody(req);
      return sendJson(res, 200, await checkKey(body));
    }
    if (method === 'POST' && parts.length === 4 && parts[3] === 'test') {
      const body = await readBody(req);
      const result = await testModel(body);
      return sendJson(res, 200, result);
    }
  }

  if (parts[1] === 'pin') {
    if (method === 'GET' && parts.length === 2) {
      return sendJson(res, 200, {
        isSet: isPinSet(),
        unlocked: hasSession(cookieValue(req, SESSION_COOKIE)),
      });
    }
    if (method === 'POST' && parts.length === 3 && parts[2] === 'setup') {
      const body = await readBody(req);
      setupPin(body.pin);
      setSessionCookie(res);
      return sendJson(res, 200, { isSet: true });
    }
    if (method === 'POST' && parts.length === 3 && parts[2] === 'verify') {
      const body = await readBody(req);
      verifyPin(body.pin);
      setSessionCookie(res);
      return sendJson(res, 200, { ok: true });
    }
  }

  // /api/raw/jobs  and  /api/raw/jobs/:id
  if (parts[1] === 'raw' && parts[2] === 'jobs') {
    if (parts.length === 3) {
      if (method === 'GET') {
        return sendJson(res, 200, { jobs: await listJobs(), info: rawInfo() });
      }
      if (method === 'POST') {
        const body = await readBody(req);
        const job = await saveJob(body);
        return sendJson(res, 201, { job });
      }
      if (method === 'DELETE') {
        const result = await deleteAllJobs();
        return sendJson(res, 200, { ok: true, ...result });
      }
    }
    if (parts.length === 4) {
      const id = decodeURIComponent(parts[3]);
      if (method === 'GET') return sendJson(res, 200, await getJob(id));
      if (method === 'DELETE') {
        await deleteJob(id);
        return sendJson(res, 200, { ok: true });
      }
    }
  }

  // /api/raw/screen — worker reads unscreened raw jobs and drafts lesson cards
  if (method === 'POST' && parts[1] === 'raw' && parts[2] === 'screen' && parts.length === 3) {
    const body = await readBody(req);
    return sendJson(res, 200, await screenRaw({ jobIds: body.jobIds, maxJobs: body.maxJobs }));
  }

  // /api/lessons  and  /api/lessons/:id  and  /api/lessons/:id/approve
  if (parts[1] === 'lessons') {
    if (method === 'GET' && parts.length === 2) {
      const cards = listLessons();
      return sendJson(res, 200, {
        cards,
        counts: {
          total: cards.length,
          draft: cards.filter((c) => c.status === 'draft').length,
          approved: cards.filter((c) => c.status === 'approved').length,
        },
      });
    }
    if (parts.length === 3) {
      const id = decodeURIComponent(parts[2]);
      if (method === 'PUT') {
        const body = await readBody(req);
        return sendJson(res, 200, { card: updateLesson(id, body) });
      }
      if (method === 'DELETE') {
        deleteLesson(id);
        return sendJson(res, 200, { ok: true });
      }
    }
    if (method === 'POST' && parts.length === 4 && parts[3] === 'approve') {
      const body = await readBody(req);
      return sendJson(res, 200, { card: approveLesson(decodeURIComponent(parts[2]), body) });
    }
  }

  if (parts[1] === 'settings' && parts[2] === 'storage') {
    if (method === 'GET' && parts.length === 3) {
      return sendJson(res, 200, publicStorage());
    }
    if (method === 'PUT' && parts.length === 3) {
      const body = await readBody(req);
      return sendJson(res, 200, saveStorage(body));
    }
    if (method === 'POST' && parts.length === 4 && parts[3] === 'test') {
      const body = await readBody(req);
      return sendJson(res, 200, await testStorage(body));
    }
  }

  if (parts[1] === 'settings' && parts[2] === 'backup') {
    if (method === 'GET' && parts.length === 3) {
      return sendJson(res, 200, getAutoBackupState());
    }
    if (method === 'PUT' && parts.length === 3) {
      const body = await readBody(req);
      return sendJson(res, 200, await saveAutoBackupConfig(body));
    }
    if (method === 'POST' && parts.length === 4 && parts[3] === 'run') {
      const body = await readBody(req);
      return sendJson(res, 200, await runManualAutoBackup(body));
    }
  }

  if (method === 'GET' && parts[1] === 'health') {
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { error: 'not found' });
}

function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  const target = resolve(publicDir, `.${rel}`);
  if (!target.startsWith(publicDir + sep) || !existsSync(target)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('not found');
    return;
  }
  const data = readFileSync(target);
  res.writeHead(200, { 'Content-Type': TYPES[extname(target)] || 'application/octet-stream' });
  res.end(data);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      if (!PUBLIC_API.has(url.pathname) && !hasSession(cookieValue(req, SESSION_COOKIE))) {
        return sendJson(res, 401, { error: 'ต้องใส่รหัสก่อนใช้งาน', locked: true });
      }
      await handleApi(req, res, url);
    } else {
      serveStatic(req, res, url);
    }
  } catch (err) {
    const status = err.status || (/not found/i.test(err.message) ? 404 : 400);
    sendJson(res, status, { error: err.message || 'server error' });
  }
});

server.listen(port, host, () => {
  console.log(`LASTRAGING UI: http://localhost:${port}`);
});

// Delete old raw jobs at start and once a day.
async function runPurge() {
  try {
    const { removed } = await purgeExpired();
    if (removed) console.log(`คลังดิบ: ลบงานเก่า ${removed} งาน`);
  } catch (err) {
    console.error(`คลังดิบ: ลบงานเก่าไม่สำเร็จ — ${err.message}`);
  }
}
runPurge();
setInterval(runPurge, 24 * 60 * 60 * 1000).unref();
startAutoBackupScheduler();
