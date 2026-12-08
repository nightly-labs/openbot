import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type QueueDelivery, type TeamMemberSummary } from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { TEAM_PROTOCOL_VERSION_HEADER } from "@openbot/contracts/team-protocol/v1";
import { TEAM_PROTOCOL_V9 } from "@openbot/contracts/team-protocol/v9";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { HttpError } from "../src/main/team-api/http-error";
import type { TeamApiRequestContext } from "../src/main/team-api/request-context";
import { installFakeAgent, readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-background-turn-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-opencode-idle-wake-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const control = join(root, "control");
const logPath = join(root, "fake.jsonl");
const executable = join(root, "opencode", "bin", "opencode");
const IDLE_MS = 1_500;
const SEND_WAIT_MS = 5_000;

process.env.HOME = home;
process.env.OPENBOT_OPENCODE_PATH = executable;
mkdirSync(home, { recursive: true });
mkdirSync(control, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { routeAgentConversation } = await import("../src/main/team-api/route-agent-conversation");

interface FakeLine {
  event: string;
  pid: number;
  text?: string;
}

interface Sent {
  status: number;
  deliveryId: string | null;
  error: string | null;
  ms: number;
}

interface Report {
  passed: boolean;
  failures: string[];
  slowWake?: {
    sends: Sent[];
    readyBeforeAnswer: boolean;
    storedWhileStarting: string[];
    startsDuringWake: number;
    prompts: string[];
    statuses: string[];
  };
  failedWake?: { send: Sent; status: string | null; error: string | null };
  afterFailure?: { send: Sent; stored: boolean };
  error?: string;
  queue?: { text: string; status: string; error: string | null }[];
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

const member: TeamMemberSummary = {
  id: "member-ada",
  username: "ada",
  email: "ada@example.com",
  name: "Ada",
  role: "owner",
  createdAt: new Date(0).toISOString(),
  disabled: false,
};

async function waitFor<T>(label: string, read: () => Promise<T | null | undefined | false>, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

const fakeLines = () => readJsonl<FakeLine>(logPath);
const running = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const setFlag = (name: string, on: boolean) => {
  if (on) writeFileSync(join(control, name), "");
  else rmSync(join(control, name), { force: true });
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
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "opencode"),
  providerIdleRelease: { afterMs: IDLE_MS, checkMs: 100 },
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
    capabilities: new Set(),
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
  const agentId = decodeURIComponent(url.pathname.split("/")[3] ?? "");
  routeAgentConversation(context, { agentId, action: "messages" }, { agents }).catch((error: unknown) =>
    reply(error instanceof HttpError ? error.status : 500, {
      error: error instanceof Error ? error.message : String(error),
    }),
  );
});
await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
const address = server.address();
const base = `http://127.0.0.1:${address && typeof address !== "string" ? address.port : 0}`;

async function post(agentId: string, text: string, clientMessageId: string): Promise<Sent> {
  const startedAt = Date.now();
  try {
    const response = await fetch(`${base}${TEAM_API_ROUTES.agent.messages(agentId)}`, {
      method: "POST",
      headers: { "content-type": "application/json", [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V9) },
      body: JSON.stringify({ text, clientMessageId }),
      signal: AbortSignal.timeout(SEND_WAIT_MS),
    });
    const body = await response.json();
    const deliveries = isDynamicRecord(body) && Array.isArray(body.deliveries) ? body.deliveries : [];
    const first = deliveries[0];
    return {
      status: response.status,
      deliveryId: isDynamicRecord(first) && isString(first.id) ? first.id : null,
      error: isDynamicRecord(body) && isString(body.error) ? body.error : null,
      ms: Date.now() - startedAt,
    };
  } catch (error) {
    return { status: 0, deliveryId: null, error: String(error), ms: Date.now() - startedAt };
  }
}

const deliveries = (agentId: string, text: string): QueueDelivery[] =>
  agents.listQueue(agentId).deliveries.filter((delivery) => delivery.text === text);
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));

