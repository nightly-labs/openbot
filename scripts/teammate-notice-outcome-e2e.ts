import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isQueuedAgentReply, type QueueDelivery } from "@openbot/contracts/ipc";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/teammate-notice-outcome-e2e");
const LEAD = "agent-lead";

interface Check {
  name: string;
  passed: boolean;
  detail: unknown;
}

const checks: Check[] = [];
const check = (name: string, passed: boolean, detail: unknown) => checks.push({ name, passed, detail });
const root = await mkdtemp(join(tmpdir(), "openbot-notice-outcome-"));
const state = join(root, "state");
const shared = join(root, "Shared");
let error: string | undefined;

async function openMailbox(): Promise<{ database: OpenBotDatabase; mailbox: MailboxStore }> {
  const database = new OpenBotDatabase(state);
  const mailbox = new MailboxStore(state, shared, database);
  await runCauseEffect(mailbox.initialize());
  return { database, mailbox };
}

function replyFrom(mailbox: MailboxStore, teammate: string): QueueDelivery | undefined {
  return mailbox
    .listQueue(LEAD)
    .deliveries.find(
      (delivery) =>
        isQueuedAgentReply(delivery) && delivery.sender.kind === "agent" && delivery.sender.agentId === teammate,
    );
}

const shape = (delivery: QueueDelivery | undefined) =>
  delivery && {
    text: delivery.text.split("\n").slice(0, 2),
    expectsReply: delivery.expectsReply,
    requestOutcome: delivery.requestOutcome,
  };

try {
  const first = await openMailbox();
  const { mailbox } = first;
  const ask = async (teammate: string, ending: "failed" | "interrupted" | null) => {
    const receipt = await runCauseEffect(
      mailbox.enqueue({ sender: { kind: "agent", agentId: LEAD }, recipientAgentIds: [teammate], text: "Check it." }),
    );
    const deliveryId = receipt.deliveries[0]?.id ?? "";
    if (ending) {
      await runCauseEffect(mailbox.markStarting(deliveryId));
      await runCauseEffect(mailbox.markRunning(deliveryId, `turn-${teammate}`));
      await runCauseEffect(mailbox.markTerminal(deliveryId, ending, ending === "failed" ? "The model stopped." : null));
    }
    return { deliveryId, messageId: receipt.messageId };
  };
  const restarted = await ask("agent-restarted", "interrupted");
  const failed = await ask("agent-failed", "failed");
  const answered = await ask("agent-answered", null);
  const restartedNote = await runCauseEffect(
    mailbox.answerFailedRequest(
      restarted.deliveryId,
      () => false,
      () => true,
      true,
    ),
  );
  const failedNote = await runCauseEffect(
    mailbox.answerFailedRequest(
      failed.deliveryId,
      () => false,
      () => true,
    ),
  );
  await runCauseEffect(
    mailbox.enqueue({
      sender: { kind: "agent", agentId: "agent-answered" },
      recipientAgentIds: [LEAD],
      text: "Status: done\nResult: The check passed.",
      replyToMessageId: answered.messageId,
      expectsReply: false,
    }),
  );
  const restartedReply = replyFrom(mailbox, "agent-restarted");
  const failedReply = replyFrom(mailbox, "agent-failed");
  const realReply = replyFrom(mailbox, "agent-answered");
  check(
    "the notice for a teammate turn that a restart stopped is a queued reply marked interrupted",
    restartedNote === LEAD && restartedReply?.requestOutcome === "interrupted",
    shape(restartedReply),
  );
  check(
    "the notice for a failed teammate request is a queued reply marked failed",
    failedNote === LEAD && failedReply?.requestOutcome === "failed",
    shape(failedReply),
  );
  check(
    "a real teammate reply has no request outcome",
    realReply !== undefined && realReply.requestOutcome === undefined,
    shape(realReply),
  );
  await runCauseEffect(mailbox.deleteAgentData("agent-failed"));
  const orphaned = replyFrom(mailbox, "agent-failed");
  check(
    "the failed notice stays failed after the teammate is removed with its requests",
    orphaned?.requestOutcome === "failed",
    shape(orphaned),
  );
  first.database.close();

  const second = await openMailbox();
  const reloaded = replyFrom(second.mailbox, "agent-restarted");
  check(
    "after a restart of OpenBot the stored notice keeps its mark",
    reloaded?.requestOutcome === "interrupted",
    shape(reloaded),
  );
  await runCauseEffect(second.mailbox.markStarting(reloaded?.id ?? ""));
  const started = second.mailbox.listQueue(LEAD).deliveries.find((delivery) => delivery.id === reloaded?.id);
  check(
    "the mark goes away when the lead starts to read the notice",
    started?.status === "starting" && started.requestOutcome === undefined,
    started && { status: started.status, requestOutcome: started.requestOutcome },
  );
  second.database.close();
} catch (cause) {
  error = cause instanceof Error ? (cause.stack ?? cause.message) : String(cause);
} finally {
  await rm(root, { recursive: true, force: true });
}

const passed = error === undefined && checks.length === 6 && checks.every((item) => item.passed);
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ passed, checks, error }, null, 2)}\n`);
for (const item of checks) process.stdout.write(`${item.passed ? "PASS" : "FAIL"} ${item.name}\n`);
if (error) process.stderr.write(`${error}\n`);
process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
process.exit(passed ? 0 : 1);
