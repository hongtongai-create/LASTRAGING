# LASTRAGING

กฎกลางสำหรับ agent ทุกตัว (Claude Code, Codex, Cursor, ChatGPT, Antigravity, OpenCode, Freebuff, CraftCode, LastCoDE) อ่านจากที่เดียว

- กฎทั้งหมดอยู่ใน `rules/*.md`
- `AGENTS.md` / `CLAUDE.md` เป็นจุดเริ่มต้นที่บอก agent ให้ค้นกฎก่อนทำงาน
- หน้าเว็บใช้เพิ่ม แก้ ลบ ค้นหา และนำเข้ากฎ พร้อมตั้งค่าโมเดลสำหรับ worker
- MCP server เปิด tool `search_rules`, `read_rule`, `list_rules`, `delegate_task` ให้ agent เรียกใช้ได้

## สิ่งที่ต้องมี

- Node.js 18 ขึ้นไป (ไม่ต้องติดตั้ง dependency เพิ่ม)
- เบราว์เซอร์รุ่นใหม่ (Chrome, Edge, Safari)
- ถ้าจะติดตั้งเป็นแอปบนมือถือหรือเดสก์ท็อป ต้องเปิดผ่าน **https** หรือ `localhost` เท่านั้น

## เริ่มใช้งาน

```bash
node web/server.mjs
```

แล้วเปิด http://localhost:3000

ตัวแปรสภาพแวดล้อม (ไม่บังคับ):

| ตัวแปร | ค่าเริ่มต้น | ใช้ทำอะไร |
|--------|------------|-----------|
| `PORT` | `3000` | พอร์ตของหน้าเว็บ |
| `HOST` | `0.0.0.0` | อินเทอร์เฟซที่รับ connection (ใช้ `127.0.0.1` ถ้าต้องการเฉพาะในเครื่อง) |
| `LASTRAGING_MODEL_CONFIG` | `config/model.json` | ที่เก็บการตั้งค่าโมเดลและ API key |
| `LASTRAGING_PIN_CONFIG` | `config/pin.json` | ที่เก็บค่าแฮชรหัสตู้เซฟ |

## เพิ่มกฎ

- ผ่านหน้าเว็บ: กด **+ เพิ่มกฎ** หรือ **นำเข้ากฎ** (Markdown/ข้อความ)
- ผ่าน command line: `node scripts/import.mjs <file.md | -> [--title] [--name] [--priority] [--tags] [--split auto|h1|h2|none]`
- ค้นหากฎ: `node scripts/search.mjs "<คำถามหรือหัวข้องาน>"`

## รหัสตู้เซฟ 6 หลัก (PIN)

- ครั้งแรกที่เปิดหน้าเว็บ ระบบจะให้ตั้งรหัส 6 หลัก (ใส่สองครั้งเพื่อยืนยัน)
- ครั้งต่อไป ใส่ครบ 6 ตัวแล้วเข้าแอปทันที ไม่ต้องกดยืนยัน
- ใส่ผิดติดกัน 5 ครั้ง รอ 30 วินาที
- รหัสเก็บเป็นค่าแฮชใน `config/pin.json` (สิทธิ์ 0600, ไม่อยู่ใน git)
- ลืมรหัส: ลบไฟล์ `config/pin.json` แล้วตั้งใหม่
- รหัสกั้นที่หน้าเว็บเท่านั้น ส่วน API ของเซิร์ฟเวอร์ยังไม่ได้ล็อกอิน

## ตั้งค่าโมเดล (worker)

1. เปิดหน้าเว็บ กด **ตั้งค่าโมเดล**
2. เลือกผู้ให้บริการ (OpenAI, Anthropic, Google Gemini, OpenRouter, Ollama หรือกำหนดเอง) ระบบใส่ URL ให้
3. กรอก API key ระบบดึงรายการโมเดลมาให้เลือก
4. กด **ทดสอบ** แล้วกด **บันทึก**

