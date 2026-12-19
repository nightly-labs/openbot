import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { installFakeAgent } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-ask-backup-limit-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-opencode-ask-limit-"));
const home = join(root, "home");
const userData = join(root, "user-data");
const executable = join(root, "opencode", "bin", "opencode");
const logPath = join(root, "opencode.jsonl");

process.env.HOME = home;
process.env.XDG_CONFIG_HOME = join(home, ".config");
process.env.XDG_DATA_HOME = join(home, ".local/share");
process.env.XDG_CACHE_HOME = join(home, ".cache");
process.env.XDG_STATE_HOME = join(home, ".local/state");
process.env.OPENBOT_OPENCODE_PATH = executable;
mkdirSync(home, { recursive: true });

const BACKUP = "anthropic/claude-backup";
const goText = (name: string) =>
  `OpenCode Go ${name}usage limit reached. Switch to a free model, or turn on Extra Usage on the Go page in OpenCode Console to keep going.`;

type Expected = "held" | "error" | "backup";

interface Case {
  name: string;
  model: string;
  automatic: boolean;
  failure: { errorName?: string; message: string };
  expected: Expected;
}

const CASES: Case[] = [
  {
    name: "go-5-hour",
    model: "opencode-go/five-hour",
    automatic: false,
    failure: { errorName: "provider.go-limit", message: goText("5 hour ") },
    expected: "held",
  },
  {
    name: "go-weekly",
    model: "opencode-go/weekly",
    automatic: false,
    failure: { errorName: "provider.go-limit", message: goText("weekly ") },
    expected: "held",
  },
  {
    name: "go-monthly",
    model: "opencode-go/monthly",
    automatic: false,
    failure: { errorName: "provider.go-limit", message: goText("monthly ") },
    expected: "held",
  },
  {
    name: "go-unnamed",
    model: "opencode-go/unnamed",
    automatic: false,
    failure: { errorName: "provider.go-limit", message: goText("") },
    expected: "held",
  },
  {
    name: "go-typed-other-text",
    model: "opencode-go/other-text",
    automatic: false,
    failure: { errorName: "provider.go-limit", message: "Your Go plan is paused." },
    expected: "held",
  },
  {
    name: "go-untyped-legacy-text",
    model: "opencode-go/legacy",
    automatic: false,
    failure: { message: '429: {"type":"GoUsageLimitError","message":"Go usage limit exceeded"}' },
    expected: "held",
  },
  {
    name: "workspace-budget",
    model: "opencode/workspace-budget",
    automatic: false,
    failure: {
      errorName: "provider.budget-limit",
      message: "Workspace usage limit reached. Model use is paused until the limit resets.",
    },
    expected: "held",
  },
  {
    name: "model-budget",
    model: "opencode/model-budget",
    automatic: false,
    failure: {
      errorName: "provider.model-budget-limit",
      message: "You've reached the spend limit for this model. Switch models to keep going.",
    },
    expected: "error",
  },
  {
    name: "free-models",
    model: "opencode/big-pickle",
    automatic: false,
    failure: {
      errorName: "provider.free-limit",
      message:
        "Free usage limit reached. Connect a provider or subscribe to OpenCode Go to keep going, or switch models.",
    },
    expected: "error",
  },
  {
    name: "quota",
    model: "openai/quota",
    automatic: false,
    failure: {
      errorName: "provider.quota",
      message: "You exceeded your current quota, please check your plan and billing details.",
    },
    expected: "error",
  },
  {
    name: "automatic-go-5-hour",
    model: "opencode-go/automatic-five-hour",
    automatic: true,
    failure: { errorName: "provider.go-limit", message: goText("5 hour ") },
    expected: "backup",
  },
  {
    name: "automatic-workspace-budget",
    model: "opencode/automatic-budget",
    automatic: true,
    failure: {
      errorName: "provider.budget-limit",
      message: "Workspace usage limit reached. Model use is paused until the limit resets.",
    },
    expected: "backup",
  },
];

await installFakeAgent(executable, "opencode-usage-limit", {
  FAKE_LOG: logPath,
  FAKE_MODELS: [BACKUP, ...CASES.map((entry) => entry.model)].join(","),
  FAKE_FAILURES: JSON.stringify(Object.fromEntries(CASES.map((entry) => [entry.model, entry.failure]))),
});

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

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
  name: string;
  expected: Expected;
  outcome: Expected | "none";
  deliveryStatus: string | undefined;
  model: string | undefined;
  promptedModels: string[];
  errors: string[];
  sentToBackup?: string | undefined;
  passed: boolean;
}

