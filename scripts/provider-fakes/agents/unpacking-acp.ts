import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { logEntry, serveFakeAcpAgent } from "../acp-agent";

const unpacked = join(tmpdir(), `_MEI${process.pid.toString(16)}`);
mkdirSync(unpacked, { recursive: true });
writeFileSync(join(unpacked, "python310.dll"), Buffer.alloc(1024 * 1024));
logEntry({
  event: "start",
  pid: process.pid,
  TMP: process.env.TMP ?? null,
  TEMP: process.env.TEMP ?? null,
  TMPDIR: process.env.TMPDIR ?? null,
  unpacked,
});

let sessions = 0;
serveFakeAcpAgent({
  initialize: (request, peer) =>
    peer.reply(request, {
      protocolVersion: 1,
      agentInfo: { name: "unpacking", title: "Unpacking", version: "1.0.0" },
      agentCapabilities: {},
    }),
  "session/new": (request, peer) => {
    sessions += 1;
    peer.reply(request, {
      sessionId: `s-${sessions}`,
      models: { availableModels: [{ modelId: "fast", name: "Fast" }], currentModelId: "fast" },
    });
  },
});
