import type { AgentProviderRef } from "@openbot/contracts/agent-providers";
import { conversationSteerAnswerIds, isProgressBubbleItemId } from "@openbot/contracts/conversation-narration";
import {
  type ChannelMessage,
  type ChannelTask,
  type ConversationMessage,
  isAgentAnswer,
  latestTurnAnswer,
  type QueueDelivery,
} from "@openbot/contracts/ipc";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useEffect, useId, useRef, useState } from "react";
import { BackHandler } from "react-native";
import {
  cancelAnimation,
  Easing,
  ReduceMotion,
  type SharedValue,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { mobileAnalytics } from "@/features/analytics/mobile-analytics";
import { useCarPlayConnected } from "@/features/car-play/car-play-native";
import { supportLog } from "@/features/support/model/support-log";
import { type ReplyReading, replyVoiceFailureText, streamReply } from "@/features/voice/model/reply-voice";
import { conversationAudioSupported, speechNative } from "@/features/voice/model/speech-native";
import { playVoiceCue, voiceCuesOn } from "@/features/voice/model/voice-cues";
import {
  applyVoiceProfile,
  loadCarVoiceProfile,
  loadVoiceProfile,
  useCarVoiceProfile,
  useVoiceProfile,
} from "@/features/voice/model/voice-profile";
import { useVoiceSettings } from "@/features/voice/model/voice-settings";
import { haptics } from "@/shared/lib/haptics";
import { isIOS } from "@/shared/lib/platform";
import { currentText } from "@/shared/lib/text";
import { type LiveConversationPhase, liveReplyTurn } from "../model/live-conversation";
import type { OutboxMessage } from "../model/outbox";
import { useVoiceDictation, type VoiceDictation } from "./use-voice-dictation";

const REPLY_GRACE_MS = 5_000;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
export const PRESENCE_OPEN = { duration: 460, easing: EASE_OUT, reduceMotion: ReduceMotion.System };
export const PRESENCE_CLOSE = { duration: 400, easing: EASE_OUT, reduceMotion: ReduceMotion.System };
const SPEAKING_PULSE_MS = 420;
const MAX_TURN_MS = 60_000;
const INTERRUPTION_CONFIRM_MS = 2_500;
const INTERRUPTION_MIN_LETTERS = 3;
const SHORT_LISTEN_MS = 2_000;
const SHORT_LISTEN_LIMIT = 3;

function letters(text: string): string {
  return text
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const UNSPACED_SCRIPT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;

function echoesReply(said: string, reply: string): boolean {
  const spoken = letters(reply);
  if (UNSPACED_SCRIPT.test(said)) return spoken.includes(said);
  return ` ${spoken} `.includes(` ${said} `);
}

function interruptsReply(heard: string, reply: string): boolean {
  const said = letters(heard);
  return said.replace(/ /g, "").length >= INTERRUPTION_MIN_LETTERS && !echoesReply(said, reply);
}

function speakingPulse(level: SharedValue<number>): void {
  level.set(
    withRepeat(
      withTiming(0.55, { duration: SPEAKING_PULSE_MS, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
      undefined,
      ReduceMotion.System,
    ),
  );
}

interface PendingReply {
  clientMessageId: string;
  messageId: string | null;
  turnId: string | null;
  endedAt: number | null;
  channel: { known: ReadonlySet<string>; knownTasks: ReadonlySet<string>; namedId: string | null } | null;
}

export interface LiveChannel {
  messages: readonly ChannelMessage[];
  tasks: readonly Pick<ChannelTask, "id" | "ownerAgentId">[];
  leadAgentId: string | null;
}

interface LiveConversationInput {
  enabled: boolean;
  online: boolean;
  focused: boolean;
  foreground: boolean;
  background: boolean;
  endsOnBack: boolean;
  conversation: { messages: readonly ConversationMessage[]; activeTurnId: string | null } | null;
  provider: AgentProviderRef | undefined;
  channel: LiveChannel | null;
  deliveries: readonly Pick<QueueDelivery, "messageId" | "turnId">[];
  outboxMessages: readonly OutboxMessage[];
  send: (text: string) => OutboxMessage | null;
}

interface LiveConversationState {
  open: boolean;
  phase: LiveConversationPhase;
  muted: boolean;
  caption: string;
  error: string | null;
  exit: "cancel" | null;
  speakerId: string | null;
  spoke: boolean;
}

const CLOSED: LiveConversationState = {
  open: false,
  phase: "starting",
  muted: false,
  caption: "",
  error: null,
  exit: null,
  speakerId: null,
  spoke: false,
};

export interface LiveConversation extends LiveConversationState {
  available: boolean;
  micOpen: boolean;
  level: SharedValue<number>;
  presence: SharedValue<number>;
  start: () => void;
  toggleMute: () => void;
  interrupt: () => void;
  end: () => void;
  sendNow?: () => void;
}

export function useLiveConversation(input: LiveConversationInput): LiveConversation {
  const [state, setState] = useState(CLOSED);
  const inputRef = useRef(input);
  inputRef.current = input;
  const presence = useSharedValue(0);
  const speechLevel = useSharedValue(0);
  const dictationRef = useRef<VoiceDictation | null>(null);
  const [controller] = useState(() =>
    createController({
      input: () => inputRef.current,
      dictation: () => dictationRef.current,
      setState,
      presence,
      speechLevel,
    }),
  );
  const dictation = useVoiceDictation({
    enabled: input.enabled && input.online && state.open && !state.exit,
    onDraft: controller.hear,
    endsOnPause: true,
    background: input.background,
  });
  dictationRef.current = dictation;
  const { conversation, channel, deliveries, outboxMessages } = input;
  const available = dictation.available && Boolean(speechNative) && (conversation !== null || channel !== null);

  useEffect(() => {
    controller.followReply({ conversation, channel, deliveries, outboxMessages });
  }, [controller, conversation, channel, deliveries, outboxMessages]);

  useEffect(() => {
    controller.recognizerPhase(dictation.phase);
  }, [controller, dictation.phase]);

  useEffect(() => {
    controller.connection(input.online);
  }, [controller, input.online]);

  const asking = dictation.phase === "starting";
  useEffect(() => {
    if (state.open && (!input.focused || (!input.foreground && !asking))) controller.end();
  }, [controller, state.open, input.focused, input.foreground, asking]);

  useLiveCallSession(controller, state.open, input.endsOnBack);

  const interruptions = useVoiceSettings((current) => current.interruptions);
  const voiceProcessing = isIOS || interruptions;
  const converses = state.open && (!state.muted || state.phase === "speaking");
  const onlyMyVoice = useVoiceSettings((current) => current.onlyMyVoice);
  const voiceProfile = useVoiceProfile((current) => current.embedding);
  const profileReady = useVoiceProfile((current) => current.ready);
  const carPlay = useCarPlayConnected();
  const carOnlyMyVoice = useVoiceSettings((current) => current.carOnlyMyVoice);
  const carProfile = useCarVoiceProfile((current) => current.embedding);
  const carProfileReady = useCarVoiceProfile((current) => current.ready);
  useEffect(() => {
    if (!state.open || carPlay) return;
    if (!profileReady) void loadVoiceProfile();
    else void applyVoiceProfile(onlyMyVoice ? voiceProfile : null);
  }, [state.open, carPlay, profileReady, onlyMyVoice, voiceProfile]);
  useEffect(() => {
    if (!state.open || !carPlay) return;
    if (!carProfileReady) void loadCarVoiceProfile();
    else void applyVoiceProfile(carOnlyMyVoice ? carProfile : null);
  }, [state.open, carPlay, carProfileReady, carOnlyMyVoice, carProfile]);
  useEffect(() => {
    const module = speechNative;
    if (!converses || !module || !conversationAudioSupported) return;
    module.setConversation?.(true, voiceProcessing);
    const subscriptions = [
      module.addListener("onCaptureLevel", ({ speaking }) => controller.voice(speaking)),
      module.addListener("onInterruption", controller.interrupted),
      module.addListener("onCaptureEnd", ({ error }) => {
        if (error) supportLog.add("warn", "app", `Voice conversation: the microphone stopped (${error})`);
      }),
    ];
    return () => {
      for (const subscription of subscriptions) subscription.remove();
      module.setConversation?.(false, false);
    };
  }, [controller, converses, voiceProcessing]);

  const holds = state.open && input.background;
  const keepsMicrophone = holds && dictation.capture;
  useEffect(() => {
    if (!holds) return;
    speechNative?.holdAudio?.(true);
    return () => speechNative?.holdAudio?.(false);
  }, [holds]);
  useEffect(() => {
    if (!keepsMicrophone) return;
    speechNative?.keepMicrophone?.(true);
    return () => speechNative?.keepMicrophone?.(false);
  }, [keepsMicrophone]);

  return {
    ...state,
    available,
    micOpen: dictation.phase === "listening",
    level: state.phase === "speaking" ? speechLevel : dictation.level,
    presence,
    start: controller.start,
    toggleMute: controller.toggleMute,
    interrupt: controller.interrupt,
    end: controller.end,
    sendNow: controller.sendNow,
  };
}

export function useLiveCallSession(
  controller: { end: () => void; dispose: () => void },
  open: boolean,
  endsOnBack: boolean,
) {
  const keepAwakeTag = useId();
  useEffect(() => {
    if (!open) return;
    activateKeepAwakeAsync(keepAwakeTag).catch(() => {});
    return () => {
      deactivateKeepAwake(keepAwakeTag).catch(() => {});
    };
  }, [open, keepAwakeTag]);

  useEffect(() => {
    if (!open || !endsOnBack) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      controller.end();
      return true;
    });
    return () => subscription.remove();
  }, [controller, open, endsOnBack]);

  useEffect(() => () => controller.dispose(), [controller]);
}

function createController({
  input,
  dictation,
  setState,
  presence,
  speechLevel,
}: {
  input: () => LiveConversationInput;
  dictation: () => VoiceDictation | null;
  setState: (change: (current: LiveConversationState) => LiveConversationState) => void;
  presence: SharedValue<number>;
  speechLevel: SharedValue<number>;
}) {
  let open = false;
  let exiting = false;
  let phase: LiveConversationPhase = "starting";
  let muted = false;
  let heard = "";
  let pending: PendingReply | null = null;
  let reading: ReplyReading | null = null;
  let readIds: string[] = [];
  let speakerId: string | null = null;
  const readTexts = new Map<string, string>();
  let readUpdates: { turnId: string; ids: Set<string> } | null = null;
  let generation = 0;
  let pauseTimer: ReturnType<typeof setTimeout> | null = null;
  let userSpokeAt: number | null = null;
  let heardAt: number | null = null;
  let watching = false;
  let interruption: { reply: string; timer: ReturnType<typeof setTimeout> } | null = null;
  let graceTimer: ReturnType<typeof setTimeout> | null = null;
  let sessionListened = false;
  let cueStarted = false;
  let cueDue = false;
  let previousRecognizerPhase: VoiceDictation["phase"] = "idle";
  let listeningSince: number | null = null;
  let shortListens = 0;
  let startedAt = 0;
  let turns = 0;

  const update = (change: Partial<LiveConversationState>) => setState((current) => ({ ...current, ...change }));
  const setPhase = (next: LiveConversationPhase) => {
    phase = next;
    update({ phase: next });
  };
  const setMuted = (next: boolean) => {
    muted = next;
    update({ muted: next });
  };
  const setCaption = (caption: string) => update({ caption });

  const turnEndSilence = () => useVoiceSettings.getState().turnPauseMs;
  const hearsVoice = () => conversationAudioSupported && dictation()?.capture === true;

  function stopWatching(): void {
    if (!watching) return;
    watching = false;
    speechNative?.cancelCapture?.();
  }

  function watchForInterruption(): void {
    const native = speechNative;
    if (watching || muted || !open || exiting || phase !== "speaking" || interruption) return;
    if (!conversationAudioSupported || !useVoiceSettings.getState().interruptions) return;
    const current = dictation();
    if (!native?.startCapture || current?.phase !== "idle" || !current.liveText || !native.conversationDuplex?.())
      return;
    watching = true;
    native.startCapture("monitor").catch(() => {
      watching = false;
    });
  }

  function clearInterruption(): void {
    if (interruption) clearTimeout(interruption.timer);
    interruption = null;
  }

  function replyText(): string {
    return readIds.map((id) => readTexts.get(id) ?? "").join("\n\n");
  }

  function resumeReply(): void {
    if (!interruption) return;
    clearInterruption();
    dictation()?.cancel();
    if (!open || exiting || phase !== "speaking") return;
    supportLog.add("info", "app", "Voice conversation: no words after an interruption, the reply continues");
    speechNative?.resumePlayback?.();
    speakingPulse(speechLevel);
    watchForInterruption();
  }

  function acceptInterruption(text: string): void {
    clearInterruption();
    cueDue = false;
    supportLog.add("info", "app", "Voice conversation: the user interrupted the reply");
    generation += 1;
    clearTimers();
    stopSpeaking();
    pending = null;
    setPhase("listening");
    setSpeaker(null);
    heard = text;
    heardAt = performance.now();
    userSpokeAt = heardAt;
    update({ spoke: true });
    update({ caption: text, error: null });
  }

  function checkTurnEnd(now: number): void {
    if (phase !== "listening" || !heard.trim() || heardAt === null) return;
    if (now - heardAt >= MAX_TURN_MS) {
      endTurn();
      return;
    }
    if (hearsVoice() && now - (userSpokeAt ?? heardAt) >= turnEndSilence()) endTurn();
  }

  function clearTimers(): void {
    if (pauseTimer) clearTimeout(pauseTimer);
    if (graceTimer) clearTimeout(graceTimer);
    pauseTimer = null;
    graceTimer = null;
  }

  function stopSpeaking(): void {
    stopWatching();
    cancelAnimation(speechLevel);
    speechLevel.set(0);
    reading?.stop();
    reading = null;
    readIds = [];
    readTexts.clear();
  }

  function drop(): void {
    generation += 1;
    clearInterruption();
    clearTimers();
    stopSpeaking();
    pending = null;
  }

  function listen(): void {
    const recognizing = interruption !== null && dictation()?.phase !== "idle";
    if (watching && dictation()?.capture && !muted && open) watching = false;
    if (phase === "thinking" || phase === "speaking") cueDue = true;
    drop();
    heard = "";
    heardAt = null;
    userSpokeAt = null;
    update({ spoke: false });
    setPhase("listening");
    setCaption("");
    setSpeaker(null);
    if (muted || !open || recognizing) return;
    sessionListened = false;
    if (!dictation()?.start("")) setMuted(true);
  }

  function endTurn(): void {
    if (!open || phase !== "listening") return;
    clearTimers();
    setPhase("sending");
    const own = generation;
    void dictation()
      ?.finish()
      .then(() => {
        if (own === generation && open) deliver(heard.trim());
      });
  }

  function deliver(text: string): void {
    if (!text) {
      listen();
      return;
    }
    const message = input().send(text);
    if (!message) {
      cueDue = true;
      listen();
      update({ caption: text, error: currentText().t("mobile.chat.liveVoice.notSent") });
      return;
    }
    turns += 1;
    const room = input().channel;
    pending = {
      clientMessageId: message.clientMessageId,
      messageId: message.messageId,
      turnId: null,
      endedAt: null,
      channel: room
        ? {
            known: new Set(room.messages.map((entry) => entry.id)),
            knownTasks: new Set(room.tasks.map((task) => task.id)),
            namedId: message.target.kind === "channel" ? message.target.recipientAgentId : null,
          }
        : null,
    };
    setPhase("thinking");
    update({ caption: text, error: null });
    followReply();
  }

  function readAnswer(answer: ConversationMessage, complete: boolean, settled = false): void {
    if (!reading) {
      const own = generation;
      reading = streamReply({
        onPart: (part) => {
          if (own !== generation) return;
          if (phase !== "speaking") {
            if (pauseTimer) clearTimeout(pauseTimer);
            pauseTimer = null;
            setPhase("speaking");
            speakingPulse(speechLevel);
            watchForInterruption();
          }
          if (!interruption) setCaption(part);
        },
        onDone: () => {
          if (own === generation && open) listen();
        },
        onError: (failure, reason) => {
          if (own !== generation || !open) return;
          listen();
          update({ error: replyVoiceFailureText(failure, reason) });
        },
      });
    }
    if (!readTexts.has(answer.id)) readIds.push(answer.id);
    readTexts.set(answer.id, answer.text);
    reading.update(replyText(), complete, settled && readIds.at(-1) === answer.id);
    if (complete) pending = null;
  }

  function endWithoutAnswer(): void {
    if (!reading) {
      listen();
      return;
    }
    pending = null;
    reading.update(replyText(), true);
  }

  function followReply(
    {
      conversation,
      channel,
      deliveries,
      outboxMessages,
    }: Pick<LiveConversationInput, "conversation" | "channel" | "deliveries" | "outboxMessages"> = input(),
  ): void {
    const current = pending;
    if (!current || (phase !== "thinking" && phase !== "speaking")) return;
    const outboxMessage = outboxMessages.find((message) => message.clientMessageId === current.clientMessageId);
    if (outboxMessage && (outboxMessage.state === "failed" || outboxMessage.returned || outboxMessage.stopped)) {
      listen();
      update({ caption: outboxMessage.text, error: currentText().t("mobile.chat.liveVoice.notSent") });
      return;
    }
    if (current.channel) {
      if (channel) followChannelReply(current.channel, channel);
      return;
    }
    if (!conversation) return;
    current.messageId = outboxMessage?.messageId ?? current.messageId;
    current.turnId ??= current.messageId ? liveReplyTurn(conversation.messages, deliveries, current.messageId) : null;
    const turnId = current.turnId;
    const active = turnId !== null && conversation.activeTurnId === turnId;
    if (
      readIds.some(
        (id) =>
          !readUpdates?.ids.has(id) &&
          !conversation.messages.some(
            (message) => message.id === id && message.turnId === turnId && isAgentAnswer(message),
          ),
      )
    ) {
      stopSpeaking();
      if (phase === "speaking") {
        setPhase("thinking");
        setCaption("");
      }
    }
    const answer = turnId ? latestTurnAnswer(conversation.messages, turnId) : undefined;
    const provider = input().provider;
    const steerAnswers = conversationSteerAnswerIds(conversation.messages, provider);
    if (turnId && readUpdates?.turnId !== turnId) readUpdates = { turnId, ids: new Set() };
    for (const update of conversation.messages)
      if (
        turnId &&
        readUpdates &&
        update.turnId === turnId &&
        update.author === "assistant" &&
        update.itemType === "commentary" &&
        update.status === "completed" &&
        update.text.trim() &&
        !readTexts.has(update.id) &&
        !readUpdates.ids.has(update.id) &&
        (isProgressBubbleItemId(update.id, provider) || steerAnswers.has(update.id))
      ) {
        readUpdates.ids.add(update.id);
        readAnswer(update, false, true);
      }
    if (answer && (answer.status === "streaming" || answer.status === "completed")) {
      current.endedAt = null;
      if (graceTimer) clearTimeout(graceTimer);
      graceTimer = null;
      readAnswer(answer, answer.status === "completed" && !active);
      return;
    }
    if (answer) {
      endWithoutAnswer();
      return;
    }
    if (!turnId || active) {
      current.endedAt = null;
      if (graceTimer) clearTimeout(graceTimer);
      graceTimer = null;
      return;
    }
    if (current.endedAt !== null) return;
    current.endedAt = Date.now();
    const own = generation;
    graceTimer = setTimeout(() => {
      if (own === generation && pending === current) endWithoutAnswer();
    }, REPLY_GRACE_MS);
  }

  function recognizerPhase(next: VoiceDictation["phase"]): void {
    const before = previousRecognizerPhase;
    previousRecognizerPhase = next;
    if (next === "listening") {
      sessionListened = true;
      listeningSince ??= performance.now();
      if (cueDue && open && !exiting && !muted && phase === "listening") {
        cueDue = false;
        if (voiceCuesOn()) {
          cueStarted = true;
          void playVoiceCue("start", "echo-cancelled");
        }
      }
    }
    if (next === "idle" && phase === "speaking") watchForInterruption();
    if (next !== "idle" || before === "idle") return;
    const listened = listeningSince === null ? 0 : performance.now() - listeningSince;
    listeningSince = null;
    if (!open || exiting || phase !== "listening" || muted || !input().online) return;
    if (heard.trim()) {
      shortListens = 0;
      clearTimers();
      setPhase("sending");
      deliver(heard.trim());
      return;
    }
    shortListens = listened < SHORT_LISTEN_MS ? shortListens + 1 : 0;
    if (shortListens >= SHORT_LISTEN_LIMIT) {
      supportLog.add("warn", "app", "Voice conversation: the microphone stopped 3 times in a row, muted");
      shortListens = 0;
      setMuted(true);
    } else if (sessionListened && input().enabled && input().foreground) listen();
    else setMuted(true);
  }

  function setSpeaker(agentId: string | null): void {
    if (speakerId === agentId) return;
    speakerId = agentId;
    update({ speakerId });
  }

  function followChannelReply(sent: NonNullable<PendingReply["channel"]>, channel: LiveChannel): void {
    const assignee = channel.tasks.find((task) => !sent.knownTasks.has(task.id) && task.ownerAgentId)?.ownerAgentId;
    if (assignee && phase === "thinking") setSpeaker(assignee);
    const entry = channel.messages.find(
      (candidate) =>
        !sent.known.has(candidate.id) &&
        candidate.author.kind === "agent" &&
        (sent.namedId === null || candidate.author.id === sent.namedId) &&
        isAgentAnswer(candidate.message),
    );
    if (!entry) return;
    setSpeaker(entry.author.id);
    const { status } = entry.message;
    if (status === "streaming" || status === "completed") readAnswer(entry.message, status === "completed");
    else listen();
  }

  function connection(online: boolean): void {
    if (!open || exiting) return;
    if (!online && phase !== "offline") {
      drop();
      dictation()?.cancel();
      setPhase("offline");
      setCaption("");
      update({ error: currentText().t("mobile.chat.liveVoice.offline") });
    } else if (online && phase === "offline") {
      update({ error: null });
      listen();
    }
  }

  function closed(): void {
    open = false;
    exiting = false;
    setState(() => CLOSED);
  }

  return {
    hear(text: string): void {
      if (interruption) {
        if (interruptsReply(text, interruption.reply)) acceptInterruption(text);
        return;
      }
      if (!open || (phase !== "listening" && phase !== "sending")) return;
      const changed = text.trim() !== heard.trim();
      heard = text;
      update({ caption: text });
      if (phase === "sending" || !changed) return;
      const now = performance.now();
      if (text.trim()) heardAt ??= now;
      if (hearsVoice()) {
        checkTurnEnd(now);
        return;
      }
      if (pauseTimer) clearTimeout(pauseTimer);
      pauseTimer = text.trim() ? setTimeout(endTurn, turnEndSilence()) : null;
      checkTurnEnd(now);
    },
    voice(speaking: boolean): void {
      if (!open || exiting || muted || phase !== "listening" || interruption) return;
      const now = performance.now();
      if (speaking) {
        if (userSpokeAt === null) update({ spoke: true });
        userSpokeAt = now;
      }
      checkTurnEnd(now);
    },
    interrupted(): void {
      if (!open || exiting || phase !== "speaking" || !watching || interruption) {
        speechNative?.resumePlayback?.();
        return;
      }
      watching = false;
      cancelAnimation(speechLevel);
      speechLevel.set(0);
      void haptics.impact("light");
      interruption = { reply: replyText(), timer: setTimeout(resumeReply, INTERRUPTION_CONFIRM_MS) };
      if (!dictation()?.capture) speechNative?.cancelCapture?.();
      if (!dictation()?.start("")) resumeReply();
    },
    followReply,
    recognizerPhase,
    connection,
    start(): void {
      const { conversation, channel, enabled, online } = input();
      if (open || !speechNative || (!conversation && !channel) || !enabled) return;
      open = true;
      exiting = false;
      muted = false;
      cueStarted = false;
      cueDue = true;
      startedAt = performance.now();
      turns = 0;
      setState(() => ({ ...CLOSED, open: true }));
      void haptics.impact("light");
      mobileAnalytics.track("voice_conversation_action", {
        action: "start",
        server_kind: "remote",
        result: "succeeded",
      });
      presence.set(withTiming(1, PRESENCE_OPEN));
      if (online) listen();
      else {
        phase = "listening";
        connection(false);
      }
    },
    toggleMute(): void {
      if (!open || exiting) return;
      setMuted(!muted);
      void haptics.selection();
      if (phase === "speaking") {
        if (muted) {
          if (interruption) resumeReply();
          stopWatching();
        } else watchForInterruption();
      }
      if (phase !== "listening") return;
      if (muted) {
        generation += 1;
        clearTimers();
        dictation()?.cancel();
        heard = "";
        setCaption("");
      } else {
        update({ error: null });
        listen();
      }
    },
    sendNow(): void {
      if (!open || exiting || muted || phase !== "listening") return;
      if (!heard.trim() && userSpokeAt === null) return;
      void haptics.impact("light");
      supportLog.add("info", "app", "Voice conversation: the user sent the turn by hand");
      endTurn();
    },
    interrupt(): void {
      if (!open || exiting || (phase !== "thinking" && phase !== "speaking")) return;
      void haptics.impact("light");
      listen();
      cueDue = false;
    },
    end(): void {
      if (!open || exiting) return;
      exiting = true;
      drop();
      dictation()?.cancel();
      if (cueStarted && voiceCuesOn()) void playVoiceCue("end", "separate");
      update({ exit: "cancel" });
      void haptics.selection();
      mobileAnalytics.track("voice_conversation_action", {
        action: "end",
        server_kind: "remote",
        result: "succeeded",
        duration_ms: performance.now() - startedAt,
        turn_count: turns,
      });
      presence.set(
        withTiming(0, PRESENCE_CLOSE, (finished) => {
          if (finished) scheduleOnRN(closed);
        }),
      );
    },
    dispose(): void {
      if (open) stopSpeaking();
      generation += 1;
      clearInterruption();
      clearTimers();
      open = false;
    },
  };
}
