import type {
  AgentSummary,
  ConversationMessage,
  ConversationMessageSender,
  ConversationSnapshot,
  MeetModelId,
  MeetModelRequest,
  QueuedMessageReceipt,
  SendMessageInput,
} from "@openbot/contracts/ipc";
import { DEFAULT_VOICE_MODEL_ID } from "@openbot/contracts/ipc";
import { sourceText, sourceTextValues } from "@openbot/i18n/source";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import {
  appendMeetMessage,
  type MeetTranscript,
  meetAction,
  meetCode,
  removedMeetCommand,
} from "@openbot/team-client/meet-transcript";
import { Cause, Effect, Fiber, Option, Schema, Scope, Semaphore } from "effect";
import type { WebContents } from "electron";
import type { AgentStore } from "../agent-store";
import { browserCall, browserFailure, browserSync } from "../browser-effects";
import type { BrowserHost } from "../browser-host";
import { installMeetListener } from "../meet-audio";
import { createAvatarStream, type MeetAvatar } from "../meet-avatar-stream";
import { meetAvatar } from "./meet-avatar";
import { MeetChatReplies, MeetDiscussion } from "./meet-chat";
import type { MeetWork } from "./meet-work";

const logger = createOpenBotLogger("meet");
const origin = "https://meet.google.com";
const retry = /^(?:try again(?: now)?|retry|join again|spr[óo]buj (?:ponownie|jeszcze raz))[.!]?$/iu;
const retryWindowMs = 30 * 60 * 1000;

function invitation(message: ConversationMessage | undefined) {
  if (
    message?.author !== "user" ||
    message.source !== "user" ||
    message.status !== "completed" ||
    message.attachments?.length ||
    message.voiceRecording ||
    message.replyToMessageId
  )
    return;
  const code = meetCode(message.text);
  if (code) return { code, requestId: message.id };
}

function joining(message: ConversationMessage | undefined) {
  return (
    message?.author === "system" &&
    message.itemType === "call-status" &&
    !!sourceTextValues(message.text, "status.agent.meetJoining")
  );
}

function retryInvite(snapshot: ConversationSnapshot, sender?: ConversationMessageSender, now = Date.now()) {
  if (snapshot.activeTurnId) return;
  const { messages } = snapshot;
  const last = messages.at(-1);
  if (last?.status !== "completed") return;
  const failed =
    last.author === "system" &&
    last.itemType === "call-status" &&
    (last.text === sourceText("status.agent.meetDeclined") ||
      last.text === sourceText("status.agent.meetFailed") ||
      last.text === sourceText("status.agent.meetFormTimeout") ||
      sourceTextValues(last.text, "status.agent.meetRequestTimeout") ||
      sourceTextValues(last.text, "status.agent.meetGuestBlocked") ||
      sourceTextValues(last.text, "status.agent.meetAdmitTimeout"));
  const browserFailureReply =
    last.author === "assistant" &&
    /\bMeet\b/iu.test(last.text) &&
    (/\bnie dołączył[ae]m do (?:rozmowy|spotkania)\b/iu.test(last.text) ||
      (/\bGoogle Meet\b/iu.test(last.text) &&
        /\b(?:blocked|denied|refused|couldn't join|could not join|can't join|cannot join)\b/iu.test(last.text)));
  if (!failed && !browserFailureReply) return;
  const cutoff = now - retryWindowMs;
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index];
    if (!message || !(Date.parse(message.createdAt) >= cutoff)) return;
    if (message.author === "assistant") continue;
    if (message.author === "system" && message.itemType === "call-status") {
      if (
        message.text === sourceText("status.agent.meetBusy") ||
        message.text === sourceText("status.agent.meetEnded") ||
        message.text === sourceText("status.agent.meetJoined")
      )
        return;
      continue;
    }
    if (
      message.author !== "user" ||
      message.source !== "user" ||
      message.senderMember?.id !== sender?.id ||
      message.attachments?.length ||
      message.voiceRecording ||
      message.replyToMessageId
    )
      return;
    const text = message.text.trim();
    if (!retry.test(text)) return invitation(message);
  }
}

export function isMeetRetryMessage(input: SendMessageInput) {
  return (
    !input.taskId &&
    !input.attachmentDraftIds?.length &&
    !input.replyToMessageId &&
    !input.voiceRecordingDraftId &&
    retry.test(input.text.trim())
  );
}

class MeetDeclined extends Schema.TaggedError<MeetDeclined>()("MeetDeclined", {}) {}
class MeetFormTimeout extends Schema.TaggedError<MeetFormTimeout>()("MeetFormTimeout", {}) {}
class MeetRequestTimeout extends Schema.TaggedError<MeetRequestTimeout>()("MeetRequestTimeout", {}) {}
class MeetAdmitTimeout extends Schema.TaggedError<MeetAdmitTimeout>()("MeetAdmitTimeout", {}) {}

