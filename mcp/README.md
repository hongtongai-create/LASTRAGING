# MCP server (lastraging)

มี 2 แบบ ใช้ tool ชุดเดียวกัน (โค้ดร่วมใน `mcp/core.mjs`):

| tool | ใช้ทำอะไร |
|------|-----------|
| `search_rules` | ค้นกฎจากคำถามหรือหัวข้องาน (`query`, `limit`) |
| `read_rule` | อ่านกฎเต็มหนึ่งไฟล์ (`file`) |
| `list_rules` | ดูรายการกฎทั้งหมดพร้อม id, title, priority, tags |
| `delegate_task` | ส่งงานย่อยให้ worker (โมเดลที่ตั้งไว้ในหน้าเว็บ) ทำหนึ่งครั้ง แล้วคืนคำตอบ (`task`, `context`, `system`, `max_tokens`) |
| `save_job` | บันทึกงาน 1 งานลงคลังดิบ (งาน, เหตุการณ์, diff) — ลบข้อมูลลับก่อนบันทึกเสมอ |

## คลังดิบ (`save_job`)
เรียกตอนจบงานเมื่อเจ้าของต้องการให้เก็บข้อมูลไว้คัดกรองเป็นบทเรียนทีหลัง.
- ส่ง `task` (จำเป็น), `events` (รายการ `{type, text, output?, path?}` โดย `type` เป็น `think`, `command`, `edit`, `error`, `note`, `result`), `diff`, `runtime`, `model`, `language`, `rules_used`, `tags`, `status`
- เก็บที่ที่เลือกไว้ในหน้าเว็บ (ในเครื่อง `config/raw/` หรือ Google Drive) เก็บ 30 วัน
- คีย์ รหัสผ่าน และ token ถูกแทนด้วย `[ลบแล้ว:ข้อมูลลับ]` ก่อนเขียนลงที่เก็บ
- ดู/ลบได้ที่หน้าเว็บ ปุ่ม **คลังดิบ**

## worker (`delegate_task`)
worker ใช้โมเดลที่ตั้งไว้ในหน้าเว็บ LASTRAGING (`node web/server.mjs` → ปุ่ม "ตั้งค่าโมเดล" → ทดสอบ → บันทึก).
ค่าตั้งเก็บที่ `config/model.json` ฝั่งเซิร์ฟเวอร์ (ไม่อยู่ใน git) และใช้ร่วมกันทั้ง MCP stdio และ HTTP บนเครื่องเดียวกัน.

- ถ้ายังไม่ตั้งค่า หรือ key ผิด tool จะคืน error เป็นข้อความที่บอก agent ให้ชัดเจน.
- worker เห็นแค่ `task`, `context`, `system` ที่ส่งไป ไม่เห็นบทสนทนาของ agent หลัก จึงต้องใส่ข้อมูลที่จำเป็นให้ครบ.
- ทุกครั้งที่เรียกใช้จะเสียค่า token ของบัญชีเจ้าของ ควรใช้กับงานที่แยกทำได้จริง.
- worker คืนข้อความเท่านั้น ไม่ได้แก้ไฟล์หรือรันคำสั่งเอง; agent หลักต้องตรวจคำตอบก่อนนำไปใช้.

## 1) stdio — สำหรับรันไทม์ในเครื่อง

`node mcp/server.mjs` (ไม่ต้องใช้ dependency, Node.js 18+).
ถ้าไคลเอนต์เปิดจากโฟลเดอร์อื่น ให้ใช้ path เต็มของ `mcp/server.mjs`.

### Claude Code
มี `.mcp.json` ที่ root โปรเจกต์แล้ว (project scope). เปิดโปรเจกต์แล้วรัน `/mcp` เพื่อตรวจ.
หรือเพิ่มด้วย command:
`claude mcp add lastraging -- node mcp/server.mjs`

### Cursor
มี `.cursor/mcp.json` แล้ว (project scope). ตรวจใน Settings → MCP.

### Codex
เพิ่มใน `~/.codex/config.toml` หรือ `.codex/config.toml` ของโปรเจกต์:
```toml
[mcp_servers.lastraging]
command = "node"
args = ["mcp/server.mjs"]
```

### Antigravity
มี `.agents/mcp_config.json` แล้ว (workspace scope). รายการจะขึ้นใน MCP Servers.
ถ้าใช้ทุกโปรเจกต์ ให้ย้ายไปที่ `~/.gemini/config/mcp_config.json`.

