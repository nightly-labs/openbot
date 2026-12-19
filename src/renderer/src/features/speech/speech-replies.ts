import {
  type AgentEvent,
  type AgentTurnCompletedEvent,
  type ChannelMessage,
  type ChannelTask,
  type ConversationMessage,
  isAgentAnswer,
  latestTurnAnswer,
  type SpeechLanguage,
  type SpeechVoice,
} from "@openbot/contracts/ipc";
import { speechLanguageOf, writtenInNorwegian } from "@openbot/contracts/speech-language";
import { speechTextFromMarkdown } from "@openbot/contracts/speech-text";
import { toast } from "@openbot/ui";
import { currentText } from "@openbot/ui/text";
import { desktopAnalytics } from "../../analytics";
import { playSpeechCue } from "./speech-cues";
import { followSpeechModel, localSpeechReady, speechModelFindsLanguage } from "./speech-model";
import {
  loadRecording,
  pauseSpeech,
  playRecording,
  playSpokenReply,
  prepareFirstPart,
  readAloud,
  recordingSummary,
  releaseSpeech,
  resumeSpeech,
  type SpeechAgent,
  type SpeechSource,
  seekSpeech,
  setUpcomingReading,
  speechReading,
  stopSpeech,
  type UpcomingReading,
  type VoiceRecordingSummary,
} from "./speech-playback";
import { type SpeechPort, speechPort } from "./speech-port";
import { loadSpeechSpeed } from "./speech-speed";
import { voiceServer, voiceServerLoaded } from "./voice-server";

const DICTATION_LIFETIME_MS = 10 * 60_000;
const ANSWER_LOOKUP_LIMIT = 50;

export interface ChannelReplyView {
  messages: readonly ChannelMessage[];
  tasks: readonly ChannelTask[];
}

const WORKING_TASK_STATES: ReadonlySet<ChannelTask["state"]> = new Set(["queued", "running", "waiting"]);

export type DictatedReplyEnd = "finished" | "failed";

function turnReplyEnd(status: string): DictatedReplyEnd {
  return status === "failed" ? "failed" : "finished";
}

interface DictatedMessage {
  dictatedAt: number;
  language: SpeechLanguage;
  turnId: string | undefined;
  sending: boolean;
  messageId: string | undefined;
  deliveryTurns: Map<string, string>;
  continuedTurnId: string | undefined;
  prepared: UpcomingReading | undefined;
  always: boolean;
  progressUpdate: ((message: ConversationMessage) => boolean) | undefined;
  channel: boolean;
}

type SpeechTrigger = "voice_conversation" | "progress_update" | "dictation" | "read_aloud";

export type { SpeechAgent };

function agentKey(agent: SpeechAgent): string {
  return `${agent.serverId}\n${agent.agentId}`;
}

const dictated = new Map<string, DictatedMessage>();
const followed = new Map<string, DictatedMessage>();
let spoken: SpeechAgent | undefined;
const loading = new Set<SpeechAgent>();
const replyStartListeners = new Set<(agent: SpeechAgent) => void>();
const replyEndListeners = new Set<(agent: SpeechAgent, end: DictatedReplyEnd) => void>();
const drops = new Map<string, number>();
let readings: Promise<void> = Promise.resolve();
let readingsGeneration = 0;
const waitingReadings: UpcomingReading[] = [];
const readUpdates = new Map<string, { turnId: string; ids: Set<string> }>();

type AgentSpeechVoiceLookup = (serverId: string, agentId: string) => SpeechVoice | undefined;

let agentSpeechVoiceLookup: AgentSpeechVoiceLookup | undefined;

export function setAgentSpeechVoices(lookup: AgentSpeechVoiceLookup | undefined): void {
  agentSpeechVoiceLookup = lookup;
}

function agentSpeechVoice(source: SpeechSource): SpeechVoice | undefined {
  return agentSpeechVoiceLookup?.(source.serverId, source.speakerId ?? source.agentId);
}

function afterReadings(read: () => Promise<void>): Promise<void> {
  const own = readingsGeneration;
  const next = readings.then(() => (own === readingsGeneration ? read() : undefined));
  readings = next.catch(() => undefined);
  return next;
}