function finalStatus(cause: Cause.Cause<unknown> | undefined, guest: string) {
  if (!cause || Cause.hasInterruptsOnly(cause)) return sourceText("status.agent.meetEnded");
  const error = Option.getOrUndefined(Cause.findErrorOption(cause));
  if (error instanceof MeetDeclined) return sourceText("status.agent.meetDeclined");
  if (error instanceof MeetFormTimeout) return sourceText("status.agent.meetFormTimeout");
  if (error instanceof MeetRequestTimeout) return sourceText("status.agent.meetRequestTimeout", { guest });
  if (error instanceof MeetAdmitTimeout) return sourceText("status.agent.meetAdmitTimeout", { guest });
  return sourceText("status.agent.meetFailed");
}

interface Meeting {
  agentId: string;
  id: string;
  code: string;
  discussion: MeetDiscussion;
  modelId: MeetModelId;
  queuedModels: MeetModelId[];
  flushAudio?: () => ReturnType<typeof evaluate>;
  retryAction?: (id: string) => Effect.Effect<void, unknown>;
  work: MeetWork;
  carry: boolean;
  replies?: MeetChatReplies;
  fiber: Fiber.Fiber<void>;
}

type SpeechRead = Fiber.Fiber<{ text: string; name: string } | null, unknown>;

export interface AgentMeetOptions {
  browser: BrowserHost;
  transcribe: (pcm: Uint8Array, modelId: MeetModelId) => Effect.Effect<string, unknown>;
  models: {
    defaultModel: () => MeetModelId;
    available: () => Effect.Effect<{ available: MeetModelId[]; serverModelName: string | null }, unknown>;
    save: (modelId: MeetModelId) => Effect.Effect<unknown, unknown>;
  };
}

interface MeetChat {
  snapshot: (agent: AgentSummary) => ConversationSnapshot;
  scope: () => Scope.Scope;
  exists: (agentId: string) => boolean;
  agents: Pick<AgentStore, "get" | "list" | "database" | "resolveAvatar">;
  clean: (text: string) => string;
  work: (agent: AgentSummary) => MeetWork;
  archive: (agentId: string, taskId: string) => void;
  publish: (agentId: string, text: string, transcript: boolean, speaker?: string, replyToMessageId?: string) => string;
  request: (agentId: string, text: string, sender?: ConversationMessageSender) => string;
}

export const installListener = Effect.fn("Meet.installListener")(function* (
  page: WebContents,
  url: URL,
  avatar: MeetAvatar | null,
) {
  yield* browserCall(async () => {
    if (!page.debugger.isAttached()) page.debugger.attach("1.3");
    await page.debugger.sendCommand("Page.enable");
    await page.debugger.sendCommand("Page.addScriptToEvaluateOnNewDocument", {
      source: `(${installMeetListener})(${JSON.stringify(url.origin)},${JSON.stringify(url.pathname)},${JSON.stringify(avatar)},${createAvatarStream})`,
    });
  });
});

function evaluate(page: WebContents, path: string, code: string) {
  return browserCall(async (): Promise<unknown> => {
    const current = new URL(page.getURL());
    if (current.origin !== origin || current.pathname !== path) throw new Error("Meeting page changed.");
    return page.executeJavaScript(
      `location.origin===${JSON.stringify(origin)} && location.pathname===${JSON.stringify(path)} && (${code})`,
      true,
    );
  });
}

const waitForPage = Effect.fn("Meet.waitForPage")(function* (page: WebContents, path: string, code: string) {
  const check = `[...document.querySelectorAll('h1,h2,[role="heading"]')].some(heading =>
    heading.clientHeight && /you can['’]t join (?:this )?(?:video call|meeting)|request to join was denied|you were denied entry/i.test(heading.innerText)
  ) ? "declined" : (${code})`;
  for (;;) {
    const state = yield* evaluate(page, path, check);
    if (state === "declined") return yield* new MeetDeclined();
    if (state === true) return;
    yield* Effect.sleep(250);
  }
});

function showThinking(page: WebContents, path: string, active: boolean) {
  return evaluate(page, path, `openbotListener.thinking(${active})`).pipe(Effect.ignore);
}

const inCall = "!!document.querySelector('[aria-label=\"Leave call\"]')";
const waitingForHost =
  "/wait until.{0,30}host|asking to join|let you in|waiting for (?:the |a )?host|request to join has been sent/is.test(document.body.innerText)";
const connected = `${inCall} && !(${waitingForHost}) && openbotListener.connected()`;
const Room = Schema.Struct({
  present: Schema.Boolean,
  people: Schema.NullOr(Schema.Number),
  ambiguousNames: Schema.Array(Schema.String),
  messages: Schema.Array(Schema.Struct({ id: Schema.String, name: Schema.String, text: Schema.String })),
});
const aloneGraceMs = 10000;

