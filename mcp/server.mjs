#!/usr/bin/env node
// MCP server over stdio (for local runtimes: Claude Code, Codex, Cursor, ...).
import { createInterface } from 'node:readline';
import { handleRpc } from './core.mjs';

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
async function handleLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return;
  let msg;
  try {
    msg = JSON.parse(trimmed);
  } catch {
    send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } });
    return;
  }
  try {
    const response = await handleRpc(msg);
    if (response) send(response);
  } catch (err) {
    if (msg && msg.id !== undefined && msg.id !== null) {
      send({ jsonrpc: '2.0', id: msg.id, error: { code: -32603, message: err.message || 'internal error' } });
    }
  }
}

// Handle requests one at a time so replies keep the request order.
let queue = Promise.resolve();
rl.on('line', (line) => {
  queue = queue.then(() => handleLine(line));
});

rl.on('close', () => {
  queue.finally(() => process.exit(0));
});
process.stderr.write('lastraging MCP server started (stdio).\n');
