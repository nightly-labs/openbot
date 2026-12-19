import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  AGENT_IDLE_THREAD_ACTIONS_CAPABILITY,
  AGENT_IDLE_THREAD_ACTIONS_CODECS,
  AGENT_IDLE_THREAD_ACTIONS_ROUTES,
} from "@openbot/contracts/team-protocol/agent-idle-thread-actions-v1";
import {
  archiveIdleAgentThread,
  deleteIdleAgentThread,
  type TeamApiRequest,
} from "@openbot/team-client/team-api-requests";
import { Effect } from "effect";
import { providerSessionsHaveBackgroundWork } from "../src/backend/agent/thread-lifecycle";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { AgentThreadStore } from "../src/backend/agent-threads/agent-thread-store";
import { AgentWaitStore } from "../src/backend/agent-waits/agent-wait-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { ProviderClientOperationError } from "../src/backend/provider-client-effects";
import { HttpError } from "../src/main/team-api/http-error";
import type { TeamApiRequestContext } from "../src/main/team-api/request-context";
import { routeAgentThreads } from "../src/main/team-api/route-agent-threads";

const out = resolve(import.meta.dirname, "../.openbot-build/agent-thread-idle-actions-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-thread-idle-actions-"));
const userData = join(root, "user-data");
const home = join(root, "home");
mkdirSync(home, { recursive: true });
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
const database = new OpenBotDatabase(userData);
let databaseOpen = true;
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, database);
const report: { passed: boolean; checks: string[]; error?: string } = { passed: false, checks: [] };
let service: AgentService | undefined;

function routeContext(
  path: string,
  input: Parameters<TeamApiRequest>[3],
  options: { capability?: boolean; access?: "chat" | "view" | "none" } = {},
): TeamApiRequestContext {
  const request = new IncomingMessage(new Socket());
  request.url = path;
  request.method = "POST";
  request.headers["openbot-protocol-version"] = "10";
  request.headers["openbot-capabilities"] = AGENT_IDLE_THREAD_ACTIONS_CAPABILITY;
  request.push(JSON.stringify(input));
  request.push(null);
  return {
    request,
    response: new ServerResponse(request),
    method: "POST",
    url: new URL(path, "http://localhost"),
    protocol: 10,
    capabilities: new Set(options.capability === false ? [] : [AGENT_IDLE_THREAD_ACTIONS_CAPABILITY]),
    member: {
      id: "fixture",
      username: "fixture",
      email: null,
      name: null,
      role: "owner",
      createdAt: "",
      disabled: false,
    },
    token: "fixture-token",
    sessionId: "fixture-session",
    sessionExpiresAt: "",
    fromChrome: false,
    sentMessage: () => {},
    agentLevel: () => options.access ?? "chat",
    json: (status) => {
      assert.equal(status, 200);
      return "handled";
    },
    empty: () => "handled",
  };
}