const guestForm = `(()=>{
  const buttons = [...document.querySelectorAll('button,[role="button"]')].filter(e => e.clientHeight && !e.disabled);
  for (const label of ["Continue without microphone and camera", "Continue without microphone", "Continue without camera", "Continue as guest"]) {
    const button = buttons.find(e => [e.ariaLabel, e.innerText].some(text => text?.trim() === label));
    if (button) {
      button.click();
      return false;
    }
  }
  const name = document.querySelector('input[placeholder="Enter your name"]');
  return !!name?.clientHeight && !name.disabled;
})()`;

const askToJoin = Effect.fn("Meet.askToJoin")(function* (page: WebContents, path: string, guest: string) {
  yield* waitForPage(
    page,
    path,
    `(()=>{
    const name = document.querySelector('input[placeholder="Enter your name"]');
    if (!name?.clientHeight) return false;
    if (name.value === ${JSON.stringify(guest)}) return true;
    name.focus();
    if (document.activeElement !== name) return false;
    name.select();
    document.execCommand("insertText", false, ${JSON.stringify(guest)});
    return name.value === ${JSON.stringify(guest)};
  })()`,
  );
  yield* evaluate(page, path, `document.querySelector('[aria-label^="Turn on camera"]')?.click()`);
  yield* waitForPage(
    page,
    path,
    `(()=>{
    if (!(${guestForm})) return false;
    const name = document.querySelector('input[placeholder="Enter your name"]');
    if (name.value !== ${JSON.stringify(guest)}) return false;
    const target = [...document.querySelectorAll('button,[role="button"]')].find(e=>e.clientHeight&&!e.disabled&&[e.ariaLabel,e.innerText].some(t=>t?.trim().startsWith("Ask to join")||t?.trim()==="Join now"));
    target?.click();
    return !!target;
  })()`,
  );
});

function pendingInput(speaker: string) {
  const name = JSON.stringify(speaker);
  return `(openbotListener.pendingSpeech(${name}) || openbotListener.pendingChat(${name}))`;
}

const postReply = Effect.fn("Meet.postReply")(function* (
  page: WebContents,
  path: string,
  text: string,
  requester?: string,
) {
  const field = `document.querySelector('textarea[aria-label="Send a message"]:not([disabled]),[contenteditable="true"][role="textbox"][aria-label="Send a message"]')`;
  const canSend = `${inCall} && openbotListener.participantCount() !== 1`;
  const pending = requester ? pendingInput(requester) : "false";
  const ready = yield* evaluate(
    page,
    path,
    `(()=>{
    if(!(${canSend})) return false;
    if(!${field}?.clientHeight) openbotListener.openChat();
    return true;
  })()`,
  );
  if (ready !== true) return yield* browserFailure("Meet composer unavailable");
  yield* waitForPage(page, path, `!!${field}?.clientHeight`).pipe(Effect.timeout(5000));
  const insert = evaluate(
    page,
    path,
    `(()=>{
    const input=${field};
    if(!(${canSend}) || !input || (input.value??input.innerText).trim()) return false;
    input.focus();
    if(document.activeElement!==input) return false;
    return document.execCommand("insertText",false,${JSON.stringify(text)});
  })()`,
  );
  yield* Effect.acquireUseRelease(
    insert,
    (inserted) =>
      Effect.gen(function* () {
        if (inserted !== true) return yield* browserFailure("Meet composer unavailable");
        let readySince = performance.now();
        for (;;) {
          const sent = yield* evaluate(
            page,
            path,
            `(()=>{
    const input=${field};
    if(!(${canSend}) || !input || (input.value??input.innerText)!==${JSON.stringify(text)}) return false;
    if(${pending}) return "pending";
    const target=[...document.querySelectorAll('button,[role="button"]')].find(e=>e.clientHeight&&!e.disabled&&["Send a message","Send message","Send"].includes(e.ariaLabel));
    target?.click();
    return !!target;
  })()`,
          );
          if (sent === true) break;
          if (sent === "pending") readySince = performance.now();
          else if (performance.now() - readySince >= 3000) return yield* browserFailure("Meet composer unavailable");
          yield* Effect.sleep(150);
        }
        yield* waitForPage(page, path, `(${inCall}) && (${field}?.value??${field}?.innerText)===""`).pipe(
          Effect.timeout(3000),
        );
      }),
    (inserted, exit) => {
      if (inserted !== true || exit._tag === "Success" || page.isDestroyed()) return Effect.void;
      return evaluate(
        page,
        path,
        `(()=>{
        const input=${field};
        if(!input || (input.value??input.innerText)!==${JSON.stringify(text)}) return;
        input.focus();
        if(document.activeElement!==input) return;
        if(input instanceof HTMLTextAreaElement) input.select();
        else window.getSelection()?.selectAllChildren(input);
        document.execCommand("delete");
      })()`,
      ).pipe(Effect.ignore);
    },
  );
});

