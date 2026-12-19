import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type QueueSnapshot, type TeamMemberSummary } from "@openbot/contracts/ipc";
import {
  AGENT_PENDING_RUNTIME_CAPABILITY,
  AGENT_PENDING_RUNTIME_ROUTES,
} from "@openbot/contracts/team-protocol/agent-pending-runtime-v1";
import {
  AGENT_SESSION_SETTINGS_CAPABILITY,
  AGENT_SESSION_SETTINGS_ROUTES,
} from "@openbot/contracts/team-protocol/agent-session-settings-v1";
import { TEAM_PROTOCOL_V9 } from "@openbot/contracts/team-protocol/v9";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { HttpError } from "../src/main/team-api/http-error";
import type { TeamApiRequestContext } from "../src/main/team-api/request-context";
import { installFakeAgent, readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/routine-provider-start-switch-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-routine-provider-start-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const control = join(root, "control");
const logPath = join(root, "fake.jsonl");
const executable = join(root, "opencode", "bin", "opencode");
const ROUTINE_TEXT = "Write the morning summary.";

process.env.HOME = home;
process.env.OPENBOT_OPENCODE_PATH = executable;
process.env.OPENBOT_CODEX_PATH = join(root, "missing", "codex");
mkdirSync(home, { recursive: true });
mkdirSync(control, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { routeAgentPendingRuntime } = await import("../src/main/team-api/route-agent-pending-runtime");
const { routeAgentSessionSettings } = await import("../src/main/team-api/route-agent-session-settings");

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

interface FakeLine {
  event: string;
  text?: string;
}

const report: { passed: boolean; steps: Step[] } = { passed: false, steps: [] };

async function step<T>(name: string, run: () => Promise<T>): Promise<T> {
  process.stdout.write(`- ${name}\n`);
  try {
    const value = await run();
    report.steps.push({ name, passed: true, detail: value });
    return value;
  } catch (error) {
    report.steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}

async function waitFor<T>(
  label: string,
  read: () => T | null | undefined | false | Promise<T | null | undefined | false>,
) {
  const deadline = Date.now() + 30_000;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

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

const member: TeamMemberSummary = {
  id: "member-ada",
  username: "ada",
  email: "ada@example.com",
  name: "Ada",
  role: "owner",
  createdAt: new Date(0).toISOString(),
  disabled: false,
};

await installFakeAgent(executable, "opencode-idle-wake", { FAKE_LOG: logPath, FAKE_CONTROL: control });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "opencode",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "opencode" && provider !== "codex"),
});

const queueSnapshots: QueueSnapshot[] = [];
agents.on("event", (event) => {
  if (event.type === "queue-changed") queueSnapshots.push(structuredClone(event.snapshot));
});

const server = createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  const reply = (status: number, value: object | null) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(value));
    return "handled" as const;
  };
  const context: TeamApiRequestContext = {
    request,
    response,
    method: request.method ?? "GET",
    url,
    protocol: TEAM_PROTOCOL_V9,
    capabilities: new Set([AGENT_PENDING_RUNTIME_CAPABILITY, AGENT_SESSION_SETTINGS_CAPABILITY]),
    member,
    token: "token",
    sessionId: "session",
    sessionExpiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    fromChrome: false,
    sentMessage: () => {},
    agentLevel: () => "manage",
    json: reply,
    empty: (status) => reply(status, null),
  };
  const route =
    url.pathname === AGENT_PENDING_RUNTIME_ROUTES.update
      ? routeAgentPendingRuntime(context, agents, new Set())
      : routeAgentSessionSettings(context, { sessionSettings: agents }, new Set());
  route
    .then((outcome) => {
      if (outcome === "unmatched") reply(404, { error: "unmatched" });
    })
    .catch((error: unknown) =>
      reply(error instanceof HttpError ? error.status : 500, {
        error: error instanceof Error ? error.message : String(error),
      }),
    );
});
await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
const address = server.address();
const base = `http://127.0.0.1:${address && typeof address !== "string" ? address.port : 0}`;

