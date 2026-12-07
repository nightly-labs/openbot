import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { ConversationMessage } from "@openbot/contracts/ipc";
import { markdownPlainText } from "@openbot/contracts/markdown-preview-text";
import { serializeSelectionInstruction } from "@openbot/contracts/selection-instruction";
import { deliveryPromptInput } from "../src/backend/agent/delivery-content";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "reply-selection-quote-e2e");
const INSTRUCTION = "Make this shorter.";
const ANSWER = [
  "## Release plan",
  "",
  "1. Build the **desktop** app.",
  "2. Upload the `mobile` bundle.",
  "",
  "The rollout starts on Monday.",
].join("\n");
const ANSWER_LINE = "The rollout starts on Monday.";

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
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

function occurrences(text: string, part: string): number {
  return text.split(part).length - 1;
}

const root = await mkdtemp(join(tmpdir(), "openbot-reply-selection-quote-"));
const database = new OpenBotDatabase(join(root, "state"));
const store = new AgentStore(join(root, "state"), join(root, "home"), database);
const mailbox = new MailboxStore(join(root, "state"), store.sharedRoot, database);

try {
  await runCauseEffect(store.initialize());
  await runCauseEffect(mailbox.initialize());
  const agent = await runCauseEffect(
    store.createAgent({ name: "Writer", description: "Writes plans", avatarSeed: "reply-quote", avatarHue: null }),
  );
  const answer: ConversationMessage = {
    id: "agent-answer-1",
    author: "assistant",
    text: ANSWER,
    createdAt: new Date().toISOString(),
    status: "completed",
  };

  async function promptFor(text: string, replyToMessageId: string | null): Promise<string> {
    const receipt = await runCauseEffect(
      mailbox.enqueue({ sender: { kind: "user" }, recipientAgentIds: [agent.id], text, replyToMessageId }),
    );
    const delivery = receipt.deliveries[0];
    assert.ok(delivery, "The reply has a delivery.");
    const context = mailbox.getDelivery(delivery.id);
    assert.ok(context, "The delivery is stored.");
    assert.equal(context.delivery.replyToMessageId, replyToMessageId, "The delivery keeps the reply target.");
    const input = deliveryPromptInput(context, {
      agentNames: new Map(store.list().map((item) => [item.id, item.name])),
      snapshot: { agentId: agent.id, threadId: null, activeTurnId: null, revision: 0, messages: [answer] },
      routineRun: null,
    });
    await runCauseEffect(mailbox.cancel(agent.id, delivery.id));
    return input.flatMap((item) => (item.type === "text" ? [item.text] : [])).join("\n");
  }

  await step("A plain reply gives the referenced message once", async () => {
    const prompt = await promptFor(INSTRUCTION, answer.id);
    assert.equal(occurrences(prompt, ANSWER_LINE), 1, prompt);
    assert.ok(prompt.includes(`--- user reply ---\n${INSTRUCTION}`), prompt);
    return { prompt };
  });

  await step("A phone selection of the whole message gives the message once", async () => {
    const prompt = await promptFor(serializeSelectionInstruction(INSTRUCTION, markdownPlainText(ANSWER)), answer.id);
    assert.equal(occurrences(prompt, ANSWER_LINE), 1, prompt);
    assert.ok(prompt.includes(`The user is replying to message ${answer.id}.`), prompt);
    assert.ok(prompt.includes(`--- referenced message ---\n${ANSWER}`), prompt);
    assert.ok(prompt.endsWith(`--- user reply ---\n${INSTRUCTION}`), prompt);
    return { prompt };
  });

  await step("A desktop selection of the whole message, without list numbers, gives the message once", async () => {
    const selected = ["Release plan", "Build the desktop app.", "Upload the mobile bundle.", ANSWER_LINE].join("\n");
    const prompt = await promptFor(serializeSelectionInstruction(INSTRUCTION, selected), answer.id);
    assert.equal(occurrences(prompt, ANSWER_LINE), 1, prompt);
    assert.ok(prompt.endsWith(`--- user reply ---\n${INSTRUCTION}`), prompt);
    return { prompt };
  });

  await step("A partial selection keeps the full message and the quote", async () => {
    const prompt = await promptFor(serializeSelectionInstruction(INSTRUCTION, ANSWER_LINE), answer.id);
    assert.equal(occurrences(prompt, ANSWER_LINE), 2, prompt);
    assert.ok(prompt.endsWith(`--- user reply ---\n${INSTRUCTION}\n\n> ${ANSWER_LINE}`), prompt);
    return { prompt };
  });

  await step("A quote of a message that is not in the chat stays in the reply", async () => {
    const prompt = await promptFor(serializeSelectionInstruction(INSTRUCTION, ANSWER_LINE), "missing-message");
    assert.ok(prompt.includes("(The referenced message is unavailable.)"), prompt);
    assert.ok(prompt.endsWith(`> ${ANSWER_LINE}`), prompt);
    return { prompt };
  });

  report.passed = true;
} finally {
  database.close();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
}