export class AgentMeet {
  readonly #options: AgentMeetOptions;
  readonly #chat: MeetChat;
  readonly #summaries = new Set<Fiber.Fiber<void>>();
  readonly #commands = new Map<string, string>();
  readonly #savedThreads = new Set<string>();
  readonly #gate = Semaphore.makeUnsafe(1);
  readonly #audio = Semaphore.makeUnsafe(1);
  #closing = false;
  #active: Meeting | undefined;
  constructor(options: AgentMeetOptions, chat: MeetChat) {
    this.#options = options;
    this.#chat = chat;
  }

  readonly modelSettings = Effect.fn("AgentMeet.modelSettings")(
    function* (this: AgentMeet, { callId, modelId }: MeetModelRequest) {
      const unavailable = () => browserFailure(new Error(sourceText("status.agent.meetModelUnavailable")));
      const missing = () => browserFailure(new Error(sourceText("status.agent.meetMissing")));
      const { models } = this.#options;
      const choices = yield* models.available().pipe(Effect.mapError(unavailable));
      if (modelId && !choices.available.includes(modelId)) return yield* unavailable();
      if (callId === null) {
        if (modelId && modelId !== models.defaultModel())
          yield* models.save(modelId).pipe(Effect.mapError(unavailable));
        const defaultModelId = models.defaultModel();
        return { modelId: defaultModelId, defaultModelId, ...choices };
      }
      const call = this.#active;
      if (!call || call.id !== callId || !call.flushAudio) return yield* missing();
      if (modelId && modelId !== call.modelId) {
        const queued = yield* call.flushAudio().pipe(Effect.timeout(3000), Effect.mapError(missing));
        if (this.#active !== call || !call.flushAudio) return yield* missing();
        if (typeof queued !== "number" || !Number.isInteger(queued) || queued < call.queuedModels.length || queued > 8)
          return yield* unavailable();
        while (call.queuedModels.length < queued) call.queuedModels.push(call.modelId);
        call.modelId = modelId;
        yield* browserSync(() =>
          this.#chat.publish(call.agentId, sourceText("status.agent.meetModel", { modelId }), false, undefined, callId),
        );
      }
      return { modelId: call.modelId, defaultModelId: models.defaultModel(), ...choices };
    },
    this.#audio.withPermit,
    this.#gate.withPermit,
  ).bind(this);

  taskProgress(taskId: string) {
    return this.#active?.work.taskId === taskId ? this.#active.work.progress : undefined;
  }

  hasTranscript(threadId: string) {
    return this.hasWorkThread(threadId) || this.#savedThreads.has(threadId);
  }

  hasWorkThread(taskId: string) {
    return this.#active?.work.taskId === taskId;
  }

  readonly stopTask = Effect.fn("AgentMeet.stopTask")(function* (this: AgentMeet, taskId: string) {
    const current = this.#active;
    if (current?.work.taskId !== taskId || !current.replies || !current.work.progress) return;
    yield* current.replies.stop();
    current.work.stopped();
  }).bind(this);

  stop() {
    return this.#gate.withPermit(
      Effect.suspend(() => {
        this.#closing = true;
        return Fiber.interruptAll(this.#active ? [...this.#summaries, this.#active.fiber] : [...this.#summaries]);
      }),
    );
  }

  recoverInterrupted() {
    const { agents } = this.#chat;
    for (const agent of agents.list()) {
      if (!agent.threadId) continue;
      const events = agents.database.readConversationMessagesOfItemType(agent.id, agent.threadId, "call-status");
      for (const event of events) {
        if (event.author !== "system" || !event.replyToMessageId) continue;
        const id = sourceTextValues(event.text, "status.agent.meetThread")?.id;
        if (id) this.#savedThreads.add(id);
      }
      const start = events.findLastIndex(joining);
      if (start < 0) continue;
      let call: MeetTranscript<ConversationMessage> | undefined;
      const first = events[start];
      for (const event of events.slice(start)) {
        if (event.author !== "system") continue;
        if (event !== first && event.replyToMessageId && event.replyToMessageId !== first?.id) continue;
        call = appendMeetMessage(call, event, event.text) ?? call;
        if (call?.phase === "ended" || call?.phase === "failed") break;
      }
      if (!call?.id || call.phase === "ended" || call.phase === "failed") continue;
      if (call.taskId) this.#chat.archive(agent.id, call.taskId);
      const status = call.phase === "leaving" ? "status.agent.meetEnded" : "status.agent.meetInterrupted";
      this.#chat.publish(agent.id, sourceText(status), false, undefined, call.id);
    }
  }

  #previous(agent: AgentSummary, id?: string) {
    const { database } = this.#chat.agents;
    const { threadId } = agent;
    if (!threadId) return;
    const start = id
      ? database.readConversationMessages(agent.id, threadId, [id])[0]
      : database.findLastConversationMessage(agent.id, threadId, joining);
    if (!start || !joining(start)) return;
    if (start.replyToMessageId) {
      return invitation(database.readConversationMessages(agent.id, threadId, [start.replyToMessageId])[0]);
    }
    const cursor = database.conversationCursorAt(threadId, start.id);
    if (!cursor) return;
    const history = database.readConversationPage(agent.id, threadId, { type: "before", cursor }, 50, {
      history: "cursor",
    });
    const request = history.messages.pop();
    if (request?.author === "user" && retry.test(request.text.trim()))
      return retryInvite({ ...history, activeTurnId: null }, request.senderMember, Date.parse(start.createdAt));
    return invitation(request);
  }