API key เก็บที่ `config/model.json` ฝั่งเซิร์ฟเวอร์ (สิทธิ์ 0600, ไม่อยู่ใน git) และไม่ส่งกลับมาที่หน้าเว็บ

## ติดตั้งเป็นแอป (มือถือและเดสก์ท็อป)

หน้าเว็บเป็น PWA: ติดตั้งแล้วเปิดจากไอคอนได้โดยไม่มีแถบที่อยู่ของ Chrome และรองรับรอยบากบนมือถือ

**สิ่งที่ต้องมี:** URL แบบ **https** (เช่น deploy ขึ้นโฮสต์ที่มี https หรือใช้ preview URL) หรือ `http://localhost:3000` บนเครื่องเดียวกัน — ถ้าเปิดจากมือถือผ่าน `http://<ไอพี>:3000` จะติดตั้งไม่ได้

**เดสก์ท็อป (Chrome / Edge)**
1. เปิดเว็บผ่าน https หรือ http://localhost:3000
2. กดไอคอนติดตั้งที่ขวาบนแถบที่อยู่ หรือ Menu → **Install LASTRAGING** (Edge ใช้ Apps → Install this site as an app)
3. เปิดจากไอคอนบนเดสก์ท็อปหรือเมนูแอป

**Android (Chrome)**
1. เปิดเว็บผ่าน https
2. Menu (⋮) → **Install app** หรือ **Add to Home screen**
3. เปิดจากไอคอนในหน้าจอหลัก

**iPhone / iPad (Safari)**
1. เปิดเว็บผ่าน https
2. กดปุ่ม Share → **Add to Home Screen**
3. เปิดจากไอคอนในหน้าจอหลัก

**หมายเหตุ**
- หน้าเว็บเก็บส่วนหน้าจอไว้ในเครื่องเพื่อเปิดได้เร็ว ส่วนกฎและการตั้งค่ายังต้องติดต่อเซิร์ฟเวอร์ LASTRAGING ทุกครั้ง
- ถ้าแก้หน้าเว็บแล้วแอปที่ติดตั้งไว้ยังเห็นของเก่า ให้ปิดแอปแล้วเปิดใหม่หนึ่งครั้ง

**เปิดให้อุปกรณ์อื่นในวงเดียวกันทดสอบผ่าน https (ไม่บังคับ):** วางเซิร์ฟเวอร์หลัง reverse proxy ที่มีใบรับรอง https เช่น Caddy, Nginx หรือ Cloudflare Tunnel แล้วเปิด URL นั้นบนมือถือ

## MCP

- stdio: `node mcp/server.mjs` (ตั้งค่าตาม `mcp/README.md`)
- HTTP: `node mcp/http.mjs` (ค่าเริ่มต้นพอร์ต 3333, ตั้งได้ด้วย `PORT`)
- ตัวอย่าง config ของแต่ละรันไทม์อยู่ใน `.mcp.json`, `.cursor/mcp.json`, `.agents/mcp_config.json`, `opencode.json` และ `adapters/README.md`

## ไฟล์สำคัญ

| ไฟล์ | หน้าที่ |
|------|---------|
| `rules/*.md` | กฎ (แหล่งข้อมูลจริง) |
| `rules/index.md` | สารบัญกฎ สร้างอัตโนมัติ |
| `web/server.mjs` | เซิร์ฟเวอร์หน้าเว็บและ API |
| `web/public/` | หน้าเว็บ (PWA: `manifest.webmanifest`, `sw.js`, `icons/`) |
| `lib/` | logic ของกฎ การนำเข้า การตั้งค่าโมเดล และ PIN |
| `mcp/` | MCP server (stdio และ HTTP) |
| `scripts/` | import และ search ผ่าน command line |
| `adapters/` | วิธีเชื่อมต่อแต่ละรันไทม์ |
| `config/` | ไฟล์ตั้งค่าในเครื่อง (ไม่อยู่ใน git) |
