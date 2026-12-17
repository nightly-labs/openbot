import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentContextState } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { installFakeAgent, readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-compaction-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-opencode-compaction-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const logPath = join(root, "fake.jsonl");
const executable = join(root, "opencode", "bin", "opencode");
const COMPACTED_TOKENS = 20_000;

process.env.HOME = home;
process.env.OPENBOT_OPENCODE_PATH = executable;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

interface FakeLine {
  event: string;
  sessionId?: string;
  text?: string;
  blocks?: number;
  failed?: boolean;
}

interface Report {
  passed: boolean;
  failures: string[];
  automatic?: { compaction: AgentContextState["compaction"]; usedTokens: number | null };
  manual?: { compaction: AgentContextState["compaction"]; usedTokens: number | null };
  failed?: { compaction: AgentContextState["compaction"]; errors: string[] };
  alreadyCompact?: { compactions: AgentContextState["compaction"][]; errors: string[] };
  tooSmall?: { compaction: AgentContextState["compaction"]; errors: { code: string; message: string }[] };
  fake?: FakeLine[];
  error?: string;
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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

await installFakeAgent(executable, "opencode-compaction", { FAKE_LOG: logPath });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const errors: { agentId: string | undefined; code: string; message: string }[] = [];
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "opencode",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "opencode"),
  cacheExpiryCompaction: () => false,
});
agents.on("event", (event) => {
  if (event.type === "error") errors.push({ agentId: event.agentId, code: event.code, message: event.message });
});
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
const contextState = (agentId: string): AgentContextState | undefined =>
  agents.getRuntimeSnapshot().contextStates?.find((state) => state.agentId === agentId);
const finished = (agentId: string, previous: string | null = null) => {
  const compaction = contextState(agentId)?.compaction;
  return compaction && compaction.status !== "running" && compaction.id !== previous ? compaction : null;
};
const fake = () => readJsonl<FakeLine>(logPath);

try {
  await runCauseEffect(agents.initialize());
  const full = await runCauseEffect(
    agents.createAgent({
      name: "Full context",
      description: "Checks that OpenCode compacts in its own session.",
      avatarSeed: "opencode-compaction",
      avatarHue: null,
      initialMessage: "Fill first.",
    }),
  );
  const automatic = await waitFor("the automatic compaction to end", () => idle(full.id) && finished(full.id));
  report.automatic = { compaction: automatic, usedTokens: contextState(full.id)?.usage?.usedTokens ?? null };
  if (automatic.status !== "completed") report.failures.push(`The automatic compaction ${automatic.status}.`);
  if (report.automatic.usedTokens !== COMPACTED_TOKENS)
    report.failures.push(`The usage after the compaction is ${report.automatic.usedTokens}, not ${COMPACTED_TOKENS}.`);

  await runCauseEffect(agents.compactAgentContext(full.id));
  const manual = await waitFor("the manual compaction to end", () => idle(full.id) && finished(full.id, automatic.id));
  report.manual = { compaction: manual, usedTokens: contextState(full.id)?.usage?.usedTokens ?? null };
  if (manual.status !== "completed") report.failures.push(`The manual compaction ${manual.status}.`);

  const failing = await runCauseEffect(
    agents.createAgent({
      name: "Failing compaction",
      description: "Checks a failed OpenCode compaction.",
      avatarSeed: "opencode-compaction-failure",
      avatarHue: null,
      initialMessage: "Fail first.",
    }),
  );
  const failed = await waitFor("the failed compaction to end", () => idle(failing.id) && finished(failing.id));
  report.failed = {
    compaction: failed,
    errors: errors.filter((error) => error.agentId === failing.id).map((error) => error.code),
  };
  if (failed.status !== "failed") report.failures.push(`The failed compaction shows ${failed.status}.`);
  if (!report.failed.errors.includes("context_compaction_failed"))
    report.failures.push("The failed compaction did not report context_compaction_failed.");

  const compact = await runCauseEffect(
    agents.createAgent({
      name: "Already compact",
      description: "Checks a manual compaction that OpenCode has nothing for.",
      avatarSeed: "opencode-compaction-no-op",
      avatarHue: null,
      initialMessage: "Already compact.",
    }),
  );
  await waitFor("the first reply of the compact chat", () => idle(compact.id) && contextState(compact.id)?.usage);
  const noOps: NonNullable<AgentContextState["compaction"]>[] = [];
  for (const attempt of [1, 2]) {
    await runCauseEffect(agents.compactAgentContext(compact.id));
    const previous = noOps.at(-1)?.id ?? null;
    noOps.push(
      await waitFor(
        `manual compaction ${attempt} of the compact chat`,
        () => idle(compact.id) && finished(compact.id, previous),
      ),
    );
  }
  report.alreadyCompact = {
    compactions: noOps,
    errors: errors.filter((error) => error.agentId === compact.id).map((error) => error.code),
  };
  if (noOps.some((compaction) => compaction.status !== "completed"))
    report.failures.push("A compaction with nothing to compact did not show as completed.");
  if (report.alreadyCompact.errors.length > 0)
    report.failures.push(`The compact chat reported ${report.alreadyCompact.errors.join(", ")}.`);

  const tooSmall = await runCauseEffect(
    agents.createAgent({
      name: "Window too small",
      description: "Checks a full chat that OpenCode cannot compact.",
      avatarSeed: "opencode-compaction-too-small",
      avatarHue: null,
      initialMessage: "Too small.",
    }),
  );
  const tooFull = await waitFor("the full chat's compaction to end", () => idle(tooSmall.id) && finished(tooSmall.id));
  report.tooSmall = {
    compaction: tooFull,
    errors: errors.filter((error) => error.agentId === tooSmall.id).map(({ code, message }) => ({ code, message })),
  };
  if (tooFull.status !== "failed") report.failures.push(`The full chat's compaction shows ${tooFull.status}.`);
  const tooSmallText = sourceText("error.provider.opencodeContextTooSmall");
  const tooSmallErrors = report.tooSmall.errors.filter((error) => error.code === "context_compaction_failed");
  if (tooSmallErrors.length !== 1 || tooSmallErrors[0]?.message !== tooSmallText)
    report.failures.push("The full chat did not report one context_compaction_failed with the context-too-small text.");

  const lines = await fake();
  report.fake = lines;
  const compacts = lines.filter((line) => line.event === "compact");
  const prompted = new Set(lines.filter((line) => line.event === "prompt").map((line) => line.sessionId));
  const lastPrompt = lines.findLastIndex((line) => line.event === "prompt");
  const opensAfterPrompt = lines.slice(lastPrompt + 1).filter((line) => line.event === "session-new").length;
  if (prompted.size !== 4) report.failures.push(`OpenCode got messages in ${prompted.size} sessions, not 4.`);
  if (opensAfterPrompt !== 0) report.failures.push(`OpenCode opened ${opensAfterPrompt} sessions after a compaction.`);
  if (compacts.length !== 6) report.failures.push(`OpenCode got ${compacts.length} compactions, not 6.`);
  if (compacts.some((line) => line.blocks !== 1 || line.text !== "/compact"))
    report.failures.push("A compaction prompt was not the bare /compact command.");
  if (compacts.some((line) => !prompted.has(line.sessionId)))
    report.failures.push("A compaction did not run in the session of its agent.");
  report.passed = report.failures.length === 0;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