async function post(path: string, body: Readonly<Record<string, string>>): Promise<{ status: number; body: unknown }> {
  const response = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json().catch(() => null) };
}

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgentProfile({ name: "Morning", description: "", avatarSeed: "morning", avatarHue: null }),
  );
  await runCauseEffect(store.updateAgent({ agentId: agent.id, provider: "codex", model: "gpt-6.3-astra" }));
  const model = await waitFor("an OpenCode model", () =>
    agents.listModels().find((candidate) => candidate.provider === "opencode"),
  );

  await step("A routine message waits because ChatGPT is not downloaded", async () => {
    const deliveryId = await runCauseEffect(
      agents.enqueueRoutineHandoff({
        run: { id: "run-1", routineId: "routine-1", routineName: "Morning", scheduledFor: new Date().toISOString() },
        agentId: agent.id,
        text: ROUTINE_TEXT,
        idempotencyKey: "routine-provider-start-switch-e2e",
      }),
    );
    const statusesOf = () =>
      queueSnapshots.map((snapshot) => snapshot.deliveries.find((delivery) => delivery.id === deliveryId)?.status);
    await waitFor("the routine message to go back to the queue after a start attempt", () => {
      const statuses = statusesOf();
      const started = statuses.indexOf("starting");
      return started !== -1 && statuses.slice(started + 1).includes("queued");
    });
    const codex = agents.getStatus().providers?.find((row) => row.id === "codex");
    if (codex?.state !== "error") throw new Error(`ChatGPT is ${codex?.state ?? "unknown"}, not missing.`);
    return { deliveryId, codex: codex.message, statuses: statusesOf() };
  });

  await step("The switch to OpenCode saved through the Team API takes effect", async () => {
    const saved = await post(AGENT_PENDING_RUNTIME_ROUTES.update, {
      agentId: agent.id,
      provider: "opencode",
      model: model.id,
      reasoningEffort: model.defaultReasoningEffort,
    });
    if (saved.status !== 200) throw new Error(`The switch was refused: ${JSON.stringify(saved)}`);
    const read = await post(AGENT_SESSION_SETTINGS_ROUTES.read, { agentId: agent.id });
    if (read.status !== 200)
      throw new Error(`The settings read right after the switch failed: ${JSON.stringify(read)}`);
    const moved = await waitFor("the agent to move to OpenCode", () => {
      const current = store.get(agent.id);
      return current?.provider === "opencode" && !current.pendingRuntime ? current : null;
    });
    return { provider: moved.provider, model: moved.model, settingsReadStatus: read.status };
  });

  await step("The routine message runs once on OpenCode", async () => {
    const prompts = await waitFor("the routine prompt on OpenCode", async () => {
      const lines = (await readJsonl<FakeLine>(logPath)).filter(
        (line) => line.event === "prompt" && line.text?.includes(ROUTINE_TEXT),
      );
      return lines.length > 0 ? lines : null;
    });
    await waitFor("the routine message to finish", () =>
      agents.listQueue(agent.id).deliveries.every((delivery) => !["queued", "starting"].includes(delivery.status)),
    );
    const again = (await readJsonl<FakeLine>(logPath)).filter(
      (line) => line.event === "prompt" && line.text?.includes(ROUTINE_TEXT),
    );
    if (again.length !== 1) throw new Error(`The routine prompt ran ${again.length} times.`);
    return { prompts: prompts.length };
  });

  report.passed = true;
} catch (error) {
  if (report.steps.every((entry) => entry.passed)) {
    report.steps.push({ name: "run", passed: false, error: error instanceof Error ? error.message : String(error) });
  }
} finally {
  server.close();
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  await rm(root, { recursive: true, force: true }).catch(() => undefined);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

process.exit(report.passed ? 0 : 1);
