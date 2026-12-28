// Google Drive client (Drive API v3) using a service account and Node built-ins only (no dependencies).
// Auth: sign a JWT (RS256) with the service account private key, exchange it for an access token.
import { createSign, randomBytes } from 'node:crypto';

const API = (process.env.LASTRAGING_GDRIVE_API || 'https://www.googleapis.com').replace(/\/+$/, '');
const TOKEN_URL = process.env.LASTRAGING_GDRIVE_TOKEN_URL || 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/drive';
export const FOLDER_MIME = 'application/vnd.google-apps.folder';
const TIMEOUT_MS = 20000;

const tokenCache = new Map(); // client_email -> { token, exp }

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Accept the service account JSON as an object or a string. Return only the fields we need.
export function cleanServiceAccount(input) {
  let sa = input;
  if (sa == null || sa === '') return null;
  if (typeof sa === 'string') {
    const text = sa.trim();
    if (!text) return null;
    try {
      sa = JSON.parse(text);
    } catch {
      throw httpError('Service account JSON ไม่ถูกต้อง', 400);
    }
  }
  if (typeof sa !== 'object' || Array.isArray(sa)) throw httpError('Service account JSON ไม่ถูกต้อง', 400);
  const clientEmail = String(sa.client_email || '').trim();
  const privateKey = String(sa.private_key || '').replace(/\\n/g, '\n').trim();
  if (!clientEmail || !/^[^\s@]+@[^\s@]+$/.test(clientEmail)) {
    throw httpError('service account ต้องมี client_email', 400);
  }
  if (!privateKey.includes('BEGIN PRIVATE KEY')) {
    throw httpError('service account ต้องมี private_key', 400);
  }
  return { client_email: clientEmail, private_key: privateKey, project_id: String(sa.project_id || '') };
}

// Accept a raw folder id or a Drive folder URL.
export function cleanFolderId(input) {
  const text = String(input || '').trim();
  if (!text) return '';
  const fromUrl = text.match(/\/folders\/([A-Za-z0-9_-]+)/);
  const id = fromUrl ? fromUrl[1] : text;
  if (!/^[A-Za-z0-9_-]{10,}$/.test(id)) throw httpError('Folder ID ไม่ถูกต้อง', 400);
  return id;
}

function b64url(value) {
  return Buffer.from(value).toString('base64url');
}

async function getAccessToken(sa, { force = false } = {}) {
  const cached = tokenCache.get(sa.client_email);
  if (!force && cached && cached.exp > Date.now() + 60000) return cached.token;

  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(
    JSON.stringify({ iss: sa.client_email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 }),
  );
  let signature;
  try {
    const signer = createSign('RSA-SHA256');
    signer.update(`${header}.${claim}`);
    signer.end();
    signature = signer.sign(sa.private_key).toString('base64url');
  } catch {
    throw httpError('private_key ของ service account ใช้ไม่ได้', 400);
  }
  const assertion = `${header}.${claim}.${signature}`;

  let res;
  try {
    res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }).toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw httpError(`เชื่อมต่อ Google ไม่สำเร็จ: ${err.message}`, 502);
  }
  const raw = await res.text();
  let data = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    // keep raw text for the error message
  }
  if (!res.ok) {
    const detail = data.error_description || data.error || raw.slice(0, 200) || `HTTP ${res.status}`;
    throw httpError(`Google ปฏิเสธสิทธิ์ (${res.status}): ${detail}`, 502);
  }
  tokenCache.set(sa.client_email, {
    token: data.access_token,
    exp: Date.now() + (Number(data.expires_in) || 3600) * 1000,
  });
  return data.access_token;
}

// Low-level Drive call. Returns parsed JSON, or a Buffer when rawResponse is true.
async function driveFetch(sa, method, path, { query, jsonBody, rawBody, contentType, rawResponse = false, retry = true } = {}) {
  const token = await getAccessToken(sa);
  const url = new URL(`${API}${path}`);
  for (const [k, v] of Object.entries(query || {})) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }
  const headers = { Authorization: `Bearer ${token}` };
  let body;
  if (rawBody !== undefined) {
    headers['Content-Type'] = contentType || 'application/octet-stream';
    body = rawBody;
  } else if (jsonBody !== undefined) {
    headers['Content-Type'] = 'application/json; charset=utf-8';
    body = JSON.stringify(jsonBody);
  }

  let res;
  try {
    res = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    throw httpError(`เชื่อมต่อ Google Drive ไม่สำเร็จ: ${err.message}`, 502);
  }
  if (res.status === 401 && retry) {
    await res.arrayBuffer().catch(() => {});
    tokenCache.delete(sa.client_email);
    return driveFetch(sa, method, path, { query, jsonBody, rawBody, contentType, rawResponse, retry: false });
  }
  if (res.status === 204 || rawResponse) {
    const buf = Buffer.from(await res.arrayBuffer());
    if (!res.ok) throw httpError(driveError(res.status, buf.toString('utf8')), mapStatus(res.status));
    return buf;
  }
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // not JSON
  }
  if (!res.ok) {
    const detail = (data && data.error && (data.error.message || data.error)) || text.slice(0, 200) || `HTTP ${res.status}`;
    throw httpError(`Google Drive ตอบกลับ ${res.status}: ${detail}`, mapStatus(res.status));
  }
  return data;
}