function readAfterReadings(
  markdown: string,
  source: SpeechSource,
  fallback: SpeechLanguage,
  trigger: SpeechTrigger,
  prepared?: UpcomingReading,
): Promise<void> {
  const waiting = speechInput(markdown, fallback, agentSpeechVoice(source));
  if (waiting) {
    if (trigger === "voice_conversation") waiting.startOfVoiceReply = true;
    if (
      prepared?.first &&
      localSpeechReady() &&
      prepared.text === waiting.text &&
      prepared.language === waiting.language &&
      prepared.voice === waiting.voice
    )
      waiting.first = prepared.first;
    waitingReadings.push(waiting);
    if (waitingReadings.length === 1) setUpcomingReading(waiting);
  }
  return afterReadings(() => {
    const index = waiting ? waitingReadings.indexOf(waiting) : -1;
    if (index >= 0) waitingReadings.splice(index, 1);
    const read = speak(markdown, source, fallback, trigger, waiting);
    setUpcomingReading(waitingReadings[0]);
    return read;
  });
}

function forgetWaitingReadings(): void {
  waitingReadings.length = 0;
  setUpcomingReading(undefined);
}

function isSpoken(agent: SpeechAgent): boolean {
  return spoken?.serverId === agent.serverId && spoken.agentId === agent.agentId;
}

export function noteDictatedMessage(
  agent: SpeechAgent,
  transcript: string,
  options?: {
    always?: boolean;
    progressUpdate?: (message: ConversationMessage) => boolean;
    channel?: boolean;
  },
): void {
  const key = agentKey(agent);
  followed.delete(key);
  dictated.set(key, {
    dictatedAt: Date.now(),
    language: speechLanguageOf(transcript, "en") ?? "en",
    turnId: undefined,
    sending: false,
    messageId: undefined,
    deliveryTurns: new Map(),
    continuedTurnId: undefined,
    prepared: undefined,
    always: options?.always ?? false,
    progressUpdate: options?.progressUpdate,
    channel: options?.channel ?? false,
  });
  followSpeechModel();
  void armDictationSpeech(options?.always ?? false);
}

/**
 * Arm the speech path for a dictation and acknowledge the command aloud.
 *
 * Read replies aloud is the gate, the same gate the reply itself passes: the received cue must
 * not ding when reading is off, or the app announces a reply it will never speak. An `always`
 * dictation (a live voice conversation, or a channel) bypasses the setting for the reply, so it
 * gets the cue too, with the same condition.
 */
async function armDictationSpeech(always: boolean): Promise<void> {
  const voice = speechPort().voice;
  try {
    if (!always && !(await voice.getSpeechSettings()).readReplies) return;
    // The command cue: the dictation was received and its turn is about to start, the way a smart
    // speaker dings when it hears the command. Fires from this gated path, not the note itself.
    playSpeechCue("received");
    await voice.warmSpeech();
  } catch {}
}

export function claimDictatedSend(agent: SpeechAgent): ((messageId: string) => void) | undefined {
  const message = dictated.get(agentKey(agent));
  if (!message || message.sending) return undefined;
  message.sending = true;
  if (message.channel) endChannelReplyAfterLifetime(agent, message);
  return (messageId) => {
    message.messageId = messageId;
    takeDeliveryTurn(message);
  };
}

function endChannelReplyAfterLifetime(channel: SpeechAgent, message: DictatedMessage): void {
  const key = agentKey(channel);
  setTimeout(
    () => {
      if (dictated.get(key) !== message) return;
      dictated.delete(key);
      endAfterReadings(channel);
    },
    Math.max(0, message.dictatedAt + DICTATION_LIFETIME_MS - Date.now()),
  );
}

function endAfterReadings(agent: SpeechAgent, end: DictatedReplyEnd = "finished"): void {
  void afterReadings(async () => {}).finally(replyEndedUnlessDropped(agent, end));
}

export function followDictatedChannelReply(channel: SpeechAgent, view: ChannelReplyView): void {
  const key = agentKey(channel);
  const message = dictated.get(key);
  if (!message?.channel || !message.messageId) return;
  const sent = view.messages.find((entry) => entry.id === message.messageId);
  const taskId = sent?.taskId;
  if (!sent || !taskId) return;
  const task = view.tasks.find((entry) => entry.id === taskId);
  if (!task || WORKING_TASK_STATES.has(task.state)) return;
  const answer = view.messages.findLast(
    (entry) =>
      entry.sequence > sent.sequence &&
      entry.taskId === taskId &&
      !entry.superseded &&
      entry.author.kind === "agent" &&
      isAgentAnswer(entry.message),
  );
  dictated.delete(key);
  if (answer?.message.status === "completed") void readChannelReply(channel, answer, message);
  else endAfterReadings(channel, task.state === "failed" ? "failed" : "finished");
}

