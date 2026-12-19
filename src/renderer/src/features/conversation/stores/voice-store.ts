import {
  DEFAULT_VOICE_MODEL_ID,
  VOICE_AUDIO_LIMITS,
  VOICE_MODELS,
  VOICE_STREAM_LIMITS,
  type VoiceModelId,
} from "@openbot/contracts/ipc";
import { VOICE_LIMIT_WARNING_SECONDS } from "@openbot/ui/features/conversation/VoiceRecordingMorph";
import { currentText } from "@openbot/ui/text";
import {
  appendVoiceTranscript,
  encodePcm16,
  recordingToSamples,
  samplesToWav,
  startVoiceMeter as startLevelMeter,
} from "@openbot/ui/voice-recording";
import { joinTranscriptText, liveSegmentEnd } from "@openbot/ui/voice-segments";
import { createSignal, onCleanup } from "solid-js";
import { desktopAnalytics } from "../../../analytics";
import { unlockCompletionSound } from "../../../completion-sound";
import { playVoiceLimitStop, playVoiceLimitWarning } from "../../../voice-limit-sound";
import { forgetDictatedMessage, noteDictatedMessage, stopSpokenReply } from "../../speech/speech-replies";
import { EMPTY_DRAFT } from "../composer-draft";
import { composerDraftKey } from "../conversation-keys";
import { conversationRuntime } from "../conversation-runtime";
import type { ComposerDraft, ConversationProps, ConversationTarget, VoiceLiveTranscript } from "../conversation-types";
import { type VoiceStopNotice, voiceCaptureError, voiceTranscriptionError } from "../voice-status";
import { conversationOwnerId } from "./composer-store";

const LIVE_TRANSCRIPT_INTERVAL_MS = 1_000;
const STREAM_INTERVAL_MS = 250;
const SHORT_TRANSCRIPT_CHECK_SECONDS = 60;
const MINIMUM_TRANSCRIPT_LETTERS_PER_MINUTE = 5;

function transcriptTooShortForRecording(text: string, recordingSeconds: number): boolean {
  if (recordingSeconds < SHORT_TRANSCRIPT_CHECK_SECONDS) return false;
  const letters = [...text.replace(/[\s\p{P}\p{S}]/gu, "")].length;
  return letters * 60 < recordingSeconds * MINIMUM_TRANSCRIPT_LETTERS_PER_MINUTE;
}

export { VOICE_LEVEL_COUNT } from "@openbot/ui/voice-recording";

interface LiveSegments {
  samples: number;
  text: string;
}

export interface VoiceCloudStream {
  streamId: string;
  sentSamples: number;
  stopTranscript: () => void;
}

interface VoiceSubmitHooks {
  saveEdit: (
    draftOverride?: ComposerDraft,
    target?: ConversationTarget & { deliveryId: string; originalAttachmentIds: string[] },
    submittedSnapshot?: ComposerDraft,
  ) => Promise<boolean>;
  submit: (
    draftOverride?: ComposerDraft,
    targetOverride?: ConversationTarget,
    submittedSnapshot?: ComposerDraft,
  ) => Promise<boolean>;
  restoreTranscript: (target: ConversationTarget, transcript: string) => void;
}

type VoiceStoreProps = Pick<ConversationProps, "runtime"> & {
  agent: Pick<NonNullable<ConversationProps["agent"]>, "id"> | undefined;
  channel?: Pick<NonNullable<ConversationProps["channel"]>, "id"> | undefined;
  server: Pick<NonNullable<ConversationProps["server"]>, "id"> | undefined;
};

