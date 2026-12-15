import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type ConversationMessage, type ConversationPage, isConversationMessage } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import {
  legacyTeamCapabilities,
  TEAM_BOOTSTRAP_CAPABILITIES,
  TEAM_CURRENT_CAPABILITIES,
  TEAM_TURN_STARTED_AT_CAPABILITY,
  teamCapabilitiesForProtocol,
} from "@openbot/contracts/team-protocol/current";
import { teamHttpCodec } from "@openbot/contracts/team-protocol/http-codecs";
import { encodeTeamProtocolV8BaseCurrentEvent } from "@openbot/contracts/team-protocol/v8-base-adapter";
import {
  createTeamProtocolV8Event,
  decodeTeamProtocolV8CurrentEvent,
  decodeTeamProtocolV8WebRtcHttpResponse,
  encodeTeamProtocolV8WebRtcHttpResponse,
} from "@openbot/contracts/team-protocol/v8-webrtc-adapter";
import { promptMessage } from "../src/backend/conversation-snapshots";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const { chatTurnSummaries, turnTimes } = await import("../apps/mobile/src/features/chat/model/turn-thinking");

const OUT = resolve(import.meta.dirname, "../.openbot-build/turn-started-at-e2e");
const AGENT = "agent-1";
const TEAMMATE = "agent-2";
const TURN = "turn-1";
const PAGE_PATH = `/v1/agents/${AGENT}/conversation-page`;
const WAIT_MS = 1_500;
const THINK_SECONDS = 140;