function takeDeliveryTurn(message: DictatedMessage): void {
  if (!message.turnId && message.messageId) message.turnId = message.deliveryTurns.get(message.messageId);
}

export function forgetDictatedMessage(agent: SpeechAgent): void {
  const key = agentKey(agent);
  if (!dictated.get(key)?.turnId) dictated.delete(key);
}

export function dropDictatedReply(agent: SpeechAgent): void {
  const key = agentKey(agent);
  drops.set(key, (drops.get(key) ?? 0) + 1);
  releaseSpeech(agent, false);
  dictated.delete(key);
  followed.delete(key);
  for (const item of loading) if (agentKey(item) === key) loading.delete(item);
  if (isSpoken(agent)) stopSpokenReply();
}

function skipWaitingReadings(): void {
  readingsGeneration += 1;
  forgetWaitingReadings();
}

export function stopSpokenReply(): void {
  readingsGeneration += 1;
  forgetWaitingReadings();
  loading.clear();
  spoken = undefined;
  stopSpeech();
}

export function onDictatedReplyStart(listener: (agent: SpeechAgent) => void): () => void {
  replyStartListeners.add(listener);
  return () => replyStartListeners.delete(listener);
}

export function onDictatedReplyEnd(listener: (agent: SpeechAgent, end: DictatedReplyEnd) => void): () => void {
  replyEndListeners.add(listener);
  return () => replyEndListeners.delete(listener);
}

function replyEnded(agent: SpeechAgent, end: DictatedReplyEnd = "finished"): void {
  for (const listener of replyEndListeners) listener(agent, end);
}

function replyEndedUnlessDropped(agent: SpeechAgent, end: DictatedReplyEnd = "finished"): () => void {
  const key = agentKey(agent);
  const before = drops.get(key);
  return () => {
    if (drops.get(key) === before) replyEnded(agent, end);
  };
}

export function readDictatedReplies(
  event: AgentEvent,
  serverId: string,
  isMainThread: (agentId: string, threadId: string) => boolean,
): void {
  if (event.type === "conversation") {
    prepareReplyAndReadUpdates(event.snapshot.messages, { serverId, agentId: event.snapshot.agentId });
    return;
  }
  if (event.type === "conversation-page") {
    prepareReplyAndReadUpdates(event.page.messages, { serverId, agentId: event.page.agentId });
    return;
  }
  if (event.type === "queue-changed") {
    const message = dictated.get(agentKey({ serverId, agentId: event.snapshot.agentId }));
    if (!message || message.turnId) return;
    for (const delivery of event.snapshot.deliveries)
      if (
        delivery.turnId &&
        delivery.turnId !== message.continuedTurnId &&
        delivery.status === "running" &&
        delivery.sender.kind === "user"
      )
        message.deliveryTurns.set(delivery.messageId, delivery.turnId);
    takeDeliveryTurn(message);
    return;
  }
  // A message dictated into a conversation thread is answered on that thread's turn. Those turns
  // are owned by the task runtime, which consumes the agent's turn-started/turn-completed events
  // and re-emits them as thread-turn-completed instead. Without this branch a thread dictation
  // never links to a turn and never speaks; its reply still renders, which is why warmSpeech
  // succeeded and voice:speak was absent.
  if (event.type === "thread-turn-completed") {
    completeThreadTurn(event.taskId, event.turn, serverId);
    return;
  }
  if (event.type !== "turn-started" && event.type !== "turn-completed") return;
  const agent = { serverId, agentId: event.agentId };
  const key = agentKey(agent);
  if (event.type === "turn-started") {
    if (isMainThread(event.agentId, event.threadId)) {
      if (event.origin === "unknown") followTurn(key, event.turnId);
      else if (event.origin === "user") followed.delete(key);
    }
    if (event.origin === "routine" || event.origin === "agent") return;
    if (isSpoken(agent) && isMainThread(event.agentId, event.threadId)) stopSpokenReply();
    const message = dictated.get(key);
    if (!message || message.turnId) return;
    // An "unknown" origin is how a turn started by a message this app sent through the queue
    // arrives: the sender kind is read off the starting delivery and there is none, so it cannot
    // be called a user turn. It is still the turn a pending dictation is waiting for, so the
    // message is linked here rather than left unset. Before this, the early return above skipped
    // the link for "unknown", the dictated message kept turnId undefined, and the turn-completed
    // handler could never match it: no reply was ever read aloud for a dictated message.
    // Measured 2026-12-15 from the app's own trace: a dictated send had no voice:speak after it.
    if (Date.now() - message.dictatedAt > DICTATION_LIFETIME_MS) {
      dictated.delete(key);
      replyEnded(agent);
    } else message.turnId = event.turnId;
    return;
  }
  if (readFollowedTurn(agent, event)) return;
  const message = dictated.get(key);
  if (!message || message.turnId !== event.turnId) return;
  if (event.status === "completed" && event.continues) {
    message.continuedTurnId = event.turnId;
    message.turnId = undefined;
    message.prepared = undefined;
    message.deliveryTurns.clear();
    return;
  }
  dictated.delete(key);
  if (event.status === "completed" && message.always && !message.channel)
    followed.set(key, { ...message, turnId: undefined, prepared: undefined });
  if (event.status === "completed" && !event.quiet) void readReply(agent, event.turnId, message);
  else endAfterReadings(agent, turnReplyEnd(event.status));
}

