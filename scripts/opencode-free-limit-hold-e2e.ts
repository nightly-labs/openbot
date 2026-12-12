import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { installFakeAgent, readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-free-limit-hold-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-opencode-free-limit-hold-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const control = join(root, "control");
const logPath = join(root, "fake.jsonl");
const executable = join(root, "opencode", "bin", "opencode");
const RESET_WAIT_MS = 75_000;

process.env.HOME = home;
for (const [name, folder] of [
  ["XDG_CONFIG_HOME", ".config"],
  ["XDG_DATA_HOME", ".local/share"],
  ["XDG_STATE_HOME", ".local/state"],
  ["XDG_CACHE_HOME", ".cache"],
] as const)
  process.env[name] = join(home, folder);
process.env.OPENBOT_OPENCODE_PATH = executable;
mkdirSync(home, { recursive: true });
mkdirSync(control, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

interface FakeLine {
  event: string;
  text?: string;
}

interface HeldReport {
  statusWhileLimited: string;
  limitedInSnapshot: boolean;
  finalStatus: string;
  shownErrors: number;
}

interface Report {
  passed: boolean;
  failures: string[];
  chat?: HeldReport;
  routine?: HeldReport;
  budget?: { status: string; error: string | null };
  noReset?: { status: string; resetsAt: number | null };
  error?: string;
  fake?: FakeLine[];
}

const report: Report = { passed: false, failures: [] };
const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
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

async function waitFor<T>(label: string, read: () => Promise<T | null | undefined | false>, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 50));
  }
}

const fakeLines = () => readJsonl<FakeLine>(logPath);
const setLimit = (data: { errorName: string; retryAfterMs?: number } | null) => {
  const file = join(control, "limit.json");
  if (data) writeFileSync(file, JSON.stringify(data));
  else rmSync(file, { force: true });
};
const limitedPrompt = async (text: string) =>
  (await fakeLines()).some((line) => line.event === "limited" && line.text?.includes(text));
const answeredPrompt = async (text: string) =>
  (await fakeLines()).some((line) => line.event === "answered" && line.text?.includes(text));

await installFakeAgent(executable, "opencode-free-limit", { FAKE_LOG: logPath, FAKE_CONTROL: control });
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
const events: AgentEvent[] = [];
agents.on("event", (event) => events.push(event));

const freeLimitText = sourceText("error.provider.opencodeFreeLimit");
const shownErrors = (agentId: string, since: number) =>
  events
    .slice(since)
    .filter((event) => event.type === "error" && event.agentId === agentId && event.message === freeLimitText).length;
const limitedInSnapshot = (agentId: string) =>
  (agents.getRuntimeSnapshot().usageLimits ?? []).some((limit) => limit.agentId === agentId);
const deliveryStatus = (deliveryId: string) => mailbox.getDelivery(deliveryId)?.delivery.status ?? "missing";

