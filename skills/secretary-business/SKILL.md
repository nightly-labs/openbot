---
name: secretary-business
description: Search and send via OpenBot Telegram Business secretary archive (owner only).
---

# Secretary business tools

## business_search

List or search peer archive files under `$OPENBOT_SECRETARY_DIR` (default `~/OpenBot/memory/secretary`).

```bash
node <<'NODE'
const fs = require("fs");
const path = require("path");
const dir = process.env.OPENBOT_SECRETARY_DIR || path.join(process.env.HOME || "/var/lib/openbot", "OpenBot/memory/secretary");
const mode = process.argv[1] || "list";
const q = (process.argv[2] || "").toLowerCase();
fs.mkdirSync(dir, { recursive: true });
const files = fs.readdirSync(dir).filter((n) => n.endsWith(".md"));
if (mode === "list") {
  console.log(files.map((n) => `- ${n}`).join("\n") || "(empty)");
  process.exit(0);
}
const hits = [];
for (const name of files) {
  const text = fs.readFileSync(path.join(dir, name), "utf8");
  if (q && !text.toLowerCase().includes(q)) continue;
  hits.push(`## ${name}\n` + text.trim().split("\n").slice(-30).join("\n"));
  if (hits.length >= 20) break;
}
console.log(hits.join("\n\n") || "(no matches)");
NODE
```

Args: `list` | `search <query>` | `recent`.

## business_send

Owner-only. Prefer the summon final reply for peer DMs. To message a peer from a private owner session, use Telegram Messaging with the stored `business_connection_id` from `connections.json` for that chat id — do not invent connection ids.

## ACL

- Owner Telegram ids: `$OPENBOT_SECRETARY_ALLOW_FROM` (default `346930679`).
- Guests: no FS read of `memory/secretary/**`, no `business_send`, no `business_search` except the snippet already in the summon prompt.