export interface VoiceStoreDeps {
  props: VoiceStoreProps;
  resources: {
    voiceSubmitRequest:
      | undefined
      | {
          agentId: string;
          serverId: string;
          draft: ComposerDraft;
          queuedEdit: { deliveryId: string; originalAttachmentIds: string[] } | undefined;
        };
    voiceDisposed: boolean;
    voiceRequestGeneration: number;
    voiceRecorder: Pick<MediaRecorder, "state" | "stop"> | undefined;
    voiceStream: { getTracks(): Array<Pick<MediaStreamTrack, "stop">> } | undefined;
    voiceRecordingTimer: ReturnType<typeof setTimeout> | undefined;
    voiceElapsedTimer: ReturnType<typeof setInterval> | undefined;
    voiceChunks: Blob[];
    voiceLiveRequest: Promise<void> | undefined;
    voiceCloudStream: VoiceCloudStream | undefined;
    voiceMeterStop: (() => void) | undefined;
    voiceAgentId: string | undefined;
    voiceServerId: string | undefined;
    voiceThreadSend: boolean;
  };
  voicePhase: () => "idle" | "preparing" | "requesting" | "recording" | "transcribing";
  setVoicePhase: (phase: "idle" | "preparing" | "requesting" | "recording" | "transcribing") => void;
  setVoiceModelProgress: (progress: number | null) => void;
  voiceElapsedSeconds: () => number;
  setVoiceElapsedSeconds: (seconds: number) => void;
  setVoiceLiveTranscript: (transcript: VoiceLiveTranscript | null) => void;
  voiceThreadKey: () => string | undefined;
  setVoiceThreadKey: (key: string | undefined) => void;
  setVoiceLevels: (levels: number[]) => void;
  drafts: () => Record<string, ComposerDraft>;
  setDrafts: (update: (current: Record<string, ComposerDraft>) => Record<string, ComposerDraft>) => void;
  setConversationErrors: (update: (current: Record<string, string>) => Record<string, string>) => void;
  setComposerError: (error: string | null, targetOverride?: ConversationTarget) => void;
  setComposerFocusRequest: (update: (current: number) => number) => void;
  clearConversationError: (target: ConversationTarget) => void;
  setConversationError: (target: ConversationTarget, message: string) => void;
  viewIsMounted: () => boolean;
  setVoiceStopNotice?: (target: ConversationTarget, notice: VoiceStopNotice | null) => void;
  offerVoiceLanguageChoice?: (target: ConversationTarget) => void;
  composerRetriesRecording?: boolean;
  hooks: VoiceSubmitHooks;
  thread?: VoiceThreadHooks;
}

interface VoiceThreadHooks {
  openDraftKey: () => string | undefined;
  besideDraftKey?: () => string | undefined;
  appendTranscript: (key: string, text: string) => void;
  send: (key: string) => Promise<void>;
  reportError: (message: string, retry?: () => void) => void;
  reportStop: (notice: VoiceStopNotice) => void;
}

export interface KeptVoiceRecording {
  target: ConversationTarget;
  threadKey: string | undefined;
  voice: ReturnType<typeof conversationRuntime>["voice"];
  audio: Uint8Array;
  earlierText: string;
  message: string;
}

