import {
  type AgentProviderId,
  agentProviderName,
  type ClientAgentModelOption,
  type EmailEnhanceInput,
  type EmailEnhanceResult,
  isAgentProvider,
} from "@openbot/contracts/ipc";
import type {
  EmailCleanupModel,
  EmailCleanupProvider,
  EmailDictationCleanup,
  EmailVoice,
  EmailVoiceTarget,
} from "@openbot/ui/features/email/EmailDictation";
import { useText } from "@openbot/ui/text";
import { appendVoiceTranscript } from "@openbot/ui/voice-recording";
import { createMemo, createSignal, onCleanup } from "solid-js";
import { actionToast } from "../../action-toast";
import { EMPTY_DRAFT } from "../conversation/composer-draft";
import { composerDraftKey } from "../conversation/conversation-keys";
import type { ConversationRuntime } from "../conversation/conversation-runtime";
import type { ComposerDraft } from "../conversation/conversation-types";
import { createVoiceStore, VOICE_LEVEL_COUNT, type VoiceStoreDeps } from "../conversation/stores/voice-store";

const VOICE_TARGET_AGENT_ID = "email";
const CLEANUP_STORAGE_KEY = "openbot:email-dictation-cleanup:v2";

interface CleanupPreference {
  enabled: boolean;
  provider: string | null;
  model: string | null;
}

const NO_CLEANUP: CleanupPreference = { enabled: false, provider: null, model: null };

