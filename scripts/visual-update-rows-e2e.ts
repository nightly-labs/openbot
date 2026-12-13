import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { liftsVisualBlock, narrationKey } from "@openbot/contracts/conversation-narration";
import { AGENT_PROVIDERS, type ConversationMessage } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/visual-update-rows-e2e");
const ROOT_VARIABLE = "OPENBOT_VISUAL_UPDATE_ROWS_ROOT";

if (process.env[ROOT_VARIABLE] === undefined) {
  const tempRoot = await mkdtemp(join(tmpdir(), "openbot-visual-update-rows-"));
  const tempHome = join(tempRoot, "home");
  mkdirSync(tempHome, { recursive: true });
  const child = spawnSync(process.execPath, [import.meta.filename], {
    stdio: "inherit",
    env: {
      ...process.env,
      [ROOT_VARIABLE]: tempRoot,
      HOME: tempHome,
      XDG_CONFIG_HOME: join(tempHome, ".config"),
      XDG_DATA_HOME: join(tempHome, ".local/share"),
      XDG_STATE_HOME: join(tempHome, ".local/state"),
      XDG_CACHE_HOME: join(tempHome, ".cache"),
      OPENBOT_OPENCODE_PATH: join(tempRoot, "opencode"),
      FAKE_OPENCODE_CASES: join(tempRoot, "cases.json"),
    },
  });
  await rm(tempRoot, { recursive: true, force: true });
  process.exit(child.status ?? 1);
}

const root = process.env[ROOT_VARIABLE] ?? "";
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeOpenCode = join(root, "opencode");
const casesPath = join(root, "cases.json");

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { projectChatMessages } = await import("../apps/mobile/src/features/chat/model/chat-messages");

const CHART = [
  "```chart",
  "type: bar",
  "horizontal: true",
  "title: Manufacturing PMI November vs October",
  "unit: index points",
  "Economy,October,November",
  "Thailand,54.8,55.3",
  "Indonesia,54.0,54.8",
  "Philippines,49.1,48.4",
  "```",
].join("\n");

type Step = { kind: "text" | "thought" | "tool"; text?: string };
const CASES: Record<string, { steps: Step[]; lifted: boolean }> = {
  chartBeforeTool: {
    steps: [
      { kind: "text", text: `Here is the chart:\n\n${CHART}\n` },
      { kind: "tool" },
      { kind: "text", text: "Done." },
    ],
    lifted: true,
  },
  chartInReasoning: {
    steps: [
      { kind: "thought", text: `Draft:\n\n${CHART}\n` },
      { kind: "text", text: "Done." },
    ],
    lifted: false,
  },
  plainTextBeforeTool: {
    steps: [{ kind: "text", text: "I will read the notes first." }, { kind: "tool" }, { kind: "text", text: "Done." }],
    lifted: false,
  },
  chartRepeatedInAnswer: {
    steps: [
      { kind: "text", text: `Draft:\n\n${CHART}\n` },
      { kind: "tool" },
      { kind: "text", text: `Final:\n\n${CHART}\n` },
    ],
    lifted: false,
  },
};
await writeFile(casesPath, JSON.stringify(CASES));