  #remember(key: string | undefined, id: string) {
    if (!key) return;
    this.#commands.set(key, id);
    for (const first of this.#commands.keys()) {
      if (this.#commands.size <= 128) break;
      this.#commands.delete(first);
    }
  }

  readonly command = Effect.fn("AgentMeet.command")(function* (
    this: AgentMeet,
    input: SendMessageInput,
    sender?: ConversationMessageSender,
  ) {
    const text = input.text.trim();
    if (removedMeetCommand(text)) return yield* browserFailure(new Error(sourceText("status.agent.meetUnavailable")));
    const action = meetAction(text);
    if (!action || action === "leave" || action === "reconnect") return yield* this.#connect(input, sender);
    const key = input.clientMessageId ? JSON.stringify([input.agentId, sender?.id, input.clientMessageId]) : undefined;
    const previous = key && this.#commands.get(key);
    if (previous) return { messageId: previous, deliveries: [] };
    const current = this.#active;
    if (
      this.#closing ||
      !current ||
      input.agentId !== current.agentId ||
      input.replyToMessageId !== current.id ||
      input.attachmentDraftIds?.length ||
      input.voiceRecordingDraftId ||
      input.taskId
    )
      return yield* browserFailure(new Error(sourceText("status.agent.meetMissing")));
    if (!current.retryAction) return yield* browserFailure(new Error(sourceText("status.agent.meetRetryUnavailable")));
    yield* current
      .retryAction(action.slice("retry ".length))
      .pipe(Effect.mapError(() => browserFailure(new Error(sourceText("status.agent.meetRetryUnavailable")))));
    this.#remember(key, current.id);
    return { messageId: current.id, deliveries: [] };
  }).bind(this);

