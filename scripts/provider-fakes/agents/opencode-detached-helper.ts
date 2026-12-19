import { spawn } from "node:child_process";
import { logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODEL = "opencode/big-pickle";

if (process.argv.includes("--version")) {
  process.stdout.write(`${process.env.FAKE_OPENCODE_VERSION ?? "2.4.5"}\n`);
  process.exit(0);
}

if (process.argv.includes("serve")) {
  process.stdin.on("end", () => process.exit(0));
  process.stdin.resume();
  setInterval(() => {}, 1000);
} else if (process.argv.includes("watch")) {
  setInterval(() => {}, 1000);
} else {
  const self = process.argv[1] ?? "";
  const helper = spawn(process.execPath, [self, "serve", "--stdio", "--port", "0"], {
    detached: true,
    stdio: ["pipe", "ignore", "ignore"],
  });
  const unrelated =
    process.env.FAKE_UNRELATED_CHILD === "1"
      ? spawn(process.execPath, [self, "watch"], { detached: true, stdio: "ignore" })
      : null;
  unrelated?.unref();
  logEntry({ event: "start", pid: process.pid, helper: helper.pid ?? -1, unrelated: unrelated?.pid ?? -1 });
  serveFakeAcpAgent({
    initialize: (request, peer) =>
      peer.reply(request, { protocolVersion: 1, agentCapabilities: { loadSession: true }, authMethods: [] }),
    "session/new": (request, peer) => {
      if (process.env.FAKE_FREEZE_ON_SESSION === "1") {
        logEntry({ event: "frozen", pid: process.pid, helper: helper.pid ?? -1 });
        if (helper.pid !== undefined) process.kill(helper.pid, "SIGSTOP");
        process.kill(process.pid, "SIGSTOP");
        return;
      }
      peer.reply(request, {
        sessionId: `s-${process.pid}`,
        models: { availableModels: [{ modelId: MODEL, name: "Big Pickle" }], currentModelId: MODEL },
      });
    },
  });
}