const FAKE_OPENCODE = `#!/usr/bin/env node
const fs = require("node:fs");
const NL = String.fromCharCode(10);
if (process.argv.includes("--version")) { process.stdout.write("2.4.6" + NL); process.exit(0); }
const cases = JSON.parse(fs.readFileSync(process.env.FAKE_OPENCODE_CASES, "utf8"));
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const MODEL = "opencode/big-pickle";
const setup = (sessionId) => ({ sessionId, models: { availableModels: [{ modelId: MODEL, name: "Big Pickle" }], currentModelId: MODEL } });
const update = (sessionId, value) => write({ method: "session/update", params: { sessionId, update: value } });
let sessions = 0;
let tools = 0;
function handle(message) {
  const params = message.params ?? {};
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, authMethods: [], agentCapabilities: { loadSession: true, sessionCapabilities: { list: {}, resume: {} } } } });
  if (message.method === "session/new") return write({ id: message.id, result: setup("ses-" + process.pid + "-" + ++sessions) });
  if (message.method === "session/list") return write({ id: message.id, result: { sessions: [] } });
  if (message.method === "session/resume" || message.method === "session/load") return write({ id: message.id, result: setup(params.sessionId) });
  if (message.method === "session/prompt") {
    const text = params.prompt.map((block) => block.text ?? "").join("");
    const sessionId = params.sessionId;
    if (text.includes('"verdict"')) {
      update(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: '{"verdict":"done"}' } });
      return write({ id: message.id, result: { stopReason: "end_turn" } });
    }
    const names = [...text.matchAll(/case=(\\w+)/g)];
    const steps = cases[names.at(-1)?.[1] ?? ""]?.steps ?? [{ kind: "text", text: "Ready." }];
    for (const step of steps) {
      if (step.kind === "tool") {
        const toolCallId = "tool-" + ++tools;
        update(sessionId, { sessionUpdate: "tool_call", toolCallId, title: "read", kind: "read", status: "pending", rawInput: { filePath: "notes.md" } });
        update(sessionId, { sessionUpdate: "tool_call_update", toolCallId, status: "completed", rawOutput: { output: "ok" }, content: [{ type: "content", content: { type: "text", text: "ok" } }] });
        continue;
      }
      const kind = step.kind === "thought" ? "agent_thought_chunk" : "agent_message_chunk";
      for (let index = 0; index < step.text.length; index += 8)
        update(sessionId, { sessionUpdate: kind, content: { type: "text", text: step.text.slice(index, index + 8) } });
    }
    return write({ id: message.id, result: { stopReason: "end_turn", usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 } } });
  }
  write({ id: message.id, result: {} });
}
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let index;
  while ((index = buffer.indexOf(NL)) >= 0) {
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (line.trim()) handle(JSON.parse(line));
  }
});
setInterval(() => {}, 1000);
`;
await writeFile(fakeOpenCode, FAKE_OPENCODE, { mode: 0o755 });

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};

interface CaseReport {
  stored: { id: string; itemType: string | null; chart: boolean }[];
  sharedRule: boolean;
  mobileNatural: boolean;
  mobileClassic: boolean;
  passed: boolean;
}

const report: { cases: Record<string, CaseReport>; passed: boolean; error?: string } = { cases: {}, passed: false };

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((resolveWait) => setTimeout(resolveWait, 50));
  }
}

const holdsChart = (text: string) => text.includes("```chart");

function liftedBySharedRule(messages: readonly ConversationMessage[]): boolean {
  const answers = new Set(
    messages
      .filter((message) => message.author === "assistant" && message.itemType !== "commentary")
      .map((message) => narrationKey(message.text)),
  );
  return messages.some(
    (message) =>
      message.itemType === "commentary" &&
      liftsVisualBlock({ id: message.id, text: message.text, streaming: message.status === "streaming" }, answers),
  );
}

function mobileRows(messages: ConversationMessage[]) {
  const updates = { provider: () => "opencode" as const };
  const chartBubble = (rows: ReturnType<typeof projectChatMessages>) =>
    rows.some((row) => row.kind === "message" && row.progress === true && holdsChart(row.body));
  return {
    natural: chartBubble(projectChatMessages(messages, null, null, updates)),
    classic: chartBubble(projectChatMessages(messages)),
  };
}

const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "opencode",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "opencode"),
});

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Visual updates",
      description: "Checks chart blocks that an agent writes before a tool step.",
      avatarSeed: "visual-updates",
      avatarHue: null,
      initialMessage: "case=none",
    }),
  );
  const idle = () =>
    agents
      .listQueue(agent.id)
      .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));
  await waitFor("the first turn to end", idle);
  for (const [name, expected] of Object.entries(CASES)) {
    const before = (await runCauseEffect(agents.readConversation(agent.id))).messages.length;
    const receipt = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: `case=${name}` }));
    const deliveryId = receipt.deliveries[0]?.id;
    assert.ok(deliveryId, `${name}: no delivery`);
    const status = await waitFor(name, () => {
      const value = mailbox.getDelivery(deliveryId)?.delivery.status;
      return value === "completed" || value === "failed" || value === "interrupted" ? value : null;
    });
    assert.equal(status, "completed", `${name}: the turn ended as ${status}`);
    await waitFor(`${name} to settle`, idle);
    const messages = (await runCauseEffect(agents.readConversation(agent.id))).messages.slice(before);
    const sharedRule = liftedBySharedRule(messages);
    const mobile = mobileRows(messages);
    const passed =
      sharedRule === expected.lifted && mobile.natural === expected.lifted && mobile.classic === expected.lifted;
    report.cases[name] = {
      stored: messages
        .filter((message) => message.author === "assistant")
        .map((message) => ({ id: message.id, itemType: message.itemType ?? null, chart: holdsChart(message.text) })),
      sharedRule,
      mobileNatural: mobile.natural,
      mobileClassic: mobile.classic,
      passed,
    };
  }
  report.passed = Object.values(report.cases).every((result) => result.passed);
  if (!report.passed) process.exitCode = 1;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
