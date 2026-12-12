import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { QueueDeliveryStatus } from "@openbot/contracts/ipc";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/late-teammate-answer-e2e");

interface Report {
  checks: string[];
  passed: boolean;
}

interface Request {
  requesterId: string;
  teammateId: string;
  messageId: string;
  deliveryId: string;
}

const report: Report = { checks: [], passed: false };

async function nextMillisecond(): Promise<void> {
  const start = new Date().toISOString();
  while (new Date().toISOString() === start) await new Promise((done) => setImmediate(done));
}

async function enqueue(mailbox: MailboxStore, input: Parameters<MailboxStore["enqueue"]>[0]) {
  await nextMillisecond();
  return runCauseEffect(mailbox.enqueue(input));
}

async function runTurn(mailbox: MailboxStore, deliveryId: string, turnId: string): Promise<void> {
  await runCauseEffect(mailbox.markStarting(deliveryId));
  await runCauseEffect(mailbox.markRunning(deliveryId, turnId));
}

async function requestFromLead(mailbox: MailboxStore, name: string): Promise<Request> {
  const requesterId = `lead-${name}`;
  const teammateId = `teammate-${name}`;
  const user = await enqueue(mailbox, { sender: { kind: "user" }, recipientAgentIds: [requesterId], text: "Ask" });
  const userDelivery = user.deliveries[0]?.id;
  assert.ok(userDelivery);
  await runTurn(mailbox, userDelivery, `${requesterId}-turn-1`);
  const request = await enqueue(mailbox, {
    sender: { kind: "agent", agentId: requesterId },
    recipientAgentIds: [teammateId],
    text: "Do the work",
    idempotencyKey: `${requesterId}:${requesterId}-turn-1:request`,
  });
  await runCauseEffect(mailbox.markTerminal(userDelivery, "completed"));
  const deliveryId = request.deliveries[0]?.id;
  assert.ok(deliveryId);
  await runTurn(mailbox, deliveryId, `${teammateId}-turn-1`);
  return { requesterId, teammateId, messageId: request.messageId, deliveryId };
}

async function failWithNote(mailbox: MailboxStore, request: Request, status: "failed" | "interrupted") {
  await runCauseEffect(mailbox.markTerminal(request.deliveryId, status, "The provider stopped."));
  const noted = await runCauseEffect(
    mailbox.answerFailedRequest(
      request.deliveryId,
      () => false,
      () => true,
      true,
    ),
  );
  assert.equal(noted, request.requesterId, "OpenBot sends its failure note to the lead.");
}

async function answer(mailbox: MailboxStore, request: Request, recipientId = request.requesterId): Promise<void> {
  const reply = await enqueue(mailbox, {
    sender: { kind: "agent", agentId: request.teammateId },
    recipientAgentIds: [recipientId],
    text: "Status: done\nResult: The work is done.",
    replyToMessageId: request.messageId,
    expectsReply: false,
  });
  const replyDelivery = reply.deliveries[0]?.id;
  assert.ok(replyDelivery);
  await runTurn(mailbox, replyDelivery, `${recipientId}-reads-${replyDelivery}`);
  await runCauseEffect(mailbox.markTerminal(replyDelivery, "completed"));
}

function leadView(mailbox: MailboxStore, request: Request): { status: QueueDeliveryStatus; error: string | null } {
  const outgoing = mailbox
    .conversationMessages(request.requesterId)
    .find((message) => message.exchange?.direction === "outgoing" && message.exchange.messageId === request.messageId);
  const delivery = outgoing?.exchange?.deliveries.find((item) => item.id === request.deliveryId);
  assert.ok(delivery, "The lead's chat shows the request.");
  return { status: delivery.status, error: delivery.error ?? null };
}

async function checkLateAnswer(mailbox: MailboxStore, status: "failed" | "interrupted"): Promise<Request> {
  const request = await requestFromLead(mailbox, status);
  await failWithNote(mailbox, request, status);
  assert.equal(leadView(mailbox, request).status, status, "A failure note alone keeps the request ended.");
  report.checks.push(`${status}: the OpenBot failure note alone keeps the request ${status}`);
  await answer(mailbox, request);
  assert.deepEqual(leadView(mailbox, request), { status: "completed", error: null });
  report.checks.push(`${status}: a later real answer shows the request as completed, with no error`);
  assert.equal(mailbox.getDelivery(request.deliveryId)?.delivery.status, status, "The stored delivery stays.");
  report.checks.push(`${status}: the teammate's stored delivery keeps its ${status} status`);
  return request;
}

async function checkAnswerSentElsewhere(mailbox: MailboxStore): Promise<void> {
  const request = await requestFromLead(mailbox, "elsewhere");
  await failWithNote(mailbox, request, "failed");
  await answer(mailbox, request, "someone-else");
  assert.equal(leadView(mailbox, request).status, "failed");
  report.checks.push("An answer sent to another agent keeps the request failed");
}

async function checkRetryKept(mailbox: MailboxStore, request: Request): Promise<void> {
  const failed = mailbox.failedDeliveriesOfTurn(request.teammateId, `${request.teammateId}-turn-1`);
  assert.deepEqual(
    failed.map(({ delivery }) => delivery.id),
    [request.deliveryId],
    "Try again still finds the failed turn.",
  );
  report.checks.push("Try again still finds the teammate's failed turn");
}

const root = await mkdtemp(join(tmpdir(), "openbot-late-teammate-answer-"));
const path = join(root, "profile");
const database = new OpenBotDatabase(path);
try {
  const mailbox = new MailboxStore(path, join(root, "shared"), database);
  await runCauseEffect(mailbox.initialize());
  const failed = await checkLateAnswer(mailbox, "failed");
  const interrupted = await checkLateAnswer(mailbox, "interrupted");
  await checkAnswerSentElsewhere(mailbox);
  await checkRetryKept(mailbox, failed);
  const reopened = new MailboxStore(path, join(root, "shared"), database);
  await runCauseEffect(reopened.initialize());
  for (const request of [failed, interrupted]) {
    assert.deepEqual(leadView(reopened, request), { status: "completed", error: null });
  }
  report.checks.push("After a restart, the saved requests show as completed with no data change");
  report.passed = true;
} finally {
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
