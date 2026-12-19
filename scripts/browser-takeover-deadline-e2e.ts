import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentEvent, BrowserTab, ConversationSnapshot } from "@openbot/contracts/ipc";
import { type UiBlockSpec, uiBlockAnswersFromResponse } from "@openbot/contracts/ui-blocks";
import { Effect, Schema } from "effect";
import { AttentionRegistry, type AttentionRegistryOptions } from "../src/backend/agent/attention-registry";
import { ownerCardWaitingResult, vaultRequestFormSpec } from "../src/backend/agent/prompts";
import { DIRECT_BROWSER_TOOL_DEFINITIONS, discoverTools } from "../src/backend/agent/tool-catalog";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { browserFailure } from "../src/backend/browser-effects";
import type { AgentScriptTab, PreparedBrowserSecret } from "../src/backend/browser-host";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { PasswordVault } from "../src/backend/password-vault";
import { passwordVaultRouter } from "../src/backend/password-vault-router";
import { type AppServerRequest, PROVIDER_STOPPED_WAITING, type RequestId } from "../src/backend/protocol";
import { OnePasswordConnectorService } from "../src/main/onepassword-connector-service";
import { OnePasswordConnectorStore } from "../src/main/onepassword-connector-store";
import { EncryptedRecordStore } from "../src/main/password-managers/encrypted-record-store";
import { ProtonPassDriver, protonPassRecordSchema } from "../src/main/password-managers/proton-pass-driver";
import { VaultService } from "../src/main/vault-service";
import { VaultStore } from "../src/main/vault-store";

const OUT = resolve(import.meta.dirname, "../.openbot-build/browser-takeover-deadline-e2e");
const AGENT = "agent-1";
const THREAD = "thread-1";
const TAB = "tab-1";
const SECRET = "e2e-password-7c41";
const VAULT_SECRET = "e2e-vault-password-93be";
const DEADLINE_MS = 50;
const USER_ANSWER_LIMIT_MS = 200;

interface AgentAnswer {
  status?: string;
  next?: string;
  secureInput?: string;
  page?: string;
}

class RecordingClient extends CodexAppServerClient {
  readonly answers = new Map<RequestId, unknown>();
  readonly #waiters = new Map<RequestId, () => void>();