function completeThreadTurn(taskId: string, turn: AgentTurnCompletedEvent, serverId: string): void {
  const agent = { serverId, agentId: turn.agentId };
  const key = agentKey(agent);
  const message = dictated.get(key);
  if (!message || message.channel) return;
  // A turn that started from a routine or another agent is not the answer to this dictation.
  if (turn.origin === "routine" || turn.origin === "agent") return;
  if (!message.turnId) {
    if (Date.now() - message.dictatedAt > DICTATION_LIFETIME_MS) {
      dictated.delete(key);
      return;
    }
    message.turnId = turn.turnId;
  }
  if (message.turnId !== turn.turnId) return;
  if (turn.status === "completed" && turn.continues) {
    message.continuedTurnId = turn.turnId;
    message.turnId = undefined;
    message.prepared = undefined;
    message.deliveryTurns.clear();
    return;
  }
  dictated.delete(key);
  if (turn.status === "completed" && !turn.quiet) void readReply(agent, turn.turnId, message, taskId);
  else endAfterReadings(agent, turnReplyEnd(turn.status));
}

function followTurn(key: string, turnId: string): void {
  const message = followed.get(key);
  if (!message || message.turnId) return;
  if (Date.now() - message.dictatedAt > DICTATION_LIFETIME_MS) followed.delete(key);
  else message.turnId = turnId;
}

function readFollowedTurn(agent: SpeechAgent, event: AgentTurnCompletedEvent): boolean {
  const key = agentKey(agent);
  const message = followed.get(key);
  if (!message?.turnId || message.turnId !== event.turnId) return false;
  message.turnId = undefined;
  if (event.status === "failed") {
    followed.delete(key);
    for (const listener of replyStartListeners) listener(agent);
    endAfterReadings(agent, "failed");
  } else if (event.status !== "completed") followed.delete(key);
  else if (!event.quiet && !event.continues) {
    followed.delete(key);
    for (const listener of replyStartListeners) listener(agent);
    void readReply(agent, event.turnId, message);
  }
  return true;
}

function prepareReplyAndReadUpdates(messages: readonly ConversationMessage[], agent: SpeechAgent): void {
  const key = agentKey(agent);
  const message = dictated.get(key);
  const progressUpdate = message?.progressUpdate;
  const turnId = message?.turnId;
  if (!message || !turnId) return;
  if (message.always && !message.channel && !message.prepared && localSpeechReady()) {
    const answer = latestTurnAnswer(messages, turnId);
    if (answer?.status === "completed" && answer.itemType === "final_answer") {
      const input = speechInput(answer.text, message.language, agentSpeechVoice({ ...agent, messageId: answer.id }));
      if (input) {
        input.startOfVoiceReply = true;
        prepareFirstPart(input, true);
        message.prepared = input;
      }
    }
  }
  if (!progressUpdate) return;
  let read = readUpdates.get(key);
  if (read?.turnId !== turnId) {
    read = { turnId, ids: new Set() };
    readUpdates.set(key, read);
  }
  for (const update of messages) {
    if (
      update.turnId !== turnId ||
      update.author !== "assistant" ||
      update.itemType !== "commentary" ||
      update.status !== "completed" ||
      read.ids.has(update.id) ||
      !progressUpdate(update)
    )
      continue;
    read.ids.add(update.id);
    const source = { ...agent, messageId: update.id };
    void readAfterReadings(update.text, source, message.language, "progress_update");
  }
}