const steps: Array<{ step: string; result: unknown }> = [];
async function step(name: string, run: () => unknown): Promise<void> {
  try {
    steps.push({ step: name, result: (await run()) ?? "ok" });
  } catch (error) {
    steps.push({ step: name, result: { failed: error instanceof Error ? error.message : String(error) } });
    throw new Error(`${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

async function passTime(ms: number): Promise<void> {
  const until = Date.now() + ms;
  while (Date.now() < until) await new Promise((done) => setImmediate(done));
}

function agentOutput(input: ConversationMessage): ConversationMessage[] {
  const start = Date.parse(input.turnStartedAt ?? input.createdAt);
  const at = (seconds: number) => new Date(start + seconds * 1000).toISOString();
  return [
    {
      id: `${TURN}:step`,
      turnId: TURN,
      author: "assistant",
      itemType: "commentary",
      text: "Reading",
      createdAt: at(1),
      status: "completed",
    },
    {
      id: `${TURN}:assistant`,
      turnId: TURN,
      author: "assistant",
      itemType: "agentMessage",
      text: "Done",
      createdAt: at(THINK_SECONDS),
      status: "completed",
    },
  ];
}

function page(quoted: ConversationMessage, messages: ConversationMessage[]): ConversationPage {
  return {
    agentId: AGENT,
    threadId: "thread-1",
    activeTurnId: null,
    revision: 1,
    messages,
    references: { [quoted.id]: quoted },
    pageInfo: { hasOlder: false, olderCursor: null },
  };
}

function decodedMessages(value: unknown): ConversationMessage[] {
  assert.ok(isDynamicRecord(value) && Array.isArray(value.messages));
  return value.messages.map((message, index) => {
    assert.ok(isConversationMessage(message), `message ${index} does not decode`);
    return message;
  });
}

function phoneSeconds(messages: ConversationMessage[]): number | null | undefined {
  return [...chatTurnSummaries(messages, null, {}).values()][0]?.seconds;
}

const hasTurnStart = (json: string) => json.includes('"turnStartedAt"');

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const root = await mkdtemp(join(tmpdir(), "openbot-turn-started-at-"));
const path = join(root, "profile");
let database = new OpenBotDatabase(path);

try {
  let input: ConversationMessage | undefined;
  let deliveryId = "";

  await step("capability: protocol 10 clients advertise it, older protocols and bootstrap do not", () => {
    assert.ok(TEAM_CURRENT_CAPABILITIES.includes(TEAM_TURN_STARTED_AT_CAPABILITY));
    assert.ok(teamCapabilitiesForProtocol(10).includes(TEAM_TURN_STARTED_AT_CAPABILITY));
    for (const protocol of [7, 8, 9])
      assert.ok(!teamCapabilitiesForProtocol(protocol).includes(TEAM_TURN_STARTED_AT_CAPABILITY));
    assert.ok(!new Set<string>(TEAM_BOOTSTRAP_CAPABILITIES).has(TEAM_TURN_STARTED_AT_CAPABILITY));
    assert.ok(!legacyTeamCapabilities([...TEAM_CURRENT_CAPABILITIES]).includes(TEAM_TURN_STARTED_AT_CAPABILITY));
  });

  await step("host: a teammate update that waited keeps its arrival time and gets the turn start", async () => {
    const mailbox = new MailboxStore(path, join(root, "shared"), database);
    await runCauseEffect(mailbox.initialize());
    const receipt = await runCauseEffect(
      mailbox.enqueue({
        sender: { kind: "agent", agentId: TEAMMATE },
        recipientAgentIds: [AGENT],
        text: "Update",
        expectsReply: false,
      }),
    );
    deliveryId = receipt.deliveries[0]?.id ?? "";
    await passTime(WAIT_MS);
    await runCauseEffect(mailbox.markStarting(deliveryId));
    await runCauseEffect(mailbox.markRunning(deliveryId, TURN));
    input = mailbox.conversationMessages(AGENT).find((message) => message.id === deliveryId);
    assert.ok(input?.turnStartedAt, "The delivery message has the turn start.");
    assert.equal(input.turnId, TURN);
    const waited = Date.parse(input.turnStartedAt) - Date.parse(input.createdAt);
    assert.ok(waited >= WAIT_MS, `The turn start is ${waited} ms after the arrival.`);
    const context = mailbox.getDelivery(deliveryId);
    assert.ok(context);
    assert.equal("turnStart" in context.delivery, false, "The public delivery does not carry the stored start.");
    const fromRow = promptMessage(context, {
      id: deliveryId,
      turnId: TURN,
      text: "Update",
      createdAt: input.createdAt,
    });
    assert.equal(fromRow.turnStartedAt, input.turnStartedAt);
    assert.equal(
      promptMessage(context, { id: deliveryId, turnId: "other", text: "", createdAt: input.createdAt }).turnStartedAt,
      undefined,
    );
    return { createdAt: input.createdAt, turnStartedAt: input.turnStartedAt, waitedMs: waited };
  });

  await step("host: the start survives a restart of the database", async () => {
    database.close();
    database = new OpenBotDatabase(path);
    const mailbox = new MailboxStore(path, join(root, "shared"), database);
    await runCauseEffect(mailbox.initialize());
    const again = mailbox.conversationMessages(AGENT).find((message) => message.id === deliveryId);
    assert.equal(again?.turnStartedAt, input?.turnStartedAt);
  });

  assert.ok(input);
  const shown: ConversationMessage = input;
  const current = page(shown, [shown, ...agentOutput(shown)]);
  const http = teamHttpCodec(10);

  await step("phone with the field: the row counts from the turn start, not from the arrival", () => {
    assert.equal(phoneSeconds(current.messages), THINK_SECONDS);
    const { turnStartedAt: _start, ...older } = shown;
    const seconds = phoneSeconds([older, ...agentOutput(shown)]);
    assert.equal(seconds, THINK_SECONDS - 1, "Without the field the row counts from the first step.");
    const live = turnTimes([older], TURN, true);
    assert.equal(
      live?.startedAt,
      Date.parse(older.createdAt),
      "A running turn on an older host keeps the arrival start.",
    );
    return { withField: THINK_SECONDS, olderHost: seconds };
  });

  await step("HTTP: the start goes out only under the capability, and decodes", () => {
    const without = http.encodeResponse("GET", PAGE_PATH, 200, current, {});
    assert.ok(!hasTurnStart(without));
    const encoded = http.encodeResponse("GET", PAGE_PATH, 200, current, { turnStartedAt: true });
    const decoded = http.decodeResponse("GET", PAGE_PATH, 200, JSON.parse(encoded));
    const messages = decodedMessages(decoded);
    assert.equal(messages[0]?.turnStartedAt, input?.turnStartedAt);
    assert.ok(isDynamicRecord(decoded) && isDynamicRecord(decoded.references));
    const quoted = decoded.references[deliveryId];
    assert.ok(isConversationMessage(quoted));
    assert.equal(quoted.turnStartedAt, input?.turnStartedAt);
    assert.equal(phoneSeconds(messages), THINK_SECONDS);
    return { bytesWithout: without.length, bytesWith: encoded.length };
  });

  await step("WebRTC: the host peer sends it only under the capability", () => {
    assert.ok(
      !hasTurnStart(JSON.stringify(encodeTeamProtocolV8WebRtcHttpResponse("GET", PAGE_PATH, 200, current, {}))),
    );
    const value = encodeTeamProtocolV8WebRtcHttpResponse("GET", PAGE_PATH, 200, current, { turnStartedAt: true });
    assert.equal(
      decodedMessages(decodeTeamProtocolV8WebRtcHttpResponse("GET", PAGE_PATH, 200, value))[0]?.turnStartedAt,
      input?.turnStartedAt,
    );
  });

  await step("events: conversation and conversation-page carry it only under the capability", () => {
    const snapshot = {
      agentId: AGENT,
      threadId: "thread-1",
      activeTurnId: null,
      revision: 1,
      messages: current.messages,
    };
    for (const event of [
      { type: "conversation" as const, snapshot },
      { type: "conversation-page" as const, page: current },
    ]) {
      assert.ok(!hasTurnStart(encodeTeamProtocolV8BaseCurrentEvent(event) ?? ""));
      const wire = encodeTeamProtocolV8BaseCurrentEvent(event, { turnStartedAt: true });
      assert.ok(wire && hasTurnStart(wire));
      assert.ok(!hasTurnStart(JSON.stringify(createTeamProtocolV8Event(1, JSON.parse(wire)))));
      const read = decodeTeamProtocolV8CurrentEvent(
        createTeamProtocolV8Event(2, JSON.parse(wire), { turnStartedAt: true }),
      );
      assert.ok(read.status === "known");
      const messages =
        read.event.type === "conversation"
          ? read.event.snapshot.messages
          : read.event.type === "conversation-page"
            ? read.event.page.messages
            : [];
      assert.equal(messages[0]?.turnStartedAt, input?.turnStartedAt);
    }
  });

  await step("a malformed start fails closed", () => {
    const wire = JSON.parse(http.encodeResponse("GET", PAGE_PATH, 200, current, { turnStartedAt: true }));
    wire.messages[0].turnStartedAt = 7;
    assert.throws(() => http.decodeResponse("GET", PAGE_PATH, 200, wire));
  });

  await writeFile(resolve(OUT, "report.json"), `${JSON.stringify({ ok: true, steps }, null, 2)}\n`);
  process.stdout.write(`turn-started-at-e2e: ${steps.length} steps passed\n`);
} catch (error) {
  await writeFile(
    resolve(OUT, "report.json"),
    `${JSON.stringify({ ok: false, error: error instanceof Error ? error.message : String(error), steps }, null, 2)}\n`,
  );
  process.stderr.write(`turn-started-at-e2e failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
} finally {
  database.close();
  await rm(root, { recursive: true, force: true });
}
