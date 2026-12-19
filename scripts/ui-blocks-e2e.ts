import assert from "node:assert/strict";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  encodeHealthReadAnswer,
  encodeHealthWriteAnswer,
  type HealthReadAnswer,
  type HealthReadRequest,
  type HealthWriteRequest,
  type UiBlockHealthRequest,
} from "@openbot/contracts/health";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  type AgentEvent,
  type ConversationMessage,
  type ConversationNearPayment,
  type ConversationPage,
  type ConversationSnapshot,
  isConversationMessage,
} from "@openbot/contracts/ipc";
import {
  TEAM_BOOTSTRAP_CAPABILITIES,
  TEAM_CURRENT_CAPABILITIES,
  TEAM_UI_BLOCKS_CAPABILITY,
  teamCapabilitiesForProtocol,
} from "@openbot/contracts/team-protocol/current";
import {
  addNearPayments,
  TEAM_NEAR_PAYMENT_CAPABILITY,
  withNearPayments,
} from "@openbot/contracts/team-protocol/near-payment-v1";
import {
  addUiBlockAutoAnswers,
  TEAM_UI_BLOCK_AUTO_ANSWER_CAPABILITY,
  withUiBlockAutoAnswers,
} from "@openbot/contracts/team-protocol/ui-block-auto-answer-v1";
import {
  addUiBlockHealthRequests,
  TEAM_UI_BLOCK_HEALTH_CAPABILITY,
  withUiBlockHealthRequests,
} from "@openbot/contracts/team-protocol/ui-block-health-v1";
import {
  addUiBlockLocationRequests,
  encodeSharedLocationAnswer,
  type SharedLocation,
  TEAM_UI_BLOCK_LOCATION_CAPABILITY,
  withUiBlockLocationRequests,
} from "@openbot/contracts/team-protocol/ui-block-location-v1";
import { UI_BLOCK_PREVIEW_EDIT_CAPABILITY } from "@openbot/contracts/team-protocol/ui-block-preview-edit-v1";
import {
  addUiBlockVaultRequests,
  TEAM_UI_BLOCK_VAULT_CAPABILITY,
  withUiBlockVaultRequests,
} from "@openbot/contracts/team-protocol/ui-block-vault-v1";
import {
  decodeTeamProtocolV6CurrentHttpResponse,
  encodeTeamProtocolV6CurrentHttpResponse,
} from "@openbot/contracts/team-protocol/v6-adapter";
import {
  decodeTeamProtocolV7CurrentHttpResponse,
  encodeTeamProtocolV7CurrentHttpResponse,
} from "@openbot/contracts/team-protocol/v7-adapter";
import {
  decodeTeamProtocolV7BaseCurrentEvent,
  encodeTeamProtocolV7BaseCurrentEvent,
} from "@openbot/contracts/team-protocol/v7-base-adapter";
import {
  type ConversationUiBlock,
  normalizeUiBlockSpec,
  UI_CONFIRM_EDIT_ACTION_ID,
  UI_CONFIRM_PREVIEW_ANSWER_ID,
  type UiBlockResponse,
  type UiBlockSpec,
  type UiBlockValue,
  type UiBlockVaultRequest,
  uiBlockAnswersFromResponse,
} from "@openbot/contracts/ui-blocks";
import { Effect } from "effect";
import { AttentionRegistry, type PromptResponder } from "../src/backend/agent/attention-registry";
import { ForbiddenAttentionAnswer } from "../src/backend/agent/inactive-attention-request";
import { healthFormSpec, locationFormSpec } from "../src/backend/agent/prompts";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { RequestId } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/ui-blocks-e2e");
const PAGE_PATH = "/v1/agents/agent-1/conversation-page";
const THREAD = "thread-1";
const SECRET = "e2e-secret-4be1c0";
const OWNER = undefined;
const MEMBER: PromptResponder = { sender: { id: "member-1", name: "Mia" }, privileged: false };
const ADMIN: PromptResponder = { sender: { id: "admin-1", name: "Ada" }, privileged: true };

interface AgentAnswer {
  status: string;
  blockId: string;
  actionId?: string;
  values?: Record<string, UiBlockValue>;
  text?: string;
  preview?: string;
  next?: string;
  latitude?: number;
  longitude?: number;
  accuracyMeters?: number | null;
  capturedAt?: string;
  place?: string;
  timeZone?: string;
  data?: { steps?: unknown; heartRate?: { latest?: unknown }; sleep?: { values?: unknown[] }; workouts?: unknown };
  noData?: string[];
  entries?: { type: string; status: string }[];
}

class RecordingClient extends CodexAppServerClient {
  readonly answers = new Map<RequestId, { success: boolean; value: AgentAnswer | null }>();
  readonly #waiters = new Map<RequestId, () => void>();

