import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { ToolApprovalDecision } from "../src/backend/agent/attention-registry";
import { BUILTIN_TOOL_CATALOG } from "../src/backend/agent/tool-catalog";
import { handleWhatsAppReadOnlyTool, isWhatsAppReadOnlyRequest } from "../src/backend/agent/whatsapp-read-only-tool";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MessagingStore } from "../src/backend/messaging/messaging-store";
import {
  type SenderFacts,
  senderDecision,
  type WhatsAppSenderRules,
} from "../src/backend/messaging/whatsapp/whatsapp-senders";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/agent-whatsapp-read-only-tool-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-whatsapp-read-only-tool-"));
const userData = join(root, "user-data");
const home = join(root, "home");
mkdirSync(home, { recursive: true });
mkdirSync(userData, { recursive: true });

const OWN_NUMBER = "15551230000";
const GROUP = "120363000000000001@g.us";
const CONTACT = "15557654321";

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

async function open(): Promise<{ database: OpenBotDatabase; messaging: MessagingStore }> {
  const database = new OpenBotDatabase(userData);
  await runCauseEffect(new AgentStore(userData, home, database).initialize());
  return { database, messaging: new MessagingStore(database) };
}

function rules(messaging: MessagingStore, connectionId: string): WhatsAppSenderRules {
  const senders = messaging.allowedSenders(connectionId);
  return {
    ownNumber: true,
    contacts: new Map(senders.filter((sender) => sender.kind === "contact").map((sender) => [sender.id, sender.name])),
    groups: new Set(senders.filter((sender) => sender.kind === "group").map((sender) => sender.id)),
    readOnly: new Set(senders.filter((sender) => sender.readOnly).map((sender) => sender.id)),
    everyMessage: new Set(),
  };
}

const groupMention: SenderFacts = {
  isGroup: true,
  chatJid: GROUP,
  authorNumber: "15559990000",
  contactNumber: null,
  isSelfChat: false,
  fromMe: false,
};

let opened = await open();