try {
  const providerSession = { state: "active", provider: "codex", externalSessionId: "fixture-session" } as const;
  assert.equal(
    await runCauseEffect(
      providerSessionsHaveBackgroundWork([providerSession], () => ({
        holdsBackgroundWork: () => Effect.succeed(true),
      })),
    ),
    true,
  );
  assert.equal(
    await runCauseEffect(
      providerSessionsHaveBackgroundWork([providerSession], () => ({
        holdsBackgroundWork: () => Effect.succeed(false),
      })),
    ),
    false,
  );
  assert.equal(
    await runCauseEffect(
      providerSessionsHaveBackgroundWork([providerSession], () => ({
        holdsBackgroundWork: () => Effect.fail(new ProviderClientOperationError({ cause: new Error("Unavailable") })),
      })),
    ),
    true,
  );
  assert.equal(
    await runCauseEffect(
      providerSessionsHaveBackgroundWork([{ ...providerSession, state: "inactive" }], () => ({
        holdsBackgroundWork: () => Effect.succeed(true),
      })),
    ),
    false,
  );
  report.checks.push("active provider background work and uncertain status are treated as busy");
  await runCauseEffect(store.initialize());
  await runCauseEffect(mailbox.initialize());
  service = new AgentService({ store, mailbox, browser });
  const agent = await runCauseEffect(
    store.createAgent({ name: "Fixture", description: "Fixture", avatarSeed: "fixture", avatarHue: null }),
  );
  const threads = new AgentThreadStore(database);
  const create = (title: string, origin: "user" | "agent") =>
    threads.create({ agentId: agent.id, origin, title, titleSource: origin === "user" ? "auto" : "agent" });
  const input = (taskId: string) => ({ agentId: agent.id, taskId });
  const mainThreadId = store.ensureThreadIdNow(agent.id);
  for (const id of ["main", mainThreadId]) {
    await assert.rejects(runCauseEffect(service.archiveIdleTask(input(id))));
    await assert.rejects(runCauseEffect(service.deleteIdleTask({ ...input(id), closedAt: null })));
  }
  assert.equal(store.get(agent.id)?.threadId, mainThreadId);
  report.checks.push("the main chat cannot be changed through either task action");

  const user = create("User thread", "user");
  database.persistConversationChanges({
    agentId: agent.id,
    threadId: user.threadId,
    activeTurnId: null,
    eventType: "e2e.idle-thread",
    changedMessages: [
      {
        id: "fixture-message",
        author: "assistant",
        source: "assistant",
        text: "Keep this history.",
        createdAt: new Date().toISOString(),
        status: "completed",
        attachments: [],
      },
    ],
  });
  await runCauseEffect(service.archiveIdleTask(input(user.taskId)));
  assert.ok(threads.task(user.taskId)?.closedAt);
  assert.deepEqual(database.threadMessageIds(user.threadId), ["fixture-message"]);
  await runCauseEffect(service.archiveIdleTask(input(user.taskId)));
  service.reopenTask(input(user.taskId));
  assert.equal(threads.task(user.taskId)?.closedAt, null);
  report.checks.push("user thread archives and restores");

  const task = create("Agent task", "agent");
  const receipt = await runCauseEffect(
    mailbox.enqueue({ sender: { kind: "user" }, recipientAgentIds: [agent.id], taskId: task.taskId, text: "Run" }),
  );
  const delivery = receipt.deliveries[0];
  assert.ok(delivery);
  await assert.rejects(runCauseEffect(service.archiveIdleTask(input(task.taskId))), /work or a request waiting/);
  await assert.rejects(
    runCauseEffect(service.deleteIdleTask({ ...input(task.taskId), closedAt: null })),
    /work or a request waiting/,
  );
  assert.equal(mailbox.getDelivery(delivery.id)?.delivery.status, "queued");
  assert.equal(threads.task(task.taskId)?.closedAt, null);
  report.checks.push("queued work is neither stopped nor archived");

  await runCauseEffect(mailbox.markStarting(delivery.id));
  await runCauseEffect(mailbox.markRunning(delivery.id, "fixture-turn"));
  await assert.rejects(runCauseEffect(service.archiveIdleTask(input(task.taskId))));
  await assert.rejects(
    runCauseEffect(service.deleteIdleTask({ ...input(task.taskId), closedAt: null })),
    /work or a request waiting/,
  );
  assert.equal(mailbox.getDelivery(delivery.id)?.delivery.status, "running");
  assert.equal(threads.task(task.taskId)?.closedAt, null);
  report.checks.push("running work is neither stopped nor deleted");
  await runCauseEffect(mailbox.markTerminal(delivery.id, "completed"));
  const waits = new AgentWaitStore({ database });
  const wait = waits.open({
    agentId: agent.id,
    requestMessageId: delivery.id,
    requestText: "Run",
    note: "Wait for the result",
    routineId: null,
  });
  await assert.rejects(runCauseEffect(service.archiveIdleTask(input(task.taskId))));
  await assert.rejects(
    runCauseEffect(service.deleteIdleTask({ ...input(task.taskId), closedAt: null })),
    /work or a request waiting/,
  );
  assert.ok(waits.get(agent.id, wait.id));
  assert.equal(threads.task(task.taskId)?.closedAt, null);
  report.checks.push("an open wait remains intact");

  waits.delete(agent.id, wait.id);
  const receiptOfArchive = await runCauseEffect(service.archiveIdleTask(input(task.taskId)));
  assert.equal(threads.task(task.taskId)?.closedAt, receiptOfArchive.closedAt);
  await runCauseEffect(service.deleteIdleTask({ ...input(task.taskId), ...receiptOfArchive }));
  assert.equal(threads.task(task.taskId), null);
  report.checks.push("an idle agent task archives and deletes");

  const remote = create("Joined server thread", "user");
  const remoteInput = input(remote.taskId);
  for (const path of Object.values(AGENT_IDLE_THREAD_ACTIONS_ROUTES)) {
    const body = path === AGENT_IDLE_THREAD_ACTIONS_ROUTES.delete ? { ...remoteInput, closedAt: null } : remoteInput;
    await assert.rejects(
      routeAgentThreads(routeContext(path, body, { capability: false }), service, new Set()),
      (error) => error instanceof HttpError && error.status === 400,
    );
    await assert.rejects(
      routeAgentThreads(routeContext(path, body, { access: "none" }), service, new Set()),
      (error) => error instanceof HttpError && error.status === 403,
    );
    await assert.rejects(
      routeAgentThreads(routeContext(path, body, { access: "view" }), service, new Set()),
      (error) => error instanceof HttpError && error.status === 403,
    );
    await assert.rejects(
      routeAgentThreads(routeContext(path, body), service, new Set([agent.id])),
      (error) => error instanceof HttpError && error.status === 404,
    );
    await assert.rejects(
      routeAgentThreads(routeContext(path, { ...body, taskId: "" }), service, new Set()),
      (error) => error instanceof HttpError && error.status === 400,
    );
  }
  const joined: TeamApiRequest = async (method, path, decode, body) => {
    assert.equal(method, "POST");
    const codec = AGENT_IDLE_THREAD_ACTIONS_CODECS.get(path);
    assert.ok(codec);
    assert.deepEqual(codec.request(body), body);
    let response: unknown;
    const context: TeamApiRequestContext = {
      ...routeContext(path, body),
      json: (status, data) => {
        assert.equal(status, 200);
        response = data;
        return "handled";
      },
    };
    assert.equal(await routeAgentThreads(context, service, new Set()), "handled");
    return decode(codec.response(200, response));
  };
  const first = await runCauseEffect(archiveIdleAgentThread(joined, remoteInput));
  assert.equal(threads.task(remote.taskId)?.closedAt, first.closedAt);
  const oldDelete = { ...remoteInput, ...first };
  service.reopenTask(remoteInput);
  await assert.rejects(runCauseEffect(deleteIdleAgentThread(joined, oldDelete)));
  assert.equal(threads.task(remote.taskId)?.closedAt, null);
  const second = await runCauseEffect(archiveIdleAgentThread(joined, remoteInput));
  assert.notEqual(first.closedAt, second.closedAt);
  await assert.rejects(runCauseEffect(deleteIdleAgentThread(joined, oldDelete)));
  assert.equal(threads.task(remote.taskId)?.closedAt, second.closedAt);
  await assert.rejects(
    routeAgentThreads(routeContext(AGENT_IDLE_THREAD_ACTIONS_ROUTES.delete, remoteInput), service, new Set()),
    (e) => e instanceof HttpError && e.status === 400,
  );
  report.checks.push("a delayed or incomplete deletion cannot remove a restored or re-archived thread");
  await runCauseEffect(deleteIdleAgentThread(joined, { ...remoteInput, ...second }));
  assert.equal(threads.task(remote.taskId), null);
  report.checks.push("the mobile and web client archives and deletes through guarded joined-server routes");

  const completedRoutine = threads.create({
    agentId: agent.id,
    origin: "agent",
    title: "Completed routine",
    titleSource: "agent",
    routineId: "completed-fixture-routine",
  });
  await runCauseEffect(deleteIdleAgentThread(joined, { ...input(completedRoutine.taskId), closedAt: null }));
  assert.equal(threads.task(completedRoutine.taskId), null);
  report.checks.push("the joined client deletes an idle routine thread without first archiving it in the UI");

  const routine = threads.create({
    agentId: agent.id,
    origin: "agent",
    title: "Routine thread",
    titleSource: "agent",
    routineId: "fixture-routine",
  });
  await runCauseEffect(service.archiveIdleTask(input(routine.taskId)));
  assert.ok(threads.task(routine.taskId)?.closedAt);
  await runCauseEffect(service.archiveIdleTask(input(user.taskId)));
  const full = Array.from({ length: INPUT_LIMITS.agentTasks }, (_, index) => create(`Slot ${index}`, "user"));
  const oldest = full[0];
  assert.ok(oldest);
  const next = { ...input(user.taskId), messageId: "fixture-message", requestId: "fixture-branch" };
  assert.equal(threads.openTaskIds(agent.id).length, INPUT_LIMITS.agentTasks);
  await assert.rejects(runCauseEffect(service.branchTask(next, "fixture")), /open threads/);
  await runCauseEffect(service.archiveIdleTask(input(oldest.taskId)));
  assert.equal(threads.openTaskIds(agent.id).length, INPUT_LIMITS.agentTasks - 1);
  const created = await runCauseEffect(service.branchTask(next, "fixture"));
  assert.ok(threads.openTaskIds(agent.id).includes(created.id));
  assert.equal(threads.openTaskIds(agent.id).length, INPUT_LIMITS.agentTasks);
  assert.ok(threads.task(oldest.taskId)?.closedAt);
  report.checks.push("at the open-thread limit one archive frees a slot for a new thread");
  await runCauseEffect(service.stop());
  service = undefined;
  database.close();
  databaseOpen = false;
  const reopened = new OpenBotDatabase(userData);
  try {
    await runCauseEffect(reopened.initialize());
    const restoredThreads = new AgentThreadStore(reopened);
    assert.ok(restoredThreads.task(user.taskId)?.closedAt);
    assert.ok(restoredThreads.task(routine.taskId)?.closedAt);
    assert.equal(restoredThreads.task(task.taskId), null);
    assert.equal(restoredThreads.task(remote.taskId), null);
    assert.equal(restoredThreads.task(completedRoutine.taskId), null);
    assert.deepEqual(reopened.threadMessageIds(user.threadId), ["fixture-message"]);
  } finally {
    reopened.close();
  }
  report.checks.push("user and routine archives, deleted task, and retained history survive reopening the database");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.stack : String(error);
  process.exitCode = 1;
} finally {
  if (service) await runCauseEffect(service.stop()).catch(() => undefined);
  if (databaseOpen) database.close();
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