  answered(id: RequestId): Promise<void> {
    if (this.answers.has(id)) return Promise.resolve();
    return new Promise((resolve) => this.#waiters.set(id, resolve));
  }

  override get running(): boolean {
    return true;
  }

  override respond(id: RequestId, result: unknown): void {
    const raw = JSON.stringify(result);
    const parsed: { success?: boolean; contentItems?: Array<{ text?: string }> } = JSON.parse(raw);
    const text = parsed.contentItems?.[0]?.text;
    this.answers.set(id, { success: parsed.success === true, value: text ? JSON.parse(text) : null });
    this.#waiters.get(id)?.();
    this.#waiters.delete(id);
  }
}

const client = new RecordingClient("/nonexistent/codex");
const snapshot: ConversationSnapshot = {
  agentId: "agent-1",
  threadId: THREAD,
  activeTurnId: null,
  revision: 0,
  messages: [],
};
const events: AgentEvent[] = [];
const errors: string[] = [];
let lateAnswersOn = false;
const lateAnswers: Array<{ text: string; sender: string | undefined }> = [];
const registry = new AttentionRegistry({
  lateAnswerTarget: () => (lateAnswersOn ? {} : null),
  sendLateAnswer: (_agentId, _target, text, sender) => {
    lateAnswers.push({ text, sender: sender?.name });
  },
  conversation: {
    agentForThread: (threadId) => (threadId === THREAD ? "agent-1" : undefined),
    publicThreadId: (_agentId, threadId) => threadId,
    ensureSnapshot: () => snapshot,
    emitConversation: () => {
      snapshot.revision += 1;
    },
  },
  browser: {
    listTabs: () => [],
    toolCanUseTab: () => false,
    beginTakeover: () => Effect.succeed(false),
    endTakeover: () => {},
  },
  hostedSites: { prepareApproval: () => Effect.succeed(null), resolveApproval: () => Effect.void },
  routines: { markNeedsAttention: () => {}, markRunningForTurn: () => {}, runsTurn: () => false },
  emit: (event) => events.push(event),
  emitError: (code) => {
    errors.push(code);
  },
  emitRuntimeSnapshot: () => {},
});

let nextRequest = 1;

function ask(spec: UiBlockSpec, turnId: string, autoAnswer?: { actionId: string; afterMs: number }) {
  const normalized = normalizeUiBlockSpec(spec);
  assert(normalized, "the router would refuse this spec");
  const id = nextRequest++;
  registry.surfaceUiBlock(
    client,
    { id, method: "item/tool/call", params: { threadId: THREAD, turnId } },
    { blockId: `block-${id}`, spec: normalized },
    autoAnswer,
  );
  const message = snapshot.messages.find((candidate) => candidate.id === `question-prompt:${turnId}:${id}`);
  assert(message?.uiBlock, "the block was not stored");
  assert.equal(message.uiBlock.state.status, "pending");
  return { id, spec: normalized, message };
}

function answer(requestId: number, answers: Record<string, string[]>, responder?: PromptResponder) {
  return runCauseEffect(registry.respondToPrompt({ requestId, answers }, responder));
}

const asNewClient = (spec: UiBlockSpec, response: UiBlockResponse) => uiBlockAnswersFromResponse(spec, response);

const PHONE_LOCATION: SharedLocation = {
  latitude: 37.566535,
  longitude: 126.977969,
  accuracyMeters: 35,
  capturedAt: "2026-11-20T15:40:00.000Z",
};

function askLocation(turnId: string) {
  const spec = locationFormSpec("To find restaurants near you");
  assert(spec, "the location card spec is invalid");
  const id = nextRequest++;
  registry.surfaceUiBlock(
    client,
    { id, method: "item/tool/call", params: { threadId: THREAD, turnId } },
    { blockId: `block-${id}`, spec, location: true },
  );
  const message = snapshot.messages.find((candidate) => candidate.id === `question-prompt:${turnId}:${id}`);
  assert.equal(message?.uiBlock?.location, true, "the location marker was not stored");
  return { id, message };
}

const HEALTH_READ: HealthReadRequest = {
  action: "read",
  types: ["steps", "heartRate", "sleep", "workouts", "heartRateVariability"],
  start: "2026-12-01T00:00:00.000Z",
  end: "2026-12-03T00:00:00.000Z",
  interval: "day",
};

const PHONE_HEALTH: HealthReadAnswer = {
  timeZone: "Europe/Warsaw",
  buckets: ["2026-12-01", "2026-12-02", "2026-12-03"],
  totals: { steps: [8417, null, 12093] },
  ranges: { heartRate: [[71.4, 52, 148], [69.8, 50, 131], null] },
  latest: { heartRate: [64.2, "2026-12-02T21:14:00.000Z"] },
  sleep: [[431, 455, 19, 248, 77, 106], null, [402, 420, 15, 230, 70, 102]],
  workouts: [["running", "2026-12-02T06:31:00.000Z", 42, 389, 7215]],
};

const HEALTH_WRITE: HealthWriteRequest = {
  action: "write",
  entries: [
    { type: "weight", value: 72.4, start: "2026-12-03T06:45:00.000Z" },
    { type: "water", value: 500, start: "2026-12-03T07:00:00.000Z" },
    {
      type: "workouts",
      activity: "cycling",
      start: "2026-12-02T16:00:00.000Z",
      end: "2026-12-02T17:05:00.000Z",
      energyKcal: 610,
      distanceMeters: 24300,
    },
  ],
};

function askHealth(turnId: string, health: UiBlockHealthRequest) {
  const spec = healthFormSpec("To see how you slept and moved this week", health);
  assert(spec, "the health card spec is invalid");
  const id = nextRequest++;
  registry.surfaceUiBlock(
    client,
    { id, method: "item/tool/call", params: { threadId: THREAD, turnId } },
    { blockId: `block-${id}`, spec, health },
  );
  const message = snapshot.messages.find((candidate) => candidate.id === `question-prompt:${turnId}:${id}`);
  assert.deepEqual(message?.uiBlock?.health, health, "the health request was not stored");
  return { id, message };
}

function storedText(): string {
  return JSON.stringify({ snapshot, events });
}

const steps: Array<{ step: string; result: unknown }> = [];
async function step(name: string, run: () => unknown): Promise<void> {
  try {
    steps.push({ step: name, result: (await run()) ?? "ok" });
  } catch (error) {
    steps.push({ step: name, result: { failed: error instanceof Error ? error.message : String(error) } });
    throw new Error(`${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

const confirmSpec: UiBlockSpec = {
  type: "confirm",
  title: "Send the report?",
  fields: [
    { label: "To", value: "team@example.com" },
    { label: "From", select: "from", options: ["me@example.com", "ops@example.com"] },
  ],
  actions: [
    { id: "send", label: "Send", style: "primary" },
    { id: "cancel", label: "Cancel" },
  ],
};
const draftSpec = {
  type: "confirm",
  title: "Send the letter to Ann?",
  fields: [{ label: "To", value: "ann@example.com" }],
  preview: "Hi Ann, see you on Monday.",
  actions: [
    { id: "send", label: "Send", style: "primary" },
    { id: UI_CONFIRM_EDIT_ACTION_ID, label: "Edit" },
    { id: "keep", label: "Keep draft" },
  ],
} satisfies UiBlockSpec;
const dangerSpec: UiBlockSpec = {
  type: "confirm",
  title: "Delete the archive?",
  actions: [
    { id: "delete", label: "Delete", style: "danger" },
    { id: "keep", label: "Keep" },
  ],
};
const ownerOnlySpec: UiBlockSpec = {
  type: "confirm",
  title: "Move the booking to Friday?",
  actions: [
    { id: "yes", label: "Yes", style: "primary", confirm: true },
    { id: "keep", label: "Keep" },
  ],
};
const repliesSpec: UiBlockSpec = {
  type: "quick_replies",
  title: "When?",
  options: [
    { id: "today", label: "Today" },
    { id: "tomorrow", label: "Tomorrow" },
  ],
};
const formSpec: UiBlockSpec = {
  type: "form",
  title: "Connect the service",
  fields: [
    { id: "agentId", kind: "text", label: "Agent" },
    { id: "token", kind: "text", label: "Token", secret: true },
  ],
};

const planSpec: UiBlockSpec = {
  type: "confirm",
  title: "On it. This is my plan.",
  fields: [
    { label: "First", value: "Read the logs" },
    { label: "Then", value: "Fix the cause" },
  ],
  actions: [
    { id: "start", label: "Start", style: "primary" },
    { id: "alternative", label: "Only find the cause" },
    { id: "cancel", label: "Cancel", style: "ghost" },
  ],
};
const AUTO_START = { actionId: "start", afterMs: 50 };

const hasUiBlock = (json: string) => json.includes('"uiBlock"');

function onV1Wire(block: ConversationUiBlock | undefined): ConversationUiBlock | undefined {
  if (!block) return block;
  const { autoAnswer: _autoAnswer, ...state } = block.state;
  const { location: _location, health: _health, ...wireBlock } = block;
  return { ...wireBlock, state };
}

function page(messages: ConversationMessage[], references: Record<string, ConversationMessage> = {}): ConversationPage {
  return {
    agentId: "agent-1",
    threadId: THREAD,
    activeTurnId: null,
    revision: snapshot.revision,
    messages: structuredClone(messages),
    references: structuredClone(references),
    pageInfo: { hasOlder: false, olderCursor: null },
  };
}

function withoutBlocks(value: ConversationPage): ConversationPage {
  const strip = (message: ConversationMessage): ConversationMessage => {
    const { uiBlock: _uiBlock, ...rest } = message;
    return rest;
  };
  return {
    ...value,
    messages: value.messages.map(strip),
    references: Object.fromEntries(Object.entries(value.references).map(([id, message]) => [id, strip(message)])),
  };
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

try {
  await step("capability: current clients advertise it, bootstrap and protocol 6 do not", () => {
    assert.ok(TEAM_CURRENT_CAPABILITIES.includes(TEAM_UI_BLOCKS_CAPABILITY));
    assert.ok(!new Set<string>(TEAM_BOOTSTRAP_CAPABILITIES).has(TEAM_UI_BLOCKS_CAPABILITY));
    assert.ok(!teamCapabilitiesForProtocol(6).includes(TEAM_UI_BLOCKS_CAPABILITY));
    assert.ok(teamCapabilitiesForProtocol(7).includes(TEAM_UI_BLOCKS_CAPABILITY));
  });

  await step("owner on a new client presses Send with a sender address", async () => {
    const { id, spec, message } = ask(confirmSpec, "turn-1");
    await answer(id, asNewClient(spec, { actionId: "send", values: { from: "ops@example.com" } }), OWNER);
    const sent = client.answers.get(id);
    assert.equal(sent?.success, true);
    assert.deepEqual(sent?.value, {
      status: "answered",
      blockId: `block-${id}`,
      actionId: "send",
      values: { from: "ops@example.com" },
    });
    assert.equal(message.uiBlock?.state.status, "answered");
    assert.deepEqual(message.uiBlock?.state.response, { actionId: "send", values: { from: "ops@example.com" } });
    assert.equal(message.questionPrompt?.resolution?.status, "answered");
    return { agentGot: sent?.value, stored: message.uiBlock?.state };
  });

  await step("member on a released client answers the fallback question by its label", async () => {
    const { id, message } = ask(repliesSpec, "turn-2");
    assert.deepEqual(
      message.questionPrompt?.questions.map((question) => question.options?.map((option) => option.label)),
      [["Today", "Tomorrow"]],
    );
    await answer(id, { reply: ["Tomorrow"] }, MEMBER);
    assert.deepEqual(client.answers.get(id)?.value, {
      status: "answered",
      blockId: `block-${id}`,
      actionId: "tomorrow",
    });
    assert.deepEqual(message.uiBlock?.state.respondedBy, MEMBER.sender);
    return message.uiBlock?.state;
  });

  await step("ui-block-preview-edit-v1: a protocol 9 capability only", () => {
    assert.ok(TEAM_CURRENT_CAPABILITIES.includes(UI_BLOCK_PREVIEW_EDIT_CAPABILITY));
    assert.ok(!teamCapabilitiesForProtocol(8).includes(UI_BLOCK_PREVIEW_EDIT_CAPABILITY));
    assert.ok(teamCapabilitiesForProtocol(9).includes(UI_BLOCK_PREVIEW_EDIT_CAPABILITY));
  });

  await step("an edited draft reaches the agent, and the closed card shows it", async () => {
    const edited = "Hi Ann, see you on Tuesday.";
    const { id, spec, message } = ask(draftSpec, "turn-edit");
    const answers = { ...asNewClient(spec, { actionId: "send" }), [UI_CONFIRM_PREVIEW_ANSWER_ID]: [edited] };
    await answer(id, answers, OWNER);
    const sent = client.answers.get(id)?.value;
    assert.equal(sent?.actionId, "send");
    assert.equal(sent?.preview, edited);
    assert.ok(sent?.next);
    assert.deepEqual(message.uiBlock?.state.response, { actionId: "send" });
    assert.equal(message.uiBlock?.spec.type === "confirm" && message.uiBlock.spec.preview, edited);
    assert.ok(message.text.includes(edited) && !message.text.includes("see you on Monday"), message.text);
    assert.ok(message.questionPrompt?.questions[0]?.question.includes(edited));
    const resolution = message.questionPrompt?.resolution;
    assert.deepEqual(Object.keys(resolution?.status === "answered" ? resolution.responses : {}), ["action"]);
    return { agentGot: sent, stored: message.uiBlock };
  });

  await step("an unchanged draft adds nothing; a blank one, or an edit with no Edit button, is refused", async () => {
    const draft = ask(draftSpec, "turn-edit-2");
    const keep = asNewClient(draft.spec, { actionId: "keep" });
    await assert.rejects(answer(draft.id, { ...keep, [UI_CONFIRM_PREVIEW_ANSWER_ID]: ["  "] }, OWNER));
    assert.equal(draft.message.uiBlock?.state.status, "pending");
    await answer(draft.id, { ...keep, [UI_CONFIRM_PREVIEW_ANSWER_ID]: ["Hi Ann, see you on Monday."] }, OWNER);
    assert.deepEqual(client.answers.get(draft.id)?.value, {
      status: "answered",
      blockId: `block-${draft.id}`,
      actionId: "keep",
    });
    const plain = ask(confirmSpec, "turn-edit-3");
    const send = asNewClient(plain.spec, { actionId: "cancel" });
    await assert.rejects(answer(plain.id, { ...send, [UI_CONFIRM_PREVIEW_ANSWER_ID]: ["text"] }, OWNER));
    await answer(plain.id, send, OWNER);
    assert.equal(plain.message.uiBlock?.state.status, "answered");
    const exact = ask(
      { ...draftSpec, actions: draftSpec.actions.filter((action) => action.id !== UI_CONFIRM_EDIT_ACTION_ID) },
      "turn-edit-4",
    );
    const approve = asNewClient(exact.spec, { actionId: "send" });
    await assert.rejects(answer(exact.id, { ...approve, [UI_CONFIRM_PREVIEW_ANSWER_ID]: ["Other text"] }, MEMBER));
    assert.equal(exact.message.uiBlock?.state.status, "pending");
    await answer(exact.id, approve, MEMBER);
    assert.equal(client.answers.get(exact.id)?.value?.preview, undefined);
  });

  await step("member cannot press a danger action or answer it in words; an admin can", async () => {
    const { id, spec, message } = ask(dangerSpec, "turn-3");
    const refused = async (answers: Record<string, string[]>) => {
      const error = await answer(id, answers, MEMBER).then(
        () => null,
        (cause: unknown) => cause,
      );
      assert.ok(error instanceof ForbiddenAttentionAnswer, `expected a refusal, got ${String(error)}`);
      assert.equal(client.answers.has(id), false, "the agent got an answer");
      assert.equal(message.uiBlock?.state.status, "pending", "the block closed");
    };
    await refused(asNewClient(spec, { actionId: "delete" }));
    await refused({ action: ["Delete"] });
    await refused({ action: ["yes, delete it"] });
    await answer(id, asNewClient(spec, { actionId: "delete" }), ADMIN);
    assert.equal(client.answers.get(id)?.value?.actionId, "delete");
    assert.deepEqual(message.uiBlock?.state.respondedBy, ADMIN.sender);
    return message.uiBlock?.state;
  });

  await step("member may take the safe action of a block with a danger action", async () => {
    const { id, spec } = ask(dangerSpec, "turn-4");
    await answer(id, asNewClient(spec, { actionId: "keep" }), MEMBER);
    assert.equal(client.answers.get(id)?.value?.actionId, "keep");
  });

  await step("a local script cannot press a danger action, and may take the safe one (#11181)", async () => {
    const { id, spec, message } = ask(dangerSpec, "turn-script");
    const requestId = registry.localAttention("agent-1").prompts.at(-1)?.requestId;
    assert.ok(requestId, "the script does not see the block");
    const script = (actionId: string) =>
      runCauseEffect(
        registry.respondToLocalAttention("agent-1", {
          kind: "prompt",
          requestId,
          answers: asNewClient(spec, { actionId }),
        }),
      );
    const error = await script("delete").then(
      () => null,
      (cause: unknown) => cause,
    );
    assert.ok(error instanceof ForbiddenAttentionAnswer, `expected a refusal, got ${String(error)}`);
    assert.equal(client.answers.has(id), false, "the agent got an answer");
    assert.equal(message.uiBlock?.state.status, "pending", "the block closed");
    await script("keep");
    assert.equal(client.answers.get(id)?.value?.actionId, "keep");
    assert.equal(message.uiBlock?.state.respondedBy, undefined);
    return message.uiBlock?.state;
  });

  let secretMessage: ConversationMessage | undefined;
  await step("a secret form value reaches the agent and is never stored", async () => {
    const { id, spec, message } = ask(formSpec, "turn-5");
    assert.equal(message.questionPrompt?.questions.find((question) => question.id === "token")?.isSecret, true);
    await answer(id, asNewClient(spec, { actionId: "submit", values: { agentId: "a-7", token: SECRET } }), OWNER);
    assert.deepEqual(client.answers.get(id)?.value, {
      status: "answered",
      blockId: `block-${id}`,
      actionId: "submit",
      values: { agentId: "a-7", token: SECRET },
    });
    assert.equal(message.uiBlock?.state.status, "answered");
    assert.deepEqual(message.uiBlock?.state.response?.values, { agentId: "a-7" });
    assert.ok(!JSON.stringify(snapshot).includes(SECRET), "the secret is in the stored conversation");
    secretMessage = message;
    return message.uiBlock?.state;
  });

  await step("an empty answer skips the block", async () => {
    const { id, message } = ask(repliesSpec, "turn-6");
    await answer(id, {}, MEMBER);
    assert.deepEqual(client.answers.get(id)?.value, { status: "skipped", blockId: `block-${id}` });
    assert.equal(message.uiBlock?.state.status, "closed");
    assert.equal(message.uiBlock?.state.outcome, undefined);
  });

  await step("a phone's location reaches the agent once and is never stored", async () => {
    const { id, message } = askLocation("turn-location-1");
    await answer(id, { location: [encodeSharedLocationAnswer(PHONE_LOCATION)] }, MEMBER);
    const value = client.answers.get(id)?.value;
    assert.equal(client.answers.get(id)?.success, true);
    assert.equal(value?.status, "shared");
    assert.deepEqual(
      [value?.latitude, value?.longitude, value?.accuracyMeters, value?.capturedAt],
      [PHONE_LOCATION.latitude, PHONE_LOCATION.longitude, PHONE_LOCATION.accuracyMeters, PHONE_LOCATION.capturedAt],
    );
    assert.equal(message?.uiBlock?.state.status, "answered");
    assert.equal(message?.uiBlock?.state.outcome, "Location shared");
    const stored = storedText();
    assert.ok(!stored.includes(String(PHONE_LOCATION.latitude)), "the latitude is in the stored conversation");
    assert.ok(!stored.includes(String(PHONE_LOCATION.longitude)), "the longitude is in the stored conversation");
    assert.ok(!stored.includes(PHONE_LOCATION.capturedAt), "the capture time is in the stored conversation");
    return message?.uiBlock?.state;
  });

  await step("a place typed on a computer reaches the agent as a place and is never stored", async () => {
    const { id, message } = askLocation("turn-location-2");
    await answer(id, { location: ["Gangnam Station, Exit 11"] });
    const value = client.answers.get(id)?.value;
    assert.equal(value?.status, "shared");
    assert.equal(value?.place, "Gangnam Station, Exit 11");
    assert.equal(value?.latitude, undefined);
    assert.equal(message?.uiBlock?.state.status, "answered");
    assert.ok(!storedText().includes("Gangnam Station"), "the typed place is in the stored conversation");
  });

  await step("Don't share declines the location card", async () => {
    const { id, message } = askLocation("turn-location-3");
    await answer(id, {}, MEMBER);
    const value = client.answers.get(id)?.value;
    assert.equal(value?.status, "declined");
    assert.equal(message?.uiBlock?.state.status, "closed");
    assert.equal(message?.uiBlock?.state.outcome, undefined);
  });

  await step("a phone's Apple Health summary reaches the agent once and is never stored", async () => {
    const { id, message } = askHealth("turn-health-1", HEALTH_READ);
    await answer(id, { health: [encodeHealthReadAnswer(PHONE_HEALTH)] }, MEMBER);
    const value = client.answers.get(id)?.value;
    assert.equal(client.answers.get(id)?.success, true);
    assert.equal(value?.status, "shared");
    assert.equal(value?.timeZone, "Europe/Warsaw");
    assert.deepEqual(value?.data?.steps, {
      unit: "count",
      values: [
        { date: "2026-12-01", sum: 8417 },
        { date: "2026-12-03", sum: 12093 },
      ],
    });
    assert.deepEqual(value?.data?.heartRate?.latest, { value: 64.2, at: "2026-12-02T21:14:00.000Z" });
    assert.deepEqual(value?.data?.sleep?.values?.[0], {
      date: "2026-12-01",
      asleep: 431,
      inBed: 455,
      awake: 19,
      core: 248,
      deep: 77,
      rem: 106,
    });
    assert.deepEqual(value?.data?.workouts, {
      list: [
        {
          activity: "running",
          start: "2026-12-02T06:31:00.000Z",
          minutes: 42,
          energyKcal: 389,
          distanceMeters: 7215,
        },
      ],
    });
    assert.deepEqual(value?.noData, ["heartRateVariability"]);
    assert.equal(message?.uiBlock?.state.status, "answered");
    assert.equal(message?.uiBlock?.state.outcome, "Health data shared");
    const stored = storedText();
    for (const secret of ["8417", "12093", "Europe/Warsaw", "7215", "64.2"])
      assert.ok(!stored.includes(secret), `the health value ${secret} is in the stored conversation`);
    return message?.uiBlock?.state;
  });

  await step("saved Apple Health entries reach the agent with a status for each entry", async () => {
    const { id, message } = askHealth("turn-health-2", HEALTH_WRITE);
    await answer(id, { health: [encodeHealthWriteAnswer({ results: ["saved", "denied", "saved"] })] }, MEMBER);
    const value = client.answers.get(id)?.value;
    assert.equal(value?.status, "saved");
    assert.deepEqual(value?.entries, [
      { type: "weight", status: "saved" },
      { type: "water", status: "denied" },
      { type: "workouts", status: "saved" },
    ]);
    assert.equal(message?.uiBlock?.state.outcome, "Saved to Apple Health");
  });

  await step("an answer typed on a computer saves nothing in Apple Health", async () => {
    const { id, message } = askHealth("turn-health-3", HEALTH_WRITE);
    await answer(id, { health: ["I weighed 72 kg"] });
    const value = client.answers.get(id)?.value;
    assert.equal(value?.status, "notSaved");
    assert.equal(value?.text, "I weighed 72 kg");
    assert.equal(message?.uiBlock?.state.outcome, undefined);
    assert.ok(!storedText().includes("I weighed 72 kg"), "the typed answer is in the stored conversation");
  });

  await step("Don't share declines the Apple Health card", async () => {
    const { id, message } = askHealth("turn-health-4", HEALTH_READ);
    await answer(id, {}, MEMBER);
    assert.equal(client.answers.get(id)?.value?.status, "declined");
    assert.equal(message?.uiBlock?.state.status, "closed");
  });

  await step("a chat message closes the block, and the card says why (#7678)", async () => {
    const { id, message } = ask(repliesSpec, "turn-11");
    registry.releaseForUserMessage("agent-1", THREAD, "turn-11");
    assert.equal(client.answers.get(id)?.value?.status, "skipped");
    assert.equal(message.uiBlock?.state.status, "closed");
    assert.equal(message.uiBlock?.state.outcome, "Closed by a new message");
    return message.uiBlock?.state;
  });

  await step("a member's message keeps an owner-only card open for the owner (#29282)", async () => {
    lateAnswersOn = true;
    try {
      const { id, spec, message } = ask(ownerOnlySpec, "turn-owner-1");
      const refused = await answer(id, asNewClient(spec, { actionId: "yes" }), MEMBER).then(
        () => null,
        (cause: unknown) => cause,
      );
      assert.ok(refused instanceof ForbiddenAttentionAnswer, `expected a refusal, got ${String(refused)}`);
      registry.releaseForUserMessage("agent-1", THREAD, "turn-owner-1", false);
      const waiting = client.answers.get(id)?.value;
      assert.equal(waiting?.status, "waiting", "the member's message closed the card");
      assert.match(waiting?.next ?? "", /server owner or an admin/);
      assert.equal(message.uiBlock?.state.status, "pending");
      registry.closeDetachedForUserMessage("agent-1", THREAD, false);
      assert.equal(message.uiBlock?.state.status, "pending", "a second member message closed the card");
      const next = ask(repliesSpec, "turn-owner-1b");
      assert.equal(message.uiBlock?.state.status, "pending", "the agent's next question closed the card");
      registry.releaseForUserMessage("agent-1", THREAD, "turn-owner-1b", true);
      assert.equal(next.message.uiBlock?.state.status, "closed");
      await answer(id, asNewClient(spec, { actionId: "yes" }), OWNER);
      assert.equal(message.uiBlock?.state.status, "answered");
      assert.deepEqual(message.uiBlock?.state.response, { actionId: "yes" });
      assert.equal(lateAnswers.length, 1, "the owner's answer did not reach the agent");
      return { waiting: waiting?.status, card: message.uiBlock?.state, lateAnswer: lateAnswers[0] };
    } finally {
      lateAnswersOn = false;
    }
  });

  await step("the owner's message, or a card that a member can answer, still closes as before", async () => {
    lateAnswersOn = true;
    try {
      const owner = ask(ownerOnlySpec, "turn-owner-2");
      registry.releaseForUserMessage("agent-1", THREAD, "turn-owner-2", true);
      assert.equal(client.answers.get(owner.id)?.value?.status, "skipped");
      assert.equal(owner.message.uiBlock?.state.status, "closed");
      const plain = ask(repliesSpec, "turn-owner-3");
      registry.releaseForUserMessage("agent-1", THREAD, "turn-owner-3", false);
      assert.equal(client.answers.get(plain.id)?.value?.status, "skipped");
      assert.equal(plain.message.uiBlock?.state.status, "closed");
    } finally {
      lateAnswersOn = false;
    }
    const noTarget = ask(ownerOnlySpec, "turn-owner-4");
    registry.releaseForUserMessage("agent-1", THREAD, "turn-owner-4", false);
    assert.equal(client.answers.get(noTarget.id)?.value?.status, "skipped", "a card with no late-answer target");
    assert.equal(noTarget.message.uiBlock?.state.status, "closed");
  });

  await step("a message of the agent to its task closes the detached card (#32159)", async () => {
    lateAnswersOn = true;
    try {
      const plain = ask(repliesSpec, "turn-task-1");
      const ownerOnly = ask(ownerOnlySpec, "turn-task-1");
      registry.cancelRequest(client, plain.id, true);
      registry.cancelRequest(client, ownerOnly.id, true);
      assert.equal(plain.message.uiBlock?.state.status, "pending");
      registry.closeDetachedPrompts("agent-1", THREAD, false, false);
      assert.equal(plain.message.uiBlock?.state.status, "closed", "the task message did not close the card");
      assert.ok(registry.takeClosedQuestions("agent-1", THREAD).length > 0, "the closed card has no note");
      assert.equal(ownerOnly.message.uiBlock?.state.status, "pending", "the task message closed an owner-only card");
      await answer(ownerOnly.id, asNewClient(ownerOnly.spec, { actionId: "yes" }), OWNER);
      return { plain: plain.message.uiBlock?.state, ownerOnly: ownerOnly.message.uiBlock?.state };
    } finally {
      lateAnswersOn = false;
    }
  });

  await step("a spoken turn in a voice call keeps the card open for a later answer (#31649)", async () => {
    lateAnswersOn = true;
    try {
      const { id, spec, message } = ask(ownerOnlySpec, "turn-spoken-1");
      registry.releaseForUserMessage("agent-1", THREAD, "turn-spoken-1", true, true);
      const waiting = client.answers.get(id)?.value;
      assert.equal(waiting?.status, "waiting", "the spoken turn closed the card");
      assert.match(waiting?.next ?? "", /voice call/);
      assert.equal(message.uiBlock?.state.status, "pending");
      registry.closeDetachedForUserMessage("agent-1", THREAD, true, true);
      assert.equal(message.uiBlock?.state.status, "pending", "a second spoken turn closed the card");
      const before = lateAnswers.length;
      await answer(id, asNewClient(spec, { actionId: "yes" }), OWNER);
      assert.equal(message.uiBlock?.state.status, "answered");
      assert.equal(lateAnswers.length, before + 1, "the answer after the spoken turn did not reach the agent");
      const typed = ask(repliesSpec, "turn-spoken-2");
      registry.releaseForUserMessage("agent-1", THREAD, "turn-spoken-2", true, true);
      registry.closeDetachedForUserMessage("agent-1", THREAD, true);
      assert.equal(typed.message.uiBlock?.state.status, "closed", "a typed message must still close the card");
      assert.equal(typed.message.uiBlock?.state.outcome, "Closed by a new message");
      const timed = ask(planSpec, "turn-spoken-3", { actionId: "start", afterMs: 60_000 });
      registry.releaseForUserMessage("agent-1", THREAD, "turn-spoken-3", true, true);
      assert.equal(
        timed.message.uiBlock?.state.status,
        "closed",
        "a card that answers itself stayed open after speech",
      );
      return {
        waiting: waiting?.status,
        card: message.uiBlock?.state,
        typed: typed.message.uiBlock?.state,
        timed: timed.message.uiBlock?.state,
      };
    } finally {
      lateAnswersOn = false;
    }
  });

  await step(
    "a long draft card keeps all of its drafts in the chat record and in a later answer (#32623)",
    async () => {
      lateAnswersOn = true;
      try {
        const drafts = [1, 2, 3, 4].map(
          (n) => `Draft ${n}: ${`This is line ${n} of the letter. `.repeat(25)}End of draft ${n}.`,
        );
        const preview = drafts.join("\n\n");
        const longSpec: UiBlockSpec = { ...draftSpec, title: "Send these 4 letters?", preview };
        const { id, spec, message } = ask(longSpec, "turn-long-drafts");
        const asked = message.questionPrompt?.questions[0]?.question ?? "";
        assert.ok(preview.length > INPUT_LIMITS.promptQuestion, "the preview is not longer than a question");
        assert.ok(asked.length <= INPUT_LIMITS.promptQuestion, "the question for providers is longer than its limit");
        assert.ok(message.text.includes("End of draft 4."), "the waiting card text lost a draft");
        registry.releaseForUserMessage("agent-1", THREAD, "turn-long-drafts", true, true);
        const before = lateAnswers.length;
        await answer(id, asNewClient(spec, { actionId: "send" }), OWNER);
        assert.equal(message.uiBlock?.state.status, "answered");
        assert.ok(message.text.includes(preview), "the answered card text lost a draft");
        assert.ok(message.text.endsWith("Answer: Send"), message.text.slice(-80));
        assert.equal(message.questionPrompt?.questions[0]?.question, asked, "the stored question changed");
        const late = lateAnswers[before]?.text ?? "";
        assert.equal(lateAnswers.length, before + 1, "the later answer did not reach the agent");
        assert.ok(late.includes("End of draft 4."), "the later answer lost a draft");
        assert.ok(late.endsWith("Send"), late.slice(-80));
        return {
          previewCharacters: preview.length,
          questionCharacters: asked.length,
          textCharacters: message.text.length,
          lateAnswerCharacters: late.length,
        };
      } finally {
        lateAnswersOn = false;
      }
    },
  );

  await step("nobody answers a plan card: the host presses Start after its delay", async () => {
    const { id, message } = ask(planSpec, "turn-8", AUTO_START);
    const pending = message.uiBlock?.state.autoAnswer;
    assert.equal(pending?.actionId, "start");
    assert.ok(pending && Number.isFinite(Date.parse(pending.at)), "the card has no start time");
    assert.equal(pending?.done, undefined);
    await client.answered(id);
    assert.deepEqual(client.answers.get(id)?.value, { status: "answered", blockId: `block-${id}`, actionId: "start" });
    assert.equal(message.uiBlock?.state.status, "answered");
    assert.deepEqual(message.uiBlock?.state.response, { actionId: "start" });
    assert.equal(message.uiBlock?.state.autoAnswer?.done, true);
    return message.uiBlock?.state;
  });

  await step("a person answers a plan card first: the host does not answer it again", async () => {
    const { id, spec, message } = ask(planSpec, "turn-9", AUTO_START);
    await answer(id, asNewClient(spec, { actionId: "cancel" }), OWNER);
    assert.equal(client.answers.get(id)?.value?.actionId, "cancel");
    assert.equal(message.uiBlock?.state.autoAnswer?.done, undefined);
    const later = ask(planSpec, "turn-10", { actionId: "start", afterMs: AUTO_START.afterMs * 2 });
    await client.answered(later.id);
    assert.equal(client.answers.get(id)?.value?.actionId, "cancel", "the host replaced the person's answer");
    assert.deepEqual(message.uiBlock?.state.response, { actionId: "cancel" });
    return message.uiBlock?.state;
  });

  await step("the turn ends before an answer: the block expires", async () => {
    const { id, message } = ask(repliesSpec, "turn-7");
    registry.clearForTurn(THREAD, "turn-7", true);
    assert.equal(client.answers.get(id)?.success, false);
    assert.equal(client.answers.get(id)?.value?.status, "expired");
    assert.equal(message.uiBlock?.state.status, "expired");
    const late = await answer(id, { reply: ["Today"] }, OWNER).then(
      () => null,
      (cause: unknown) => cause,
    );
    assert.ok(late instanceof Error, "a late answer was taken");
  });
  assert.deepEqual(errors, [], "the registry reported an error");
  await writeFile(resolve(OUT, "conversation.json"), `${JSON.stringify(snapshot, null, 2)}\n`);

  const current = page(snapshot.messages, secretMessage ? { "quoted-1": { ...secretMessage, id: "quoted-1" } } : {});
  const released = withoutBlocks(current);

  await step("protocol 7 without the capability: the bytes of the released projection", () => {
    const encoded = encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, current);
    assert.equal(encoded, encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, released));
    assert.ok(!hasUiBlock(encoded));
    const event = encodeTeamProtocolV7BaseCurrentEvent({ type: "conversation-page", page: current });
    assert.equal(event, encodeTeamProtocolV7BaseCurrentEvent({ type: "conversation-page", page: released }));
    assert.ok(event && !hasUiBlock(event));
    return { bytes: encoded.length };
  });

  await step("protocol 6: the released projection, whatever the client says", () => {
    const encoded = encodeTeamProtocolV6CurrentHttpResponse("GET", PAGE_PATH, 200, current);
    assert.equal(encoded, encodeTeamProtocolV6CurrentHttpResponse("GET", PAGE_PATH, 200, released));
    assert.ok(!hasUiBlock(encoded));
    const decoded = decodeTeamProtocolV6CurrentHttpResponse("GET", PAGE_PATH, 200, JSON.parse(encoded));
    assert.ok(!hasUiBlock(JSON.stringify(decoded)));
  });

  await step("protocol 7 with the capability: page and event carry each block as stored", () => {
    const encoded = encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, current, { uiBlocks: true });
    assert.ok(!encoded.includes(SECRET));
    const decoded = decodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, JSON.parse(encoded));
    assert(decoded && typeof decoded === "object" && !Array.isArray(decoded));
    const messages: unknown[] = Array.isArray(decoded.messages) ? decoded.messages : [];
    assert.equal(messages.length, current.messages.length);
    for (const [index, message] of messages.entries()) {
      assert.ok(isConversationMessage(message), `message ${index} does not decode`);
      assert.deepEqual(message.uiBlock, onV1Wire(current.messages[index]?.uiBlock));
    }
    const references = decoded.references;
    assert(references && typeof references === "object" && !Array.isArray(references));
    const quoted = references["quoted-1"];
    assert.ok(isConversationMessage(quoted));
    assert.deepEqual(quoted.uiBlock?.state.response?.values, { agentId: "a-7" });

    const event = encodeTeamProtocolV7BaseCurrentEvent(
      { type: "conversation-page", page: current },
      { uiBlocks: true },
    );
    assert.ok(event);
    const read = decodeTeamProtocolV7BaseCurrentEvent(JSON.parse(event));
    assert.equal(read.kind, "known");
    assert(read.kind === "known" && read.event.type === "conversation-page");
    assert.deepEqual(
      read.event.page.messages.map((message) => message.uiBlock),
      current.messages.map((message) => onV1Wire(message.uiBlock)),
    );
    assert.deepEqual(read.event.page.references["quoted-1"]?.uiBlock?.state.response?.values, { agentId: "a-7" });
    return { pageBytes: encoded.length, eventBytes: event.length, blocks: messages.length };
  });

  await step("protocol 7 with the capability: the host's auto-answer state stays off the wire", () => {
    assert.ok(
      current.messages.some((message) => message.uiBlock?.state.autoAnswer),
      "no plan card to send",
    );
    const encoded = encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, current, { uiBlocks: true });
    assert.ok(!encoded.includes('"autoAnswer"'));
    const event = encodeTeamProtocolV7BaseCurrentEvent(
      { type: "conversation-page", page: current },
      { uiBlocks: true },
    );
    assert.ok(event && !event.includes('"autoAnswer"'));
  });

  await step("ui-block-auto-answer-v1: a protocol 9 capability only", () => {
    assert.ok(TEAM_CURRENT_CAPABILITIES.includes(TEAM_UI_BLOCK_AUTO_ANSWER_CAPABILITY));
    assert.ok(!teamCapabilitiesForProtocol(8).includes(TEAM_UI_BLOCK_AUTO_ANSWER_CAPABILITY));
    assert.ok(teamCapabilitiesForProtocol(9).includes(TEAM_UI_BLOCK_AUTO_ANSWER_CAPABILITY));
  });

  await step("ui-block-auto-answer-v1: page and event carry the host's auto-answer state", () => {
    const encoded = withUiBlockAutoAnswers(
      encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, current, { uiBlocks: true }),
      current,
    );
    assert.ok(!encoded.includes(SECRET));
    const wire = JSON.parse(encoded);
    const decoded = decodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, wire);
    assert(decoded && typeof decoded === "object" && !Array.isArray(decoded));
    addUiBlockAutoAnswers(decoded, wire);
    const messages: unknown[] = Array.isArray(decoded.messages) ? decoded.messages : [];
    const autoAnswers = messages.map((message) => {
      assert.ok(isConversationMessage(message));
      return message.uiBlock?.state.autoAnswer;
    });
    assert.deepEqual(
      autoAnswers,
      current.messages.map((message) => message.uiBlock?.state.autoAnswer),
    );
    assert.ok(
      autoAnswers.some((autoAnswer) => autoAnswer?.done === true),
      "no plan card that the host answered",
    );

    const plain = encodeTeamProtocolV7BaseCurrentEvent(
      { type: "conversation-page", page: current },
      { uiBlocks: true },
    );
    assert.ok(plain);
    const event = JSON.parse(withUiBlockAutoAnswers(plain, { type: "conversation-page", page: current }));
    const read = decodeTeamProtocolV7BaseCurrentEvent(event);
    assert(read.kind === "known" && read.event.type === "conversation-page");
    addUiBlockAutoAnswers(read.event, event);
    assert.deepEqual(
      read.event.page.messages.map((message) => message.uiBlock?.state.autoAnswer),
      current.messages.map((message) => message.uiBlock?.state.autoAnswer),
    );
    return { autoAnswers: autoAnswers.filter(Boolean).length };
  });

  await step("ui-block-auto-answer-v1: a body without an automatic answer keeps its bytes", () => {
    const withoutAuto = page(
      current.messages.map((message) =>
        message.uiBlock ? { ...message, uiBlock: onV1Wire(message.uiBlock) } : message,
      ),
    );
    const encoded = encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, withoutAuto, { uiBlocks: true });
    assert.equal(withUiBlockAutoAnswers(encoded, withoutAuto), encoded);
  });

  await step("a malformed block fails closed in both directions", () => {
    const broken = JSON.parse(JSON.stringify(page(snapshot.messages.slice(0, 1))));
    broken.messages[0].uiBlock.version = 99;
    assert.throws(() => encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, broken, { uiBlocks: true }));
    const wire = JSON.parse(
      encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, current, { uiBlocks: true }),
    );
    wire.messages[0].uiBlock.spec.type = "unknown";
    assert.throws(() => decodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, wire));
    const event = JSON.parse(
      encodeTeamProtocolV7BaseCurrentEvent({ type: "conversation-page", page: current }, { uiBlocks: true }) ?? "null",
    );
    event.page.messages[0].uiBlock.state.status = "unknown";
    assert.equal(decodeTeamProtocolV7BaseCurrentEvent(event).kind, "invalid");
  });

  const formMessage = snapshot.messages.find((message) => message.uiBlock?.spec.type === "form");
  assert(formMessage?.uiBlock, "no form block to mark as a Vault request");
  const vault: UiBlockVaultRequest = {
    kind: "card",
    saved: { id: "item-1", name: "Travel card", brand: "visa", last4: "4242" },
  };
  const vaultPage = page([{ ...formMessage, id: "vault-1", uiBlock: { ...formMessage.uiBlock, vault } }]);
  const apiKeyPage = page([{ ...formMessage, id: "api-key-1", uiBlock: { ...formMessage.uiBlock, apiKey: true } }]);

  await step("ui-block-vault-v1: a protocol 9 capability only", () => {
    assert.ok(TEAM_CURRENT_CAPABILITIES.includes(TEAM_UI_BLOCK_VAULT_CAPABILITY));
    assert.ok(!teamCapabilitiesForProtocol(8).includes(TEAM_UI_BLOCK_VAULT_CAPABILITY));
    assert.ok(teamCapabilitiesForProtocol(9).includes(TEAM_UI_BLOCK_VAULT_CAPABILITY));
  });

  await step("ui-blocks-v1 without ui-block-vault-v1: the Vault request stays off the wire", () => {
    const encoded = encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, vaultPage, { uiBlocks: true });
    assert.ok(hasUiBlock(encoded) && !encoded.includes('"vault"'));
    const event = encodeTeamProtocolV7BaseCurrentEvent(
      { type: "conversation-page", page: vaultPage },
      { uiBlocks: true },
    );
    assert.ok(event && hasUiBlock(event) && !event.includes('"vault"'));
  });

  await step("ui-block-vault-v1: page and event carry the Vault request", () => {
    const encoded = withUiBlockVaultRequests(
      encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, vaultPage, { uiBlocks: true }),
      vaultPage,
    );
    assert.ok(!encoded.includes(SECRET));
    const wire = JSON.parse(encoded);
    const decoded = decodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, wire);
    assert(decoded && typeof decoded === "object" && !Array.isArray(decoded));
    addUiBlockVaultRequests(decoded, wire);
    const [message] = Array.isArray(decoded.messages) ? decoded.messages : [];
    assert.ok(isConversationMessage(message));
    assert.deepEqual(message.uiBlock?.vault, vault);

    const plain = encodeTeamProtocolV7BaseCurrentEvent(
      { type: "conversation-page", page: vaultPage },
      { uiBlocks: true },
    );
    assert.ok(plain);
    const event = JSON.parse(withUiBlockVaultRequests(plain, { type: "conversation-page", page: vaultPage }));
    const read = decodeTeamProtocolV7BaseCurrentEvent(event);
    assert(read.kind === "known" && read.event.type === "conversation-page");
    addUiBlockVaultRequests(read.event, event);
    assert.deepEqual(read.event.page.messages[0]?.uiBlock?.vault, vault);
    return { bytes: encoded.length };
  });

  await step("ui-blocks-v1: the API key marker of the host stays off the wire", () => {
    const encoded = encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, apiKeyPage, { uiBlocks: true });
    assert.ok(hasUiBlock(encoded) && !encoded.includes('"apiKey"'));
    const event = encodeTeamProtocolV7BaseCurrentEvent(
      { type: "conversation-page", page: apiKeyPage },
      { uiBlocks: true },
    );
    assert.ok(event && hasUiBlock(event) && !event.includes('"apiKey"'));
  });

  const locationPage = page([
    { ...formMessage, id: "location-1", uiBlock: { ...formMessage.uiBlock, location: true } },
  ]);

  await step("ui-block-location-v1: a protocol 10 capability only", () => {
    assert.ok(TEAM_CURRENT_CAPABILITIES.includes(TEAM_UI_BLOCK_LOCATION_CAPABILITY));
    assert.ok(!teamCapabilitiesForProtocol(9).includes(TEAM_UI_BLOCK_LOCATION_CAPABILITY));
    assert.ok(teamCapabilitiesForProtocol(10).includes(TEAM_UI_BLOCK_LOCATION_CAPABILITY));
  });

  await step("ui-blocks-v1 without ui-block-location-v1: the location marker stays off the wire", () => {
    const encoded = encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, locationPage, { uiBlocks: true });
    assert.ok(hasUiBlock(encoded) && !encoded.includes('"location":true'));
    const event = encodeTeamProtocolV7BaseCurrentEvent(
      { type: "conversation-page", page: locationPage },
      { uiBlocks: true },
    );
    assert.ok(event && hasUiBlock(event) && !event.includes('"location":true'));
  });

  await step("ui-block-location-v1: page and event carry the location marker", () => {
    const encoded = withUiBlockLocationRequests(
      encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, locationPage, { uiBlocks: true }),
      locationPage,
    );
    const wire = JSON.parse(encoded);
    const decoded = decodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, wire);
    assert(decoded && typeof decoded === "object" && !Array.isArray(decoded));
    addUiBlockLocationRequests(decoded, wire);
    const [message] = Array.isArray(decoded.messages) ? decoded.messages : [];
    assert.ok(isConversationMessage(message));
    assert.equal(message.uiBlock?.location, true);

    const plain = encodeTeamProtocolV7BaseCurrentEvent(
      { type: "conversation-page", page: locationPage },
      { uiBlocks: true },
    );
    assert.ok(plain);
    const event = JSON.parse(withUiBlockLocationRequests(plain, { type: "conversation-page", page: locationPage }));
    const read = decodeTeamProtocolV7BaseCurrentEvent(event);
    assert(read.kind === "known" && read.event.type === "conversation-page");
    addUiBlockLocationRequests(read.event, event);
    assert.equal(read.event.page.messages[0]?.uiBlock?.location, true);
    const encodedPlain = encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, vaultPage, { uiBlocks: true });
    assert.equal(withUiBlockLocationRequests(encodedPlain, vaultPage), encodedPlain);
    return { bytes: encoded.length };
  });

  const healthPage = page([
    { ...formMessage, id: "health-1", uiBlock: { ...formMessage.uiBlock, health: HEALTH_WRITE } },
  ]);
  const unknownPage = page([
    { ...formMessage, id: "health-2", uiBlock: { ...formMessage.uiBlock, health: HEALTH_READ } },
  ]);

  await step("ui-block-health-v1: a protocol 10 capability only", () => {
    assert.ok(TEAM_CURRENT_CAPABILITIES.includes(TEAM_UI_BLOCK_HEALTH_CAPABILITY));
    assert.ok(!teamCapabilitiesForProtocol(9).includes(TEAM_UI_BLOCK_HEALTH_CAPABILITY));
    assert.ok(teamCapabilitiesForProtocol(10).includes(TEAM_UI_BLOCK_HEALTH_CAPABILITY));
  });

  await step("ui-blocks-v1 without ui-block-health-v1: the health request stays off the wire", () => {
    const encoded = encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, healthPage, { uiBlocks: true });
    assert.ok(hasUiBlock(encoded) && !encoded.includes('"health"'));
    const event = encodeTeamProtocolV7BaseCurrentEvent(
      { type: "conversation-page", page: healthPage },
      { uiBlocks: true },
    );
    assert.ok(event && hasUiBlock(event) && !event.includes('"health"'));
  });

  await step("ui-block-health-v1: page and event carry the health request", () => {
    const encoded = withUiBlockHealthRequests(
      encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, healthPage, { uiBlocks: true }),
      healthPage,
    );
    const wire = JSON.parse(encoded);
    const decoded = decodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, wire);
    assert(decoded && typeof decoded === "object" && !Array.isArray(decoded));
    addUiBlockHealthRequests(decoded, wire);
    const [message] = Array.isArray(decoded.messages) ? decoded.messages : [];
    assert.ok(isConversationMessage(message));
    assert.deepEqual(message.uiBlock?.health, HEALTH_WRITE);

    const plain = encodeTeamProtocolV7BaseCurrentEvent(
      { type: "conversation-page", page: healthPage },
      { uiBlocks: true },
    );
    assert.ok(plain);
    const event = JSON.parse(withUiBlockHealthRequests(plain, { type: "conversation-page", page: healthPage }));
    const read = decodeTeamProtocolV7BaseCurrentEvent(event);
    assert(read.kind === "known" && read.event.type === "conversation-page");
    addUiBlockHealthRequests(read.event, event);
    assert.deepEqual(read.event.page.messages[0]?.uiBlock?.health, HEALTH_WRITE);
    const encodedPlain = encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, vaultPage, { uiBlocks: true });
    assert.equal(withUiBlockHealthRequests(encodedPlain, vaultPage), encodedPlain);
    return { bytes: encoded.length };
  });

  await step("ui-block-health-v1: a request this app does not know keeps the card as a plain form", () => {
    const newer = { ...HEALTH_READ, types: ["steps", "bloodGlucose"] };
    const wire = JSON.parse(
      withUiBlockHealthRequests(
        encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, unknownPage, { uiBlocks: true }),
        unknownPage,
      ),
    );
    wire.messages[0].uiBlock.health = newer;
    const decoded = decodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, wire);
    assert(decoded && typeof decoded === "object" && !Array.isArray(decoded));
    addUiBlockHealthRequests(decoded, wire);
    const [message] = Array.isArray(decoded.messages) ? decoded.messages : [];
    assert.ok(isConversationMessage(message));
    assert.equal(message.uiBlock?.spec.type, "form");
    assert.equal(message.uiBlock?.health, undefined);
  });

  await step("ui-block-vault-v1: a body without a Vault request keeps its bytes", () => {
    const encoded = encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, current, { uiBlocks: true });
    assert.equal(withUiBlockVaultRequests(encoded, current), encoded);
  });

  const payment = {
    domain: "firecrawl.dev",
    amount: "12.00",
    symbol: "USDC",
    reason: "Crawl credits",
    state: "paid",
    automatic: true,
    transactionHash: "4kMbQ2rYyG7vTn8pXcLwZ3dHfJs9aEuB6qRtV1oNmKiP",
    detail: null,
  } satisfies ConversationNearPayment;
  const paymentPage = page([
    {
      id: "near-payment:turn-1:request-1",
      turnId: "turn-1",
      author: "system",
      source: "system",
      status: "completed",
      createdAt: "2026-11-26T10:00:00.000Z",
      itemType: "near_payment",
      text: "Paid 12.00 USDC to firecrawl.dev",
      nearPayment: payment,
    },
  ]);

  await step("near-payment-v1: a protocol 10 capability only", () => {
    assert.ok(TEAM_CURRENT_CAPABILITIES.includes(TEAM_NEAR_PAYMENT_CAPABILITY));
    assert.ok(!teamCapabilitiesForProtocol(9).includes(TEAM_NEAR_PAYMENT_CAPABILITY));
    assert.ok(teamCapabilitiesForProtocol(10).includes(TEAM_NEAR_PAYMENT_CAPABILITY));
  });

  await step("without near-payment-v1: the payment record is text only", () => {
    const encoded = encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, paymentPage, { uiBlocks: true });
    assert.ok(!encoded.includes('"nearPayment"'));
    assert.ok(encoded.includes("Paid 12.00 USDC to firecrawl.dev"));
    const event = encodeTeamProtocolV7BaseCurrentEvent(
      { type: "conversation-page", page: paymentPage },
      { uiBlocks: true },
    );
    assert.ok(event && !event.includes('"nearPayment"'));
  });

  await step("near-payment-v1: page and event carry the payment record", () => {
    const encoded = withNearPayments(
      encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, paymentPage, { uiBlocks: true }),
      paymentPage,
    );
    const wire = JSON.parse(encoded);
    const decoded = decodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, wire);
    assert(decoded && typeof decoded === "object" && !Array.isArray(decoded));
    addNearPayments(decoded, wire);
    const [message] = Array.isArray(decoded.messages) ? decoded.messages : [];
    assert.ok(isConversationMessage(message));
    assert.deepEqual(message.nearPayment, payment);

    const plain = encodeTeamProtocolV7BaseCurrentEvent(
      { type: "conversation-page", page: paymentPage },
      { uiBlocks: true },
    );
    assert.ok(plain);
    const event = JSON.parse(withNearPayments(plain, { type: "conversation-page", page: paymentPage }));
    const read = decodeTeamProtocolV7BaseCurrentEvent(event);
    assert(read.kind === "known" && read.event.type === "conversation-page");
    addNearPayments(read.event, event);
    assert.deepEqual(read.event.page.messages[0]?.nearPayment, payment);
    return { bytes: encoded.length };
  });

  await step("near-payment-v1: a body without a payment record keeps its bytes", () => {
    const encoded = encodeTeamProtocolV7CurrentHttpResponse("GET", PAGE_PATH, 200, current, { uiBlocks: true });
    assert.equal(withNearPayments(encoded, current), encoded);
  });

  await writeFile(resolve(OUT, "report.json"), `${JSON.stringify({ ok: true, steps }, null, 2)}\n`);
  process.stdout.write(`ui-blocks-e2e: ${steps.length} steps passed\n`);
} catch (error) {
  await writeFile(
    resolve(OUT, "report.json"),
    `${JSON.stringify({ ok: false, error: error instanceof Error ? error.message : String(error), steps }, null, 2)}\n`,
  );
  process.stderr.write(`ui-blocks-e2e failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