### OpenCode
มี `opencode.json` แล้ว. ตรวจด้วย `opencode mcp list` (ถ้ามีคำสั่งนี้).

### Freebuff, CraftCode, LastCoDE
หากรับ MCP แบบ stdio ให้ใช้ command `node` และ args `mcp/server.mjs`.
หากไม่รับ ให้ใช้ `adapters/universal-prompt.md` และ `node scripts/search.mjs` แทน.

ทดสอบ stdio ด้วยมือ:
```
printf '%s\n' \
'{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"t","version":"1"}}}' \
'{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"search_rules","arguments":{"query":"的回答"}}}' \
| node mcp/server.mjs
```

## 2) Streamable HTTP — สำหรับ ChatGPT และไคลเอนต์ระยะไกล

endpoint เดียว: `POST /mcp` (JSON-RPC 2.0). เป็นแบบ stateless ไม่มี SSE stream และไม่มี session.
`GET /mcp` และ `DELETE /mcp` จะได้ 405. มี `GET /health` สำหรับตรวจว่าเซิร์ฟเวอร์ทำงาน.

### รันในเครื่อง
```
node mcp/http.mjs
```
ค่าเริ่มต้น: port `3333`, host `0.0.0.0`, path `/mcp`, ไม่มีรหัสผ่าน.

ตัวแปรสภาพแวดล้อม (ไม่บังคับ):
| ตัวแปร | ค่าเริ่มต้น | หมายเหตุ |
|--------|-----------|----------|
| `MCP_HTTP_PORT` หรือ `PORT` | `3333` | พอร์ตที่ฟัง |
| `HOST` | `0.0.0.0` | ที่อยู่ที่ฟัง |
| `MCP_PATH` | `/mcp` | path ของ endpoint |
| `MCP_TOKEN` | (ว่าง) | ถ้าตั้งไว้ ต้องส่ง `Authorization: Bearer <token>` ทุกครั้ง |

ตัวอย่างเปิดพร้อมรหัสผ่าน:
```
MCP_TOKEN=รหัสลับยาวๆ node mcp/http.mjs
```

### เปิดให้ ChatGPT เข้าถึง (ต้องเป็น HTTPS สาธารณะ)
ChatGPT เชื่อมต่อจากอินเทอร์เน็ต จึงต้องมี URL สาธารณะที่ชี้มาที่เครื่อง/เซิร์ฟเวอร์ที่รันอยู่. เลือกวิธีใดวิธีหนึ่ง:
- วางหลัง reverse proxy ที่มี HTTPS (nginx, Caddy, Cloudflare Tunnel) แล้วชี้ path `/mcp` มาที่ port 3333.
- อุโมงค์ชั่วคราวด้วย cloudflared:
  ```
  cloudflared tunnel --url http://localhost:3333
  ```
  จะได้ URL เช่น `https://xxxx.trycloudflare.com` → ใช้ `https://xxxx.trycloudflare.com/mcp`.

ถ้าเปิดสาธารณะ ควรตั้ง `MCP_TOKEN` เสมอ.

### ตั้งค่าใน ChatGPT
1. เปิด Settings → Connectors → Advanced settings → เปิด Developer mode.
2. กด Create / Add custom connector.
3. Name: `LASTRAGING`; URL: `https://<host สาธารณะ>/mcp` (ต้องลงท้าย `/mcp`).
4. Authentication: ถ้าตั้ง `MCP_TOKEN` ให้เลือกแบบ API key / Bearer แล้วใส่ค่า token. ถ้าไม่ตั้ง เลือก No authentication.
5. กด Connect. ChatGPT จะเรียก `initialize`, `tools/list`, แล้วจึงเรียก `search_rules` / `read_rule` / `list_rules` ได้.

หมายเหตุ: ChatGPT เรียก tool ตามคำสั่งของผู้ใช้ ไม่ได้อ่าน `AGENTS.md` ให้เขียนใน instructions ของ connector ได้ เช่น:
"ก่อนตอบคำถามเกี่ยวกับงานในโปรเจกต์ ให้เรียก search_rules ก่อน แล้วอ่านกฎเต็มด้วย read_rule. ถ้าหาไม่พบ ให้บอกผู้ใช้."

### ทดสอบ HTTP ด้วยมือ
```
curl -s http://localhost:3333/mcp \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'
```
```
curl -s http://localhost:3333/mcp \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"search_rules","arguments":{"query":"的回答"}}}'
```