  readonly #finish = Effect.fn("AgentMeet.finish")(function* (
    this: AgentMeet,
    agentId: string,
    work: MeetWork,
    end?: { id: string; status: string },
  ) {
    const current = this.#active?.work === work ? this.#active : undefined;
    const history = current?.discussion.history;
    const hasContent = history?.some((entry) => entry.source !== "reply");
    const summarize = hasContent && !this.#closing && this.#chat.exists(agentId);
    if (summarize && end && !work.taskId) {
      const status = (text: string) => this.#chat.publish(agentId, text, false, undefined, end.id);
      yield* browserSync(() => {
        if (current?.carry) work.ensureThread(status);
        else work.archiveNotes(status);
      }).pipe(Effect.ignore);
    }
    if (work.taskId) this.#savedThreads.add(work.taskId);
    if (current) this.#active = undefined;
    if (this.#chat.agents.get(agentId)) {
      if (!current?.carry && work.taskId) this.#chat.archive(agentId, work.taskId);
      if (end) this.#chat.publish(agentId, end.status, false, undefined, end.id);
    }
    if (current?.carry) return;
    if (!summarize || !history || !work.taskId) return yield* work.close();
    const fiber = yield* work
      .summarize(history)
      .pipe(Effect.ignore, Effect.ensuring(work.close()), Effect.interruptible, Effect.forkIn(this.#chat.scope()));
    this.#summaries.add(fiber);
    fiber.addObserver(() => this.#summaries.delete(fiber));
  });

  readonly #connect = Effect.fn("AgentMeet.connect")(
    function* (this: AgentMeet, input: SendMessageInput, sender?: ConversationMessageSender) {
      const { agentId, clientMessageId } = input;
      const key = clientMessageId ? JSON.stringify([agentId, sender?.id, clientMessageId]) : undefined;
      const receipt = (messageId: string): QueuedMessageReceipt => ({ messageId, deliveries: [] });
      const previous = key && this.#commands.get(key);
      if (previous) return receipt(previous);
      const text = input.text.trim();
      const action = meetAction(text);
      const leave = action === "leave";
      const reconnect = action === "reconnect";
      const agent = this.#chat.agents.get(agentId);
      if (!agent || this.#closing || this.#chat.scope().state._tag === "Closed" || !this.#chat.exists(agentId))
        return yield* browserFailure(new Error(sourceText("status.agent.meetUnavailable")));
      const current = this.#active;
      const target = action ? (input.replyToMessageId ?? undefined) : undefined;
      const valid =
        !input.attachmentDraftIds?.length && !input.voiceRecordingDraftId && (!input.replyToMessageId || !!target);
      const matches = current?.agentId === agentId && (!target || target === current.id);
      const stop = valid && (leave || reconnect) && matches;
      if (target && (!valid || (leave && !matches) || (current && !matches)))
        return yield* browserFailure(
          new Error(sourceText(current ? "status.agent.meetBusy" : "status.agent.meetMissing")),
        );
      const again = retry.test(text);
      const prior =
        reconnect && valid && (!current || matches)
          ? yield* browserSync(() => this.#previous(agent, target ?? current?.id))
          : again
            ? yield* browserSync(() => retryInvite(this.#chat.snapshot(agent), sender))
            : undefined;
      if (again && !prior) return;
      if (reconnect && target && !prior)
        return yield* browserFailure(new Error(sourceText("status.agent.meetMissing")));
      const code = prior?.code ?? meetCode(text);
      const guest =
        this.#chat
          .clean(agent.name)
          .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, " ")
          .slice(0, 60)
          .replace(/\p{Cs}$/u, "")
          .trim() || "OpenBot";
      const requestId = target ? undefined : yield* browserSync(() => this.#chat.request(agentId, text, sender));
      const publish = (status: string, parent?: string) =>
        browserSync(() => this.#chat.publish(agentId, status, false, undefined, parent));
      let messageId = requestId;
      if (stop && current && (leave || code)) {
        const leaving = yield* publish(sourceText("status.agent.meetLeaving"), current.id);
        if (leave) messageId ??= leaving;
        current.carry = reconnect && code === current.code;
        const before = current.discussion.interrupted.size;
        yield* Fiber.interrupt(current.fiber);
        if (current.carry && current.discussion.interrupted.size > before) current.work.interrupted();
      }
      if (valid && code && (!current || stop)) {
        const discussion = current?.carry ? current.discussion : new MeetDiscussion();
        const work = current?.carry ? current.work : this.#chat.work(agent);
        const id = yield* browserSync(() => {
          const joiningId = this.#chat.publish(
            agentId,
            sourceText("status.agent.meetJoining", { guest }),
            false,
            undefined,
            prior?.requestId ?? requestId,
          );
          work.announce((status) => this.#chat.publish(agentId, status, false, undefined, joiningId));
          return joiningId;
        }).pipe(Effect.onError(() => this.#finish(agentId, work)));
        messageId ??= id;
        const fiber = yield* Effect.yieldNow.pipe(
          Effect.andThen(this.#call(agent, code, guest, id, discussion, work)),
          Effect.onExit((exit) =>
            this.#finish(agentId, work, {
              id,
              status: finalStatus(exit._tag === "Failure" ? exit.cause : undefined, guest),
            }),
          ),
          Effect.ignore,
          Effect.forkIn(this.#chat.scope(), { startImmediately: true }),
        );
        const modelId = current?.carry ? current.modelId : this.#options.models.defaultModel();
        this.#active = { agentId, id, code, discussion, fiber, work, carry: false, modelId, queuedModels: [] };
      } else if (!stop || !leave) {
        const busy = valid && current && (code || (reconnect && !matches));
        yield* publish(
          sourceText(
            busy ? "status.agent.meetBusy" : reconnect ? "status.agent.meetMissing" : "status.agent.meetUsage",
          ),
        );
      }
      if (!messageId) return yield* browserFailure(new Error(sourceText("status.agent.meetMissing")));
      this.#remember(key, messageId);
      return receipt(messageId);
    },
    Effect.uninterruptible,
    this.#gate.withPermit,
  ).bind(this);

  readonly #call = Effect.fn("AgentMeet.call")(function* (
    this: AgentMeet,
    agent: AgentSummary,
    code: string,
    guest: string,
    id: string,
    discussion: MeetDiscussion,
    work: MeetWork,
  ) {
    const { browser } = this.#options;
    const agentId = agent.id;
    const file = yield* browserSync(() => this.#chat.agents.resolveAvatar(agentId));
    const url = new URL(`/${code}?hl=en`, origin);
    const path = url.pathname;
    let step = "open";
    const progress = (text: string) => browserSync(() => this.#chat.publish(agentId, text, false, undefined, id));
    yield* Effect.acquireUseRelease(
      browser.openPrivate(origin, "call"),
      (tab) =>
        Effect.gen({ self: this }, function* () {
          const page = yield* browser.controlPrivateCall(tab.id);
          step = "avatar";
          yield* progress(sourceText("status.agent.meetStepCamera"));
          const avatar = yield* meetAvatar(page, agent, file);
          yield* installListener(page, url, avatar);
          step = "load";
          yield* progress(sourceText("status.agent.meetStepOpen"));
          yield* browser.loadUrl(tab.id, url.href, "ready");
          step = "form";
          yield* Effect.gen(function* () {
            yield* evaluate(page, path, "openbotListener.resume()");
            yield* waitForPage(page, path, guestForm);
            step = "ask";
            yield* progress(sourceText("status.agent.meetStepName", { guest }));
            yield* askToJoin(page, path, guest);
            yield* progress(sourceText("status.agent.meetStepRequest", { guest }));
            yield* waitForPage(page, path, `${waitingForHost} || (${connected})`);
          }).pipe(
            Effect.timeoutOrElse({
              duration: 45000,
              orElse: () => Effect.fail(step === "form" ? new MeetFormTimeout() : new MeetRequestTimeout()),
            }),
          );
          step = "admit";
          if (yield* evaluate(page, path, waitingForHost))
            yield* progress(sourceText("status.agent.meetStepAdmit", { guest }));
          yield* waitForPage(page, path, connected).pipe(
            Effect.timeoutOrElse({ duration: 180000, orElse: () => Effect.fail(new MeetAdmitTimeout()) }),
          );
          if ((yield* evaluate(page, path, "openbotListener.silent()")) !== true)
            return yield* browserFailure("Unexpected audio sender");
          step = "call";
          yield* evaluate(page, path, `openbotListener.start(${JSON.stringify(guest)})`);
          const call = this.#active;
          if (call?.id !== id) return yield* browserFailure("Inactive meeting");
          const selected = call.modelId;
          if (selected !== DEFAULT_VOICE_MODEL_ID) {
            const ready = yield* this.#options.models.available().pipe(
              Effect.map(({ available }) => available.includes(selected)),
              Effect.orElseSucceed(() => false),
            );
            if (!ready) call.modelId = DEFAULT_VOICE_MODEL_ID;
          }
          call.flushAudio = () => evaluate(page, path, "openbotListener.switchModel()");
          yield* progress(sourceText("status.agent.meetJoined"));
          yield* progress(
            selected === call.modelId
              ? sourceText("status.agent.meetModel", { modelId: call.modelId })
              : sourceText("status.agent.meetModelFallback"),
          );
          let aloneSince: number | undefined;
          let present = true;
          const stillWanted = () =>
            present && this.#active?.id === id && this.#chat.exists(agentId) && !page.isDestroyed();
          const transcriptionScope = yield* Effect.scope;
          let reading: SpeechRead | undefined;
          const beforeCommit = (speaker: string) =>
            Effect.gen(function* () {
              if (!speaker) return;
              while (stillWanted()) {
                const busy = yield* evaluate(page, path, pendingInput(speaker));
                if (busy === false) return;
                yield* Effect.sleep(100);
              }
            });
          const composer = Semaphore.makeUnsafe(1);
          const post = (text: string, requester?: string) =>
            composer.withPermit(
              Effect.suspend(() =>
                stillWanted() && aloneSince === undefined
                  ? Effect.sync(() => {
                      discussion.sent.add(text);
                    }).pipe(Effect.andThen(postReply(page, path, text, requester)))
                  : Effect.fail(browserFailure("Meet chat unavailable")),
              ),
            );
          const status = (text: string) => {
            if (stillWanted()) this.#chat.publish(agentId, text, false, undefined, id);
          };
          const replies = new MeetChatReplies(
            {
              name: guest,
              clean: this.#chat.clean,
              thinking: (active) => showThinking(page, path, active),
              generate: work.answer,
              beforeCommit,
              active: stillWanted,
              reconnecting: () => this.#active?.id === id && this.#active.carry,
              record: (entries) => work.record(entries),
              sent: (text, sources) => work.sent(text, sources),
              progress: (text) => work.update(text),
              post,
              status,
            },
            discussion,
          );
          if (this.#active?.id === id) this.#active.replies = replies;
          const consume = Effect.gen({ self: this }, function* () {
            const scope = yield* Effect.scope;
            if (this.#active?.id === id) {
              this.#active.retryAction = (requestId) =>
                replies.retry(requestId).pipe(Effect.provideService(Scope.Scope, scope));
            }
            yield* replies.resume();
            let nextCheck = 0;
            while (stillWanted()) {
              const now = performance.now();
              if (now >= nextCheck) {
                nextCheck = now + 500;
                const room = yield* Schema.decodeUnknownEffect(Room)(
                  yield* evaluate(page, path, "openbotListener.room()"),
                );
                if (!room.present) break;
                if (room.people === 1) {
                  aloneSince ??= now;
                  if (now - aloneSince >= aloneGraceMs) break;
                } else aloneSince = undefined;
                replies.observeNames(room.ambiguousNames);
                for (const message of room.messages) replies.queueChat(message.name, message.text, message.id);
                if (room.messages.length) yield* replies.start();
              }
              if (reading?.pollUnsafe()) {
                const completed = reading;
                reading = undefined;
                const line = yield* Fiber.join(completed);
                if (line) yield* replies.hear(line.text, line.name);
              }
              if (!reading) {
                yield* this.#read(page, path, agentId, id).pipe(
                  Effect.forkIn(transcriptionScope, { startImmediately: true, uninterruptible: false }),
                  Effect.tap((fiber) =>
                    Effect.sync(() => {
                      reading = fiber;
                    }),
                  ),
                  Effect.uninterruptible,
                );
              }
              yield* Effect.sleep(150);
            }
          });
          yield* consume.pipe(
            Effect.ensuring(
              Effect.sync(() => {
                present = false;
                if (this.#active?.id === id) {
                  delete this.#active.flushAudio;
                  delete this.#active.retryAction;
                  delete this.#active.replies;
                }
              }),
            ),
            Effect.scoped,
            Effect.ensuring(Effect.suspend(() => this.#leave(page, path, agentId, id, replies, reading))),
          );
        }).pipe(Effect.scoped),
      (tab) => browser.close(tab.id),
    ).pipe(
      Effect.tapCause((cause) =>
        Effect.sync(() => {
          if (!Cause.hasInterruptsOnly(cause))
            logger.warn("Google Meet call failed.", { step, error: toLogValue(Cause.squash(cause)) });
        }),
      ),
    );
  });

  readonly #leave = Effect.fn("AgentMeet.leave")(function* (
    this: AgentMeet,
    page: WebContents,
    path: string,
    agentId: string,
    id: string,
    replies: MeetChatReplies,
    reading: SpeechRead | undefined,
  ) {
    if (!page.isDestroyed()) yield* evaluate(page, path, "openbotListener.stop()").pipe(Effect.ignore);
    yield* Effect.gen({ self: this }, function* () {
      let pending = reading;
      while (pending || !page.isDestroyed()) {
        const line = pending ? yield* Fiber.join(pending) : yield* this.#read(page, path, agentId, id);
        if (!line && !pending) return;
        pending = undefined;
        if (!line) continue;
        if (this.#active?.id === id && this.#active.carry) replies.queueSpeech(line.text, line.name);
        else replies.recordSpeech(line.text, line.name);
      }
    }).pipe(
      Effect.interruptible,
      Effect.timeout(5000),
      Effect.catch(() => Effect.andThen(reading ? Fiber.interrupt(reading) : Effect.void, this.#gap(agentId, id))),
    );
    if (page.isDestroyed()) return;
    yield* Effect.gen(function* () {
      const clicked = yield* evaluate(
        page,
        path,
        `(()=>{
        const button = document.querySelector('[aria-label="Leave call"]');
        if (!button) return false;
        button.click();
        return true;
      })()`,
      );
      if (clicked !== true) return;
      yield* waitForPage(
        page,
        path,
        `!(${inCall}) && (!openbotListener.connected() || /you left the meeting|rejoin|return to home screen/i.test(document.body.innerText))`,
      );
    }).pipe(Effect.timeout(3500), Effect.ignore);
  });

  #gap(agentId: string, id: string) {
    return browserSync(() => {
      if (this.#chat.exists(agentId))
        this.#chat.publish(agentId, sourceText("status.agent.meetGap"), false, undefined, id);
    }).pipe(Effect.ignore);
  }

  readonly #read = Effect.fn("AgentMeet.read")(function* (
    this: AgentMeet,
    page: WebContents,
    path: string,
    agentId: string,
    id: string,
  ) {
    const call = this.#active;
    if (call?.id !== id) return null;
    const { raw, modelId } = yield* this.#audio.withPermit(
      evaluate(page, path, "openbotListener.next()").pipe(
        Effect.map((raw) => ({
          raw,
          modelId: raw === null ? call.modelId : (call.queuedModels.shift() ?? call.modelId),
        })),
      ),
    );
    if (raw === null) return null;
    if (!raw || typeof raw !== "object" || !("pcm" in raw) || !("speaker" in raw))
      return yield* browserFailure("Invalid meeting segment");
    const { pcm, speaker } = raw;
    if (!(pcm instanceof ArrayBuffer) || !pcm.byteLength || pcm.byteLength > 400000 || pcm.byteLength % 2)
      return yield* browserFailure("Invalid meeting audio");
    const name =
      typeof speaker === "string" && speaker.length <= 100 && !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(speaker)
        ? speaker.trim()
        : "";
    const audio = new Uint8Array(pcm);
    const text = yield* this.#options.transcribe(audio, modelId).pipe(
      Effect.catch((error) => {
        if (modelId === DEFAULT_VOICE_MODEL_ID) return Effect.fail(error);
        return this.#options.transcribe(audio, DEFAULT_VOICE_MODEL_ID).pipe(
          Effect.tap(() =>
            this.#audio.withPermit(
              browserSync(() => {
                call.queuedModels = call.queuedModels.map((queued) =>
                  queued === modelId ? DEFAULT_VOICE_MODEL_ID : queued,
                );
                if (call.modelId !== modelId || this.#active !== call) return;
                call.modelId = DEFAULT_VOICE_MODEL_ID;
                this.#chat.publish(agentId, sourceText("status.agent.meetModelFallback"), false, undefined, id);
              }),
            ),
          ),
        );
      }),
    );
    if (text.trim() && this.#chat.agents.get(agentId)) {
      yield* browserSync(() => this.#chat.publish(agentId, text, true, name || undefined, id));
    }
    if (!text.trim() || ("gap" in raw && raw.gap === true)) yield* this.#gap(agentId, id);
    return { text, name };
  });
}
