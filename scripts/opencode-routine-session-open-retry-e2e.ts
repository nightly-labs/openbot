import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient } from "../src/backend/agent-client";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-routine-session-open-retry-e2e");
const FAKE = resolve(import.meta.dirname, "provider-fakes/agents/opencode-background-turn.ts");
const root = await mkdtemp(join(tmpdir(), "openbot-opencode-routine-open-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeOpenCode = join(root, "opencode");
const fakeLog = join(root, "opencode.jsonl");
const holdNew = join(root, "hold-new");
const failureMode = join(root, "failure-mode");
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
const { RequestTimeoutError } = await import("../src/backend/agent-client");
const { providerFailure } = await import("../src/backend/provider-client-effects");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const loader = process.versions.bun ? "" : `--import ${JSON.stringify(import.meta.resolve("tsx"))}`;
const WRAPPER = `#!/bin/sh
if [ "$1" = "--version" ]; then echo 2.4.5; exit 0; fi
if [ "$1" != "acp" ]; then exit 0; fi
export FAKE_LOG=${JSON.stringify(fakeLog)}
export FAKE_HOLD_NEW=${JSON.stringify(holdNew)}
export FAKE_OPENCODE_FAILURE=${JSON.stringify(failureMode)}
export FAKE_AGENTS_ROOT=${JSON.stringify(agentsRoot)}
exec ${JSON.stringify(process.execPath)} ${loader} ${JSON.stringify(FAKE)} "$@"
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
const refusedOpens = () => fakeEntries().filter((entry) => entry.event === "new-refused").length;
const prompts = () => fakeEntries().filter((entry) => entry.event === "prompt").length;

function pass(name: string, condition: boolean, detail?: string) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, detail ? `${name}: ${detail}` : name);
}

await writeFile(fakeOpenCode, WRAPPER, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
let timeoutStarts = 0;
let simulateTimeout = false;
const agents = new AgentService({
  store,
  mailbox,
  browser,
  clientFactory: (_provider, cli) => {
    const client: AgentClient = new AcpAgentClient(cli, 30_000, {
      provider: "opencode",
      flavor: OPENCODE_ACP_FLAVOR,
      argv: ["acp"],
      env: {},
      signInMessage: "Sign in to the fake agent.",
      turnStallMs: 2_000,
    });
    const request = client.request.bind(client);
    client.request = (method, params, decoder, timeoutMs) => {
      if (simulateTimeout && method === "turn/start") {
        timeoutStarts++;
        return Effect.fail(providerFailure(new RequestTimeoutError("OpenCode", method)));
      }
      return request(method, params, decoder, timeoutMs);
    };
    return client;
  },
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
  const routine = agents.createRoutine(
    {
      agentId: agent.id,
      name: "Progress check",
      instruction: "Check the progress and report.",
      active: false,
      timezone: "UTC",
      schedule: { kind: "daily", time: "09:00" },
      runIn: "chat",
    },
    { legacyChat: true },
  );
  const runStatus = (deliveryId: string) =>
    agents.listRoutineRuns({ agentId: agent.id, routineId: routine.id }).find((run) => run.deliveryId === deliveryId)
      ?.status ?? "missing";

  const ref = { agentId: agent.id, routineId: routine.id };
  const before = prompts();
  await writeFile(failureMode, "internal");
  const scheduled = agents.createRoutine({
    agentId: agent.id,
    name: "Hourly check",
    instruction: "Check progress.",
    active: true,
    timezone: "UTC",
    schedule: { kind: "interval", amount: 60, unit: "minutes", anchorAt: new Date(Date.now() + 1500).toISOString() },
    runIn: "chat",
  });
  const scheduledRuns = () => agents.listRoutineRuns({ agentId: agent.id, routineId: scheduled.id });
  const due = await waitFor(
    "the hourly run to wait",
    () =>
      scheduledRuns().find(
        (run) =>
          run.kind === "scheduled" && run.deliveryId && refusedOpens() === 1 && status(run.deliveryId) === "queued",
      ),
    15_000,
  );
  assert.ok(due.deliveryId);
  const dueId = due.deliveryId;
  pass("OpenCode received no prompt before the retry", prompts() === before);
  await rm(failureMode);
  await waitFor("the same hourly delivery to complete", () => status(dueId) === "completed", 20_000);
  const next = agents.listRoutines(agent.id).find((entry) => entry.id === scheduled.id);
  pass(
    "One prompt completes the original run and keeps the hourly schedule",
    prompts() === before + 1 &&
      scheduledRuns().length === 1 &&
      next?.active === true &&
      Date.parse(next.trigger.nextRunAt) - Date.parse(due.scheduledFor) === 3600000,
  );

  const refused = async (
    mode: "lock" | "lock-detail" | "detail" | "auth" | "key" | "401" | "402" | "403" | "429" | "settings" | "prompt",
  ) => {
    await writeFile(failureMode, mode);
    const run = await runCauseEffect(agents.testRoutine(ref));
    assert.ok(run.deliveryId);
    return { id: run.id, deliveryId: run.deliveryId };
  };
  const cancelled = await refused("lock");
  await waitFor(
    "the locked run to wait",
    () => refusedOpens() === 2 && status(cancelled.deliveryId) === "queued",
    10_000,
  );
  await runCauseEffect(agents.stopRoutineRun({ ...ref, runId: cancelled.id }));
  for (const [mode, key] of [
    ["detail", "error.provider.opencodeServiceFailure"],
    ["lock-detail", "error.provider.opencodeStorageFailure"],
  ] as const) {
    const refusedBefore = refusedOpens();
    const repeated = await refused(mode);
    await waitFor("the repeated refusal to end", () => ended(repeated.deliveryId), 30_000);
    pass(
      `A ${mode} refusal shows the matching recovery message after three retries`,
      refusedOpens() - refusedBefore === 4 &&
        status(repeated.deliveryId) === "failed" &&
        prompts() === before + 1 &&
        mailbox.getDelivery(repeated.deliveryId)?.delivery.error === sourceText(key),
    );
  }
  pass(
    "Stop cancels the queued retry",
    agents.listRoutineRuns(ref).some((run) => run.id === cancelled.id && run.status === "cancelled"),
  );
  const settings = await refused("settings");
  await waitFor("model selection to exhaust its retries", () => ended(settings.deliveryId), 30_000);
  pass(
    "Opening a session does not reset the retry count before model selection",
    fakeEntries().filter((entry) => entry.event === "settings-refused").length === 4 &&
      status(settings.deliveryId) === "failed" &&
      prompts() === before + 1,
  );
  const beforeAuth = refusedOpens();
  const auth = await refused("auth");
  await waitFor("the sign-in failure", () => ended(auth.deliveryId), 10_000);
  pass("A sign-in refusal is not retried", refusedOpens() === beforeAuth + 1 && status(auth.deliveryId) === "failed");
  const sent = await refused("prompt");
  await waitFor("the prompt failure", () => ended(sent.deliveryId), 10_000);
  pass(
    "The same error after dispatch does not repeat the prompt",
    prompts() === before + 2 && status(sent.deliveryId) === "failed",
  );
  await rm(failureMode);

  await writeFile(failureMode, "resume");
  const resumed = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: scheduled.id }));
  assert.ok(resumed.deliveryId);
  const resumedId = resumed.deliveryId;
  await waitFor(
    "the idle session to reopen",
    () => fakeEntries().some((entry) => entry.event === "resume-refused") || ended(resumedId),
    10_000,
  );
  await rm(failureMode);
  await waitFor("the repeated run to finish", () => ended(resumedId), 15_000);
  pass(
    "An idle routine session retries before sending one prompt",
    fakeEntries().some((entry) => entry.event === "resume-refused") &&
      status(resumedId) === "completed" &&
      prompts() === before + 3,
  );

  for (const mode of ["key", "401", "402", "403", "429"] as const) {
    const attempts = refusedOpens();
    const denied = await refused(mode);
    await waitFor("the request refusal", () => ended(denied.deliveryId), 20_000);
    pass(
      `A service error with ${mode} evidence is not retried`,
      refusedOpens() === attempts + 1 && status(denied.deliveryId) === "failed",
    );
  }
  await rm(failureMode);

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
  await rm(holdNew);
  let unconfirmed = false;
  agents.on("event", (event) => {
    if (event.type === "error" && event.code === "delivery_start_unconfirmed") unconfirmed = true;
  });
  simulateTimeout = true;
  const uncertain = await runCauseEffect(agents.testRoutine(ref));
  assert.ok(uncertain.deliveryId);
  await waitFor("an unconfirmed turn start", () => unconfirmed, 10_000);
  pass(
    "A turn timeout stays unconfirmed instead of returning to the queue",
    timeoutStarts === 1 && status(uncertain.deliveryId) === "starting",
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
