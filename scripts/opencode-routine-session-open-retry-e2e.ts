import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-routine-session-open-retry-e2e");
const FAKE = resolve(import.meta.dirname, "provider-fakes/agents/opencode-background-turn.ts");
const root = await mkdtemp(join(tmpdir(), "openbot-opencode-routine-open-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeOpenCode = join(root, "opencode");
const fakeLog = join(root, "opencode.jsonl");
const holdNew = join(root, "hold-new");
const agentsRoot = join(home, "OpenBot", "Agents");

const ROUTINE_WAITS_MS = new Set([5 * 60_000, 15 * 60_000, 30 * 60_000]);
const SPEED = 300;
const nativeSetTimeout = globalThis.setTimeout;
function fasterSetTimeout(...args: Parameters<typeof setTimeout>) {
  const [handler, delay, ...rest] = args;
  const faster = typeof delay === "number" && ROUTINE_WAITS_MS.has(delay) ? delay / SPEED : delay;
  return nativeSetTimeout(handler, faster, ...rest);
}
Object.defineProperty(globalThis, "setTimeout", { value: fasterSetTimeout, configurable: true, writable: true });

process.env.HOME = home;
process.env.OPENBOT_OPENCODE_PATH = fakeOpenCode;
mkdirSync(home, { recursive: true });

const { AcpAgentClient } = await import("../src/backend/acp-client");
const { OPENCODE_ACP_FLAVOR } = await import("../src/backend/acp-flavor-opencode");
const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const WRAPPER = `#!/bin/sh
if [ "$1" = "--version" ]; then echo 2.4.5; exit 0; fi
if [ "$1" != "acp" ]; then exit 0; fi
export FAKE_LOG=${JSON.stringify(fakeLog)}
export FAKE_HOLD_NEW=${JSON.stringify(holdNew)}
exec ${JSON.stringify(process.execPath)} ${JSON.stringify(FAKE)} "$@"
`;

interface LogEntry {
  event: string;
  session?: string;
}

const report: {
  recovered?: {
    heldOpens: number;
    statusWhileWaiting: string;
    finalStatus: string;
    runStatus: string;
    prompts: number;
  };
  stuck?: { heldOpens: number; finalStatus: string; error: string | null; runStatus: string };
  checks: { name: string; passed: boolean }[];
  passed: boolean;
  error?: string;
} = { checks: [], passed: false };

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  prepareSecret: unused,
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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs: number): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => nativeSetTimeout(done, 50));
  }
}

function fakeEntries(): LogEntry[] {
  if (!existsSync(fakeLog)) return [];
  return readFileSync(fakeLog, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

const heldOpens = () => fakeEntries().filter((entry) => entry.event === "new-held").length;
const prompts = () => fakeEntries().filter((entry) => entry.event === "prompt").length;

function pass(name: string, condition: boolean, detail?: string) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, detail ? `${name}: ${detail}` : name);
}

await writeFile(fakeOpenCode, WRAPPER, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  clientFactory: (_provider, cli) =>
    new AcpAgentClient(cli, 30_000, {
      provider: "opencode",
      flavor: OPENCODE_ACP_FLAVOR,
      argv: ["acp"],
      env: {},
      signInMessage: "Sign in to the fake agent.",
      turnStallMs: 2_000,
    }),
  preferredProvider: "opencode",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "opencode"),
});

const status = (deliveryId: string) => mailbox.getDelivery(deliveryId)?.delivery.status ?? "missing";
const ended = (deliveryId: string) => {
  const value = status(deliveryId);
  return value === "completed" || value === "failed" || value === "interrupted" ? value : null;
};

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Supervisor",
      description: "Checks progress.",
      avatarSeed: "supervisor",
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await waitFor(
    "the first chat turn to end",
    () =>
      agents
        .listQueue(agent.id)
        .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)),
    60_000,
  );
  const routine = agents.createRoutine({
    agentId: agent.id,
    name: "Progress check",
    instruction: "Check the progress and report.",
    active: false,
    timezone: "UTC",
    schedule: { kind: "daily", time: "09:00" },
    runIn: "chat",
  });
  const runStatus = (deliveryId: string) =>
    agents.listRoutineRuns({ agentId: agent.id, routineId: routine.id }).find((run) => run.deliveryId === deliveryId)
      ?.status ?? "missing";

  const promptsBefore = prompts();
  await writeFile(holdNew, agentsRoot);
  const first = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: routine.id }));
  assert.ok(first.deliveryId, "first run: no delivery");
  const firstId = first.deliveryId;
  await waitFor("the first session open to be held", () => heldOpens() === 1, 30_000);
  const waitingStatus = await waitFor(
    "the run to wait after the session open limit",
    () => (status(firstId) === "queued" ? "queued" : ended(firstId) ? `ended:${status(firstId)}` : null),
    60_000,
  );
  pass("A run whose OpenCode session did not open waits in the queue", waitingStatus === "queued", waitingStatus);
  await rm(holdNew);
  const firstEnd = await waitFor("the first run to end", () => ended(firstId), 120_000);
  const firstRun = await waitFor(
    "the first run record",
    () => (runStatus(firstId) === "succeeded" ? "succeeded" : null),
    10_000,
  );
  report.recovered = {
    heldOpens: heldOpens(),
    statusWhileWaiting: waitingStatus,
    finalStatus: firstEnd,
    runStatus: firstRun,
    prompts: prompts() - promptsBefore,
  };
  pass(
    "The run starts again and finishes when OpenCode opens the session",
    firstEnd === "completed",
    mailbox.getDelivery(firstId)?.delivery.error ?? firstEnd,
  );
  pass("OpenCode gets the run's prompt once", report.recovered.prompts === 1, String(report.recovered.prompts));

  const heldBefore = heldOpens();
  await writeFile(holdNew, agentsRoot);
  const second = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: routine.id }));
  assert.ok(second.deliveryId, "second run: no delivery");
  const secondId = second.deliveryId;
  const secondEnd = await waitFor("the second run to end", () => ended(secondId), 600_000);
  const error = mailbox.getDelivery(secondId)?.delivery.error ?? null;
  const secondRun = await waitFor(
    "the second run record",
    () => (runStatus(secondId) === "failed" ? "failed" : null),
    10_000,
  );
  report.stuck = { heldOpens: heldOpens() - heldBefore, finalStatus: secondEnd, error, runStatus: secondRun };
  pass("The run tries to open the session four times", report.stuck.heldOpens === 4, String(report.stuck.heldOpens));
  pass("Then the run fails", secondEnd === "failed", secondEnd);
  pass(
    "The failure keeps the clear session-open text",
    error === sourceText("error.provider.acpSessionOpenTimedOut", { provider: "OpenCode" }),
    String(error),
  );
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
