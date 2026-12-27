// 6-digit PIN ("safe code") for the LASTRAGING web UI.
// Only a salted scrypt hash is stored, in config/pin.json (mode 0600, not in git).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { root } from './rules.mjs';

const pinPath = process.env.LASTRAGING_PIN_CONFIG
  ? resolve(process.env.LASTRAGING_PIN_CONFIG)
  : join(root, 'config', 'pin.json');

const PIN_RE = /^\d{6}$/;
const MAX_FAILS = 5;
const LOCK_MS = 30000;

let fails = 0;
let lockedUntil = 0;

// Unlocked browsers get a session cookie. Sessions live in memory, so a server
// restart asks for the PIN again.
export const SESSION_COOKIE = 'lr_session';
export const SESSION_MAX_AGE = 7 * 24 * 60 * 60; // seconds
const SESSION_MS = SESSION_MAX_AGE * 1000;
const sessions = new Map();

export function createSession() {
  const token = randomBytes(32).toString('hex');
  sessions.set(token, Date.now() + SESSION_MS);
  return token;
}

export function hasSession(token) {
  if (!token) return false;
  const expires = sessions.get(token);
  if (!expires) return false;
  if (Date.now() > expires) {
    sessions.delete(token);
    return false;
  }
  return true;
}

function fail(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function hashPin(pin, salt) {
  return scryptSync(String(pin), salt, 32).toString('hex');
}

function readPin() {
  if (!existsSync(pinPath)) return null;
  try {
    const data = JSON.parse(readFileSync(pinPath, 'utf8'));
    if (!data.salt || !data.hash) return null;
    return data;
  } catch {
    return null;
  }
}

export function isPinSet() {
  return readPin() !== null;
}

export function setupPin(pin) {
  if (isPinSet()) throw fail('ตั้งรหัสไว้แล้ว', 409);
  if (!PIN_RE.test(String(pin || ''))) throw fail('รหัสต้องเป็นตัวเลข 6 หลัก', 400);
  const salt = randomBytes(16).toString('hex');
  mkdirSync(dirname(pinPath), { recursive: true });
  writeFileSync(
    pinPath,
    JSON.stringify({ salt, hash: hashPin(pin, salt), createdAt: new Date().toISOString() }, null, 2),
    { mode: 0o600 },
  );
  sessions.clear(); // a new PIN ends every earlier unlocked session
  return { isSet: true };
}

export function verifyPin(pin) {
  const now = Date.now();
  if (now < lockedUntil) {
    throw fail(`ลองผิดหลายครั้ง รออีก ${Math.ceil((lockedUntil - now) / 1000)} วินาที`, 429);
  }
  const data = readPin();
  if (!data) throw fail('ยังไม่ได้ตั้งรหัส', 409);
  const given = Buffer.from(hashPin(pin, data.salt), 'hex');
  const stored = Buffer.from(data.hash, 'hex');
  const ok = given.length === stored.length && timingSafeEqual(given, stored);
  if (!ok) {
    fails += 1;
    if (fails >= MAX_FAILS) {
      fails = 0;
      lockedUntil = now + LOCK_MS;
      throw fail('ลองผิดหลายครั้ง รอ 30 วินาที', 429);
    }
    throw fail('รหัสไม่ถูกต้อง', 401);
  }
  fails = 0;
  return { ok: true };
}