async function idleStop(): Promise<void> {
  const pids = (await fakeLines()).filter((line) => line.event === "ready").map((line) => line.pid);
  const last = pids.at(-1);
  if (last === undefined) throw new Error("OpenCode never started.");
  await waitFor("OpenCode to stop after the idle time", async () => !running(last));
}

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Idle wake",
      description: "Checks a message sent after OpenCode stopped for idleness.",
      avatarSeed: "idle-wake",
      avatarHue: null,
      initialMessage: "First message.",
    }),
  );
  await waitFor(
    "the first turn to end",
    async () => (await fakeLines()).some((line) => line.event === "prompt") && idle(agent.id),
  );

  await idleStop();
  setFlag("hold", true);
  const startsBefore = (await fakeLines()).filter((line) => line.event === "start").length;
  const sends = await Promise.all([
    post(agent.id, "Wake one.", "client-one"),
    post(agent.id, "Wake two.", "client-two"),
    post(agent.id, "Wake one.", "client-one"),
  ]);
  const readyBeforeAnswer = (await fakeLines()).filter((line) => line.event === "ready").length > 1;
  const storedWhileStarting = ["Wake one.", "Wake two."].flatMap((text) =>
    deliveries(agent.id, text).map((delivery) => `${text} ${delivery.status}`),
  );
  setFlag("go", true);
  await waitFor(
    "both woken messages to end",
    async () =>
      idle(agent.id) &&
      ["Wake one.", "Wake two."].every((text) => deliveries(agent.id, text).some((item) => item.status !== "queued")),
  );
  const lines = await fakeLines();
  report.slowWake = {
    sends,
    readyBeforeAnswer,
    storedWhileStarting,
    startsDuringWake: lines.filter((line) => line.event === "start").length - startsBefore,
    prompts: lines.filter((line) => line.event === "prompt").map((line) => line.text ?? ""),
    statuses: ["Wake one.", "Wake two."].flatMap((text) => deliveries(agent.id, text).map((item) => item.status)),
  };
  const [one, two, oneAgain] = sends;
  if (!sends.every((sent) => sent.status === 202))
    report.failures.push("A send after the idle stop did not return before OpenCode was ready.");
  if (readyBeforeAnswer) report.failures.push("OpenCode was ready before the sends returned.");
  if (storedWhileStarting.length !== 2)
    report.failures.push("The two messages were not stored once each while OpenCode started.");
  if (!one?.deliveryId || one.deliveryId !== oneAgain?.deliveryId || one.deliveryId === two?.deliveryId)
    report.failures.push("The repeated send did not return the first delivery.");
  if (report.slowWake.startsDuringWake !== 1)
    report.failures.push(`OpenCode started ${report.slowWake.startsDuringWake} times for one wake.`);
  if (!["Wake one.", "Wake two."].every((text) => report.slowWake?.prompts.some((prompt) => prompt.includes(text))))
    report.failures.push("OpenCode did not get both woken messages.");
  if (!report.slowWake.statuses.every((status) => status === "completed"))
    report.failures.push("A woken message did not complete.");

  await idleStop();
  setFlag("hold", false);
  setFlag("go", false);
  setFlag("fail", true);
  const failedSend = await post(agent.id, "Wake three.", "client-three");
  const failed = await waitFor("the failed wake to fail the message", async () =>
    deliveries(agent.id, "Wake three.").find((item) => item.status === "failed"),
  );
  report.failedWake = { send: failedSend, status: failed.status, error: failed.error ?? null };
  if (failedSend.status !== 202) report.failures.push("The send before a failed wake did not store the message.");
  if (!failed.error) report.failures.push("The failed wake left the message with no error.");

  const afterFailure = await post(agent.id, "Wake four.", "client-four");
  report.afterFailure = { send: afterFailure, stored: deliveries(agent.id, "Wake four.").length > 0 };
  if (afterFailure.status === 202 || report.afterFailure.stored)
    report.failures.push("A send after a failed start did not wait for the start and return its error.");

  report.passed = report.failures.length === 0;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  report.queue = agents
    .listAgents()
    .flatMap((agent) => agents.listQueue(agent.id).deliveries)
    .map((delivery) => ({ text: delivery.text, status: delivery.status, error: delivery.error ?? null }));
  report.fake = await fakeLines();
} finally {
  server.close();
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "idle-wake-send-report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
