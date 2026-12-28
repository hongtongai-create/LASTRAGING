// Where the raw job store lives: on this machine (local) or in Google Drive.
// Settings are kept in config/storage.json (mode 0600, not in git).
// The service account private key is stored on the server and never sent back to the browser.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { root } from './rules.mjs';
import { cleanServiceAccount, cleanFolderId, testConnection } from './gdrive.mjs';

const settingsPath = process.env.LASTRAGING_STORAGE_CONFIG
  ? resolve(process.env.LASTRAGING_STORAGE_CONFIG)
  : join(root, 'config', 'storage.json');

export const LOCATIONS = ['local', 'gdrive'];

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export function loadStorage() {
  const empty = { location: 'local', gdrive: { folderId: '', serviceAccount: null } };
  if (!existsSync(settingsPath)) return empty;
  try {
    const data = JSON.parse(readFileSync(settingsPath, 'utf8'));
    const location = LOCATIONS.includes(data.location) ? data.location : 'local';
    let serviceAccount = null;
    try {
      serviceAccount = cleanServiceAccount(data.gdrive && data.gdrive.serviceAccount);
    } catch {
      serviceAccount = null;
    }
    return {
      location,
      gdrive: { folderId: String((data.gdrive && data.gdrive.folderId) || ''), serviceAccount },
    };
  } catch {
    return empty;
  }
}

export function publicStorage() {
  const s = loadStorage();
  return {
    location: s.location,
    locations: [
      { id: 'local', label: 'ในเครื่อง (local)' },
      { id: 'gdrive', label: 'Google Drive' },
    ],
    gdrive: {
      folderId: s.gdrive.folderId,
      clientEmail: s.gdrive.serviceAccount ? s.gdrive.serviceAccount.client_email : '',
      projectId: s.gdrive.serviceAccount ? s.gdrive.serviceAccount.project_id : '',
      hasKey: Boolean(s.gdrive.serviceAccount),
    },
  };
}

export function saveStorage({ location, folderId, serviceAccount } = {}) {
  const loc = LOCATIONS.includes(location) ? location : 'local';
  const old = loadStorage();
  const next = { location: loc, gdrive: { folderId: old.gdrive.folderId, serviceAccount: old.gdrive.serviceAccount } };

  if (loc === 'gdrive') {
    const cleanFolder = cleanFolderId(folderId);
    const cleanKey = cleanServiceAccount(serviceAccount); // null when left empty
    const sa = cleanKey || old.gdrive.serviceAccount;
    if (!cleanFolder) throw httpError('กรุณากรอก Google Drive Folder ID', 400);
    if (!sa) throw httpError('กรุณาใส่ Service account JSON', 400);
    next.gdrive = { folderId: cleanFolder, serviceAccount: sa };
  }

  mkdirSync(dirname(settingsPath), { recursive: true });
  writeFileSync(settingsPath, JSON.stringify(next, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
  return publicStorage();
}

export async function testStorage({ location, folderId, serviceAccount } = {}) {
  const loc = LOCATIONS.includes(location) ? location : 'local';
  if (loc === 'local') return { ok: true, location: 'local', detail: 'เก็บในเครื่องนี้' };
  const old = loadStorage();
  const sa = cleanServiceAccount(serviceAccount) || old.gdrive.serviceAccount;
  const id = cleanFolderId(folderId) || old.gdrive.folderId;
  const result = await testConnection(sa, id);
  return { ok: true, location: 'gdrive', detail: `เขียนและลบไฟล์ทดสอบในโฟลเดอร์ “${result.folderName}” ได้` };
}