/**
 * The messages a reply should be read from. A reply to a message dictated into a conversation
 * thread is answered on that thread's turn, which is not part of the agent's main conversation
 * page, so a task id reads the thread itself. Everything else uses the agent's conversation page.
 * The thread read falls back to the page if it fails, so a host that cannot read the task keeps
 * the previous behavior instead of going silent.
 */
async function readReplyMessages(
  port: SpeechPort,
  agent: SpeechAgent,
  taskId?: string,
): Promise<readonly ConversationMessage[]> {
  if (taskId) {
    try {
      const task = await port.agent.readTask({ agentId: agent.agentId, taskId }, agent.serverId);
      return task.messages;
    } catch {
      // Fall through to the conversation page.
    }
  }
  const page = await port.agent.readConversationPage(
    { agentId: agent.agentId, anchor: { type: "latest" }, limit: ANSWER_LOOKUP_LIMIT },
    agent.serverId,
  );
  return page.messages;
}

async function readReply(
  agent: SpeechAgent,
  turnId: string,
  message: DictatedMessage,
  taskId?: string,
): Promise<void> {
  const port = speechPort();
  const own = { ...agent };
  const ended = replyEndedUnlessDropped(agent);
  loading.add(own);
  let willRead = false;
  try {
    if (!message.always && !(await port.voice.getSpeechSettings()).readReplies) return;
    willRead = true;
    const messages = await readReplyMessages(port, agent, taskId);
    if (!loading.has(own)) return;
    loading.delete(own);
    const answer = latestTurnAnswer(messages, turnId);
    const read = readUpdates.get(agentKey(agent));
    const heard = answer !== undefined && read?.turnId === turnId && read.ids.has(answer.id);
    await readAfterReadings(
      heard ? "" : (answer?.text ?? ""),
      { ...agent, messageId: answer?.id ?? null },
      message.language,
      message.always ? "voice_conversation" : "dictation",
      message.prepared,
    );
  } catch (error) {
    if (!loading.has(own)) return;
    desktopAnalytics.track("speech_reply", {
      trigger: message.always ? "voice_conversation" : "dictation",
      result: "failed",
      failure_code: "load_failed",
    });
    reportReadFailure(error);
  } finally {
    loading.delete(own);
    ended();
    // The end cue: fire after the reply is read, or after an empty or failed read, so the user is
    // never left waiting in silence for a reply that already finished.
    if (willRead) playSpeechCue("finished");
  }
}

async function readChannelReply(channel: SpeechAgent, entry: ChannelMessage, message: DictatedMessage): Promise<void> {
  const own = { ...channel };
  const ended = replyEndedUnlessDropped(channel);
  const trigger = message.always ? "voice_conversation" : "dictation";
  loading.add(own);
  let willRead = false;
  try {
    if (!message.always && !(await speechPort().voice.getSpeechSettings()).readReplies) return;
    willRead = true;
    if (!loading.has(own)) return;
    loading.delete(own);
    await readAfterReadings(
      entry.message.text,
      { ...channel, messageId: entry.id, speakerId: entry.author.id },
      message.language,
      trigger,
    );
  } catch (error) {
    if (!loading.has(own)) return;
    desktopAnalytics.track("speech_reply", { trigger, result: "failed", failure_code: "load_failed" });
    reportReadFailure(error);
  } finally {
    loading.delete(own);
    ended();
    if (willRead) playSpeechCue("finished");
  }
}

export function toggleReadAloud(source: SpeechSource & { messageId: string }, markdown: string): void {
  if (speechReading()?.messageId === source.messageId) {
    stopSpokenReply();
    return;
  }
  skipWaitingReadings();
  void speak(markdown, source, "en", "read_aloud");
}

function pauseOrResumeSpeech(messageId: string): boolean {
  const reading = speechReading();
  if (reading?.messageId !== messageId) return false;
  if (reading.paused) resumeSpeech();
  else pauseSpeech();
  return true;
}

export function toggleRecording(messageId: string, url: string): void {
  if (pauseOrResumeSpeech(messageId)) return;
  skipWaitingReadings();
  startRecording(messageId, url, 0);
}