function mapStatus(status) {
  if (status === 404) return 404;
  if (status === 403) return 403;
  return 502;
}

function driveError(status, text) {
  let detail = text.slice(0, 200);
  try {
    const data = JSON.parse(text);
    detail = data?.error?.message || detail;
  } catch {
    // keep text
  }
  return `Google Drive ตอบกลับ ${status}: ${detail}`;
}

export async function listFiles(sa, parentId, { foldersOnly = false } = {}) {
  const q = [`'${parentId}' in parents`, 'trashed = false'];
  if (foldersOnly) q.push(`mimeType = '${FOLDER_MIME}'`);
  const out = [];
  let pageToken;
  do {
    const data = await driveFetch(sa, 'GET', '/drive/v3/files', {
      query: {
        q: q.join(' and '),
        fields: 'nextPageToken, files(id,name,mimeType,description,appProperties,createdTime,modifiedTime,size)',
        pageSize: '1000',
        orderBy: 'createdTime desc',
        pageToken,
      },
    });
    out.push(...((data && data.files) || []));
    pageToken = data && data.nextPageToken;
  } while (pageToken);
  return out;
}

export async function findFolderByName(sa, parentId, name) {
  const escaped = String(name).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const data = await driveFetch(sa, 'GET', '/drive/v3/files', {
    query: {
      q: `name = '${escaped}' and '${parentId}' in parents and mimeType = '${FOLDER_MIME}' and trashed = false`,
      fields: 'files(id,name,description,appProperties,createdTime,modifiedTime)',
      pageSize: '10',
    },
  });
  return ((data && data.files) || [])[0] || null;
}

export async function createFolder(sa, { name, parentId, description, appProperties }) {
  const meta = { name, mimeType: FOLDER_MIME, parents: [parentId] };
  if (description !== undefined) meta.description = description;
  if (appProperties) meta.appProperties = appProperties;
  return driveFetch(sa, 'POST', '/drive/v3/files', { query: { fields: 'id,name' }, jsonBody: meta });
}

// Upload a small text file with a multipart/related body.
export async function uploadFile(sa, { name, parentId, content, mimeType = 'text/plain; charset=utf-8' }) {
  const boundary = `lr${randomBytes(8).toString('hex')}`;
  const meta = { name, parents: [parentId] };
  const body = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
        `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
    ),
    Buffer.isBuffer(content) ? content : Buffer.from(String(content ?? ''), 'utf8'),
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  return driveFetch(sa, 'POST', '/upload/drive/v3/files', {
    query: { uploadType: 'multipart', fields: 'id,name' },
    rawBody: body,
    contentType: `multipart/related; boundary=${boundary}`,
  });
}

export async function downloadFile(sa, fileId) {
  return driveFetch(sa, 'GET', `/drive/v3/files/${encodeURIComponent(fileId)}`, {
    query: { alt: 'media' },
    rawResponse: true,
  });
}

export async function deleteFile(sa, fileId) {
  await driveFetch(sa, 'DELETE', `/drive/v3/files/${encodeURIComponent(fileId)}`);
}

// Check that the service account can read the folder and write inside it.
export async function testConnection(saInput, folderIdInput) {
  const sa = cleanServiceAccount(saInput);
  if (!sa) throw httpError('ต้องใส่ Service account JSON ก่อนทดสอบ', 400);
  const folderId = cleanFolderId(folderIdInput);
  if (!folderId) throw httpError('ต้องใส่ Folder ID ก่อนทดสอบ', 400);
  const folder = await driveFetch(sa, 'GET', `/drive/v3/files/${encodeURIComponent(folderId)}`, {
    query: { fields: 'id,name,mimeType,trashed' },
  });
  if (folder.mimeType !== FOLDER_MIME) throw httpError('Folder ID นี้ไม่ใช่โฟลเดอร์', 400);
  if (folder.trashed) throw httpError('โฟลเดอร์อยู่ในถังขยะ', 400);
  const probe = await uploadFile(sa, {
    name: `lastraging-test-${Date.now()}.txt`,
    parentId: folderId,
    content: 'lastraging write test\n',
  });
  await deleteFile(sa, probe.id);
  return { ok: true, folderName: folder.name || folderId, clientEmail: sa.client_email };
}
