// Remove secrets from text before anything is written to the raw job store.
// This runs at write time, so secrets never reach the disk.

export const MASK = '[ลบแล้ว:ข้อมูลลับ]';

const PEM_RE = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g;

// Well-known key formats (OpenAI, GitHub, Google, Slack, AWS, JWT, ...).
const TOKEN_PATTERNS = [
  /\bsk-proj-[A-Za-z0-9_-]{16,}\b/g,
  /\bsk-ant-[A-Za-z0-9_-]{16,}\b/g,
  /\bsk-[A-Za-z0-9_-]{16,}\b/g,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
  /\bAIza[0-9A-Za-z_-]{30,}\b/g,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bglpat-[A-Za-z0-9_-]{16,}\b/g,
  /\bnpm_[A-Za-z0-9]{30,}\b/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
];

const URL_CRED_RE = /(\b[a-z][a-z0-9+.-]*:\/\/)([^\s/@:]+):([^\s/@]+)@/gi;
const QUERY_RE = /([?&](?:key|api_key|apikey|token|access_token|auth|signature|sig)=)([^&\s"'`]+)/gi;
const AUTH_RE = /\b(Authorization\s*[:=]\s*)(?:(Bearer|Basic|Token)\s+)?([^\s"',;]+)/gi;
const BEARER_RE = /\b(Bearer\s+)([A-Za-z0-9._~+/=-]{8,})/gi;
const KEYVAL_RE =
  /\b([A-Za-z0-9_.-]*(?:api[_-]?key|apikey|access[_-]?key|private[_-]?key|client[_-]?secret|secret|token(?!s)|password|passwd|credential)[A-Za-z0-9_.-]*)(\s*["']?\s*[:=]\s*)(["']?)([^\s"'`,;]{3,})\3/gi;

export function redactSecrets(input) {
  let text = String(input ?? '');
  text = text.replace(PEM_RE, MASK);
  for (const re of TOKEN_PATTERNS) text = text.replace(re, MASK);
  text = text.replace(URL_CRED_RE, `$1$2:${MASK}@`);
  text = text.replace(QUERY_RE, `$1${MASK}`);
  text = text.replace(AUTH_RE, (m, prefix, scheme) => `${prefix}${scheme ? `${scheme} ` : ''}${MASK}`);
  text = text.replace(BEARER_RE, `$1${MASK}`);
  text = text.replace(KEYVAL_RE, `$1$2$3${MASK}$3`);
  return text;
}