const report: { cases: CaseReport[]; passed: boolean; error?: string } = { cases: [], passed: false };

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function prompts(): { model: string; spent: boolean }[] {
  let text = "";
  try {
    text = readFileSync(logPath, "utf8");
  } catch {
    return [];
  }
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter((entry) => entry.event === "prompt");
}

const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  requestTimeoutMs: 5_000,
  preferredProvider: "opencode",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "opencode"),
});
const events: AgentEvent[] = [];
agents.on("event", (event) => events.push(event));

const idle = (agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));
const held = (agentId: string) =>
  (agents.getRuntimeSnapshot().usageLimits ?? []).some((limit) => limit.agentId === agentId);
const errorsFor = (agentId: string, since: number) =>
  events.slice(since).flatMap((event) => (event.type === "error" && event.agentId === agentId ? [event.message] : []));

try {
  await runCauseEffect(agents.initialize());
  for (const entry of CASES) {
    const agent = await runCauseEffect(
      agents.createAgent({
        name: entry.name,
        description: "Checks an OpenCode usage limit with backup models.",
        avatarSeed: entry.name,
        avatarHue: null,
        provider: "opencode",
        model: entry.model,
        initialMessage: "Hello.",
      }),
    );
    await waitFor(`${entry.name}: the first turn`, () => idle(agent.id));
    await runCauseEffect(
      agents.updateAgent({
        agentId: agent.id,
        backupModels: { automatic: entry.automatic, order: [{ provider: "opencode", model: BACKUP }] },
      }),
    );
    const since = events.length;
    const before = prompts().length;
    const receipt = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "LIMIT-NOW" }));
    const deliveryId = receipt.deliveries[0]?.id;
    assert.ok(deliveryId, `${entry.name}: the message has a delivery`);
    const status = () => mailbox.getDelivery(deliveryId)?.delivery.status;
    const outcome = await waitFor(`${entry.name}: the limit outcome`, (): Expected | null => {
      if (status() === "completed") return "backup";
      if (status() === "failed") return "error";
      if (status() === "queued" && held(agent.id)) return "held";
      return null;
    });
    const result: CaseReport = {
      name: entry.name,
      expected: entry.expected,
      outcome,
      deliveryStatus: status(),
      model: store.list().find((candidate) => candidate.id === agent.id)?.model,
      promptedModels: prompts()
        .slice(before)
        .map((prompt) => prompt.model),
      errors: errorsFor(agent.id, since),
      passed: false,
    };
    report.cases.push(result);
    assert.equal(outcome, entry.expected, `${entry.name}: ${JSON.stringify(result)}`);
    if (entry.expected === "held") assert.deepEqual(result.errors, [], `${entry.name}: no error shows`);
    if (entry.expected === "error") assert.equal(result.errors.length, 1, `${entry.name}: the error shows`);
    if (entry.expected === "backup") {
      assert.equal(result.model, BACKUP, `${entry.name}: the agent moved to the backup`);
      assert.deepEqual(result.errors, [], `${entry.name}: no error shows`);
    }
    if (entry.name === "go-5-hour") {
      await runCauseEffect(
        agents.updateAgent({
          agentId: agent.id,
          provider: "opencode",
          model: BACKUP,
          providerAccountId: null,
          leaveUsageLimit: true,
        }),
      );
      result.sentToBackup = await waitFor(`${entry.name}: the held message on the backup`, () => {
        const value = status();
        return value === "completed" || value === "failed" ? value : null;
      });
      assert.equal(result.sentToBackup, "completed", `${entry.name}: "Send to" runs the held message`);
      assert.equal(prompts().at(-1)?.model, BACKUP, `${entry.name}: the held message ran on the backup`);
      assert.equal(held(agent.id), false, `${entry.name}: the card closes after "Send to"`);
    }
    result.passed = true;
  }
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  process.exitCode = 1;
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await runCauseEffect(agents.stop()).catch(() => {});
  await rm(root, { recursive: true, force: true });
}

process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
if (report.error) process.stdout.write(`${report.error}\n`);
process.exit(process.exitCode ?? 0);