try {
  const whatsapp = opened.messaging.ensureConnection("whatsapp", OWN_NUMBER, "My number");
  opened.messaging.updateConnection(whatsapp.connectionId, { enabled: true });
  const discord = opened.messaging.ensureConnection("discord", "guild-1", "Guild");
  opened.messaging.updateConnection(discord.connectionId, { enabled: true });
  opened.messaging.addAllowedSender(whatsapp.connectionId, { id: GROUP, kind: "group", name: "Family" });
  opened.messaging.addAllowedSender(whatsapp.connectionId, { id: CONTACT, kind: "contact", name: "" });

  const cards: string[] = [];
  let answer: ToolApprovalDecision = "accept";
  const call = async (
    args: unknown,
    requestedByAdministrator = true,
  ): Promise<{ success: boolean; value: DynamicRecord }> => {
    const response = await Effect.runPromise(
      handleWhatsAppReadOnlyTool(
        {
          threadId: "t",
          turnId: "turn",
          callId: "c",
          namespace: "openbot",
          tool: "messaging_change_post",
          arguments: args,
        },
        {
          store: opened.messaging,
          requestedByAdministrator,
          approve: (reason) =>
            Effect.sync(() => {
              cards.push(reason);
              return answer;
            }),
        },
      ),
    );
    const item = response.contentItems[0];
    assert.ok(item && item.type === "inputText", "The answer is text.");
    const parsed = JSON.parse(item.text);
    return { success: response.success, value: isDynamicRecord(parsed) ? parsed : { text: item.text } };
  };
  const groupReadOnly = () =>
    opened.messaging.allowedSenders(whatsapp.connectionId).find((sender) => sender.id === GROUP)?.readOnly;
  const groupCard = sourceText("status.agent.whatsappReadOnly", { place: "Family", number: `+${OWN_NUMBER}` });

  await step("Agents can ask for read_only through messaging_change_post, and only for read_only", async () => {
    const entry = BUILTIN_TOOL_CATALOG.find((tool) => tool.tool === "messaging_change_post");
    assert.ok(entry, "The tool is in the catalog.");
    assert.ok(JSON.stringify(entry.inputSchema).includes('"read_only"'), "The action enum offers read_only.");
    assert.ok(entry.description.includes("read_only"));
    assert.equal(isWhatsAppReadOnlyRequest({ connection: "c", place: "p", action: "read_only" }), true);
    assert.equal(isWhatsAppReadOnlyRequest({ connection: "c", place: "p", action: "lock" }), false);
    return { described: true };
  });

  await step("Before the change, a group message that mentions the user starts a reply turn", async () => {
    assert.equal(senderDecision(rules(opened.messaging, whatsapp.connectionId), groupMention).type, "allow");
    return { decision: "allow" };
  });

  await step("A turn that no owner or admin started changes nothing and shows no card", async () => {
    const { success, value } = await call(
      { connection: whatsapp.connectionId, place: GROUP, action: "read_only" },
      false,
    );
    assert.equal(success, false);
    assert.equal(cards.length, 0);
    assert.equal(groupReadOnly(), false);
    return value;
  });

  await step("A declined card and a card that nobody answers change nothing", async () => {
    answer = "decline";
    const declined = await call({ connection: whatsapp.connectionId, place: GROUP, action: "read_only" });
    answer = "cancel";
    const cancelled = await call({ connection: whatsapp.connectionId, place: GROUP, action: "read_only" });
    answer = "accept";
    assert.equal(declined.value.status, "declined");
    assert.equal(cancelled.value.status, "cancelled");
    assert.deepEqual(cards, [groupCard, groupCard], "The card names the group and the linked number.");
    assert.equal(groupReadOnly(), false);
    return { declined: declined.value, cancelled: cancelled.value };
  });

  await step("An approved card makes the group read only, so group messages are only saved", async () => {
    const { success, value } = await call({ connection: whatsapp.connectionId, place: GROUP, action: "read_only" });
    assert.equal(success, true);
    assert.equal(value.status, "changed");
    assert.equal(groupReadOnly(), true);
    assert.equal(senderDecision(rules(opened.messaging, whatsapp.connectionId), groupMention).type, "save");
    return value;
  });

  await step("Asking again changes nothing and shows no card", async () => {
    const before = cards.length;
    const { success, value } = await call({ connection: whatsapp.connectionId, place: GROUP, action: "read_only" });
    assert.equal(success, true);
    assert.equal(value.status, "unchanged");
    assert.equal(cards.length, before);
    return value;
  });

  await step("A contact given by its chat id from messaging_list_places becomes read only", async () => {
    const { success, value } = await call({
      connection: whatsapp.connectionId,
      place: `${CONTACT}@s.whatsapp.net`,
      action: "read_only",
    });
    assert.equal(success, true);
    assert.equal(value.status, "changed");
    assert.equal(
      cards.at(-1),
      sourceText("status.agent.whatsappReadOnly", { place: `+${CONTACT}`, number: `+${OWN_NUMBER}` }),
    );
    const contact = opened.messaging.allowedSenders(whatsapp.connectionId).find((sender) => sender.id === CONTACT);
    assert.equal(contact?.readOnly, true);
    return value;
  });

  await step("The own chat, other platforms, unknown ids and extra arguments are refused with no card", async () => {
    const before = cards.length;
    const refused = [
      await call({ connection: whatsapp.connectionId, place: `${OWN_NUMBER}@s.whatsapp.net`, action: "read_only" }),
      await call({ connection: discord.connectionId, place: "channel-1", action: "read_only" }),
      await call({ connection: "messaging-missing", place: GROUP, action: "read_only" }),
      await call({ connection: whatsapp.connectionId, place: GROUP, action: "read_only", readOnly: false }),
    ];
    assert.deepEqual(
      refused.map((result) => result.success),
      [false, false, false, false],
    );
    assert.equal(cards.length, before);
    return refused.map((result) => result.value);
  });

  await step("The read only places stay read only after a restart", async () => {
    opened.database.close();
    opened = await open();
    const senders = opened.messaging.allowedSenders(whatsapp.connectionId);
    assert.deepEqual(Object.fromEntries(senders.map((sender) => [sender.id, sender.readOnly])), {
      [GROUP]: true,
      [CONTACT]: true,
    });
    return senders;
  });
  report.passed = true;
} catch (error) {
  process.exitCode = 1;
  if (!report.steps.some((entry) => !entry.passed))
    report.steps.push({ name: "setup", passed: false, error: error instanceof Error ? error.message : String(error) });
} finally {
  opened.database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify({ passed: report.passed, steps: report.steps.length })}\n`);
}
