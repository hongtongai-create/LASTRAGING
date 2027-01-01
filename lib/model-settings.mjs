// Model provider settings for the LASTRAGING web UI.
// The API key is stored on the server in config/model.json and is never sent back to the browser.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { root } from './rules.mjs';

const settingsPath = process.env.LASTRAGING_MODEL_CONFIG
  ? resolve(process.env.LASTRAGING_MODEL_CONFIG)
  : join(root, 'config', 'model.json');
const TIMEOUT_MS = 20000;

export const providers = [
  {
    id: 'openai',
    label: 'OpenAI',
    description: 'เทมเพลต OpenAI (GPT)',
    defaultUrl: 'https://api.openai.com/v1',
    needsKey: true,
    keyUrl: 'https://platform.openai.com/api-keys',
    keyLabel: 'ไปขอ API key ที่ OpenAI',
  },
  {
    id: 'anthropic',
    label: 'Anthropic (Claude)',
    description: 'เทมเพลต Claude',
    defaultUrl: 'https://api.anthropic.com/v1',
    needsKey: true,
    keyUrl: 'https://console.anthropic.com/settings/keys',
    keyLabel: 'ไปขอ API key ที่ Anthropic',
  },
  {
    id: 'google',
    label: 'Google Gemini',
    description: 'เทมเพลต Gemini (Google AI Studio)',
    defaultUrl: 'https://generativelanguage.googleapis.com/v1beta',
    needsKey: true,
    keyUrl: 'https://aistudio.google.com/app/apikey',
    keyLabel: 'ไปขอ API key ที่ Google AI Studio',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    description: 'เทมเพลต OpenRouter (หลายโมเดล)',
    defaultUrl: 'https://openrouter.ai/api/v1',
    needsKey: false,
    keyUrl: 'https://openrouter.ai/keys',
    keyLabel: 'ไปขอ API key ที่ OpenRouter',
    keyNote: 'คีย์ไม่บังคับสำหรับดูรายการโมเดล แต่ต้องใส่เพื่อเรียกโมเดลจริง',
  },
  {
    id: 'ollama',
    label: 'Ollama (ในเครื่อง)',
    description: 'รันโมเดลในเครื่อง ไม่ต้องใช้คีย์',
    defaultUrl: 'http://localhost:11434/v1',
    needsKey: false,
    keyUrl: 'https://ollama.com/download',
    keyLabel: 'ดาวน์โหลด Ollama',
    keyNote: 'ไม่ต้องใช้ API key — เปิด Ollama ไว้ในเครื่องก่อนใช้งาน',
  },
  {
    id: 'custom',
    label: 'กำหนดเอง (OpenAI-compatible)',
    description: 'เซิร์ฟเวอร์อื่นที่เข้ากันได้กับ OpenAI',
    defaultUrl: '',
    needsKey: false,
    keyNote: 'กรอก URL ของเซิร์ฟเวอร์ที่เข้ากันได้กับ OpenAI — ใส่ API key ถ้าเซิร์ฟเวอร์ต้องใช้',
  },
];

function getProvider(id) {
  const p = providers.find((x) => x.id === id);
  if (!p) throw new Error(`unknown provider: ${id}`);
  return p;
}

function trimBase(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

function checkBaseUrl(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    throw new Error('URL ไม่ถูกต้อง ต้องขึ้นต้นด้วย http:// หรือ https://');
  }
  if (!['http:', 'https:'].includes(u.protocol)) {
    throw new Error('URL ต้องขึ้นต้นด้วย http:// หรือ https://');
  }
  return trimBase(url);
}

export function loadSettings() {
  if (!existsSync(settingsPath)) return { provider: '', baseUrl: '', model: '', apiKey: '' };
  try {
    const data = JSON.parse(readFileSync(settingsPath, 'utf8'));
    return {
      provider: String(data.provider || ''),
      baseUrl: String(data.baseUrl || ''),
      model: String(data.model || ''),
      apiKey: String(data.apiKey || ''),
    };
  } catch {
    return { provider: '', baseUrl: '', model: '', apiKey: '' };
  }
}

function maskKey(key) {
  if (!key) return '';
  if (key.length <= 8) return '••••••••';
  return `${key.slice(0, 3)}…${key.slice(-4)}`;
}

export function publicSettings() {
  const s = loadSettings();
  return {
    provider: s.provider,
    baseUrl: s.baseUrl,
    model: s.model,
    hasKey: Boolean(s.apiKey),
    keyHint: maskKey(s.apiKey),
    providers,
  };
}