export function toggleSpokenReply(source: SpeechSource & { messageId: string }, markdown: string): void {
  if (pauseOrResumeSpeech(source.messageId)) return;
  skipWaitingReadings();
  if (!playSpokenReply(source.messageId)) void speak(markdown, source, "en", "read_aloud");
}

export function seekSpokenReply(messageId: string, seconds: number): void {
  if (speechReading()?.messageId === messageId) seekSpeech(seconds);
  else {
    skipWaitingReadings();
    playSpokenReply(messageId, seconds);
  }
}

export function seekRecording(messageId: string, url: string, seconds: number): void {
  if (speechReading()?.messageId === messageId) seekSpeech(seconds);
  else {
    skipWaitingReadings();
    startRecording(messageId, url, seconds);
  }
}

export function recordingWaveform(url: string): VoiceRecordingSummary | undefined {
  const summary = recordingSummary(url);
  if (!summary) loadRecording(url).catch(() => undefined);
  return summary;
}

function startRecording(messageId: string, url: string, from: number): void {
  playRecording(messageId, url, from).catch(() => {
    toast.error(currentText().t("chat.voice.playFailed"), {
      report: { operation: "voice", source: "system", cause_code: "unknown" },
    });
  });
}

function speechInput(markdown: string, fallback: SpeechLanguage, voice?: SpeechVoice): UpcomingReading | undefined {
  const text = markdown ? speechTextFromMarkdown(markdown) : "";
  if (!text) return undefined;
  const spoken = voice ? { voice } : {};
  const language = speechLanguageOf(text, fallback);
  if (language === "da" && cloudSpeechFindsLanguage() && writtenInNorwegian(text))
    return { text, language: null, ...spoken };
  if (language) return { text, language, ...spoken };
  if (voiceServer()?.routes.speech) return { text, language: fallback, ...spoken };
  if (speechModelFindsLanguage()) return { text, language: null, ...spoken };
  return undefined;
}

function cloudSpeechFindsLanguage(): boolean {
  return !voiceServer()?.routes.speech && speechModelFindsLanguage();
}

async function speak(
  markdown: string,
  source: SpeechSource,
  fallback: SpeechLanguage,
  trigger: SpeechTrigger,
  prepared?: UpcomingReading,
): Promise<void> {
  const own = { serverId: source.serverId, agentId: source.agentId };
  const analytics = desktopAnalytics.scope();
  try {
    if (voiceServer() === undefined) {
      spoken = own;
      const generation = readingsGeneration;
      await voiceServerLoaded();
      if (generation !== readingsGeneration) return;
    }
    const input = speechInput(markdown, fallback, agentSpeechVoice(source));
    if (!input) {
      if (markdown && speechTextFromMarkdown(markdown)) reportUnreadableLanguage();
      return;
    }
    spoken = own;
    void loadSpeechSpeed();
    const result = await readAloud(input.text, input.language, source, prepared, input.voice);
    analytics.track("speech_reply", {
      trigger,
      result: "succeeded",
      completed: result.completed,
      ...(result.firstAudioMs === null ? {} : { first_audio_ms: result.firstAudioMs }),
      audio_duration_seconds: Math.round(result.seconds * 10) / 10,
    });
  } catch (error) {
    analytics.track("speech_reply", { trigger, result: "failed", failure_code: "speech_failed" });
    reportReadFailure(error);
  } finally {
    if (spoken === own) spoken = undefined;
  }
}

export function reportSpeechVoiceMissing(openVoiceSettings: (() => void) | undefined): void {
  const { t } = currentText();
  toast.info(t("chat.actions.readAloudVoiceMissing"), {
    id: "speech-voice-missing",
    ...(openVoiceSettings ? { action: { label: t("chat.actions.readAloudSetUp"), onClick: openVoiceSettings } } : {}),
  });
}

function reportUnreadableLanguage(): void {
  toast.warning(currentText().t("composer.voice.languageUnsupported"), {
    id: "speech-unsupported-language",
    report: { operation: "voice", source: "system", cause_code: "unknown" },
  });
}

function reportReadFailure(error: unknown): void {
  const { t, errorMessage } = currentText();
  toast.error(errorMessage(error, t("composer.voice.readFailed")), {
    report: { operation: "voice", source: "system", cause_code: "unknown" },
  });
}
