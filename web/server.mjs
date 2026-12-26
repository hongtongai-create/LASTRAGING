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
} from '../lib/rules.mjs';
import { importRules } from '../lib/import.mjs';
import { publicSettings, saveSettings, listModels, testModel } from '../lib/model-settings.mjs';
import { isPinSet, setupPin, verifyPin } from '../lib/pin.mjs';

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

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolveBody, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) {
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
    if (method === 'POST' && parts.length === 4 && parts[3] === 'test') {
      const body = await readBody(req);
      const result = await testModel(body);
      return sendJson(res, 200, result);
    }
  }

  if (parts[1] === 'pin') {
    if (method === 'GET' && parts.length === 2) {
      return sendJson(res, 200, { isSet: isPinSet() });
    }
    if (method === 'POST' && parts.length === 3 && parts[2] === 'setup') {
      const body = await readBody(req);
      return sendJson(res, 200, setupPin(body.pin));
    }
    if (method === 'POST' && parts.length === 3 && parts[2] === 'verify') {
      const body = await readBody(req);
      return sendJson(res, 200, verifyPin(body.pin));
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