export function saveSettings({ provider, baseUrl, apiKey, model } = {}) {
  const p = getProvider(provider);
  const rawBase = trimBase(baseUrl) || p.defaultUrl;
  if (!rawBase) throw new Error('กรุณากรอก URL ของ API');
  const cleanBase = checkBaseUrl(rawBase);
  const cleanModel = String(model || '').trim();
  if (!cleanModel) throw new Error('กรุณาเลือกโมเดล');

  const old = loadSettings();
  const nextKey = String(apiKey || '').trim();
  // Keep the stored key when the user leaves the field empty and the URL did not change.
  const keepOld = !nextKey && old.apiKey && trimBase(old.baseUrl) === cleanBase;
  const finalKey = keepOld ? old.apiKey : nextKey;
  if (p.needsKey && !finalKey) throw new Error('กรุณากรอก API key');

  const data = { provider: p.id, baseUrl: cleanBase, model: cleanModel, apiKey: finalKey };
  mkdirSync(dirname(settingsPath), { recursive: true });
  writeFileSync(settingsPath, JSON.stringify(data, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
  return publicSettings();
}

// Resolve request fields. Empty apiKey falls back to the saved key for the same provider and URL.
function resolveRequest({ provider, baseUrl, apiKey }) {
  const p = getProvider(provider);
  const cleanBase = checkBaseUrl(trimBase(baseUrl) || p.defaultUrl);
  if (!cleanBase) throw new Error('กรุณากรอก URL ของ API');
  let key = String(apiKey || '').trim();
  if (!key) {
    const saved = loadSettings();
    if (saved.apiKey && saved.provider === p.id && trimBase(saved.baseUrl) === cleanBase) key = saved.apiKey;
  }
  if (p.needsKey && !key) throw new Error('กรุณากรอก API key');
  return { provider: p.id, baseUrl: cleanBase, apiKey: key };
}

async function requestJson(url, options = {}, timeoutMs = TIMEOUT_MS) {
  let res;
  try {
    res = await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
  } catch (err) {
    const msg = err.name === 'TimeoutError' ? `หมดเวลารอเซิร์ฟเวอร์ (${Math.round(timeoutMs / 1000)} วินาที)` : err.message;
    throw new Error(`เชื่อมต่อไม่สำเร็จ: ${msg}`);
  }
  const raw = await res.text();
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    // Not JSON; keep raw text for the error message.
  }
  if (!res.ok) {
    const detail =
      (data && (data.error?.message || data.message || (typeof data.error === 'string' ? data.error : ''))) ||
      raw.slice(0, 300) ||
      `HTTP ${res.status}`;
    throw new Error(`เซิร์ฟเวอร์ตอบกลับ ${res.status}: ${detail}`);
  }
  return data;
}

export async function listModels(input = {}) {
  const { provider, baseUrl, apiKey } = resolveRequest(input);

  if (provider === 'google') {
    const data = await requestJson(`${baseUrl}/models?key=${encodeURIComponent(apiKey)}&pageSize=1000`);
    const models = (data.models || [])
      .map((m) => String(m.name || '').replace(/^models\//, ''))
      .filter(Boolean);
    return [...new Set(models)].sort();
  }

  if (provider === 'anthropic') {
    const data = await requestJson(`${baseUrl}/models?limit=1000`, {
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    });
    const models = (data.data || []).map((m) => String(m.id || '')).filter(Boolean);
    return [...new Set(models)].sort();
  }

  // OpenAI-compatible (OpenAI, OpenRouter, Ollama, custom)
  const headers = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
  const data = await requestJson(`${baseUrl}/models`, { headers });
  const list = Array.isArray(data?.data) ? data.data : Array.isArray(data?.models) ? data.models : [];
  const models = list.map((m) => String(m.id || m.name || '')).filter(Boolean);
  return [...new Set(models)].sort();
}

function extractReply(provider, data) {
  if (provider === 'google') {
    const parts = data?.candidates?.[0]?.content?.parts || [];
    return parts.map((p) => p.text || '').join('').trim();
  }
  if (provider === 'anthropic') {
    const parts = data?.content || [];
    return parts.map((p) => p.text || '').join('').trim();
  }
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) return content.map((p) => p.text || '').join('').trim();
  return '';
}

// Send a chat request to the configured provider and return the reply text.
async function chatCompletion({ provider, baseUrl, apiKey, model, system = '', messages, maxTokens = 2000, timeoutMs = TIMEOUT_MS }) {
  const full = messages.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '') }));
  let data;

  if (provider === 'google') {
    const body = {
      contents: full.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: { maxOutputTokens: maxTokens },
    };
    if (system) body.systemInstruction = { parts: [{ text: system }] };
    data = await requestJson(
      `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
      timeoutMs,
    );
  } else if (provider === 'anthropic') {
    const body = { model, max_tokens: maxTokens, messages: full };
    if (system) body.system = system;
    data = await requestJson(
      `${baseUrl}/messages`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify(body),
      },
      timeoutMs,
    );
  } else {
    const headers = { 'Content-Type': 'application/json', ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) };
    const base = { model, messages: [{ role: 'system', content: system }, ...full].filter((m) => m.content) };
    const send = (extra) =>
      requestJson(`${baseUrl}/chat/completions`, { method: 'POST', headers, body: JSON.stringify({ ...base, ...extra }) }, timeoutMs);
    try {
      data = await send({ max_tokens: maxTokens });
    } catch (err) {
      // Newer OpenAI reasoning models take max_completion_tokens instead of max_tokens.
      if (/max_tokens|max_completion_tokens/i.test(err.message)) data = await send({ max_completion_tokens: maxTokens });
      else throw err;
    }
  }

  return extractReply(provider, data);
}

export async function testModel(input = {}) {
  const { provider, baseUrl, apiKey } = resolveRequest(input);
  const model = String(input.model || '').trim();
  if (!model) throw new Error('กรุณาเลือกโมเดลก่อนทดสอบ');

  const started = Date.now();
  const reply = await chatCompletion({
    provider,
    baseUrl,
    apiKey,
    model,
    messages: [{ role: 'user', content: 'Reply with the single word OK.' }],
    maxTokens: 16,
  });

  return { ok: true, provider, model, reply: reply.slice(0, 200), ms: Date.now() - started };
}

// Check that an API key works (by listing models) before it is saved.
// Some OpenAI-compatible servers have no /models endpoint; for those, fall back
// to a tiny chat call with the selected model when one was given.
export async function checkKey(input = {}) {
  const { provider, baseUrl, apiKey } = resolveRequest(input);
  const started = Date.now();
  const model = String(input.model || '').trim();
  let models;
  try {
    models = await listModels({ provider, baseUrl, apiKey });
  } catch (err) {
    const unsupported = /\b(404|405|501)\b/.test(err.message) || /not found/i.test(err.message);
    if (!model || !unsupported) throw err;
    const r = await testModel({ provider, baseUrl, apiKey, model });
    return {
      ok: true,
      provider,
      models: [model],
      count: 1,
      ms: Date.now() - started,
      via: 'chat',
      note: `เซิร์ฟเวอร์ไม่มีรายการโมเดล — ตรวจคีย์ด้วยการเรียก ${r.model} แทน`,
    };
  }
  return { ok: true, provider, models, count: models.length, ms: Date.now() - started };
}

function savedConfig() {
  const s = loadSettings();
  if (!s.provider || !s.baseUrl || !s.model) {
    throw new Error('ยังไม่ได้ตั้งค่าโมเดล — เปิดหน้าเว็บ LASTRAGING แล้วกด "ตั้งค่าโมเดล" ก่อน');
  }
  const p = getProvider(s.provider);
  if (p.needsKey && !s.apiKey) {
    throw new Error('ยังไม่ได้บันทึก API key — เปิดหน้าเว็บ LASTRAGING แล้วกด "ตั้งค่าโมเดล"');
  }
  return s;
}

// Worker: run one model call with the model settings saved in the web UI.
export async function delegateTask({ task, context = '', system = '', maxTokens } = {}) {
  const cleanTask = String(task || '').trim();
  if (!cleanTask) throw new Error('task is required');
  const s = savedConfig();
  const tokens = Math.min(Math.max(Number(maxTokens) || 2000, 64), 16000);
  const sys = [
    'You are a worker agent called by another agent. Do the task carefully and return a concise, complete answer.',
    String(system || '').trim(),
  ]
    .filter(Boolean)
    .join('\n\n');
  const parts = [cleanTask];
  if (String(context || '').trim()) parts.push(`Context:\n${String(context).trim()}`);

  const started = Date.now();
  const reply = await chatCompletion({
    ...s,
    system: sys,
    messages: [{ role: 'user', content: parts.join('\n\n') }],
    maxTokens: tokens,
    timeoutMs: 120000,
  });

  return { ok: true, provider: s.provider, model: s.model, reply, ms: Date.now() - started };
}
