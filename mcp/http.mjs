#!/usr/bin/env node
// MCP server over Streamable HTTP (single endpoint /mcp) for remote clients such as ChatGPT.
import { createServer } from 'node:http';
import { handleRpc, SERVER_INFO } from './core.mjs';

const port = Number(process.env.MCP_HTTP_PORT || process.env.PORT) || 3333;
const host = process.env.HOST || '0.0.0.0';
const endpoint = process.env.MCP_PATH || '/mcp';
const token = process.env.MCP_TOKEN || '';
const MAX_BODY = 4 * 1024 * 1024;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, Mcp-Session-Id, MCP-Protocol-Version',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, MCP-Protocol-Version',
};

function json(res, status, data, extra = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...CORS, ...extra });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolveBody, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolveBody(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function authorized(req) {
  if (!token) return true;
  const header = req.headers.authorization || '';
  return header === `Bearer ${token}`;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    res.end();
    return;
  }

  if (url.pathname === '/health' && req.method === 'GET') {
    return json(res, 200, { ok: true, server: SERVER_INFO, endpoint });
  }

  if (url.pathname !== endpoint) {
    return json(res, 404, { error: 'not found' });
  }

  if (!authorized(req)) {
    return json(res, 401, { error: 'unauthorized' }, { 'WWW-Authenticate': 'Bearer realm="lastraging"' });
  }

  // This server is stateless: no server-initiated SSE stream and no sessions.
  if (req.method === 'GET' || req.method === 'DELETE') {
    return json(res, 405, { error: 'method not allowed; use POST' }, { Allow: 'POST, OPTIONS' });
  }

  if (req.method !== 'POST') {
    return json(res, 405, { error: 'method not allowed' }, { Allow: 'POST, OPTIONS' });
  }

  let raw;
  try {
    raw = await readBody(req);
  } catch (err) {
    return json(res, 413, { jsonrpc: '2.0', id: null, error: { code: -32600, message: err.message } });
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } });
  }

  const messages = Array.isArray(payload) ? payload : [payload];
  if (messages.length === 0) {
    return json(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'invalid request' } });
  }

  const responses = [];
  for (const msg of messages) {
    try {
      const response = await handleRpc(msg);
      if (response) responses.push(response);
    } catch (err) {
      if (msg && msg.id !== undefined && msg.id !== null) {
        responses.push({ jsonrpc: '2.0', id: msg.id, error: { code: -32603, message: err.message || 'internal error' } });
      }
    }
  }

  // Notifications only: accept with 202 and an empty body.
  if (responses.length === 0) {
    res.writeHead(202, { ...CORS, 'MCP-Protocol-Version': '2025-06-18' });
    res.end();
    return;
  }

  const body = Array.isArray(payload) ? responses : responses[0];
  return json(res, 200, body, { 'MCP-Protocol-Version': '2025-06-18' });
});

server.listen(port, host, () => {
  console.log(`lastraging MCP (Streamable HTTP) listening on http://localhost:${port}${endpoint}`);
  console.log(`  health: http://localhost:${port}/health`);
  console.log(`  auth: ${token ? 'Bearer token required (MCP_TOKEN)' : 'none'}`);
});
