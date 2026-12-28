// Shared MCP logic used by both transports (stdio and Streamable HTTP).
import { searchRules, listRules, readRule } from '../lib/rules.mjs';
import { delegateTask } from '../lib/model-settings.mjs';
import { saveJob } from '../lib/raw.mjs';

export const PROTOCOL_VERSION = '2025-06-18';
export const SERVER_INFO = { name: 'lastraging', version: '0.3.0' };

export const tools = [
  {
    name: 'search_rules',
    description:
      'Search the shared LASTRAGING rules and return the most relevant rules with short snippets. Use this before starting a task.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'The task, topic or question to find rules for.' },
        limit: { type: 'integer', minimum: 1, maximum: 20, description: 'Maximum number of rules to return (default 5).' },
      },
      required: ['query'],
    },
  },
  {
    name: 'read_rule',
    description: 'Read one full rule file from the LASTRAGING rules folder.',
    inputSchema: {
      type: 'object',
      properties: {
        file: { type: 'string', description: 'Rule file name, for example naming.md or rules/naming.md.' },
      },
      required: ['file'],
    },
  },
  {
    name: 'list_rules',
    description: 'List all LASTRAGING rules with their id, title, priority and tags.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'delegate_task',
    description:
      'Delegate a self-contained subtask to the worker model configured in the LASTRAGING web UI ("ตั้งค่าโมเดล"). The worker runs one model call and returns its answer. Use it when a subtask can run separately (research, drafting, summarizing, checking) and you can give all needed context. It costs model tokens on the owner account. Returns text only; check the answer before you rely on it.',
    inputSchema: {
      type: 'object',
      properties: {
        task: { type: 'string', description: 'Clear instruction for the worker: what to do and what to return.' },
        context: { type: 'string', description: 'All facts, paths, text or constraints the worker needs. The worker cannot see this conversation.' },
        system: { type: 'string', description: 'Optional extra role or rule for the worker.' },
        max_tokens: { type: 'integer', minimum: 64, maximum: 16000, description: 'Maximum reply length in tokens (default 2000).' },
      },
      required: ['task'],
    },
  },
  {
    name: 'save_job',
    description:
      'Save one raw work record (one job) to the LASTRAGING raw store ("คลังดิบ"). Use it at the end of a task when the owner wants a record of what was done: the task, the steps, commands and output tails, files changed, errors, the model reasoning if it was provided, and the final diff. Secrets (keys, tokens, passwords) are removed before saving. Keep each event short. Returns the job id.',
    inputSchema: {
      type: 'object',
      properties: {
        task: { type: 'string', description: 'The task or instruction the job started from.' },
        runtime: { type: 'string', description: 'Agent app that did the job, for example Claude Code or Freebuff.' },
        model: { type: 'string', description: 'Model name used for the job.' },
        project: { type: 'string', description: 'Project folder or repository name.' },
        language: { type: 'string', description: 'Programming languages used, for example "JavaScript, CSS".' },
        status: { type: 'string', enum: ['done', 'failed', 'partial', 'open'], description: 'How the job ended (default done).' },
        rules_used: { type: 'array', items: { type: 'string' }, description: 'Rule ids or files that were used.' },
        tags: { type: 'array', items: { type: 'string' }, description: 'Short tags for later filtering.' },
        diff: { type: 'string', description: 'The final code diff (optional, kept up to 500 KB).' },
        events: {
          type: 'array',
          description: 'Ordered steps of the job.',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['think', 'command', 'edit', 'error', 'note', 'result'] },
              text: { type: 'string', description: 'What happened: the command, the idea, the error message.' },
              output: { type: 'string', description: 'Optional command output; only the last 2 KB are kept.' },
              path: { type: 'string', description: 'For type edit: the file path.' },
              at: { type: 'string', description: 'Optional time, ISO format.' },
            },
            required: ['type', 'text'],
          },
        },
      },
      required: ['task'],
    },
  },
];

function textResult(text, isError = false) {
  const result = { content: [{ type: 'text', text }] };
  if (isError) result.isError = true;
  return result;
}

export async function callTool(name, args = {}) {
  if (name === 'search_rules') {
    const query = String(args.query || '').trim();
    if (!query) return textResult('query is required', true);
    const limit = Math.min(Math.max(Number(args.limit) || 5, 1), 20);
    const hits = searchRules(query, limit);
    if (hits.length === 0) {
      return textResult('ไม่พบกฎที่เกี่ยวข้อง. ให้ถามเจ้าของก่อน. (No matching rules. Ask the owner before deciding.)');
    }
    const text = hits
      .map((hit) => {
        const lines = hit.snippets.map((s) => `  L${s.n}: ${s.line}`).join('\n');
        return `${hit.file} (score ${hit.score})\n${lines}`;
      })
      .join('\n\n');
    return textResult(`${text}\n\nอ่านกฎเต็มได้ด้วย read_rule.`);
  }

  if (name === 'read_rule') {
    try {
      return textResult(readRule(args.file));
    } catch (err) {
      return textResult(err.message, true);
    }
  }

  if (name === 'list_rules') {
    const rules = listRules();
    if (rules.length === 0) {
      return textResult('ยังไม่มีกฎใน rules/. (No rules yet.)');
    }
    const text = rules
      .map((r) => `${r.file} — ${r.title}${r.priority ? ` (priority ${r.priority})` : ''}${r.tags.length ? ` [${r.tags.join(', ')}]` : ''}`)
      .join('\n');
    return textResult(text);
  }

  if (name === 'delegate_task') {
    try {
      const r = await delegateTask({
        task: args.task,
        context: args.context,
        system: args.system,
        maxTokens: args.max_tokens,
      });
      return textResult(`worker: ${r.provider} / ${r.model} (${r.ms} ms)\n\n${r.reply}`);
    } catch (err) {
      return textResult(`worker error: ${err.message}`, true);
    }
  }

  if (name === 'save_job') {
    try {
      const rr = await saveJob({
        task: args.task,
        runtime: args.runtime,
        model: args.model,
        project: args.project,
        language: args.language,
        status: args.status,
        rulesUsed: args.rules_used,
        tags: args.tags,
        diff: args.diff,
        events: args.events,
      });
      const where = rr.storage === 'gdrive' ? 'Google Drive' : 'ในเครื่อง';
      return textResult(`บันทึกงานแล้ว: ${rr.id} (${where}, ${rr.eventCount} เหตุการณ์)`);
    } catch (err) {
      return textResult(`save_job error: ${err.message}`, true);
    }
  }

  return textResult(`unknown tool: ${name}`, true);
}

// Returns a JSON-RPC response object, or null for notifications (no reply).
export async function handleRpc(msg) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'invalid request' } };
  }
  const { id, method, params } = msg;

  // Notifications have no id and need no reply.
  if (id === undefined || id === null) return null;

  if (method === 'initialize') {
    const requested = params && params.protocolVersion;
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: requested || PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      },
    };
  }

  if (method === 'ping') return { jsonrpc: '2.0', id, result: {} };

  if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools } };

  if (method === 'tools/call') {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    if (!tools.some((t) => t.name === name)) {
      return { jsonrpc: '2.0', id, error: { code: -32602, message: `unknown tool: ${name}` } };
    }
    return { jsonrpc: '2.0', id, result: await callTool(name, args) };
  }

  return { jsonrpc: '2.0', id, error: { code: -32601, message: `method not found: ${method}` } };
}