  answered(id: RequestId): Promise<unknown> {
    if (this.answers.has(id)) return Promise.resolve(this.answers.get(id));
    return new Promise((done) => this.#waiters.set(id, () => done(this.answers.get(id))));
  }

  override get running(): boolean {
    return true;
  }

  override respond(id: RequestId, result: unknown): void {
    this.answers.set(id, result);
    this.#waiters.get(id)?.();
    this.#waiters.delete(id);
  }
}

const client = new RecordingClient("/nonexistent/codex");

class NoteClient extends RecordingClient {
  readonly userInputNote = true;
}
const snapshot: ConversationSnapshot = {
  agentId: AGENT,
  threadId: THREAD,
  activeTurnId: null,
  revision: 0,
  messages: [],
};
const tabs: BrowserTab[] = [
  {
    id: TAB,
    title: "Sign in",
    url: "https://example.test/login",
    loading: false,
    ownerThreadId: THREAD,
    ownerAgentId: AGENT,
  },
];
const events: AgentEvent[] = [];
const browserLog: string[] = [];
const takenTabs = new Set<string>();
let takeoverStart: Promise<boolean> | undefined;
const submitted: string[] = [];
let fillFailure: Error | undefined;

function preparedSecret(): PreparedBrowserSecret {
  return {
    request: { method: "password", origin: "https://example.test", digits: 6 },
    agentScriptedOrigin: false,
    agentScriptTabs: [],
    vaultFillable: false,
    withCode: false,
    submit: (secret) =>
      fillFailure
        ? Effect.fail(browserFailure(fillFailure))
        : Effect.sync(() => {
            submitted.push(secret);
            return "submitted" as const;
          }),
    cancel: () => {
      browserLog.push("secret-cancelled");
    },
  };
}

const registryOptions: AttentionRegistryOptions = {
  conversation: {
    agentForThread: (threadId) => (threadId === THREAD ? AGENT : undefined),
    publicThreadId: (_agentId, threadId) => threadId,
    ensureSnapshot: () => snapshot,
    emitConversation: () => {
      snapshot.revision += 1;
    },
  },
  browser: {
    listTabs: () => tabs,
    toolCanUseTab: (params, tabId) =>
      tabs.some(
        (candidate) =>
          candidate.id === tabId &&
          candidate.ownerAgentId === params.ownerAgentId &&
          candidate.ownerThreadId === params.threadId,
      ),
    prepareSecret: () => Effect.sync(preparedSecret),
    beginTakeover: (tabId) =>
      Effect.promise(async () => {
        browserLog.push(`begin:${tabId}`);
        const reloaded = takeoverStart ? await takeoverStart : false;
        takenTabs.add(tabId);
        return reloaded;
      }),
    endTakeover: (tabId) => {
      browserLog.push(`end:${tabId}`);
      takenTabs.delete(tabId);
    },
  },
  hostedSites: { prepareApproval: () => Effect.succeed(null), resolveApproval: () => Effect.void },
  routines: { markNeedsAttention: () => {}, markRunningForTurn: () => {}, runsTurn: () => false },
  emit: (event) => events.push(event),
  emitError: () => {},
  emitRuntimeSnapshot: () => {},
  lateAnswerTarget: () => ({}),
};
const registry = new AttentionRegistry(registryOptions);

let nextRequest = 1;

function call(tool: "submit_secret" | "request_takeover", turnId: string, answerBeforeMs?: number) {
  return callOn(registry, tool, turnId, answerBeforeMs);
}

function callOn(
  target: AttentionRegistry,
  tool: "submit_secret" | "request_takeover",
  turnId: string,
  answerBeforeMs?: number,
) {
  const id = nextRequest++;
  return runCauseEffect(
    target.surfaceBrowserTakeover(client, {
      id,
      method: "item/tool/call",
      params: {
        threadId: THREAD,
        turnId,
        callId: `call-${id}`,
        namespace: "openbot_browser",
        tool,
        arguments: { tabId: TAB },
      },
      ...(answerBeforeMs === undefined ? {} : { answerBeforeMs }),
    }),
  );
}

function answerOf(result: unknown): AgentAnswer & { success: boolean } {
  const parsed: { success?: boolean; contentItems?: Array<{ text?: string }> } = JSON.parse(JSON.stringify(result));
  const text = parsed.contentItems?.[0]?.text ?? "";
  const success = parsed.success === true;
  try {
    const value: AgentAnswer = JSON.parse(text);
    return { success, ...value };
  } catch {
    return { success, next: text };
  }
}

function ownerCardCall(
  turnId: string,
  agentIds: string[],
  answerBeforeMs?: number,
  callAgain = true,
  command: string | null = null,
) {
  const id = nextRequest++;
  const stop = new AbortController();
  const request: AppServerRequest = {
    id,
    method: "item/tool/call",
    params: {
      threadId: THREAD,
      turnId,
      callId: `call-${id}`,
      namespace: "openbot",
      tool: "delete_agent",
      arguments: { agentIds },
    },
    signal: stop.signal,
    ...(answerBeforeMs === undefined ? {} : { answerBeforeMs }),
  };
  stop.signal.addEventListener(
    "abort",
    () => registry.cancelRequest(client, id, stop.signal.reason === PROVIDER_STOPPED_WAITING),
    { once: true },
  );
  const decision = runCauseEffect(
    registry.awaitToolApproval(
      client,
      request,
      {
        requestId: id,
        agentId: AGENT,
        threadId: THREAD,
        turnId,
        kind: "permissions",
        command,
        cwd: null,
        reason: `Delete ${agentIds.join(", ")}`,
        grantRoot: null,
        permissions: null,
      },
      { ownerOnly: true, callAgain },
    ),
  );
  const finished = decision.then((value) => {
    stop.abort();
    return value;
  });
  return { id, stop, decision: finished, handedOver: () => registry.takeOwnerCardHandOver(id) };
}

const ownerCardOpen = (requestId: RequestId) => registry.pendingApproval(requestId) !== undefined;

const answerOwnerCard = (requestId: RequestId, decision: "accept" | "decline") =>
  runCauseEffect(registry.respondToApproval({ requestId, decision }));

const count = (type: AgentEvent["type"]) => events.filter((event) => event.type === type).length;
const openCards = () => registry.runtimeAttention().pendingBrowserTakeovers;

async function cardShown(before: number): Promise<void> {
  while (count("browser-takeover-requested") === before) await new Promise((done) => setImmediate(done));
}

const steps: Array<{ step: string; result: unknown }> = [];
async function step(name: string, run: () => Promise<unknown>): Promise<void> {
  try {
    steps.push({ step: name, result: (await run()) ?? "ok" });
  } catch (error) {
    steps.push({ step: name, result: { failed: error instanceof Error ? error.message : String(error) } });
    throw new Error(`${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

try {
  await step("a password card stays open after its call gets the deadline answer", async () => {
    const shown = count("browser-takeover-requested");
    const first = answerOf(await call("submit_secret", "turn-1", DEADLINE_MS));
    assert.equal(first.success, true);
    assert.equal(first.status, "waiting");
    assert.match(first.next ?? "", /Call submit_secret again now with tabId "tab-1"/);
    assert.equal(count("browser-takeover-requested"), shown + 1, "the card was shown once");
    assert.equal(count("browser-takeover-resolved"), 0, "the card was closed");
    assert.equal(openCards().length, 1);
    assert.equal(openCards()[0]?.secret?.method, "password", "the card lost its password form");
    assert(!browserLog.includes("secret-cancelled"), "the password form was cancelled");
    return first;
  });

  await step("the next call waits on the same card, and gets the user's result", async () => {
    const shown = count("browser-takeover-requested");
    const requestId = openCards()[0]?.requestId;
    assert(requestId !== undefined);
    const second = answerOf(await call("submit_secret", "turn-1", DEADLINE_MS));
    assert.equal(second.status, "waiting");
    assert.equal(openCards()[0]?.requestId, requestId);
    const third = call("submit_secret", "turn-1", 60_000);
    await runCauseEffect(
      registry.respondToBrowserSecret({ requestId, agentId: AGENT, decision: "submit", secret: SECRET }),
    );
    const answer = answerOf(await third);
    assert.equal(answer.status, "completed");
    assert.equal(count("browser-takeover-requested"), shown, "the call showed a second card");
    assert.equal(count("browser-takeover-resolved"), 1);
    assert.deepEqual(submitted, [SECRET]);
    assert.equal(openCards().length, 0);
    assert(!JSON.stringify(answer).includes(SECRET), "the agent got the secret");
    return answer;
  });

  await step("a result between two calls waits for the next call", async () => {
    const shown = count("browser-takeover-requested");
    const first = answerOf(await call("request_takeover", "turn-2", DEADLINE_MS));
    assert.equal(first.status, "waiting");
    const requestId = openCards()[0]?.requestId;
    assert(requestId !== undefined);
    await runCauseEffect(registry.respondToBrowserTakeover({ requestId, decision: "complete" }));
    assert.equal(openCards().length, 0);
    const next = answerOf(await call("request_takeover", "turn-2", 60_000));
    assert.equal(next.status, "completed");
    assert.equal(count("browser-takeover-requested"), shown + 1, "the next call showed a new card");
    assert.equal(openCards().length, 0);
    return next;
  });

  await step("a result between two calls also reaches a call with the other tool", async () => {
    const shown = count("browser-takeover-requested");
    const first = answerOf(await call("request_takeover", "turn-2b", DEADLINE_MS));
    assert.equal(first.status, "waiting");
    const requestId = openCards()[0]?.requestId;
    assert(requestId !== undefined);
    await runCauseEffect(registry.respondToBrowserTakeover({ requestId, decision: "complete" }));
    const next = answerOf(await call("submit_secret", "turn-2b", 60_000));
    assert.equal(next.status, "completed");
    assert.equal(count("browser-takeover-requested"), shown + 1, "the next call showed a new card");
    assert.equal(openCards().length, 0);
    return next;
  });

  await step("the end of the turn closes a waiting card, and a new turn gets a new card", async () => {
    const resolved = count("browser-takeover-resolved");
    const first = answerOf(await call("request_takeover", "turn-3", DEADLINE_MS));
    assert.equal(first.status, "waiting");
    registry.clearForTurn(THREAD, "turn-3", true);
    assert.equal(count("browser-takeover-resolved"), resolved + 1);
    assert.equal(openCards().length, 0);
    const shown = count("browser-takeover-requested");
    const fresh = call("request_takeover", "turn-4");
    await cardShown(shown);
    assert.equal(openCards().length, 1, "the old cancel answered the new turn");
    registry.clearForTurn(THREAD, "turn-4", true);
    return answerOf(await fresh);
  });

  await step("with no deadline the call waits, and a second call for the tab is refused", async () => {
    const shown = count("browser-takeover-requested");
    const waiting = call("request_takeover", "turn-5");
    await cardShown(shown);
    const second = answerOf(await call("request_takeover", "turn-5", DEADLINE_MS));
    assert.equal(second.success, false);
    assert.equal(openCards().length, 1);
    const requestId = openCards()[0]?.requestId;
    assert(requestId !== undefined);
    await runCauseEffect(registry.respondToBrowserTakeover({ requestId, decision: "complete" }));
    return { first: answerOf(await waiting), second };
  });

  await step("another tool for a waiting card is refused", async () => {
    const first = answerOf(await call("request_takeover", "turn-6", DEADLINE_MS));
    assert.equal(first.status, "waiting");
    const other = answerOf(await call("submit_secret", "turn-6", DEADLINE_MS));
    assert.equal(other.success, false);
    assert.equal(openCards().length, 1);
    registry.clearForTurn(THREAD, "turn-6", true);
    return other;
  });

  await step("a turn that ends while the host reloads a stuck page leaves the tab free", async () => {
    let finishReload: (reloaded: boolean) => void = () => {};
    takeoverStart = new Promise((done) => {
      finishReload = done;
    });
    const begun = browserLog.length;
    const shown = count("browser-takeover-requested");
    const waiting = call("request_takeover", "turn-reload-1");
    while (!browserLog.slice(begun).includes(`begin:${TAB}`)) await new Promise((done) => setImmediate(done));
    registry.clearForTurn(THREAD, "turn-reload-1", true);
    finishReload(true);
    const answer = answerOf(await waiting);
    takeoverStart = undefined;
    assert.equal(answer.status, "cancelled");
    assert.equal(count("browser-takeover-requested"), shown, "a card was shown for an ended turn");
    assert(!takenTabs.has(TAB), "the tab stayed under takeover after the turn ended");
    return answer;
  });

  await step("the agent hears that the host reloaded a stuck page before the takeover", async () => {
    takeoverStart = Promise.resolve(true);
    const shown = count("browser-takeover-requested");
    const waiting = call("request_takeover", "turn-reload-2");
    await cardShown(shown);
    takeoverStart = undefined;
    const requestId = openCards()[0]?.requestId;
    assert(requestId !== undefined);
    await runCauseEffect(registry.respondToBrowserTakeover({ requestId, decision: "complete" }));
    const answer = answerOf(await waiting);
    assert.equal(answer.status, "completed");
    assert.match(answer.page ?? "", /reloaded it before the user took over/u);
    assert(!takenTabs.has(TAB));
    return answer;
  });

  await step("a question detaches before the deadline", async () => {
    const id = nextRequest++;
    registry.surfaceDynamicPrompt(client, {
      id,
      method: "item/tool/call",
      params: {
        threadId: THREAD,
        turnId: "turn-7",
        callId: `call-${id}`,
        namespace: "openbot",
        tool: "ask_user",
        arguments: { questions: [{ id: "q1", header: "Plan", question: "Which plan?" }] },
      },
      answerBeforeMs: DEADLINE_MS,
    });
    const answer = answerOf(await client.answered(id));
    assert.equal(answer.status, "waiting");
    assert.equal(registry.runtimeAttention().pendingPrompts[0]?.detached, true);
    registry.clearForTurn(THREAD, "turn-7", false);
    return answer;
  });

  const vaultCardOutlivesItsCall = async (turnId: string, providerStopsCall: boolean) => {
    const root = await mkdtemp(join(tmpdir(), "openbot-takeover-deadline-e2e-"));
    try {
      const vault = new VaultService({
        store: new VaultStore(join(root, "openbot-vault.json"), {
          encrypt: (value: string) => Buffer.from(value, "utf8").reverse(),
          decrypt: (value: Buffer) => Buffer.from(value).reverse().toString("utf8"),
        }),
        canPersist: () => true,
      });
      await Effect.runPromise(vault.load());
      const lateAnswers: string[] = [];
      const vaultRegistry = new AttentionRegistry({
        conversation: {
          agentForThread: (threadId) => (threadId === THREAD ? AGENT : undefined),
          publicThreadId: (_agentId, threadId) => threadId,
          ensureSnapshot: () => snapshot,
          emitConversation: () => {
            snapshot.revision += 1;
          },
        },
        browser: {
          listTabs: () => tabs,
          toolCanUseTab: (params, tabId) =>
            tabs.some(
              (candidate) =>
                candidate.id === tabId &&
                candidate.ownerAgentId === params.ownerAgentId &&
                candidate.ownerThreadId === params.threadId,
            ),
          beginTakeover: () => Effect.succeed(false),
          endTakeover: () => {},
        },
        hostedSites: { prepareApproval: () => Effect.succeed(null), resolveApproval: () => Effect.void },
        routines: { markNeedsAttention: () => {}, markRunningForTurn: () => {}, runsTurn: () => false },
        emit: (event) => events.push(event),
        emitError: () => {},
        emitRuntimeSnapshot: () => {},
        vaultItems: vault.items,
        agentName: () => "Coder",
        lateAnswerTarget: () => ({}),
        sendLateAnswer: (_agentId, _target, text) => lateAnswers.push(text),
      });
      const args = { kind: "login" as const, title: "Login for the sign-up", website: "example.test", username: "ada" };
      const id = nextRequest++;
      const request = {
        id,
        method: "item/tool/call",
        params: {
          threadId: THREAD,
          turnId,
          callId: `call-${id}`,
          namespace: "openbot_browser",
          tool: "request_vault_item",
          arguments: args,
        },
        ...(providerStopsCall ? {} : { detachAfterMs: DEADLINE_MS }),
      };
      const shown = await runCauseEffect(
        vaultRegistry.requestVaultItem(client, request, { ...request.params, ownerAgentId: AGENT }),
      );
      assert.equal(shown, null, "the card was refused");
      if (providerStopsCall) vaultRegistry.cancelRequest(client, id, true);
      const waiting = answerOf(await client.answered(id));
      assert.equal(waiting.status, "waiting");
      const pending = vaultRegistry.runtimeAttention().pendingPrompts;
      assert.equal(pending.length, 1, "the card closed with its call");
      assert.equal(pending[0]?.detached, true);
      vaultRegistry.clearForTurn(THREAD, turnId, true);
      assert.equal(vaultRegistry.runtimeAttention().pendingPrompts.length, 1, "the end of the turn closed the card");
      const spec = vaultRequestFormSpec(args);
      assert(typeof spec !== "string");
      const answers = uiBlockAnswersFromResponse(spec, {
        actionId: "submit",
        values: { website: "example.test", username: "ada", password: VAULT_SECRET },
      });
      const requestId = pending[0]?.requestId;
      assert(requestId !== undefined);
      await runCauseEffect(
        vaultRegistry.respondToPrompt(
          { requestId, answers },
          { sender: { id: "owner", name: "Ada" }, privileged: true },
        ),
      );
      assert.equal(vaultRegistry.runtimeAttention().pendingPrompts.length, 0);
      assert.equal(lateAnswers.length, 1, "the agent got no late answer");
      assert.match(lateAnswers[0] ?? "", /^> Login for the sign-up\n\n\S/u);
      assert(!lateAnswers.some((text) => text.includes(VAULT_SECRET)), "the late answer holds the password");
      assert(!JSON.stringify(client.answers.get(id)).includes(VAULT_SECRET), "the agent got the password");
      return { waiting, lateAnswer: lateAnswers[0] };
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  };

  await step("a Vault request card stays open past its call, and its late answer has no secret", () =>
    vaultCardOutlivesItsCall("turn-8", false),
  );

  await step("a Vault request card stays open after the provider stops its call", () =>
    vaultCardOutlivesItsCall("turn-8-stopped", true),
  );

  await step("a confirm card answers a provider deadline first, stays open, and its answer comes late", async () => {
    const lateAnswers: string[] = [];
    const cardRegistry = new AttentionRegistry({
      conversation: {
        agentForThread: (threadId) => (threadId === THREAD ? AGENT : undefined),
        publicThreadId: (_agentId, threadId) => threadId,
        ensureSnapshot: () => snapshot,
        emitConversation: () => {
          snapshot.revision += 1;
        },
      },
      browser: {
        listTabs: () => tabs,
        toolCanUseTab: () => false,
        beginTakeover: () => Effect.succeed(false),
        endTakeover: () => {},
      },
      hostedSites: { prepareApproval: () => Effect.succeed(null), resolveApproval: () => Effect.void },
      routines: { markNeedsAttention: () => {}, markRunningForTurn: () => {}, runsTurn: () => false },
      emit: (event) => events.push(event),
      emitError: () => {},
      emitRuntimeSnapshot: () => {},
      lateAnswerTarget: () => ({}),
      sendLateAnswer: (_agentId, _target, text) => lateAnswers.push(text),
    });
    const surface = (turnId: string, spec: UiBlockSpec, deadline: boolean) => {
      const id = nextRequest++;
      cardRegistry.surfaceUiBlock(
        client,
        {
          id,
          method: "item/tool/call",
          params: { threadId: THREAD, turnId, callId: `call-${id}`, namespace: "openbot", tool: "ask_ui" },
          ...(deadline ? { detachAfterMs: DEADLINE_MS } : {}),
        },
        { blockId: `block-${id}`, spec },
      );
      return id;
    };
    const spec: UiBlockSpec = {
      type: "confirm",
      title: "Post the weekly status update?",
      fields: [{ label: "Channel", value: "#team" }],
      actions: [
        { id: "post", label: "Post", style: "primary" },
        { id: "skip", label: "Not now" },
      ],
    };
    const noDeadlineId = surface("turn-card-1", spec, false);
    const secretId = surface(
      "turn-card-2",
      {
        type: "form",
        title: "Connect the service",
        fields: [{ id: "token", kind: "text", label: "Token", secret: true }],
      },
      true,
    );
    const id = surface("turn-card-3", spec, true);
    const waiting = answerOf(await client.answered(id));
    assert.equal(waiting.status, "waiting");
    assert.equal(waiting.success, true, "the agent got a failed call");
    assert(!client.answers.has(secretId), "a form with a secret field answered its call");
    assert(!client.answers.has(noDeadlineId), "a card with no provider deadline answered its call");
    const card = () => cardRegistry.runtimeAttention().pendingPrompts.find((prompt) => prompt.requestId === id);
    assert.equal(card()?.detached, true);
    cardRegistry.clearForTurn(THREAD, "turn-card-3", true);
    assert(card(), "the end of the turn closed the card");
    await runCauseEffect(
      cardRegistry.respondToPrompt(
        { requestId: id, answers: uiBlockAnswersFromResponse(spec, { actionId: "post" }) },
        { sender: { id: "owner", name: "Ada" }, privileged: true },
      ),
    );
    assert.equal(card(), undefined);
    assert.deepEqual(lateAnswers, ["> Post the weekly status update?\n> \n> Channel: #team\n\nPost"]);
    cardRegistry.clearForTurn(THREAD, "turn-card-1", true);
    cardRegistry.clearForTurn(THREAD, "turn-card-2", true);
    return { waiting, lateAnswer: lateAnswers[0] };
  });

  const releasedAnswers: string[] = [];
  const limitedEvents: AgentEvent[] = [];
  const limitedLog: string[] = [];
  const limitedRegistry = (lateAnswerTarget: () => { taskId?: string } | null) =>
    new AttentionRegistry({
      conversation: {
        agentForThread: (threadId) => (threadId === THREAD ? AGENT : undefined),
        publicThreadId: (_agentId, threadId) => threadId,
        ensureSnapshot: () => snapshot,
        emitConversation: () => {
          snapshot.revision += 1;
        },
      },
      browser: {
        listTabs: () => tabs,
        toolCanUseTab: (params, tabId) =>
          tabs.some(
            (candidate) =>
              candidate.id === tabId &&
              candidate.ownerAgentId === params.ownerAgentId &&
              candidate.ownerThreadId === params.threadId,
          ),
        prepareSecret: () => Effect.sync(preparedSecret),
        beginTakeover: (tabId) =>
          Effect.sync(() => {
            limitedLog.push(`begin:${tabId}`);
            return false;
          }),
        endTakeover: (tabId) => {
          limitedLog.push(`end:${tabId}`);
        },
      },
      hostedSites: { prepareApproval: () => Effect.succeed(null), resolveApproval: () => Effect.void },
      routines: {
        markNeedsAttention: () => {},
        markRunningForTurn: () => {},
        runsTurn: (turnId) => turnId.startsWith("routine-"),
      },
      emit: (event) => limitedEvents.push(event),
      emitError: () => {},
      emitRuntimeSnapshot: () => {},
      lateAnswerTarget,
      sendLateAnswer: (_agentId, _target, text) => releasedAnswers.push(text),
      userAnswerLimitMs: USER_ANSWER_LIMIT_MS,
    });
  const limited = limitedRegistry(() => ({}));
  const limitedCards = () => limited.runtimeAttention().pendingBrowserTakeovers;
  const limitedCount = (type: AgentEvent["type"]) => limitedEvents.filter((event) => event.type === type).length;

  await step("with no provider deadline, a takeover ends its call at the limit and the card stays", async () => {
    const answer = answerOf(await callOn(limited, "request_takeover", "turn-limit-1"));
    assert.equal(answer.success, true);
    assert.equal(answer.status, "waiting");
    assert.match(answer.next ?? "", /arrives as the user's next message/);
    assert.match(answer.next ?? "", /end your turn/);
    assert.equal(limitedCount("browser-takeover-requested"), 1, "the card was not shown once");
    assert.equal(limitedCount("browser-takeover-resolved"), 0, "the limit closed the card");
    assert.equal(limitedCards().length, 1);
    assert.equal(limited.hasAttentionForTurn(THREAD, "turn-limit-1"), false, "the turn still waits for the card");
    limited.clearForTurn(THREAD, "turn-limit-1", true);
    assert.equal(limitedCards().length, 1, "the end of the turn closed the released card");
    assert.deepEqual(limitedLog, [`begin:${TAB}`], "the tab went back to the agent");
    return answer;
  });

  await step("a second call in the same turn does not wait and shows no new card", async () => {
    const answer = answerOf(await callOn(limited, "request_takeover", "turn-limit-1"));
    assert.equal(answer.status, "waiting");
    assert.equal(limitedCount("browser-takeover-requested"), 1, "the call showed a second card");
    assert.equal(limitedCards().length, 1);
    return answer;
  });

  await step("a late answer reaches the agent as a new message, once", async () => {
    const requestId = limitedCards()[0]?.requestId;
    assert(requestId !== undefined);
    await runCauseEffect(limited.respondToBrowserTakeover({ requestId, decision: "complete" }));
    assert.equal(limitedCards().length, 0);
    assert.equal(limitedCount("browser-takeover-resolved"), 1);
    assert.deepEqual(releasedAnswers, [
      `I finished the browser takeover in tab ${TAB}. Take a fresh snapshot and continue.`,
    ]);
    assert.deepEqual(limitedLog, [`begin:${TAB}`, `end:${TAB}`]);
    const again = await runCauseEffect(limited.respondToBrowserTakeover({ requestId, decision: "complete" })).then(
      () => "accepted",
      () => "refused",
    );
    assert.equal(again, "refused", "the takeover ran twice");
    assert.equal(releasedAnswers.length, 1, "the agent got a second late answer");
    return { lateAnswer: releasedAnswers[0], again };
  });

  await step("a cancel by the user also reaches the agent as a new message", async () => {
    await callOn(limited, "request_takeover", "turn-limit-2");
    limited.clearForTurn(THREAD, "turn-limit-2", true);
    const requestId = limitedCards()[0]?.requestId;
    assert(requestId !== undefined);
    await runCauseEffect(limited.respondToBrowserTakeover({ requestId, decision: "cancel" }));
    assert.equal(
      releasedAnswers.at(-1),
      `I cancelled the browser takeover in tab ${TAB}. Do not try it again until I ask.`,
    );
    return releasedAnswers.at(-1);
  });

  await step("a late password answer tells the agent that the Vault did not save it", async () => {
    await callOn(limited, "submit_secret", "turn-limit-11");
    limited.clearForTurn(THREAD, "turn-limit-11", true);
    const requestId = limitedCards()[0]?.requestId;
    assert(requestId !== undefined);
    const late = releasedAnswers.length;
    await runCauseEffect(
      limited.respondToBrowserSecret({
        requestId,
        agentId: AGENT,
        decision: "submit",
        secret: SECRET,
        saveToVault: true,
      }),
    );
    assert.equal(releasedAnswers.length, late + 1, "the late answer did not reach the agent once");
    const answer = releasedAnswers.at(-1) ?? "";
    assert.match(answer, /^I finished the browser takeover/);
    assert.match(answer, /The password was not saved: no Vault is available\./);
    assert.doesNotMatch(answer, new RegExp(SECRET), "the late answer has the secret");
    return answer;
  });

  await step("a call in a later turn waits on the released card and gets its result", async () => {
    await callOn(limited, "request_takeover", "turn-limit-3");
    limited.clearForTurn(THREAD, "turn-limit-3", true);
    const shown = limitedCount("browser-takeover-requested");
    const requestId = limitedCards()[0]?.requestId;
    assert(requestId !== undefined);
    const late = releasedAnswers.length;
    const next = callOn(limited, "request_takeover", "turn-limit-4");
    await runCauseEffect(limited.respondToBrowserTakeover({ requestId, decision: "complete" }));
    const answer = answerOf(await next);
    assert.equal(answer.status, "completed");
    assert.equal(limitedCount("browser-takeover-requested"), shown, "the later turn showed a new card");
    assert.equal(releasedAnswers.length, late, "the agent got the result twice");
    assert.equal(limitedCards().length, 0);
    return answer;
  });

  await step("a message of the user in the chat closes a released card with no late answer", async () => {
    await callOn(limited, "request_takeover", "turn-limit-5");
    limited.clearForTurn(THREAD, "turn-limit-5", true);
    assert.equal(limitedCards().length, 1);
    const late = releasedAnswers.length;
    limited.closeDetachedPrompts(AGENT, THREAD, false, false);
    assert.equal(limitedCards().length, 1, "a message of the agent to its task closed the card");
    limited.closeDetachedForUserMessage(AGENT, THREAD);
    assert.equal(limitedCards().length, 0, "the message did not close the card");
    assert.equal(releasedAnswers.length, late, "the agent got a late answer for the user's own message");
    return "closed";
  });

  await step("a chat with no late answer target closes the card at the limit", async () => {
    const routine = limitedRegistry(() => null);
    const answer = answerOf(await callOn(routine, "request_takeover", "turn-limit-6"));
    assert.equal(answer.status, "expired");
    assert.equal(routine.runtimeAttention().pendingBrowserTakeovers.length, 0, "the card stayed open");
    return answer;
  });

  await step("a question with no provider deadline detaches at the limit", async () => {
    const id = nextRequest++;
    limited.surfaceDynamicPrompt(client, {
      id,
      method: "item/tool/call",
      params: {
        threadId: THREAD,
        turnId: "turn-limit-7",
        callId: `call-${id}`,
        namespace: "openbot",
        tool: "ask_user",
        arguments: { questions: [{ id: "q1", header: "Plan", question: "Which plan?" }] },
      },
    });
    const answer = answerOf(await client.answered(id));
    assert.equal(answer.status, "waiting");
    assert.equal(limited.runtimeAttention().pendingPrompts[0]?.detached, true);
    limited.clearForTurn(THREAD, "turn-limit-7", false);
    return answer;
  });

  const askQuestion = (target: AttentionRegistry, turnId: string, isSecret: boolean) => {
    const id = nextRequest++;
    target.surfaceDynamicPrompt(client, {
      id,
      method: "item/tool/call",
      params: {
        threadId: THREAD,
        turnId,
        callId: `call-${id}`,
        namespace: "openbot",
        tool: "ask_user",
        arguments: { questions: [{ id: "q1", header: "Plan", question: "Which plan?", isSecret }] },
      },
    });
    return client.answered(id);
  };

  await step("a question in a chat with no late answer target stays open past the limit", async () => {
    const routine = limitedRegistry(() => null);
    const id = nextRequest;
    const question = askQuestion(routine, "turn-limit-8", false);
    const limit = answerOf(await callOn(routine, "request_takeover", "turn-limit-8b"));
    assert.equal(limit.status, "expired");
    assert.equal(client.answers.has(id), false, "the question got an answer at the limit");
    assert.equal(routine.runtimeAttention().pendingPrompts.length, 1, "the question card closed at the limit");
    assert.equal(routine.hasAttentionForTurn(THREAD, "turn-limit-8"), true, "the turn stopped waiting");
    routine.clearForTurn(THREAD, "turn-limit-8", false);
    return { afterLimit: "open", afterTurnEnd: answerOf(await question) };
  });

  await step("a question of a client with answer notes detaches at the limit and gets the answer late", async () => {
    const noteClient = new NoteClient("/nonexistent/claude");
    const id = nextRequest++;
    limited.surfacePrompt(noteClient, {
      id,
      method: "item/tool/requestUserInput",
      params: {
        threadId: THREAD,
        turnId: "turn-limit-10",
        questions: [
          {
            id: "color",
            header: "Color",
            question: "Which color?",
            options: [
              { label: "Red", description: "Choose red" },
              { label: "Blue", description: "Choose blue" },
            ],
          },
        ],
      },
    });
    const result: { answers?: Record<string, string[]>; note?: string } = JSON.parse(
      JSON.stringify(await noteClient.answered(id)),
    );
    assert.deepEqual(result.answers, {});
    assert.match(result.note ?? "", /answer arrives as the user's next message/);
    assert.equal(limited.runtimeAttention().pendingPrompts[0]?.detached, true, "the card closed at the limit");
    assert.equal(limited.hasAttentionForTurn(THREAD, "turn-limit-10"), false, "the turn still waits");
    limited.clearForTurn(THREAD, "turn-limit-10", true);
    const late = releasedAnswers.length;
    await runCauseEffect(limited.respondToPrompt({ requestId: id, answers: { color: ["Blue"] } }));
    assert.equal(releasedAnswers.length, late + 1, "the late answer did not reach the agent once");
    assert.match(releasedAnswers.at(-1) ?? "", /Blue/);
    assert.equal(noteClient.answers.size, 1, "the provider got a second answer");
    return { note: result.note, lateAnswer: releasedAnswers.at(-1) };
  });

  await step("a routine question leaves the user's waiting question open", async () => {
    const noteClient = new NoteClient("/nonexistent/claude");
    const ask = async (turnId: string, question: string) => {
      const id = nextRequest++;
      limited.surfacePrompt(noteClient, {
        id,
        method: "item/tool/requestUserInput",
        params: {
          threadId: THREAD,
          turnId,
          questions: [
            {
              id: "pick",
              header: "Pick",
              question,
              options: [
                { label: "Yes", description: "Do it" },
                { label: "No", description: "Do not do it" },
              ],
            },
          ],
        },
      });
      await noteClient.answered(id);
      limited.clearForTurn(THREAD, turnId, true);
      return String(id);
    };
    const open = (ids: string[]) =>
      limited
        .runtimeAttention()
        .pendingPrompts.map((prompt) => String(prompt.requestId))
        .filter((id) => ids.includes(id));
    const chatQuestion = await ask("turn-limit-12", "Use the new plan?");
    const firstRoutineQuestion = await ask("routine-turn-limit-13", "Post the report?");
    assert.deepEqual(
      open([chatQuestion, firstRoutineQuestion]),
      [chatQuestion, firstRoutineQuestion],
      "the routine question closed the user's question",
    );
    const nextRoutineQuestion = await ask("routine-turn-limit-14", "Post the next report?");
    assert.deepEqual(
      open([chatQuestion, firstRoutineQuestion, nextRoutineQuestion]),
      [chatQuestion, nextRoutineQuestion],
      "a newer routine question did not replace the older routine question",
    );
    const late = releasedAnswers.length;
    await runCauseEffect(limited.respondToPrompt({ requestId: Number(chatQuestion), answers: { pick: ["Yes"] } }));
    assert.equal(releasedAnswers.length, late + 1, "the user's answer did not reach the agent");
    assert.match(releasedAnswers.at(-1) ?? "", /Use the new plan\?[\s\S]*Yes/);
    limited.expireDetached(AGENT, THREAD);
    return { lateAnswer: releasedAnswers.at(-1) };
  });

  await step("a secret question stays open past the limit", async () => {
    const id = nextRequest;
    const secret = askQuestion(limited, "turn-limit-9", true);
    const other = answerOf(await askQuestion(limited, "turn-limit-9b", false));
    assert.equal(other.status, "waiting");
    assert.equal(client.answers.has(id), false, "the secret question got an answer at the limit");
    const open = limited.runtimeAttention().pendingPrompts.map((prompt) => String(prompt.requestId));
    assert(open.includes(String(id)), "the secret question card closed at the limit");
    limited.clearForTurn(THREAD, "turn-limit-9", false);
    limited.expireDetached(AGENT, THREAD);
    return { afterLimit: "open", afterTurnEnd: answerOf(await secret) };
  });

  const failedFill = async (turnId: string, failure: Error) => {
    fillFailure = failure;
    const shown = count("browser-takeover-requested");
    const pending = call("submit_secret", turnId);
    await cardShown(shown);
    const requestId = openCards()[0]?.requestId;
    assert(requestId !== undefined);
    await runCauseEffect(
      registry.respondToBrowserSecret({ requestId, agentId: AGENT, decision: "submit", secret: SECRET }),
    );
    fillFailure = undefined;
    assert.equal(count("browser-takeover-requested"), shown + 2, "the page did not go to the user");
    assert.equal(openCards()[0]?.secret?.requiresReload, true, "the card does not say that the fill stopped");
    await runCauseEffect(registry.respondToBrowserTakeover({ requestId, decision: "complete" }));
    const answer = answerOf(await pending);
    assert.equal(answer.status, "completed");
    assert(!JSON.stringify(answer).includes(SECRET), "the agent got the secret");
    return answer;
  };

  await step("a failed fill gives the page to the user and tells the agent the fixed reason", async () => {
    const answer = await failedFill(
      "turn-9",
      new Error(
        "Secure authentication could not be completed. Authentication submit button is not ready. Take over to check the page.",
      ),
    );
    assert.equal(
      answer.secureInput,
      "OpenBot could not finish entering the value. Authentication submit button is not ready. The page went to the user.",
    );
    return answer;
  });

  await step("a failed fill with another error tells the agent no page text", async () => {
    const answer = await failedFill("turn-10", new Error(`ERR_ABORTED loading https://example.test/?code=${SECRET}`));
    assert.equal(answer.secureInput, "OpenBot could not finish entering the value. The page went to the user.");
    return answer;
  });

  await step("a premature takeover returns to the agent for a 1Password sign-in", async () => {
    const store = new OnePasswordConnectorStore(join(OUT, "fixture.json"), {
      encrypt: (value) => Buffer.from(value).reverse(),
      decrypt: (value) => Buffer.from(value).reverse().toString(),
    });
    await runCauseEffect(store.write({ token: "fixture-token", accountId: null, connectedAt: 0 }));
    const origin = "https://example.test";
    const websites = [{ url: origin, autofillBehavior: "ExactDomain" }];
    let onRead: (() => void | Promise<void>) | undefined;
    const login = { id: "fixture-login", title: "Test", category: "Login", websites };
    const connector = new OnePasswordConnectorService({
      store,
      appVersion: "0.0.0",
      hostName: "test",
      cliInstall: null,
      openExternal: async () => {},
      createClient: async () => ({
        vaults: { list: async () => [{ id: "test", title: "Shared with OpenBot" }] },
        items: {
          list: async () => [login],
          get: async () => {
            await onRead?.();
            return {
              websites,
              fields: [
                { id: "username", fieldType: "Text", value: "test@example.test" },
                { id: "password", fieldType: "Concealed", value: VAULT_SECRET },
              ],
            };
          },
        },
      }),
    });
    const tab = tabs[0];
    assert(tab);
    const page = { ...tab };
    const fills: string[] = [];
    const vaultRegistry = new AttentionRegistry({
      ...registryOptions,
      passwordVault: connector,
      browser: {
        ...registryOptions.browser,
        listTabs: () => [page],
        prepareSecret: () =>
          Effect.succeed({
            ...preparedSecret(),
            vaultFillable: true,
            submit: (value) =>
              Effect.sync(() => {
                fills.push(value);
                return "submitted" as const;
              }),
          }),
      },
    });
    const turnId = "turn-1password";
    const params = { threadId: THREAD, ownerAgentId: AGENT, turnId, callId: "login", namespace: "openbot_browser" };
    const shown = count("browser-takeover-requested");
    const handoff = async (turn: string, reason?: string) => {
      const result = Effect.runPromise(
        vaultRegistry
          .surfaceBrowserTakeover(client, {
            id: nextRequest++,
            method: "item/tool/call",
            params: { ...params, turnId: turn, tool: "request_takeover", arguments: { tabId: TAB, reason } },
            answerBeforeMs: DEADLINE_MS,
          })
          .pipe(Effect.timeout(2000)),
      );
      const answer = answerOf(await result);
      if (answer.status === "waiting") vaultRegistry.clearForTurn(THREAD, turn, false);
      return answer;
    };
    try {
      const search = discoverTools(
        { ...params, namespace: "openbot", tool: "tool_search", arguments: { query: "1Password" } },
        "codex",
      );
      assert.ok(search.tools.some((tool) => tool.name === "openbot_browser.list_logins"));
      const redirected = await handoff(turnId);
      assert.equal(redirected.success, false);
      assert.match(redirected.next ?? "", /list_logins/u);
      assert.equal(vaultRegistry.runtimeAttention().pendingBrowserTakeovers.length, 0);
      assert.deepEqual(fills, []);
      const lookup = DIRECT_BROWSER_TOOL_DEFINITIONS.find((tool) => tool.name === "list_logins");
      assert.ok(lookup, "Claude must be able to call list_logins directly");
      const call = lookup.parse({ tabId: TAB });
      const reading = Promise.withResolvers<void>();
      const resume = Promise.withResolvers<void>();
      onRead = () => {
        reading.resolve();
        return resume.promise;
      };
      const listing = runCauseEffect(
        vaultRegistry.listVaultLogins({ ...params, tool: call.tool, arguments: call.args }),
      );
      await reading.promise;
      const concurrent = await handoff(turnId);
      resume.resolve();
      const listed = await listing;
      onRead = undefined;
      assert.match(concurrent.next ?? "", /in progress/u);
      assert.equal(count("browser-takeover-requested"), shown);
      assert.ok(JSON.stringify(listed).includes(login.id));
      const filled = await runCauseEffect(
        vaultRegistry.surfaceBrowserTakeover(client, {
          id: nextRequest++,
          method: "item/tool/call",
          params: {
            ...params,
            tool: "submit_secret",
            arguments: {
              tabId: TAB,
              method: "password",
              loginId: login.id,
              targets: [{ kind: "css", selector: "#password" }],
              submission: "enter",
            },
          },
          answerBeforeMs: DEADLINE_MS,
        }),
      );
      assert.equal(answerOf(filled).status, "completed");
      assert.deepEqual(fills, [VAULT_SECRET]);
      assert(!JSON.stringify([redirected, listed, filled]).includes(VAULT_SECRET));
      assert.equal(count("browser-takeover-requested"), shown);
      assert.equal((await handoff(turnId)).status, "waiting");
      assert.equal((await handoff("turn-blocked", "sign-in-blocked")).status, "waiting");
      assert.equal((await handoff("turn-passkey")).success, false);
      assert.equal((await handoff("turn-passkey")).status, "waiting");
      page.httpSignIn = { origin };
      assert.equal((await handoff("turn-http")).status, "waiting");
      delete page.httpSignIn;
      onRead = () => {
        page.url = "https://other.test";
      };
      const changed = await handoff("turn-changed");
      assert.equal(changed.success, false);
      assert.doesNotMatch(changed.next ?? "", /saved logins/u);
      assert.equal((await handoff("turn-changed")).status, "waiting");
      assert.equal(count("browser-takeover-requested") - shown, 5);
      page.url = origin;
      const stalled = Promise.withResolvers<void>();
      onRead = () => stalled.promise;
      try {
        assert.equal((await handoff("turn-stalled")).status, "waiting");
        assert.equal(count("browser-takeover-requested") - shown, 6);
      } finally {
        stalled.resolve();
      }
      return { fills: fills.length, manualSteps: count("browser-takeover-requested") - shown };
    } finally {
      await runCauseEffect(connector.dispose());
      await runCauseEffect(store.clear());
    }
  });

  await step(
    "an expired Proton Pass key is unreadable in list_logins, and the agent hears where to fix it (#32106)",
    async () => {
      const cipher = {
        encrypt: (value: string) => Buffer.from(value).reverse(),
        decrypt: (value: Buffer) => Buffer.from(value).reverse().toString(),
      };
      const store = new EncryptedRecordStore({
        path: join(OUT, "protonpass.json"),
        cipher,
        decode: Schema.decodeUnknownSync(protonPassRecordSchema),
        unreadable: "unreadable",
      });
      await runCauseEffect(
        store.write(
          {
            token: "fixture-token",
            encryptionKey: "fixture-key",
            agentName: null,
            vaultNames: ["Shared with OpenBot"],
            method: "key",
            expiresAt: 1,
            connectedAt: 0,
          },
          () => true,
        ),
      );
      const cliCalls: string[][] = [];
      const protonPass = new ProtonPassDriver({
        store,
        dataDirectory: join(OUT, "protonpass-data"),
        hostName: "test",
        installCli: null,
        runCli: async (_executable, args) => {
          cliCalls.push([...args]);
          return { code: 1, stdout: "", stderr: "" };
        },
      });
      await runCauseEffect(protonPass.load());
      const openBotVault: PasswordVault = {
        connected: () => true,
        loginsFor: () => Effect.succeed([]),
        secretFor: () => Effect.succeed(null),
      };
      const routed = new AttentionRegistry({
        ...registryOptions,
        passwordVault: passwordVaultRouter([
          { prefix: "protonpass:", name: "Proton Pass", vault: protonPass },
          { prefix: "openbot:", name: "the OpenBot Vault", vault: openBotVault },
        ]),
      });
      try {
        const listed = await runCauseEffect(
          routed.listVaultLogins({
            threadId: THREAD,
            ownerAgentId: AGENT,
            turnId: "turn-protonpass",
            callId: "list",
            namespace: "openbot_browser",
            tool: "list_logins",
            arguments: { tabId: TAB },
          }),
        );
        const text = listed.contentItems?.find((item) => item.type === "inputText")?.text ?? "";
        const answer: { unreadable?: string[]; next?: string } = JSON.parse(text);
        assert.deepEqual(answer.unreadable, ["Proton Pass"], "an expired Proton Pass key was skipped with no note");
        assert.match(answer.next ?? "", /in Marketplace shows what to do/u);
        assert.deepEqual(cliCalls, []);
        return answer;
      } finally {
        await runCauseEffect(protonPass.dispose());
        await runCauseEffect(store.clear());
      }
    },
  );

  await step(
    "a sign-in of another username than the only saved login gets the card, not that login (#12070)",
    async () => {
      const vaultFills: string[] = [];
      const vaultEvents: AgentEvent[] = [];
      let savedUsername: string | null = "a@example.test";
      const vaultRegistry = new AttentionRegistry({
        conversation: {
          agentForThread: (threadId) => (threadId === THREAD ? AGENT : undefined),
          publicThreadId: (_agentId, threadId) => threadId,
          ensureSnapshot: () => snapshot,
          emitConversation: () => {
            snapshot.revision += 1;
          },
        },
        browser: {
          listTabs: () => tabs,
          toolCanUseTab: (params, tabId) =>
            tabs.some(
              (candidate) =>
                candidate.id === tabId &&
                candidate.ownerAgentId === params.ownerAgentId &&
                candidate.ownerThreadId === params.threadId,
            ),
          prepareSecret: () =>
            Effect.sync(() => ({
              ...preparedSecret(),
              vaultFillable: true,
              submit: (secret: string) =>
                Effect.sync(() => {
                  vaultFills.push(secret);
                  return "submitted" as const;
                }),
            })),
          beginTakeover: () => Effect.succeed(false),
          endTakeover: () => {},
        },
        hostedSites: { prepareApproval: () => Effect.succeed(null), resolveApproval: () => Effect.void },
        routines: { markNeedsAttention: () => {}, markRunningForTurn: () => {}, runsTurn: () => false },
        emit: (event) => vaultEvents.push(event),
        emitError: () => {},
        emitRuntimeSnapshot: () => {},
        lateAnswerTarget: () => ({}),
        passwordVault: {
          connected: () => true,
          loginsFor: () =>
            Effect.succeed([
              { id: "openbot:a", title: "Account A", username: savedUsername, hasOneTimePassword: false },
            ]),
          secretFor: (loginId) => Effect.succeed(loginId === "openbot:a" ? VAULT_SECRET : null),
        },
      });
      const cards = () => vaultEvents.filter((event) => event.type === "browser-takeover-requested").length;
      const signIn = (username?: string) => {
        const id = nextRequest++;
        return runCauseEffect(
          vaultRegistry.surfaceBrowserTakeover(client, {
            id,
            method: "item/tool/call",
            params: {
              threadId: THREAD,
              turnId: `turn-vault-${id}`,
              callId: `call-${id}`,
              namespace: "openbot_browser",
              tool: "submit_secret",
              arguments: {
                tabId: TAB,
                method: "password",
                targets: [{ kind: "css", selector: "#password" }],
                submission: "click",
                submitTarget: { kind: "css", selector: "#submit" },
                ...(username === undefined ? {} : { username }),
              },
            },
          }),
        );
      };
      const shown = cards();
      const other = signIn("b@example.test");
      let answered = false;
      void other.finally(() => {
        answered = true;
      });
      while (cards() === shown && !answered) await new Promise((done) => setImmediate(done));
      assert.deepEqual(vaultFills, [], "the password of the other account was filled");
      const card = vaultRegistry.runtimeAttention().pendingBrowserTakeovers[0];
      assert(card?.secret, "no password card for the other account");
      assert.equal(card.vaultSkip, undefined, "the card names a vault reason for another account");
      await runCauseEffect(
        vaultRegistry.respondToBrowserSecret({
          requestId: card.requestId,
          agentId: AGENT,
          decision: "submit",
          secret: SECRET,
        }),
      );
      const typed = answerOf(await other);
      assert.equal(typed.status, "completed");
      assert.deepEqual(vaultFills, [SECRET], "the card did not fill what the user typed");
      const same = answerOf(await signIn(" A@Example.test"));
      const unnamed = answerOf(await signIn());
      assert.equal(same.status, "completed");
      assert.equal(unnamed.status, "completed");
      assert.deepEqual(vaultFills, [SECRET, VAULT_SECRET, VAULT_SECRET], "the saved login was not filled");
      assert.equal(cards(), shown + 1, "a card opened for the saved account");
      savedUsername = null;
      const noSavedUsername = answerOf(await signIn("b@example.test"));
      assert.equal(noSavedUsername.status, "completed");
      assert.equal(vaultFills.at(-1), VAULT_SECRET, "the login with no username was not filled");
      assert.equal(cards(), shown + 1, "a card opened for the login with no username");
      return { typed, same, unnamed, noSavedUsername };
    },
  );

  await step(
    "a saved password that the field does not keep goes back to the agent with the field limit, with no card (#29635)",
    async () => {
      const vaultEvents: AgentEvent[] = [];
      const ended: string[] = [];
      let failure = "";
      const vaultRegistry = new AttentionRegistry({
        conversation: {
          agentForThread: (threadId) => (threadId === THREAD ? AGENT : undefined),
          publicThreadId: (_agentId, threadId) => threadId,
          ensureSnapshot: () => snapshot,
          emitConversation: () => {
            snapshot.revision += 1;
          },
        },
        browser: {
          listTabs: () => tabs,
          toolCanUseTab: (params, tabId) =>
            tabs.some(
              (candidate) =>
                candidate.id === tabId &&
                candidate.ownerAgentId === params.ownerAgentId &&
                candidate.ownerThreadId === params.threadId,
            ),
          prepareSecret: () =>
            Effect.sync(() => ({
              ...preparedSecret(),
              vaultFillable: true,
              submit: () => Effect.fail(browserFailure(new Error(failure))),
            })),
          beginTakeover: () => Effect.succeed(false),
          endTakeover: (tabId) => {
            ended.push(tabId);
          },
        },
        hostedSites: { prepareApproval: () => Effect.succeed(null), resolveApproval: () => Effect.void },
        routines: { markNeedsAttention: () => {}, markRunningForTurn: () => {}, runsTurn: () => false },
        emit: (event) => vaultEvents.push(event),
        emitError: () => {},
        emitRuntimeSnapshot: () => {},
        lateAnswerTarget: () => ({}),
        passwordVault: {
          connected: () => true,
          loginsFor: () =>
            Effect.succeed([{ id: "openbot:new", title: "New account", username: null, hasOneTimePassword: false }]),
          secretFor: (loginId) => Effect.succeed(loginId === "openbot:new" ? VAULT_SECRET : null),
        },
      });
      const cards = () => vaultEvents.filter((event) => event.type === "browser-takeover-requested").length;
      const fill = (reason: string) => {
        failure = `Secure authentication could not be completed. ${reason} Take over to check the page.`;
        const id = nextRequest++;
        return Effect.runPromise(
          vaultRegistry
            .surfaceBrowserTakeover(client, {
              id,
              method: "item/tool/call",
              params: {
                threadId: THREAD,
                turnId: `turn-kept-${id}`,
                callId: `call-${id}`,
                namespace: "openbot_browser",
                tool: "submit_secret",
                arguments: {
                  tabId: TAB,
                  method: "password",
                  loginId: "openbot:new",
                  targets: [
                    { kind: "css", selector: "#new-password" },
                    { kind: "css", selector: "#repeat-password" },
                  ],
                  submission: "on_input",
                },
              },
            })
            .pipe(Effect.timeout(5000)),
        );
      };
      const shown = cards();
      const limited = answerOf(
        await fill("Authentication field did not keep the value. The field accepts at most 8 characters."),
      );
      assert.equal(limited.success, false, "the failed fill was reported as done");
      const text = JSON.stringify(limited);
      assert.match(text, /The field accepts at most 8 characters\./u);
      assert.match(text, /save_vault_item/u);
      assert.match(text, /request_takeover/u);
      assert.ok(!text.includes(VAULT_SECRET), "the saved password reached the agent");
      assert.equal(cards(), shown, "the page went to the user");
      assert.equal(vaultRegistry.runtimeAttention().pendingBrowserTakeovers.length, 0, "a card stayed open");
      assert.deepEqual(ended, [TAB], "the protected tab was not released for a reload");
      const filtered = answerOf(await fill("Authentication field did not keep the value."));
      assert.equal(filtered.success, false);
      assert.doesNotMatch(JSON.stringify(filtered), /\d+ characters/u, "a field with no limit gave a count");
      assert.equal(cards(), shown, "a field with no limit sent the page to the user");
      const moved = fill("Authentication target changed.");
      let answered = false;
      void moved.finally(() => {
        answered = true;
      });
      while (cards() === shown && !answered) await new Promise((done) => setImmediate(done));
      assert.equal(cards(), shown + 1, "another fill failure did not go to the user");
      const card = vaultRegistry.runtimeAttention().pendingBrowserTakeovers[0];
      assert(card, "no card for another fill failure");
      vaultRegistry.clearForTurn(THREAD, card.turnId, false);
      await moved;
      return { limited, filtered };
    },
  );

  await step(
    "a saved login that an agent script blocks goes back to the agent at once, with no card (#14181)",
    async () => {
      const vaultFills: string[] = [];
      const vaultEvents: AgentEvent[] = [];
      const attention: string[] = [];
      let scriptTabs: AgentScriptTab[] = [];
      const vaultRegistry = new AttentionRegistry({
        agentName: (agentId) => (agentId === "agent-2" ? "Research" : undefined),
        conversation: {
          agentForThread: (threadId) => (threadId === THREAD ? AGENT : undefined),
          publicThreadId: (_agentId, threadId) => threadId,
          ensureSnapshot: () => snapshot,
          emitConversation: () => {
            snapshot.revision += 1;
          },
        },
        browser: {
          listTabs: () => tabs,
          toolCanUseTab: (params, tabId) =>
            tabs.some(
              (candidate) =>
                candidate.id === tabId &&
                candidate.ownerAgentId === params.ownerAgentId &&
                candidate.ownerThreadId === params.threadId,
            ),
          prepareSecret: () =>
            Effect.sync(() => ({
              ...preparedSecret(),
              agentScriptedOrigin: true,
              agentScriptTabs: scriptTabs,
              vaultFillable: true,
              submit: (secret: string) =>
                Effect.sync(() => {
                  vaultFills.push(secret);
                  return "submitted" as const;
                }),
            })),
          beginTakeover: () => Effect.succeed(false),
          endTakeover: () => {},
        },
        hostedSites: { prepareApproval: () => Effect.succeed(null), resolveApproval: () => Effect.void },
        routines: {
          markNeedsAttention: (turnId) => attention.push(`needs:${turnId}`),
          markRunningForTurn: (turnId) => attention.push(`running:${turnId}`),
          runsTurn: () => false,
        },
        emit: (event) => vaultEvents.push(event),
        emitError: () => {},
        emitRuntimeSnapshot: () => {},
        lateAnswerTarget: () => ({}),
        passwordVault: {
          connected: () => true,
          loginsFor: () =>
            Effect.succeed([
              { id: "openbot:a", title: "Account A", username: "a@example.test", hasOneTimePassword: false },
            ]),
          secretFor: (loginId) => Effect.succeed(loginId === "openbot:a" ? VAULT_SECRET : null),
        },
      });
      const cards = () => vaultEvents.filter((event) => event.type === "browser-takeover-requested").length;
      const signIn = (loginId?: string) => {
        const id = nextRequest++;
        return runCauseEffect(
          vaultRegistry.surfaceBrowserTakeover(client, {
            id,
            method: "item/tool/call",
            params: {
              threadId: THREAD,
              turnId: `turn-scripted-${id}`,
              callId: `call-${id}`,
              namespace: "openbot_browser",
              tool: "submit_secret",
              arguments: {
                tabId: TAB,
                method: "password",
                targets: [{ kind: "css", selector: "#password" }],
                submission: "click",
                submitTarget: { kind: "css", selector: "#submit" },
                ...(loginId === undefined ? {} : { loginId }),
              },
            },
          }),
        );
      };
      const cancelledBefore = browserLog.filter((entry) => entry === "secret-cancelled").length;
      const scripted = signIn("openbot:a");
      let answered = false;
      void scripted.finally(() => {
        answered = true;
      });
      while (cards() === 0 && !answered) await new Promise((done) => setImmediate(done));
      assert.equal(cards(), 0, "a password card opened for a skip that the agent can fix");
      const skipped = answerOf(await scripted);
      assert.equal(skipped.success, false, "the skipped saved login was reported as a success");
      assert.match(skipped.next ?? "", /evaluate/u, "the agent did not get the reason for the skip");
      assert.match(skipped.next ?? "", /navigate direction=reload/u, "the agent did not get the reload step");
      assert.match(skipped.next ?? "", /request_takeover/u, "the agent did not get the takeover fallback");
      assert.equal(cards(), 0, "a password card opened for a skip that the agent can fix");
      assert.deepEqual(vaultFills, [], "a saved password was filled while an agent script can run");
      assert.equal(vaultRegistry.runtimeAttention().pendingBrowserTakeovers.length, 0, "the takeover stayed open");
      assert.equal(
        browserLog.filter((entry) => entry === "secret-cancelled").length,
        cancelledBefore + 1,
        "the secure input lock of the tab was not released",
      );
      assert(!attention.some((entry) => entry.startsWith("needs:")), "the routine was marked as waiting for the user");
      assert.doesNotMatch(skipped.next ?? "", /another open tab/u, "a skip with no other marked tab blamed a tab");
      scriptTabs = [
        { tabId: null, ownerAgentId: "agent-2" },
        { tabId: null, ownerAgentId: null },
        { tabId: "tab-7", ownerAgentId: AGENT },
      ];
      const blocked = answerOf(await signIn("openbot:a"));
      scriptTabs = [];
      const blockedNext = blocked.next ?? "";
      assert.equal(blocked.success, false, "the saved login blocked by another tab was reported as a success");
      assert.match(blockedNext, /a tab of the agent "Research"/u, "the agent was not told which agent holds the tab");
      assert.match(blockedNext, /a tab that the user opened/u, "the agent was not told about the user's tab");
      assert.match(blockedNext, /Close tab tab-7 with close_tab/u, "the agent was not told which of its tabs to close");
      assert.match(
        blockedNext,
        /Browser panel[\s\S]*Then reload this page with navigate direction=reload/u,
        "the agent was not told to reload this page after the other tabs close",
      );
      assert.equal(cards(), 0, "a password card opened for a skip that the agent can fix");
      assert.deepEqual(vaultFills, [], "a saved password was filled while another tab's agent script can run");
      const unnamed = signIn();
      let unnamedAnswered = false;
      void unnamed.finally(() => {
        unnamedAnswered = true;
      });
      while (cards() === 0 && !unnamedAnswered) await new Promise((done) => setImmediate(done));
      const card = vaultRegistry.runtimeAttention().pendingBrowserTakeovers[0];
      assert(card?.secret, "no password card for a sign-in without loginId");
      assert.equal(
        card.vaultSkip,
        "agent-script",
        "the password card does not say that an agent script blocked the saved login",
      );
      await runCauseEffect(
        vaultRegistry.respondToBrowserSecret({
          requestId: card.requestId,
          agentId: AGENT,
          decision: "submit",
          secret: SECRET,
        }),
      );
      assert.equal(answerOf(await unnamed).status, "completed");
      assert.deepEqual(vaultFills, [SECRET], "the card did not fill what the user typed");
      return { skipped, blocked, cards: cards() };
    },
  );

  await step(
    "a routine's saved login that OpenBot cannot fill goes back to the agent, with no card (#16283)",
    async () => {
      const vaultEvents: AgentEvent[] = [];
      const attention: string[] = [];
      let routineFillFails = false;
      let routineScripted = false;
      const vaultRegistry = new AttentionRegistry({
        conversation: {
          agentForThread: (threadId) => (threadId === THREAD ? AGENT : undefined),
          publicThreadId: (_agentId, threadId) => threadId,
          ensureSnapshot: () => snapshot,
          emitConversation: () => {
            snapshot.revision += 1;
          },
        },
        browser: {
          listTabs: () => tabs,
          toolCanUseTab: (params, tabId) =>
            tabs.some(
              (candidate) =>
                candidate.id === tabId &&
                candidate.ownerAgentId === params.ownerAgentId &&
                candidate.ownerThreadId === params.threadId,
            ),
          prepareSecret: () =>
            Effect.sync(() => ({
              ...preparedSecret(),
              agentScriptedOrigin: routineScripted,
              vaultFillable: true,
              submit: () =>
                routineFillFails
                  ? Effect.fail(browserFailure("The secure field changed before OpenBot could enter the value."))
                  : Effect.succeed("submitted" as const),
            })),
          beginTakeover: () => Effect.succeed(false),
          endTakeover: () => {},
        },
        hostedSites: { prepareApproval: () => Effect.succeed(null), resolveApproval: () => Effect.void },
        routines: {
          markNeedsAttention: (turnId) => attention.push(`needs:${turnId}`),
          markRunningForTurn: (turnId) => attention.push(`running:${turnId}`),
          runsTurn: (turnId) => turnId.startsWith("routine-"),
        },
        emit: (event) => vaultEvents.push(event),
        emitError: () => {},
        emitRuntimeSnapshot: () => {},
        lateAnswerTarget: () => ({}),
        passwordVault: {
          connected: () => true,
          loginsFor: () =>
            Effect.succeed([
              { id: "openbot:a", title: "Account A", username: "a@example.test", hasOneTimePassword: false },
            ]),
          secretFor: (loginId) => Effect.succeed(loginId === "openbot:a" ? VAULT_SECRET : null),
        },
      });
      const cards = () => vaultEvents.filter((event) => event.type === "browser-takeover-requested").length;
      const signIn = (turnId: string, loginId: string) =>
        runCauseEffect(
          vaultRegistry.surfaceBrowserTakeover(client, {
            id: nextRequest++,
            method: "item/tool/call",
            params: {
              threadId: THREAD,
              turnId,
              callId: `call-${turnId}`,
              namespace: "openbot_browser",
              tool: "submit_secret",
              arguments: {
                tabId: TAB,
                method: "password",
                targets: [{ kind: "css", selector: "#password" }],
                submission: "click",
                submitTarget: { kind: "css", selector: "#submit" },
                loginId,
              },
            },
          }),
        );
      const settled = async (turnId: string, loginId: string) => {
        const before = cards();
        const call = signIn(turnId, loginId);
        let answered = false;
        void call.finally(() => {
          answered = true;
        });
        while (cards() === before && !answered) await new Promise((done) => setImmediate(done));
        return { call };
      };
      const cancelledBefore = browserLog.filter((entry) => entry === "secret-cancelled").length;
      const { call: unknownCall } = await settled("routine-unknown-login", "openbot:missing");
      assert.equal(cards(), 0, "a password card opened in a routine for an unknown saved login");
      const unknown = answerOf(await unknownCall);
      assert.equal(unknown.success, false, "the skipped saved login was reported as a success");
      assert.match(unknown.next ?? "", /list_logins/u, "the agent did not get the reason for the skip");
      assert.match(unknown.next ?? "", /routine run/u, "the agent was not told that nobody answers in a routine");
      routineScripted = true;
      const { call: scriptedCall } = await settled("routine-scripted-login", "openbot:a");
      assert.equal(cards(), 0, "a password card opened in a routine for a login that an agent script blocks");
      const scripted = answerOf(await scriptedCall);
      assert.match(scripted.next ?? "", /navigate direction=reload/u, "the agent did not get the reload step");
      assert.doesNotMatch(
        scripted.next ?? "",
        /so that the user types the password/u,
        "a routine was told to open a card that nobody answers",
      );
      routineScripted = false;
      routineFillFails = true;
      const { call: failedCall } = await settled("routine-failed-fill", "openbot:a");
      assert.equal(cards(), 0, "a takeover card opened in a routine after a saved login fill failed");
      const failed = answerOf(await failedCall);
      assert.equal(failed.success, false, "the failed fill was reported as a success");
      assert.match(failed.next ?? "", /could not finish filling saved login openbot:a/u);
      assert.equal(vaultRegistry.runtimeAttention().pendingBrowserTakeovers.length, 0, "the takeover stayed open");
      assert.equal(
        browserLog.filter((entry) => entry === "secret-cancelled").length,
        cancelledBefore + 3,
        "the secure input lock of the tab was not released",
      );
      assert(!attention.some((entry) => entry.startsWith("needs:")), "the routine was marked as waiting for the user");
      routineFillFails = false;
      const { call: chatCall } = await settled("turn-chat-unknown-login", "openbot:missing");
      const card = vaultRegistry.runtimeAttention().pendingBrowserTakeovers[0];
      assert(card?.secret, "a chat lost the password card for an unknown saved login");
      await runCauseEffect(
        vaultRegistry.respondToBrowserSecret({
          requestId: card.requestId,
          agentId: AGENT,
          decision: "submit",
          secret: SECRET,
        }),
      );
      assert.equal(answerOf(await chatCall).status, "completed");
      return { unknown, scripted, failed, cards: cards() };
    },
  );

  let ownerCardId: RequestId | undefined;
  await step("an owner card stays open after its call gets the deadline answer", async () => {
    const shown = count("approval");
    const first = ownerCardCall("turn-owner-1", ["agent-a", "agent-b"], DEADLINE_MS);
    assert.equal(await first.decision, "cancel");
    assert.equal(first.handedOver(), true, "the call was not answered with the waiting result");
    assert.equal(first.handedOver(), false, "the waiting result was given twice");
    assert.equal(count("approval"), shown + 1, "the card was not shown once");
    assert.equal(ownerCardOpen(first.id), true, "the end of the first call closed the card");
    ownerCardId = first.id;
    return answerOf(ownerCardWaitingResult("delete_agent"));
  });

  await step("the next identical owner call waits on the same card and gets the answer", async () => {
    assert(ownerCardId !== undefined);
    const shown = count("approval");
    const second = ownerCardCall("turn-owner-1", ["agent-a", "agent-b"], 60_000);
    await answerOwnerCard(ownerCardId, "accept");
    assert.equal(await second.decision, "accept");
    assert.equal(second.handedOver(), false);
    assert.equal(count("approval"), shown, "the second call showed a new card");
    assert.equal(ownerCardOpen(ownerCardId), false);
    return "accept";
  });

  await step("an owner answer between two calls goes to the next identical call", async () => {
    const first = ownerCardCall("turn-owner-2", ["agent-a"], DEADLINE_MS);
    assert.equal(await first.decision, "cancel");
    assert.equal(first.handedOver(), true);
    await answerOwnerCard(first.id, "decline");
    assert.equal(ownerCardOpen(first.id), false, "the answered card stayed open");
    const shown = count("approval");
    const next = ownerCardCall("turn-owner-2", ["agent-a"], DEADLINE_MS);
    assert.equal(await next.decision, "decline", "the Deny was lost between the calls");
    assert.equal(next.handedOver(), false);
    assert.equal(count("approval"), shown, "the next call showed a new card");
    return "decline";
  });

  await step("an owner call with other arguments replaces the waiting card", async () => {
    const first = ownerCardCall("turn-owner-3", ["agent-a"], DEADLINE_MS);
    assert.equal(await first.decision, "cancel");
    first.handedOver();
    const shown = count("approval");
    const other = ownerCardCall("turn-owner-3", ["agent-b"], 60_000);
    assert.equal(count("approval"), shown + 1, "a call with other agents joined the waiting card");
    assert.equal(ownerCardOpen(first.id), false, "the replaced card stayed open");
    await assert.rejects(answerOwnerCard(first.id, "accept"), "the replaced card took an answer");
    await answerOwnerCard(other.id, "accept");
    assert.equal(await other.decision, "accept");
    const again = ownerCardCall("turn-owner-3", ["agent-a"], 60_000);
    assert.equal(count("approval"), shown + 2, "the replaced card left an answer for its arguments");
    registry.clearForTurn(THREAD, "turn-owner-3", true);
    assert.equal(await again.decision, "cancel");
    return "replaced";
  });

  await step("an owner call with other card text replaces the waiting card", async () => {
    const first = ownerCardCall("turn-owner-9", ["agent-a"], DEADLINE_MS, true, "Report: error one");
    assert.equal(await first.decision, "cancel");
    first.handedOver();
    const shown = count("approval");
    const changed = ownerCardCall("turn-owner-9", ["agent-a"], 60_000, true, "Report: error one, error two");
    assert.equal(count("approval"), shown + 1, "a call with other card text joined the card the owner saw");
    assert.equal(ownerCardOpen(first.id), false, "the card with the old text stayed open");
    assert.equal(ownerCardOpen(changed.id), true);
    await answerOwnerCard(changed.id, "decline");
    assert.equal(await changed.decision, "decline");
    registry.clearForTurn(THREAD, "turn-owner-9", true);
    return "separate";
  });

  await step("the provider stopping the joined call closes the owner card", async () => {
    const first = ownerCardCall("turn-owner-4", ["agent-a"], DEADLINE_MS);
    assert.equal(await first.decision, "cancel");
    first.handedOver();
    const second = ownerCardCall("turn-owner-4", ["agent-a"], 60_000);
    second.stop.abort(PROVIDER_STOPPED_WAITING);
    assert.equal(await second.decision, "cancel");
    assert.equal(second.handedOver(), false, "a stopped call got the waiting result");
    assert.equal(ownerCardOpen(first.id), false, "the card stayed open after the provider stopped waiting");
    return "closed";
  });

  await step("the end of the turn closes a waiting owner card and drops a held answer", async () => {
    const waiting = ownerCardCall("turn-owner-5", ["agent-a"], DEADLINE_MS);
    assert.equal(await waiting.decision, "cancel");
    waiting.handedOver();
    registry.clearForTurn(THREAD, "turn-owner-5", true);
    assert.equal(ownerCardOpen(waiting.id), false, "the turn end left the card open");
    const answered = ownerCardCall("turn-owner-6", ["agent-a"], DEADLINE_MS);
    assert.equal(await answered.decision, "cancel");
    answered.handedOver();
    await answerOwnerCard(answered.id, "accept");
    registry.clearForTurn(THREAD, "turn-owner-6", true);
    const shown = count("approval");
    const later = ownerCardCall("turn-owner-6", ["agent-a"], 60_000);
    assert.equal(count("approval"), shown + 1, "a held answer outlived its turn");
    registry.clearForTurn(THREAD, "turn-owner-6", true);
    assert.equal(await later.decision, "cancel");
    return "cleared";
  });

  await step("an owner card that does not ask for a new call waits past the deadline", async () => {
    const payment = ownerCardCall("turn-owner-8", ["agent-a"], DEADLINE_MS, false);
    await new Promise((done) => setTimeout(done, DEADLINE_MS * 4));
    assert.equal(ownerCardOpen(payment.id), true, "the card closed at the deadline");
    assert.equal(payment.handedOver(), false, "the call got the waiting result");
    await answerOwnerCard(payment.id, "accept");
    assert.equal(await payment.decision, "accept");
    return "accept";
  });

  await step("an owner card with no provider deadline waits as before", async () => {
    const plain = ownerCardCall("turn-owner-7", ["agent-a"]);
    await new Promise((done) => setTimeout(done, DEADLINE_MS * 4));
    assert.equal(ownerCardOpen(plain.id), true);
    assert.equal(plain.handedOver(), false);
    await answerOwnerCard(plain.id, "accept");
    assert.equal(await plain.decision, "accept");
    return "accept";
  });

  await writeFile(
    resolve(OUT, "report.json"),
    `${JSON.stringify({ ok: true, steps, browserLog, limitedLog, releasedAnswers }, null, 2)}\n`,
  );
  process.stdout.write(`browser-takeover-deadline-e2e: ${steps.length} steps passed\n`);
} catch (error) {
  await writeFile(
    resolve(OUT, "report.json"),
    `${JSON.stringify({ ok: false, error: error instanceof Error ? error.message : String(error), steps }, null, 2)}\n`,
  );
  process.stderr.write(
    `browser-takeover-deadline-e2e failed: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exitCode = 1;
}