function textOrNull(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function cleanupPreferenceOf(saved: unknown): CleanupPreference {
  if (typeof saved !== "object" || saved === null) return NO_CLEANUP;
  return {
    enabled: "enabled" in saved && saved.enabled === true,
    provider: "provider" in saved ? textOrNull(saved.provider) : null,
    model: "model" in saved ? textOrNull(saved.model) : null,
  };
}

function readCleanupPreference(): CleanupPreference {
  try {
    return cleanupPreferenceOf(JSON.parse(window.localStorage.getItem(CLEANUP_STORAGE_KEY) ?? "null"));
  } catch {
    return NO_CLEANUP;
  }
}

function writeCleanupPreference(preference: CleanupPreference): void {
  try {
    window.localStorage.setItem(CLEANUP_STORAGE_KEY, JSON.stringify(preference));
  } catch {}
}

function shownInCleanupMenu(option: ClientAgentModelOption, chosen: CleanupPreference): boolean {
  if (option.provider === chosen.provider && option.id === chosen.model) return true;
  return option.listing !== "kept" && option.listing !== "older";
}

function cleanupProviders(
  models: readonly ClientAgentModelOption[],
  chosen: CleanupPreference,
): EmailCleanupProvider[] {
  const grouped = new Map<AgentProviderId, EmailCleanupModel[]>();
  for (const option of models) {
    if (!isAgentProvider(option.provider) || !shownInCleanupMenu(option, chosen)) continue;
    const group = grouped.get(option.provider) ?? [];
    if (!group.some((model) => model.id === option.id))
      group.push({ provider: option.provider, id: option.id, name: option.name });
    grouped.set(option.provider, group);
  }
  return [...grouped].map(([provider, list]) => ({ name: agentProviderName(provider), models: list }));
}

export interface EmailVoiceCleanupSource {
  enhance: (input: EmailEnhanceInput) => Promise<EmailEnhanceResult>;
  models: () => readonly ClientAgentModelOption[];
}

export function createEmailVoice(
  serverId: () => string,
  runtime?: ConversationRuntime,
  cleanupSource?: EmailVoiceCleanupSource,
): EmailVoice {
  const { t, errorMessage } = useText();
  const [phase, setPhase] = createSignal<ReturnType<VoiceStoreDeps["voicePhase"]>>("idle");
  const [threadKey, setThreadKey] = createSignal<string | undefined>();
  const [levels, setLevels] = createSignal<number[]>(Array.from({ length: VOICE_LEVEL_COUNT }, () => 0));
  const [elapsedSeconds, setElapsedSeconds] = createSignal(0);
  const [liveText, setLiveText] = createSignal("");
  const [modelProgress, setModelProgress] = createSignal<number | null>(null);
  const [target, setTarget] = createSignal<EmailVoiceTarget | undefined>(undefined, { equals: false });
  const [enhancing, setEnhancing] = createSignal(false);
  const [preference, setPreference] = createSignal(readCleanupPreference());
  const providers = createMemo(() => cleanupProviders(cleanupSource?.models() ?? [], preference()));
  const chosenModel = () => {
    const { provider, model } = preference();
    if (provider === null || model === null) return null;
    for (const group of providers())
      for (const option of group.models) if (option.provider === provider && option.id === model) return option;
    return null;
  };
  const savePreference = (next: CleanupPreference) => {
    setPreference(next);
    writeCleanupPreference(next);
  };
  let cleanupRequest = 0;
  let mounted = true;
  const key = () => composerDraftKey({ agentId: VOICE_TARGET_AGENT_ID, serverId: serverId() });
  const draft = (): ComposerDraft => ({ ...EMPTY_DRAFT, text: target()?.text() ?? "" });
  const showError = (message: string | null) => {
    if (message) actionToast.error(message);
  };
  const cleanUp = async (owner: EmailVoiceTarget, before: string, dictated: string) => {
    const request = ++cleanupRequest;
    const added = dictated.slice(before.length).trim();
    const model = chosenModel();
    setEnhancing(true);
    try {
      const result = await cleanupSource?.enhance({
        text: added,
        provider: model?.provider ?? null,
        model: model?.id ?? null,
      });
      if (request !== cleanupRequest || !mounted || !result || owner.text() !== dictated) return;
      owner.setText(appendVoiceTranscript(before, result.text));
    } catch (error) {
      if (request === cleanupRequest && mounted) actionToast.error(errorMessage(error, t("email.compose.cleanFailed")));
    } finally {
      if (request === cleanupRequest) setEnhancing(false);
    }
  };
  const applyTranscript = (next: string) => {
    const current = target();
    if (!current) return;
    const before = current.text();
    current.setText(next);
    const added = next.startsWith(before) ? next.slice(before.length).trim() : "";
    if (cleanupSource && preference().enabled && added.length > 0) void cleanUp(current, before, next);
  };
  const stopCleanup = () => {
    cleanupRequest += 1;
    setEnhancing(false);
  };
  const resources: VoiceStoreDeps["resources"] = {
    voiceSubmitRequest: undefined,
    voiceDisposed: false,
    voiceRequestGeneration: 0,
    voiceRecorder: undefined,
    voiceStream: undefined,
    voiceRecordingTimer: undefined,
    voiceElapsedTimer: undefined,
    voiceChunks: [],
    voiceLiveRequest: undefined,
    voiceCloudStream: undefined,
    voiceMeterStop: undefined,
    voiceAgentId: undefined,
    voiceServerId: undefined,
    voiceThreadSend: false,
  };
  const store = createVoiceStore({
    props: {
      runtime,
      agent: { id: VOICE_TARGET_AGENT_ID },
      get server() {
        return { id: serverId() };
      },
    },
    resources,
    voicePhase: phase,
    setVoicePhase: (next) => {
      setPhase(next);
      if (next === "idle") setLiveText("");
    },
    setVoiceModelProgress: setModelProgress,
    voiceElapsedSeconds: elapsedSeconds,
    setVoiceElapsedSeconds: setElapsedSeconds,
    setVoiceLiveTranscript: (transcript) => setLiveText(transcript?.text ?? ""),
    voiceThreadKey: threadKey,
    setVoiceThreadKey: setThreadKey,
    setVoiceLevels: setLevels,
    drafts: () => ({ [key()]: draft() }),
    setDrafts: (update) => applyTranscript(update({ [key()]: draft() })[key()]?.text ?? ""),
    setConversationErrors: (update) => showError(update({})[key()] ?? null),
    setComposerError: showError,
    setComposerFocusRequest: () => target()?.focus(),
    clearConversationError: () => {},
    setConversationError: (_target, message) => showError(message),
    viewIsMounted: () => mounted,
    hooks: {
      saveEdit: async () => false,
      submit: async () => false,
      restoreTranscript: (_target, transcript) => {
        const current = target();
        current?.setText(appendVoiceTranscript(current.text(), transcript));
      },
    },
  });

  onCleanup(() => {
    mounted = false;
    stopCleanup();
    resources.voiceDisposed = true;
    if (resources.voiceRecordingTimer) clearTimeout(resources.voiceRecordingTimer);
    if (resources.voiceElapsedTimer) clearInterval(resources.voiceElapsedTimer);
    if (resources.voiceRecorder?.state === "recording") resources.voiceRecorder.stop();
    for (const track of resources.voiceStream?.getTracks() ?? []) track.stop();
    resources.voiceMeterStop?.();
    store.cancelCloudStream();
  });

  const cleanup: EmailDictationCleanup = {
    get enabled() {
      return preference().enabled;
    },
    get model() {
      return chosenModel();
    },
    get providers() {
      return providers();
    },
    setEnabled: (enabled) => savePreference({ ...preference(), enabled }),
    setModel: (model) =>
      savePreference({ ...preference(), provider: model?.provider ?? null, model: model?.id ?? null }),
  };

  return {
    get phase() {
      return phase();
    },
    get enhancing() {
      return enhancing();
    },
    cleanup: cleanupSource ? cleanup : undefined,
    get levels() {
      return levels();
    },
    get liveText() {
      return liveText();
    },
    get modelProgress() {
      return modelProgress();
    },
    get target() {
      return phase() === "idle" && !enhancing() ? undefined : target();
    },
    start: (next) => {
      if (phase() !== "idle" || enhancing()) return;
      setTarget(() => next);
      void store.startVoiceRecording();
    },
    finish: store.stopVoiceRecording,
    cancel: () => {
      if (enhancing()) stopCleanup();
      else store.cancelVoiceRecording();
    },
  };
}
