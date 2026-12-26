# รันไทม์ที่รองรับ

ทุกตัวใช้กฎชุดเดียวกันจาก `rules/` ได้ 2 ทาง:
1. **MCP** — tool `search_rules`, `read_rule`, `list_rules` (ดู `mcp/README.md`).
2. **ไฟล์คำสั่ง** — `AGENTS.md` เป็นจุดเริ่มต้น (ดูตารางด้านล่าง).

| รันไทม์ | ไฟล์คำสั่ง | MCP config |
|---------|-----------|------------|
| Claude Code | `CLAUDE.md` (นำเข้า `@AGENTS.md`) | `.mcp.json` |
| Codex | `AGENTS.md` | `~/.codex/config.toml` (ดู `mcp/README.md`) |
| Cursor | `.cursor/rules/lastraging.mdc` | `.cursor/mcp.json` |
| Antigravity | `AGENTS.md` | `.agents/mcp_config.json` |
| OpenCode | `AGENTS.md` | `opencode.json` |
| Freebuff | ไฟล์คำสั่งโปรเจกต์ (คาดว่าเป็น `AGENTS.md`) | ถ้าไม่รับ MCP ให้ใช้ `adapters/universal-prompt.md` |
| ChatGPT | ไม่อ่านไฟล์โปรเจกต์ | Streamable HTTP: `node mcp/http.mjs` แล้วเพิ่ม connector URL `/mcp` (ดู `mcp/README.md`) |
| CraftCode (ภายใน) | กำหนดเอง | ชี้ไปที่ `AGENTS.md` หรือใช้ `adapters/universal-prompt.md` |
| LastCoDE (ภายใน) | กำหนดเอง | เหมือน CraftCode |

## ข้อความสำหรับรันไทม์ที่อ่านไฟล์ไม่ได้
ดู `adapters/universal-prompt.md`.
