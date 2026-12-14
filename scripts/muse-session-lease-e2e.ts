import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { EXPECTED_SCHEMA_FINGERPRINT } from "@muse-code/sdk";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { type AgentClient, MuseSessionInUseError } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MuseAgentClient } from "../src/backend/muse-client";
import { runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/muse-session-lease-e2e");
const EXIT_DELAY_MS = 1_500;

const fixture = `#!${process.execPath}
const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");
const send = (entry) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...entry }) + "\\n");
const held = new Set();
const lockOf = (id) => path.join(process.env.HOME, id + ".lock");
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
process.on("exit", () => {
  for (const id of held) {
    try { if (fs.readFileSync(lockOf(id), "utf8") === String(process.pid)) fs.rmSync(lockOf(id)); } catch {}
  }
});
const lines = readline.createInterface({ input: process.stdin });
lines.on("close", () => setTimeout(() => process.exit(0), Number(process.env.FIXTURE_EXIT_DELAY_MS)));
lines.on("line", (line) => {
  const message = JSON.parse(line);
  const p = message.params || {};
  const result = (value) => send({ id: message.id, result: value });
  if (message.method === "initialize") {
    return result({ experimentalApi: false, grantedCapabilities: ["sessionMcp"],
      museHome: process.env.HOME, platformFamily: "unix", platformOs: process.platform,
      schema: { version: 1, fingerprint: process.env.FIXTURE_FINGERPRINT },
      serverInfo: { name: "session-lease-fixture", version: "1" },
      sessionDurability: "durable", userAgent: "local-e2e" });
  }
  if (message.method === "initialized") return;
  if (message.method === "session/start" || message.method === "session/resume") {
    let holder = null;
    try { holder = Number(fs.readFileSync(lockOf(p.sessionId), "utf8")); } catch {}
    if (holder && holder !== process.pid && alive(holder)) {
      return send({ id: message.id, error: { code: -32010, message: "session " + p.sessionId + " is already in use",
        data: { kind: "sessionInUse", retryable: false, sessionId: p.sessionId } } });
    }
    fs.writeFileSync(lockOf(p.sessionId), String(process.pid));
    held.add(p.sessionId);
    return result({ session: { sessionId: p.sessionId } });
  }
  if (message.method === "session/read") {
    return result({ session: { sessionId: p.sessionId }, history: { mode: "inline", items: [], snapshot: null },
      pendingRequests: [], viewCursor: "1" });
  }
  if (message.method === "view/unsubscribe") return result({});
  if (message.method !== "turn/start") {
    return send({ id: message.id, error: { code: -32601, message: "unexpected " + message.method } });
  }
  const said = p.input.map((block) => block.text).join(" ");
  const turnId = p.commandId;
  const sessionId = p.sessionId;
  result({ commandId: turnId, status: "accepted", turnId });
  if (said.includes("bad-approval")) {
    return send({ method: "approval/requested", params: { sessionId, approvalId: 7 } });
  }
  const reply = { itemId: turnId + "-reply", turnId, kind: "agentMessage", revision: 1, status: "completed", text: "OK" };
  send({ method: "item/completed", params: { sessionId, item: reply } });
  send({ method: "turn/completed", params: { sessionId, turnId, terminal: "completed" } });
});
`;

interface Check {
  name: string;
  passed: boolean;
  ms: number;
  detail: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-muse-session-lease-e2e-"));
const report: { passed: boolean; checks: Check[] } = { passed: false, checks: [] };
const clients: AgentClient[] = [];
const sleepers: ChildProcess[] = [];

async function check(name: string, run: () => Promise<string>): Promise<void> {
  const started = performance.now();
  try {
    const detail = await run();
    report.checks.push({ name, passed: true, ms: Math.round(performance.now() - started), detail });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    report.checks.push({ name, passed: false, ms: Math.round(performance.now() - started), detail });
    throw error;
  }
}

try {
  const executable = join(root, "fixture.cjs");
  const workspace = join(root, "workspace");
  const home = join(root, "home");
  await mkdir(workspace);
  await mkdir(home);
  await writeFile(executable, fixture);
  await chmod(executable, 0o700);
  const newClient = () => {
    const client = new MuseAgentClient(
      { executable, version: "fixture" },
      {
        apiKey: () => null,
        requestTimeoutMs: 30_000,
        env: {
          HOME: home,
          TMPDIR: root,
          FIXTURE_FINGERPRINT: EXPECTED_SCHEMA_FINGERPRINT,
          FIXTURE_EXIT_DELAY_MS: String(EXIT_DELAY_MS),
        },
      },
    );
    clients.push(client);
    client.start();
    return client;
  };
  const params = { cwd: workspace, runtimeWorkspaceRoots: [workspace], developerInstructions: "Be brief." };
  const resume = (client: AgentClient, threadId: string) =>
    runCauseEffect(client.request("thread/resume", { threadId, ...params }, (value) => value));
  const answers = async (client: AgentClient, threadId: string, text: string) => {
    const result = await runTurn(client, threadId, { text, timeoutMs: 15_000 });
    assert.equal(result.status, "completed", `The chat answers "${text}".`);
  };
  const holdLock = (threadId: string, seconds: number) => {
    const sleeper = spawn("sleep", [String(seconds)], { stdio: "ignore" });
    sleepers.push(sleeper);
    return writeFile(join(home, `${threadId}.lock`), String(sleeper.pid));
  };

  const first = newClient();
  const chat = await startThread(first, params);
  await answers(first, chat, "one");

  await check("lost chat process: the next message resumes the chat", async () => {
    const lost = await runTurn(first, chat, { text: "bad-approval", timeoutMs: 15_000 });
    assert.equal(lost.status, "failed", "An approval that OpenBot cannot read ends the chat's process.");
    await resume(first, chat);
    await answers(first, chat, "two");
    return "resumed after the old process exited";
  });

  await check("two resumes at the same time: both succeed with one process", async () => {
    await runCauseEffect(first.releaseThread?.(chat) ?? Effect.void);
    await Promise.all([resume(first, chat), resume(first, chat)]);
    await answers(first, chat, "three");
    return "both resumes answered";
  });

  await check("client stopped in the background: a new client resumes the chat", async () => {
    const second = newClient();
    void runCauseEffect(first.stop());
    await resume(second, chat);
    await answers(second, chat, "four");
    await runCauseEffect(second.releaseThread?.(chat) ?? Effect.void);
    return "resumed after the stopping client's process exited";
  });

  await check("outside holder that exits soon: the resume waits for it", async () => {
    const third = newClient();
    await holdLock(chat, 3);
    await resume(third, chat);
    await answers(third, chat, "five");
    await runCauseEffect(third.releaseThread?.(chat) ?? Effect.void);
    return "resumed after the outside holder exited";
  });

  await check("outside holder that stays: a plain message", async () => {
    const fourth = newClient();
    await holdLock(chat, 120);
    const refused = await resume(fourth, chat).then(
      () => null,
      (error: unknown) => error,
    );
    assert.ok(refused instanceof MuseSessionInUseError, "The refusal is a typed Muse session-in-use error.");
    assert.equal(refused.message, sourceText("error.provider.museSessionInUse"), "The user reads the plain text.");
    return refused.message;
  });

  report.passed = true;
} finally {
  for (const sleeper of sleepers) sleeper.kill();
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
