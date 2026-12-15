import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { AgentThreadStore } from "../src/backend/agent-threads/agent-thread-store";
import { AgentWaitStore } from "../src/backend/agent-waits/agent-wait-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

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
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, database);
const report: { passed: boolean; checks: string[]; error?: string } = { passed: false, checks: [] };
let service: AgentService | undefined;

try {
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

  const user = create("User thread", "user");
  await runCauseEffect(service.archiveIdleTask(input(user.taskId)));
  assert.ok(threads.task(user.taskId)?.closedAt);
  service.reopenTask(input(user.taskId));
  assert.equal(threads.task(user.taskId)?.closedAt, null);
  report.checks.push("user thread archives and restores");

  const task = create("Agent task", "agent");
  const receipt = await runCauseEffect(
    mailbox.enqueue({ sender: { kind: "user" }, recipientAgentIds: [agent.id], taskId: task.taskId, text: "Run" }),
  );
  const delivery = receipt.deliveries[0];
  assert.ok(delivery);
  await assert.rejects(runCauseEffect(service.archiveIdleTask(input(task.taskId))));
  await assert.rejects(runCauseEffect(service.deleteIdleTask(input(task.taskId))));
  assert.equal(mailbox.getDelivery(delivery.id)?.delivery.status, "queued");
  assert.equal(threads.task(task.taskId)?.closedAt, null);
  report.checks.push("queued work is neither stopped nor archived");

  await runCauseEffect(mailbox.markStarting(delivery.id));
  await runCauseEffect(mailbox.markRunning(delivery.id, "fixture-turn"));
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
  await assert.rejects(runCauseEffect(service.deleteIdleTask(input(task.taskId))));
  assert.ok(waits.get(agent.id, wait.id));
  assert.equal(threads.task(task.taskId)?.closedAt, null);
  report.checks.push("an open wait remains intact");

  waits.delete(agent.id, wait.id);
  await runCauseEffect(service.archiveIdleTask(input(task.taskId)));
  assert.ok(threads.task(task.taskId)?.closedAt);
  await runCauseEffect(service.deleteIdleTask(input(task.taskId)));
  assert.equal(threads.task(task.taskId), null);
  report.checks.push("an idle agent task archives and deletes");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.stack : String(error);
  process.exitCode = 1;
} finally {
  if (service) await runCauseEffect(service.stop()).catch(() => undefined);
  database.close();
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