try {
  await runCauseEffect(agents.initialize());
  await waitFor("OpenCode models", async () => agents.listModels().some((model) => model.provider === "opencode"));
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Free limit",
      description: "Checks that a free model limit holds the work.",
      avatarSeed: "free-limit",
      avatarHue: null,
      initialMessage: "First message.",
    }),
  );
  await waitFor("the first turn to answer", () => answeredPrompt("First message."));

  const chatSince = events.length;
  setLimit({ errorName: "provider.free-limit", retryAfterMs: 1_000 });
  const receipt = await runCauseEffect(
    agents.sendMessage({ agentId: agent.id, text: "Held chat.", attachmentDraftIds: [] }),
  );
  const chatDelivery = receipt.deliveries[0]?.id ?? "";
  await waitFor("the chat message to reach the limit", () => limitedPrompt("Held chat."));
  await waitFor("the agent to wait for the limit", async () => limitedInSnapshot(agent.id));
  const chatWhileLimited = deliveryStatus(chatDelivery);
  const chatLimited = limitedInSnapshot(agent.id);
  setLimit(null);
  await waitFor(
    "the held chat message to run after the reset",
    async () => ["completed", "failed"].includes(deliveryStatus(chatDelivery)),
    RESET_WAIT_MS,
  );
  report.chat = {
    statusWhileLimited: chatWhileLimited,
    limitedInSnapshot: chatLimited,
    finalStatus: deliveryStatus(chatDelivery),
    shownErrors: shownErrors(agent.id, chatSince),
  };
  if (chatWhileLimited !== "queued") report.failures.push(`The chat message was ${chatWhileLimited} at the limit.`);
  if (report.chat.finalStatus !== "completed") report.failures.push("The held chat message did not complete.");
  if (!(await answeredPrompt("Held chat."))) report.failures.push("OpenCode did not get the held message again.");
  if (report.chat.shownErrors !== 1)
    report.failures.push(`The free-limit text showed ${report.chat.shownErrors} times.`);

  const routine = agents.createRoutine({
    agentId: agent.id,
    name: "Hourly check",
    instruction: "Held routine.",
    active: true,
    timezone: "UTC",
    schedule: { kind: "daily", time: "03:00" },
    limitPolicy: "wait",
  });
  const routineSince = events.length;
  setLimit({ errorName: "provider.free-limit", retryAfterMs: 1_000 });
  const run = await runCauseEffect(agents.testRoutine({ agentId: agent.id, routineId: routine.id }));
  const runStatus = () =>
    agents.listRoutineRuns({ agentId: agent.id, routineId: routine.id }).find((entry) => entry.id === run.id)?.status ??
    "missing";
  await waitFor("the routine run to reach the limit", () => limitedPrompt("Held routine."));
  await waitFor("the agent to wait for the limit", async () => limitedInSnapshot(agent.id));
  const routineWhileLimited = runStatus();
  const routineLimited = limitedInSnapshot(agent.id);
  setLimit(null);
  await waitFor(
    "the held routine run to finish",
    async () => ["succeeded", "failed", "needs-attention"].includes(runStatus()),
    RESET_WAIT_MS,
  );
  report.routine = {
    statusWhileLimited: routineWhileLimited,
    limitedInSnapshot: routineLimited,
    finalStatus: runStatus(),
    shownErrors: shownErrors(agent.id, routineSince),
  };
  if (routineWhileLimited === "failed") report.failures.push("The 'wait' routine run failed at the limit.");
  if (report.routine.finalStatus !== "succeeded") report.failures.push("The held routine run did not succeed.");

  setLimit({ errorName: "provider.budget-limit" });
  const budgetReceipt = await runCauseEffect(
    agents.sendMessage({ agentId: agent.id, text: "Budget message.", attachmentDraftIds: [] }),
  );
  const budgetDelivery = budgetReceipt.deliveries[0]?.id ?? "";
  await waitFor("the budget-limited message to end", async () =>
    ["completed", "failed"].includes(deliveryStatus(budgetDelivery)),
  );
  report.budget = {
    status: deliveryStatus(budgetDelivery),
    error: mailbox.getDelivery(budgetDelivery)?.delivery.error ?? null,
  };
  if (report.budget.status !== "failed") report.failures.push("A spent budget did not fail the message as before.");

  setLimit({ errorName: "provider.free-limit" });
  const unknownReceipt = await runCauseEffect(
    agents.sendMessage({ agentId: agent.id, text: "Held with no reset.", attachmentDraftIds: [] }),
  );
  const unknownDelivery = unknownReceipt.deliveries[0]?.id ?? "";
  await waitFor("the message with no reset time to reach the limit", () => limitedPrompt("Held with no reset."));
  const unknownLimit = await waitFor("the agent to wait with no reset time", async () =>
    (agents.getRuntimeSnapshot().usageLimits ?? []).find((limit) => limit.agentId === agent.id),
  );
  report.noReset = { status: deliveryStatus(unknownDelivery), resetsAt: unknownLimit.resetsAt };
  if (report.noReset.status !== "queued")
    report.failures.push("A free limit with no reset time did not hold the message.");

  report.passed = report.failures.length === 0;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  report.fake = await fakeLines().catch(() => []);
} finally {
  setLimit(null);
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