export function createVoiceStore(deps: VoiceStoreDeps) {
  const { resources } = deps;
  const [keptRecording, setKeptRecording] = createSignal<KeptVoiceRecording | null>(null);
  let preparingModelId: VoiceModelId | null = null;
  let stopNotice: VoiceStopNotice | null = null;
  let usesDefaultParakeet = false;
  let liveSegments: LiveSegments = { samples: 0, text: "" };

  async function startVoiceRecording(threadKey?: string): Promise<void> {
    const agentId = conversationOwnerId(deps.props);
    const serverId = deps.props.server?.id ?? "local";
    if (!agentId || deps.voicePhase() !== "idle") return;
    deps.setVoiceThreadKey(threadKey);
    stopSpokenReply();
    unlockCompletionSound();
    const target = { agentId, serverId };
    const destination = { ...target, threadKey };
    const fail = (message: string) =>
      threadKey === undefined ? deps.setConversationError(target, message) : deps.thread?.reportError(message);
    const stillOpen = () =>
      deps.viewIsMounted() &&
      (deps.thread?.openDraftKey() === threadKey ||
        (threadKey !== undefined && deps.thread?.besideDraftKey?.() === threadKey));
    if (threadKey === undefined) {
      deps.setVoiceStopNotice?.(target, null);
      deps.clearConversationError(target);
      deps.setComposerError(null);
    }
    forgetKeptRecording(target, threadKey);
    resources.voiceSubmitRequest = undefined;
    const generation = ++resources.voiceRequestGeneration;
    deps.setVoicePhase("preparing");
    deps.setVoiceModelProgress(null);
    let stream: MediaStream | undefined;
    let cloud: VoiceCloudStream | undefined;
    try {
      const voice = conversationRuntime(deps.props).voice;
      let livePreview = true;
      let streamed = false;
      const [, modelStatus] = await Promise.all([
        Promise.all([voice.getSettings(), voice.getServer()]).then(([settings, server]) => {
          preparingModelId = settings.modelId;
          const model = VOICE_MODELS.find((candidate) => candidate.id === settings.modelId);
          const own = server?.routes.dictation === true;
          livePreview = !own && (model?.livePreview ?? true);
          usesDefaultParakeet = !own && !settings.saved && settings.modelId === DEFAULT_VOICE_MODEL_ID;
          streamed = !own && model?.kind === "cloud" && model.provider === "elevenlabs";
        }),
        voice.prepareModel(),
      ]);
      if (resources.voiceDisposed || resources.voiceRequestGeneration !== generation) return;
      if (modelStatus.phase !== "ready") {
        deps.setVoicePhase("idle");
        deps.setVoiceModelProgress(null);
        fail(currentText().errorMessage(modelStatus.message, currentText().t("composer.voice.prepareFailed")));
        return;
      }
      if (!stillOpen()) {
        deps.setVoicePhase("idle");
        deps.setVoiceModelProgress(null);
        return;
      }
      deps.setVoicePhase("requesting");
      deps.setVoiceModelProgress(null);
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      if (resources.voiceDisposed || !stillOpen() || resources.voiceRequestGeneration !== generation) {
        for (const track of stream.getTracks()) track.stop();
        if (!resources.voiceDisposed && resources.voiceRequestGeneration === generation) deps.setVoicePhase("idle");
        return;
      }
      cloud = streamed ? await openCloudStream(destination, fail, stillOpen, generation) : undefined;
      if (streamed && !cloud) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      const recorder = new MediaRecorder(stream);
      resources.voiceStream = stream;
      resources.voiceRecorder = recorder;
      resources.voiceAgentId = agentId;
      resources.voiceServerId = serverId;
      resources.voiceThreadSend = false;
      resources.voiceChunks = [];
      const segments: LiveSegments = { samples: 0, text: "" };
      liveSegments = segments;
      deps.setVoiceLiveTranscript(null);
      recorder.addEventListener("dataavailable", (event) => {
        if (event.data.size === 0 || resources.voiceRecorder !== recorder) return;
        resources.voiceChunks.push(event.data);
        if (livePreview && recorder.state === "recording" && !resources.voiceLiveRequest) {
          const request = cloud
            ? streamNewAudio(recorder, cloud)
            : refreshLiveTranscript(recorder, destination, segments);
          resources.voiceLiveRequest = request.finally(() => {
            resources.voiceLiveRequest = undefined;
          });
        }
      });
      recorder.addEventListener("stop", () => {
        if (resources.voiceRecorder !== recorder) return;
        if (deps.voicePhase() === "recording" && !resources.voiceDisposed) {
          stopNotice = "microphone";
          deps.setVoicePhase("transcribing");
        }
        void finishVoiceRecording(recorder.mimeType);
      });
      recorder.start(cloud ? STREAM_INTERVAL_MS : LIVE_TRANSCRIPT_INTERVAL_MS);
      startVoiceMeter(stream);
      startVoiceElapsedTimer();
      deps.setVoicePhase("recording");
      resources.voiceRecordingTimer = setTimeout(stopVoiceRecordingAtLimit, VOICE_AUDIO_LIMITS.maximumSeconds * 1_000);
    } catch (error) {
      if (stream) {
        for (const track of stream.getTracks()) track.stop();
        if (resources.voiceStream === stream) {
          resources.voiceStream = undefined;
          resources.voiceRecorder = undefined;
        }
      }
      if (cloud && resources.voiceCloudStream === cloud) cancelCloudStream();
      if (resources.voiceRequestGeneration === generation) deps.setVoicePhase("idle");
      fail(voiceCaptureError(error));
    }
  }

  async function openCloudStream(
    destination: Omit<VoiceLiveTranscript, "text">,
    fail: (message: string) => void,
    stillOpen: () => boolean,
    generation: number,
  ): Promise<VoiceCloudStream | undefined> {
    const voice = conversationRuntime(deps.props).voice;
    let streamId: string;
    try {
      ({ streamId } = await voice.startStream());
    } catch (error) {
      if (resources.voiceRequestGeneration === generation) deps.setVoicePhase("idle");
      fail(voiceTranscriptionError(error));
      return undefined;
    }
    if (resources.voiceDisposed || !stillOpen() || resources.voiceRequestGeneration !== generation) {
      void voice.cancelStream({ streamId }).catch(() => {});
      if (!resources.voiceDisposed && resources.voiceRequestGeneration === generation) deps.setVoicePhase("idle");
      return undefined;
    }
    const stopTranscript = voice.onStreamTranscript((event) => {
      if (event.streamId === streamId && !resources.voiceDisposed)
        deps.setVoiceLiveTranscript({ ...destination, text: event.text.trim() });
    });
    const cloud = { streamId, sentSamples: 0, stopTranscript };
    resources.voiceCloudStream = cloud;
    return cloud;
  }

  async function sendCloudAudio(cloud: VoiceCloudStream, samples: Float32Array): Promise<void> {
    const pcm = encodePcm16(samples.subarray(cloud.sentSamples));
    cloud.sentSamples = Math.max(cloud.sentSamples, samples.length);
    const voice = conversationRuntime(deps.props).voice;
    for (let offset = 0; offset < pcm.byteLength; offset += VOICE_STREAM_LIMITS.maximumChunkBytes)
      await voice.appendStream({
        streamId: cloud.streamId,
        pcm: pcm.slice(offset, offset + VOICE_STREAM_LIMITS.maximumChunkBytes),
      });
  }

  async function streamNewAudio(recorder: MediaRecorder, cloud: VoiceCloudStream): Promise<void> {
    let samples: Float32Array;
    try {
      samples = await recordingToSamples(new Blob(resources.voiceChunks, { type: recorder.mimeType }));
    } catch {
      return;
    }
    try {
      await sendCloudAudio(cloud, samples);
    } catch {
      if (resources.voiceRecorder === recorder) stopVoiceRecording();
    }
  }

  function cancelCloudStream(): void {
    const cloud = resources.voiceCloudStream;
    if (!cloud) return;
    resources.voiceCloudStream = undefined;
    cloud.stopTranscript();
    void conversationRuntime(deps.props)
      .voice.cancelStream({ streamId: cloud.streamId })
      .catch(() => {});
  }

  const removeVoiceModelListener = conversationRuntime(deps.props).voice.onModelStatus((status) => {
    if (deps.voicePhase() !== "preparing" || status.modelId !== preparingModelId || status.phase !== "downloading")
      return;
    deps.setVoiceModelProgress(status.progress);
  });
  onCleanup(removeVoiceModelListener);

  function stopVoiceRecording(): void {
    if (deps.voicePhase() !== "recording" || !resources.voiceRecorder) return;
    deps.setVoicePhase("transcribing");
    stopVoiceElapsedTimer();
    if (resources.voiceRecordingTimer) clearTimeout(resources.voiceRecordingTimer);
    resources.voiceRecordingTimer = undefined;
    resources.voiceRecorder.stop();
    stopVoiceStream();
  }

  function stopVoiceRecordingAndSend(): void {
    if (deps.voicePhase() !== "recording" || deps.voiceThreadKey() === undefined) return;
    resources.voiceThreadSend = true;
    stopVoiceRecording();
  }

  function stopVoiceRecordingAtLimit(): void {
    if (deps.voicePhase() !== "recording" || !resources.voiceRecorder) return;
    playVoiceLimitStop();
    stopNotice = "limit";
    stopVoiceRecording();
  }

  function cancelVoiceRecording(): void {
    const recorder = resources.voiceRecorder;
    if (deps.voicePhase() !== "recording" || !recorder) return;
    stopVoiceElapsedTimer();
    if (resources.voiceRecordingTimer) clearTimeout(resources.voiceRecordingTimer);
    resources.voiceRecordingTimer = undefined;
    resources.voiceRecorder = undefined;
    resources.voiceAgentId = undefined;
    resources.voiceServerId = undefined;
    resources.voiceThreadSend = false;
    resources.voiceChunks = [];
    resources.voiceSubmitRequest = undefined;
    recorder.stop();
    stopVoiceStream();
    cancelCloudStream();
    deps.setVoiceLiveTranscript(null);
    deps.setVoicePhase("idle");
  }

  function startVoiceMeter(stream: MediaStream): void {
    resources.voiceMeterStop?.();
    const stop = startLevelMeter(stream, deps.setVoiceLevels);
    if (!stop) return;
    resources.voiceMeterStop = () => {
      stop();
      resources.voiceMeterStop = undefined;
    };
  }

  async function refreshLiveTranscript(
    recorder: MediaRecorder,
    destination: Omit<VoiceLiveTranscript, "text">,
    segments: LiveSegments,
  ): Promise<void> {
    try {
      const samples = await recordingToSamples(new Blob(resources.voiceChunks, { type: recorder.mimeType }));
      const end = liveSegmentEnd(samples, segments.samples);
      const audio = samplesToWav(samples.subarray(segments.samples, end ?? samples.length));
      const result = await conversationRuntime(deps.props).voice.transcribe({ audio });
      const text = joinTranscriptText(segments.text, result.text.trim());
      if (end !== null) {
        segments.samples = end;
        segments.text = text;
      }
      if (resources.voiceRecorder === recorder && !resources.voiceDisposed)
        deps.setVoiceLiveTranscript({ ...destination, text });
    } catch {}
  }

  async function finishVoiceRecording(mimeType: string): Promise<void> {
    const targetAgentId = resources.voiceAgentId;
    const targetServerId = resources.voiceServerId;
    const threadKey = deps.voiceThreadKey();
    const sendThread = resources.voiceThreadSend;
    const chunks = resources.voiceChunks;
    const submitRequest = resources.voiceSubmitRequest;
    const notice = stopNotice;
    stopNotice = null;
    const offerLanguageChoice = usesDefaultParakeet;
    usesDefaultParakeet = false;
    const cloud = resources.voiceCloudStream;
    const segments = liveSegments;
    liveSegments = { samples: 0, text: "" };
    resources.voiceCloudStream = undefined;
    resources.voiceRecorder = undefined;
    resources.voiceAgentId = undefined;
    resources.voiceServerId = undefined;
    resources.voiceThreadSend = false;
    resources.voiceChunks = [];
    resources.voiceSubmitRequest = undefined;
    stopVoiceElapsedTimer();
    if (resources.voiceRecordingTimer) clearTimeout(resources.voiceRecordingTimer);
    resources.voiceRecordingTimer = undefined;
    stopVoiceStream();
    if (!targetAgentId || !targetServerId || resources.voiceDisposed) {
      if (cloud) {
        cloud.stopTranscript();
        void conversationRuntime(deps.props)
          .voice.cancelStream({ streamId: cloud.streamId })
          .catch(() => {});
      }
      return;
    }
    const analytics = desktopAnalytics.scope();
    const audioDurationSeconds = deps.voiceElapsedSeconds();
    const startedAt = performance.now();
    let retryable: Omit<KeptVoiceRecording, "message"> | undefined;
    try {
      await resources.voiceLiveRequest;
      const voice = conversationRuntime(deps.props).voice;
      let result: { text: string };
      if (cloud) {
        try {
          if (chunks.length > 0)
            await sendCloudAudio(cloud, await recordingToSamples(new Blob(chunks, { type: mimeType })));
        } catch (error) {
          void voice.cancelStream({ streamId: cloud.streamId }).catch(() => {});
          throw error;
        }
        result = await voice.finishStream({ streamId: cloud.streamId });
      } else {
        if (chunks.length === 0) throw new Error(currentText().t("composer.voice.noSpeechRecorded"));
        const samples = await recordingToSamples(new Blob(chunks, { type: mimeType }));
        const audio = samplesToWav(samples.subarray(segments.samples));
        retryable = {
          target: { agentId: targetAgentId, serverId: targetServerId },
          threadKey,
          voice,
          audio,
          earlierText: segments.text,
        };
        const rest = await voice.transcribe({ audio });
        result = { text: joinTranscriptText(segments.text, rest.text.trim()) };
      }
      if (!result.text.trim()) throw new Error(currentText().t("composer.voice.noSpeechDetected"));
      if (retryable && transcriptTooShortForRecording(result.text, audioDurationSeconds))
        throw new Error(currentText().t("composer.voice.transcriptTooShort"));
      retryable = undefined;
      analytics.track("voice_transcription", {
        result: "succeeded",
        audio_duration_seconds: audioDurationSeconds,
        duration_ms: Math.max(0, Math.round(performance.now() - startedAt)),
      });
      if (resources.voiceDisposed) return;
      if (threadKey !== undefined) {
        deps.thread?.appendTranscript(threadKey, result.text);
        if (notice) deps.thread?.reportStop(notice);
        if (sendThread) await deps.thread?.send(threadKey);
        return;
      }
      const recordingTarget = { agentId: targetAgentId, serverId: targetServerId };
      deps.clearConversationError(recordingTarget);
      const draft = submitRequest?.draft ?? deps.drafts()[composerDraftKey(recordingTarget)] ?? EMPTY_DRAFT;
      const transcribedDraft = { ...draft, text: appendVoiceTranscript(draft.text, result.text) };
      const spokenReply = !deps.props.runtime;
      const inChannel = (agentId: string) => ({ channel: deps.props.channel?.id === agentId });
      if (submitRequest) {
        const target = { agentId: submitRequest.agentId, serverId: submitRequest.serverId };
        if (spokenReply) noteDictatedMessage(target, result.text, inChannel(target.agentId));
        let delivered: boolean;
        if (submitRequest.queuedEdit) {
          delivered = await deps.hooks.saveEdit(
            transcribedDraft,
            {
              ...target,
              ...submitRequest.queuedEdit,
            },
            submitRequest.draft,
          );
        } else {
          delivered = await deps.hooks.submit(transcribedDraft, target, submitRequest.draft);
        }
        if (!delivered) {
          if (spokenReply) forgetDictatedMessage(target);
          deps.hooks.restoreTranscript(target, result.text);
        }
      } else {
        if (spokenReply) noteDictatedMessage(recordingTarget, result.text, inChannel(targetAgentId));
        const key = composerDraftKey(recordingTarget);
        deps.setDrafts((current) => ({ ...current, [key]: transcribedDraft }));
        if (notice) deps.setVoiceStopNotice?.(recordingTarget, notice);
        if (
          conversationOwnerId(deps.props) === targetAgentId &&
          (deps.props.server?.id ?? "local") === targetServerId
        ) {
          deps.setComposerFocusRequest((current) => current + 1);
        }
      }
      if (offerLanguageChoice) deps.offerVoiceLanguageChoice?.(recordingTarget);
    } catch (error) {
      analytics.track("voice_transcription", {
        result: "failed",
        audio_duration_seconds: audioDurationSeconds,
        duration_ms: Math.max(0, Math.round(performance.now() - startedAt)),
        failure_code: "transcription_failed",
      });
      if (retryable) reportFailure(retryable, error);
      else if (!resources.voiceDisposed && threadKey !== undefined)
        deps.thread?.reportError(voiceTranscriptionError(error));
      else if (!resources.voiceDisposed) {
        const target = { agentId: targetAgentId, serverId: targetServerId };
        deps.setConversationErrors((current) => ({
          ...current,
          [composerDraftKey(target)]: voiceTranscriptionError(error),
        }));
      }
    } finally {
      cloud?.stopTranscript();
      if (!resources.voiceDisposed) {
        deps.setVoiceLiveTranscript(null);
        deps.setVoicePhase("idle");
      }
    }
  }

  function reportFailure(recording: Omit<KeptVoiceRecording, "message">, error: unknown): void {
    if (resources.voiceDisposed) return;
    const message = voiceTranscriptionError(error);
    const kept = { ...recording, message };
    if (recording.threadKey !== undefined) {
      deps.thread?.reportError(message, () => void retryKeptRecording(kept));
      return;
    }
    if (deps.composerRetriesRecording) setKeptRecording(kept);
    deps.setConversationErrors((current) => ({ ...current, [composerDraftKey(recording.target)]: message }));
  }

  function forgetKeptRecording(target: ConversationTarget, threadKey?: string): void {
    const kept = keptRecording();
    if (kept && kept.threadKey === threadKey && composerDraftKey(kept.target) === composerDraftKey(target))
      setKeptRecording(null);
  }

  async function retryKeptRecording(recording: KeptVoiceRecording | null = keptRecording()): Promise<void> {
    const kept = recording;
    if (!kept) return;
    if (deps.voicePhase() !== "idle") {
      if (kept.threadKey !== undefined) deps.thread?.reportError(kept.message, () => void retryKeptRecording(kept));
      return;
    }
    if (keptRecording() === kept) setKeptRecording(null);
    const { target, threadKey } = kept;
    if (threadKey === undefined) deps.clearConversationError(target);
    deps.setVoiceThreadKey(threadKey);
    deps.setVoicePhase("transcribing");
    try {
      const rest = await kept.voice.transcribe({ audio: kept.audio }).catch((error: unknown) => {
        reportFailure(kept, error);
        return null;
      });
      if (!rest || resources.voiceDisposed) return;
      const text = joinTranscriptText(kept.earlierText, rest.text.trim());
      if (!text.trim()) {
        reportFailure(kept, new Error(currentText().t("composer.voice.noSpeechDetected")));
        return;
      }
      if (threadKey !== undefined) {
        deps.thread?.appendTranscript(threadKey, text);
        return;
      }
      const key = composerDraftKey(target);
      deps.setDrafts((current) => {
        const draft = current[key] ?? EMPTY_DRAFT;
        return { ...current, [key]: { ...draft, text: appendVoiceTranscript(draft.text, text) } };
      });
      if (conversationOwnerId(deps.props) === target.agentId && (deps.props.server?.id ?? "local") === target.serverId)
        deps.setComposerFocusRequest((current) => current + 1);
    } finally {
      if (!resources.voiceDisposed) deps.setVoicePhase("idle");
    }
  }

  function stopVoiceStream(): void {
    for (const track of resources.voiceStream?.getTracks() ?? []) track.stop();
    resources.voiceStream = undefined;
    resources.voiceMeterStop?.();
  }

  function startVoiceElapsedTimer(): void {
    stopVoiceElapsedTimer();
    const startedAt = Date.now();
    let warned = false;
    deps.setVoiceElapsedSeconds(0);
    resources.voiceElapsedTimer = setInterval(() => {
      const elapsed = Math.min(VOICE_AUDIO_LIMITS.maximumSeconds, Math.floor((Date.now() - startedAt) / 1_000));
      deps.setVoiceElapsedSeconds(elapsed);
      if (!warned && elapsed >= VOICE_AUDIO_LIMITS.maximumSeconds - VOICE_LIMIT_WARNING_SECONDS) {
        warned = true;
        playVoiceLimitWarning();
      }
    }, 250);
  }

  function stopVoiceElapsedTimer(): void {
    if (resources.voiceElapsedTimer) clearInterval(resources.voiceElapsedTimer);
    resources.voiceElapsedTimer = undefined;
  }

  return {
    keptRecording,
    retryKeptRecording,
    forgetKeptRecording,
    startVoiceRecording,
    stopVoiceRecording,
    stopVoiceRecordingAndSend,
    cancelVoiceRecording,
    finishVoiceRecording,
    stopVoiceStream,
    cancelCloudStream,
    startVoiceElapsedTimer,
    stopVoiceElapsedTimer,
  };
}
