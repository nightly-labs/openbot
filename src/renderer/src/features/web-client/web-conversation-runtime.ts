import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { NearWalletDesktopApi } from "@openbot/contracts/ipc";
import {
  type AgentEvent,
  type AskSideQuestionInput,
  type AttachmentDownloadProgress,
  type AttachmentImportEvent,
  type AttachmentSummary,
  decodeAgentEmailSendSettings,
  decodeSaveSkillSuggestionResult,
  type RetryTurnInput,
  type SaveSkillSuggestionInput,
  STORAGE_CAPABILITY,
  type TeamRealtimeEvent,
  type TestRoutineInput,
} from "@openbot/contracts/ipc";
import {
  AGENT_EMAIL_SEND_CAPABILITY,
  AGENT_EMAIL_SEND_ROUTES,
} from "@openbot/contracts/team-protocol/agent-email-send-v1";
import { AGENT_FOLDERS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-folders-v1";
import { AGENT_INSTRUCTIONS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-instructions-v1";
import { AGENT_MEMORY_LIMIT_CAPABILITY } from "@openbot/contracts/team-protocol/agent-memory-limit-v1";
import {
  AGENT_MEMORY_SOURCE_CAPABILITY,
  AGENT_MEMORY_SOURCE_SELF_HOSTED_CAPABILITY,
} from "@openbot/contracts/team-protocol/agent-memory-source-v1";
import { AGENT_TURN_RETRY_CAPABILITY } from "@openbot/contracts/team-protocol/agent-turn-retry-v1";
import { emailEvent } from "@openbot/contracts/team-protocol/email-v1";
import {
  decodeFeedbackWithdrawResult,
  FEEDBACK_WITHDRAW_CAPABILITY,
  FEEDBACK_WITHDRAW_ROUTES,
} from "@openbot/contracts/team-protocol/feedback-withdraw-v1";
import { GEMINI_LIVE_VOICE_CAPABILITY } from "@openbot/contracts/team-protocol/gemini-live-voice-v1";
import { LIVE_VOICE_CAPABILITY } from "@openbot/contracts/team-protocol/live-voice-v1";
import { NEAR_WALLET_CAPABILITY } from "@openbot/contracts/team-protocol/near-wallet-v1";
import { ROUTINE_CHECK_SCRIPTS_CAPABILITY } from "@openbot/contracts/team-protocol/routine-check-scripts-v1";
import { ROUTINE_END_TIMES_CAPABILITY } from "@openbot/contracts/team-protocol/routine-end-times-v1";
import {
  ROUTINE_PAUSE_REASONS_CAPABILITY,
  ROUTINE_PAUSE_REASONS_ROUTES,
} from "@openbot/contracts/team-protocol/routine-pause-reasons-v1";
import { ROUTINE_RESULTS_CAPABILITY } from "@openbot/contracts/team-protocol/routine-results-v1";
import {
  decodeRoutineRunCommandResponse,
  ROUTINE_RUN_COMMAND_CAPABILITY,
  ROUTINE_RUN_COMMAND_ROUTES,
} from "@openbot/contracts/team-protocol/routine-run-command-v1";
import { ROUTINE_RUN_PLACE_ROUTES } from "@openbot/contracts/team-protocol/routine-run-place-v1";
import { ROUTINES_ONCE_CAPABILITY, ROUTINES_ONCE_ROUTES } from "@openbot/contracts/team-protocol/routines-once-v1";
import {
  decodeSideQuestionResponse,
  SIDE_QUESTION_ROUTES,
  SIDE_QUESTION_THREADS_CAPABILITY,
} from "@openbot/contracts/team-protocol/side-question-v1";
import { SIGN_IN_RELAY_RETURN_CAPABILITY } from "@openbot/contracts/team-protocol/sign-in-relay-return-v1";
import { SIGN_IN_RELAY_CAPABILITY } from "@openbot/contracts/team-protocol/sign-in-relay-v1";
import { SKILL_LEARNING_ROUTES } from "@openbot/contracts/team-protocol/skill-learning-v1";
import { VOICE_TRANSCRIPTION_CAPABILITY } from "@openbot/contracts/team-protocol/voice-transcription-v1";
import { WEBHOOK_AGENT_SECRET_CAPABILITY } from "@openbot/contracts/team-protocol/webhook-agent-secret-v1";
import { WEBHOOK_DOMAIN_CAPABILITY } from "@openbot/contracts/team-protocol/webhook-domain-v1";
import { runTeamEffect } from "@openbot/team-client";
import {
  deleteSharedTable,
  installAgentSkill,
  listAgentSkills,
  listMcpServers,
  listSharedTables,
  meetModelSettings,
  previewAgentTemplate,
  publishAgentTemplate,
  readAgentSessionSettings,
  resetAgentSessionSetting,
  setAgentSessionSetting,
  setAgentSkillEnabled,
  testMcpServer,
  uninstallAgentSkill,
  unpublishAgentTemplate,
} from "@openbot/team-client/team-admin-requests";
import {
  listInstalledSkills,
  retryAgentTurn,
  type TeamApiRequest,
  teamAgentRoutinesApi,
} from "@openbot/team-client/team-api-requests";
import { composerFilePreview } from "@openbot/ui/features/conversation/composer-file-preview";
import { currentText } from "@openbot/ui/text";
import { Effect } from "effect";
import { onCleanup } from "solid-js";
import type { SkillCatalogCalls } from "../../skills-port";
import type { AgentEmailSendCalls, ConversationRuntime } from "../conversation/conversation-runtime";
import { webEventRoutinesApi } from "../conversation/routine-webhooks-api";
import type { FilesPort } from "../files/files-port";
import {
  webAgentFoldersApi,
  webAgentInstructionsApi,
  webAgentMemoriesApi,
  webAgentMemoryLimit,
  webRoutineResultsCalls,
} from "./web-agent-settings";
import { createWebAttachmentMedia, type WebAttachmentMedia } from "./web-attachment-media";
import { createWebAttachmentFiles, openWebLink } from "./web-attachments";
import { webBrowserProfileCalls } from "./web-browser-profiles";
import { webDictationPort } from "./web-dictation";
import { useWebGeminiLive, useWebLiveVoice, webGeminiLivePort, webLiveVoicePort } from "./web-live-voice";
import { webMemorySourceApi } from "./web-memory-source";
import { openWebMessageLink, webMessageLinks } from "./web-message-link-relay";
import { webNearWalletApi } from "./web-near-wallet";
import type { WebWorkspaceRuntime } from "./web-runtime";
import {
  closeWebSpreadsheetPreview,
  openWebSpreadsheetPreview,
  readWebSpreadsheetMedia,
  readWebSpreadsheetPreviewCell,
  renderWebSpreadsheetViewport,
} from "./web-spreadsheet-preview";

type HostEvents = (listener: (event: AgentEvent | TeamRealtimeEvent) => void) => () => void;

const SHARED_ROUTINE_READS: ReadonlySet<string> = new Set([
  ROUTINE_RUN_PLACE_ROUTES.list,
  ROUTINE_PAUSE_REASONS_ROUTES.list,
  ROUTINES_ONCE_ROUTES.list,
]);

function sharedRoutineReads(request: () => TeamApiRequest, onHostEvent?: HostEvents): () => TeamApiRequest {
  const running = new WeakMap<TeamApiRequest, Map<string, Promise<unknown>>>();
  let generation = 0;
  onHostEvent?.((event) => {
    if (event.type === "routines-changed") generation += 1;
  });
  const shared: TeamApiRequest = (method, path, decode, body, upload) => {
    const target = request();
    if (method !== "POST" || upload !== undefined || !SHARED_ROUTINE_READS.has(path))
      return target(method, path, decode, body, upload);
    const reads = running.get(target) ?? new Map<string, Promise<unknown>>();
    running.set(target, reads);
    const key = `${generation} ${path} ${JSON.stringify(body ?? null)}`;
    let read = reads.get(key);
    if (!read) {
      read = target(method, path, (value) => value, body).finally(() => reads.delete(key));
      reads.set(key, read);
    }
    return read.then(decode);
  };
  return () => shared;
}

function webHostAdmin(
  request: () => TeamApiRequest,
  onHostEvent?: HostEvents,
  eventsEnabled?: () => boolean,
  sessionSettingsEnabled?: () => boolean,
  routineRecoveryEnabled?: () => boolean,
  webhookTestsEnabled?: () => boolean,
  webhookSenderSecretEnabled?: () => boolean,
  routineRunPlaceEnabled?: () => boolean,
  routinesOnceEnabled?: () => boolean,
  routinePauseReasonsEnabled?: () => boolean,
  webhookAgentSecretEnabled?: () => boolean,
  memorySourceEnabled?: () => boolean,
  webhookDomainEnabled?: () => boolean,
  emailSendEnabled?: () => boolean,
  signInReturnEnabled?: () => boolean,
  memorySourceSelfHostedEnabled?: () => boolean,
): NonNullable<ConversationRuntime["admin"]> {
  const eventRoutines = webEventRoutinesApi(
    (...args) => request()(...args),
    () => routineRecoveryEnabled?.() === true,
    () => webhookTestsEnabled?.() === true,
    () => webhookSenderSecretEnabled?.() === true,
    () => routineRunPlaceEnabled?.() === true,
    () => routinesOnceEnabled?.() === true,
    () => routinePauseReasonsEnabled?.() === true,
    () => webhookAgentSecretEnabled?.() === true,
    () => webhookDomainEnabled?.() === true,
  );
  const memorySource = webMemorySourceApi(
    request,
    onHostEvent,
    () => signInReturnEnabled?.() === true,
    () => memorySourceSelfHostedEnabled?.() === true,
  );
  const emailSend: AgentEmailSendCalls = {
    read: (agentId) => request()("POST", AGENT_EMAIL_SEND_ROUTES.settings, decodeAgentEmailSendSettings, { agentId }),
    update: ({ agentId, sendWithoutAsking }) =>
      request()("POST", AGENT_EMAIL_SEND_ROUTES.update, decodeAgentEmailSendSettings, { agentId, sendWithoutAsking }),
    subscribe: (listener) =>
      onHostEvent?.((event) => {
        if (emailEvent(event)) listener();
      }) ?? (() => {}),
  };
  return {
    get emailSend() {
      return emailSendEnabled?.() === true ? emailSend : undefined;
    },
    get memorySource() {
      return memorySourceEnabled?.() === true ? memorySource : undefined;
    },
    meetModelSettings: (input) =>
      runTeamEffect(meetModelSettings(request(), input).pipe(Effect.mapError((error) => error.cause))),
    get sessionSettings() {
      if (sessionSettingsEnabled?.() !== true) return undefined;
      return {
        read: (agentId: string) =>
          runTeamEffect(readAgentSessionSettings(request(), agentId).pipe(Effect.mapError((error) => error.cause))),
        set: (input: import("@openbot/contracts/ipc").SetAgentSessionSettingInput) =>
          runTeamEffect(setAgentSessionSetting(request(), input).pipe(Effect.mapError((error) => error.cause))),
        reset: (input: import("@openbot/contracts/ipc").ResetAgentSessionSettingInput) =>
          runTeamEffect(resetAgentSessionSetting(request(), input).pipe(Effect.mapError((error) => error.cause))),
        ...(onHostEvent
          ? {
              subscribe: (agentId: string, listener: () => void) =>
                onHostEvent((event) => {
                  if (event.type === "agent-session-settings-changed" && event.agentId === agentId) listener();
                }),
            }
          : {}),
      };
    },
    skills: {
      listInstalled: (agentId) =>
        runTeamEffect(listAgentSkills(request(), agentId).pipe(Effect.mapError((error) => error.cause))),
      install: (input) =>
        runTeamEffect(installAgentSkill(request(), input).pipe(Effect.mapError((error) => error.cause))),
      uninstall: (input) =>
        runTeamEffect(uninstallAgentSkill(request(), input).pipe(Effect.mapError((error) => error.cause))),
      setEnabled: (input) =>
        runTeamEffect(setAgentSkillEnabled(request(), input).pipe(Effect.mapError((error) => error.cause))),
      ...(onHostEvent
        ? {
            onChanged: (listener: (agentId: string) => void) =>
              onHostEvent((event) => {
                if (event.type === "skills-changed") listener(event.agentId);
              }),
          }
        : {}),
    },
    sharedTables: {
      listTables: () => runTeamEffect(listSharedTables(request()).pipe(Effect.mapError((error) => error.cause))),
      deleteTable: ({ name }) =>
        runTeamEffect(deleteSharedTable(request(), name).pipe(Effect.mapError((error) => error.cause))),
    },
    agentTemplates: {
      preview: (agentId) =>
        runTeamEffect(previewAgentTemplate(request(), agentId).pipe(Effect.mapError((error) => error.cause))),
      publish: (input) =>
        runTeamEffect(publishAgentTemplate(request(), input).pipe(Effect.mapError((error) => error.cause))),
      unpublish: (agentId) =>
        runTeamEffect(unpublishAgentTemplate(request(), agentId).pipe(Effect.mapError((error) => error.cause))),
    },
    get eventRoutines() {
      return eventsEnabled?.() === false ? undefined : eventRoutines;
    },
  };
}

export function createWebConversationRuntime(
  remote: WebWorkspaceRuntime,
  hostId: () => string,
  adminRequest?: () => TeamApiRequest,
  onHostEvent?: HostEvents,
  eventsEnabled?: () => boolean,
  sessionSettingsEnabled?: () => boolean,
  signInRelayEnabled?: () => boolean,
  routineRecoveryEnabled?: () => boolean,
  sideQuestionEnabled?: () => boolean,
  webhookTestsEnabled?: () => boolean,
  browserProfilesEnabled?: () => boolean,
  webhookSenderSecretEnabled?: () => boolean,
  browserProxiesEnabled?: () => boolean,
  routineRunPlaceEnabled?: () => boolean,
  skillLearningEnabled?: () => boolean,
  hasCapability?: (capability: string) => boolean,
  canAdminister?: (capability: string) => boolean,
  storageCalls?: () => FilesPort,
  skillCatalog?: () => SkillCatalogCalls,
  imageCopiesSupported?: () => boolean | undefined,
): ConversationRuntime & { attachmentMedia: WebAttachmentMedia } {
  const routineRequest = adminRequest ? sharedRoutineReads(adminRequest, onHostEvent) : undefined;
  const routinesOnceEnabled = () => hasCapability?.(ROUTINES_ONCE_CAPABILITY) === true;
  const routinePauseReasonsEnabled = () => hasCapability?.(ROUTINE_PAUSE_REASONS_CAPABILITY) === true;
  const routineCheckScriptsEnabled = () => canAdminister?.(ROUTINE_CHECK_SCRIPTS_CAPABILITY) === true;
  const routineEndTimesEnabled = () => hasCapability?.(ROUTINE_END_TIMES_CAPABILITY) === true;
  const webLiveVoice = useWebLiveVoice();
  const webGeminiLive = useWebGeminiLive();
  const listeners = new Set<(event: AttachmentImportEvent) => void>();
  const downloadListeners = new Set<(progress: AttachmentDownloadProgress) => void>();
  const attachmentMedia = createWebAttachmentMedia(remote, hostId, undefined, imageCopiesSupported);
  const files = createWebAttachmentFiles(remote, hostId, attachmentMedia);
  let importing: { cancelled: boolean; serverId: string } | undefined;
  let importBusy = false;
  async function runImport<T>(run: () => Promise<T>): Promise<T> {
    importBusy = true;
    try {
      return await run();
    } finally {
      importBusy = false;
    }
  }
  async function cancelImportFiles() {
    cancelGeneration += 1;
    if (!importing) return;
    importing.cancelled = true;
    try {
      await remote.cancelUpload();
    } catch {}
  }
  async function uploadFiles(
    files: readonly File[],
    serverId: string,
    stopped: () => boolean,
  ): Promise<AttachmentSummary[] | null> {
    const attachments: AttachmentSummary[] = [];
    const discard = async () => {
      if (hostId() === serverId)
        await Promise.allSettled(attachments.map((attachment) => remote.discard(attachment.id)));
    };
    try {
      for (const file of files) {
        if (stopped() || hostId() !== serverId) break;
        attachments.push(await remote.upload(file));
      }
    } catch (error) {
      await discard();
      throw error;
    }
    if (!stopped() && hostId() === serverId) return attachments;
    await discard();
    return null;
  }
  const failedImports = new Map<string, { serverId: string; files: readonly File[] }>();
  let cancelGeneration = 0;
  const announceImport = (requestId: string, serverId: string, files: readonly File[], retryable: boolean) =>
    emit({
      type: "started",
      serverId,
      requestId,
      files: retryable
        ? files.map((file) => ({ name: file.name, size: file.size, preview: composerFilePreview(file) }))
        : [],
    });
  async function importPick(files: readonly File[]) {
    const serverId = hostId();
    if (files.length > INPUT_LIMITS.attachments) {
      const requestId = crypto.randomUUID();
      announceImport(requestId, serverId, files, false);
      await runImportFiles(requestId, serverId, files, false);
      return;
    }
    const generation = cancelGeneration;
    const imports = files.map((file) => ({ requestId: crypto.randomUUID(), files: [file] }));
    for (const item of imports) announceImport(item.requestId, serverId, item.files, true);
    for (const item of imports) {
      if (generation !== cancelGeneration || hostId() !== serverId)
        emit({ type: "completed", serverId, requestId: item.requestId, attachments: [] });
      else await runImportFiles(item.requestId, serverId, item.files, true);
    }
  }
  async function runImportFiles(requestId: string, serverId: string, files: readonly File[], retryable: boolean) {
    failedImports.delete(requestId);
    if (importBusy) {
      if (retryable) failedImports.set(requestId, { serverId, files });
      emit({ type: "error", serverId, requestId, message: currentText().t("error.remote.attachmentBusy") });
      return;
    }
    await runImport(async () => {
      const job = { cancelled: false, serverId };
      importing = job;
      try {
        if (files.length > INPUT_LIMITS.attachments)
          throw new Error(currentText().t("webClient.error.attachmentLimit", { limit: INPUT_LIMITS.attachments }));
        const attachments = await uploadFiles(files, serverId, () => job.cancelled);
        emit({ type: "completed", serverId, requestId, attachments: attachments ?? [] });
      } catch (error) {
        if (job.cancelled) {
          emit({ type: "completed", serverId, requestId, attachments: [] });
          return;
        }
        if (retryable) failedImports.set(requestId, { serverId, files });
        emit({
          type: "error",
          serverId,
          requestId,
          message: error instanceof Error ? error.message : currentText().t("webClient.error.fileTransfer"),
        });
      } finally {
        importing = undefined;
      }
    });
  }
  const unavailable = async (): Promise<never> => {
    throw new Error(currentText().t("webClient.error.desktopOnly"));
  };
  const hostDictation = () =>
    adminRequest && hasCapability?.(VOICE_TRANSCRIPTION_CAPABILITY) === true
      ? webDictationPort(adminRequest)
      : undefined;
  const emit = (event: AttachmentImportEvent) => {
    for (const listener of listeners) listener(event);
  };
  onCleanup(() => {
    void cancelImportFiles();
    attachmentMedia.dispose();
  });
  const messageLinks = adminRequest
    ? webMessageLinks(adminRequest, () => signInRelayEnabled?.() === true)
    : {
        openMessageLink: async ({ url }: { url: string }) => {
          await openWebMessageLink(url);
          return null;
        },
      };
  const browserProfiles = adminRequest
    ? webBrowserProfileCalls(adminRequest, onHostEvent, () => browserProxiesEnabled?.() === true)
    : undefined;
  const listLevels = remote.listAgentNotificationLevels;
  const agentMemories = adminRequest
    ? webAgentMemoriesApi(adminRequest, onHostEvent, (capability) => hasCapability?.(capability) === true)
    : undefined;
  const agentFolders = adminRequest ? webAgentFoldersApi(adminRequest) : undefined;
  const agentInstructions = adminRequest ? webAgentInstructionsApi(adminRequest) : undefined;
  const routineResults = adminRequest ? webRoutineResultsCalls(adminRequest) : undefined;
  const agentMemoryLimit = adminRequest ? webAgentMemoryLimit(adminRequest) : undefined;
  const administers = (capability: string) => canAdminister?.(capability) === true;
  let nearWallet: NearWalletDesktopApi | undefined;
  return {
    agent: {
      ...messageLinks,
      importAttachmentData: async (data, serverId) => {
        if (importBusy) throw new Error(currentText().t("error.remote.attachmentBusy"));
        return runImport(async () => {
          if (serverId !== hostId()) throw new Error(currentText().t("webClient.error.hostChanged"));
          const files = data.map((file) => new File([new Uint8Array(file.bytes)], file.name, { type: file.mimeType }));
          const job = { cancelled: false, serverId };
          importing = job;
          try {
            const attachments = await uploadFiles(files, serverId, () => job.cancelled).catch((error: unknown) => {
              if (job.cancelled) return null;
              throw error;
            });
            if (job.cancelled) return [];
            if (!attachments) throw new Error(currentText().t("webClient.error.hostChanged"));
            return attachments;
          } finally {
            importing = undefined;
          }
        });
      },
      discardDraftAttachment: (id) => remote.discard(id),
      downloadAttachments: unavailable,
      editQueuedMessage: async (input, serverId) => {
        if (serverId !== hostId()) throw new Error(currentText().t("webClient.error.hostChanged"));
        return remote.editQueue(input);
      },
      listInstalledSkills: async (agentId) =>
        adminRequest
          ? Effect.runPromise(
              listInstalledSkills(adminRequest(), agentId).pipe(Effect.mapError((error) => error.cause)),
            )
          : [],
      listMcpServers: async (serverId) => {
        if (serverId !== hostId()) throw new Error(currentText().t("webClient.error.hostChanged"));
        return adminRequest
          ? runTeamEffect(listMcpServers(adminRequest()).pipe(Effect.mapError((error) => error.cause)))
          : [];
      },
      ...(adminRequest
        ? {
            testMcpServer: async (input, serverId) => {
              if (serverId !== hostId()) throw new Error(currentText().t("webClient.error.hostChanged"));
              return runTeamEffect(testMcpServer(adminRequest(), input).pipe(Effect.mapError((error) => error.cause)));
            },
          }
        : {}),
      listWorkspaceDirectory: ({ agentId, path }) => remote.workspaceDirectory(agentId, path),
      readSpreadsheetCell: (input) => remote.readSpreadsheetCell(input),
      editSpreadsheetCell: (input) => remote.editSpreadsheetCell(input),
      openSpreadsheetPreview: (bytes) => openWebSpreadsheetPreview(bytes),
      renderSpreadsheetViewport: (input) => renderWebSpreadsheetViewport(input),
      readSpreadsheetMedia: (input) => readWebSpreadsheetMedia(input),
      readSpreadsheetPreviewCell: (input) => readWebSpreadsheetPreviewCell(input),
      closeSpreadsheetPreview: (handleId) => closeWebSpreadsheetPreview(handleId),
      onAttachmentImport(listener) {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      retryAttachmentImport(requestId) {
        const failed = failedImports.get(requestId);
        if (!failed) return;
        announceImport(requestId, failed.serverId, failed.files, true);
        void runImportFiles(requestId, failed.serverId, failed.files, true);
      },
      discardAttachmentImport(requestId) {
        failedImports.delete(requestId);
      },
      openAttachment: ({ attachmentId, size }) => {
        const serverId = hostId();
        return files.download(
          attachmentId,
          size === undefined
            ? undefined
            : {
                size,
                onProgress: (received, total) => {
                  for (const listener of downloadListeners) listener({ serverId, attachmentId, received, total });
                },
              },
        );
      },
      onAttachmentDownload(listener) {
        downloadListeners.add(listener);
        return () => {
          downloadListeners.delete(listener);
        };
      },
      openSharedFile: ({ path }) => files.saveShared(path),
      openWorkspaceFile: ({ agentId, path }) => files.saveWorkspace(agentId, path),
      previewSharedFile: ({ path }) => files.previewShared(path),
      previewWorkspaceFile: ({ agentId, path, exactPath }) =>
        files.previewWorkspace(agentId, path, exactPath ? { exactPath } : {}),
      respondToBrowserSecret: remote.respondToBrowserSecret
        ? (input) => remote.respondToBrowserSecret?.(input) ?? Promise.resolve()
        : unavailable,
      setMessageReaction: (input) => remote.react(input),
    },
    browser: {
      capturePreview: remote.browserPreview ?? unavailable,
      closePictureInPicture: async () => {},
      closeWindow: async () => {},
      focusWindow: async () => {},
      navigate: (input) => remote.navigateBrowserTab(input),
      onPictureInPictureEvent: () => () => {},
      onWindowEvent: () => () => {},
      open: (input) => remote.openBrowserTab(input),
      openPictureInPicture: unavailable,
      openWindow: unavailable,
      publishWindowModel: async () => {},
      reload: (tabId) => remote.reloadBrowserTab(tabId),
      stop: (tabId) => remote.stopBrowserTab(tabId),
      answerPermission: async () => {
        throw new Error(currentText().t("error.backend.browserPermissionsUnsupported"));
      },
      answerHttpSignIn: (input) => remote.answerBrowserHttpSignIn(input),
      changeElementNotes: (change) => remote.changeBrowserElementNotes(change),
      takeElementNotes: (tabId) => remote.takeBrowserElementNotes(tabId),
      takeControl: (tabId) => remote.takeBrowserControl(tabId),
      releaseControl: (tabId) => remote.releaseBrowserControl(tabId),
      startTeach: (tabId) => remote.startBrowserTeach(tabId),
      stopTeach: (input) => remote.stopBrowserTeach(input),
      setVisible: async () => {},
    },
    voice: {
      getSettings: () => hostDictation()?.getSettings() ?? unavailable(),
      setSettings: unavailable,
      getServer: async () => (await hostDictation()?.getServer()) ?? null,
      onModelStatus: () => () => {},
      prepareModel: () => hostDictation()?.prepareModel() ?? unavailable(),
      downloadModel: unavailable,
      transcribe: (input) => hostDictation()?.transcribe(input) ?? unavailable(),
      startStream: unavailable,
      appendStream: unavailable,
      finishStream: unavailable,
      cancelStream: async () => {},
      onStreamTranscript: () => () => {},
    },
    openUrl: openWebLink,
    get dictation() {
      return hostDictation() !== undefined;
    },
    get liveVoice() {
      if (!adminRequest || !onHostEvent || hasCapability?.(LIVE_VOICE_CAPABILITY) !== true || !webLiveVoice())
        return undefined;
      return webLiveVoicePort(adminRequest, onHostEvent);
    },
    get geminiLive() {
      if (!adminRequest || !onHostEvent || hasCapability?.(GEMINI_LIVE_VOICE_CAPABILITY) !== true || !webGeminiLive())
        return undefined;
      return webGeminiLivePort(adminRequest, onHostEvent);
    },
    get skillCatalog() {
      return skillCatalog?.();
    },
    get askSideQuestion() {
      if (!adminRequest || sideQuestionEnabled?.() !== true) return undefined;
      return async (input: AskSideQuestionInput) => {
        if (input.taskId !== undefined && hasCapability?.(SIDE_QUESTION_THREADS_CAPABILITY) !== true)
          throw new Error(currentText().t("error.team.sideQuestionUnsupported"));
        return adminRequest()("POST", SIDE_QUESTION_ROUTES.ask, decodeSideQuestionResponse, {
          agentId: input.agentId,
          question: input.question,
          earlier: input.earlier.map(({ question, answer }) => ({ question, answer })),
          ...(input.taskId === undefined ? {} : { taskId: input.taskId }),
        });
      };
    },
    get sideQuestionThreads() {
      return hasCapability?.(SIDE_QUESTION_THREADS_CAPABILITY) === true;
    },
    get withdrawFeedback() {
      if (!adminRequest || hasCapability?.(FEEDBACK_WITHDRAW_CAPABILITY) !== true) return undefined;
      return async (input: { agentId: string; messageId: string }) =>
        adminRequest()("POST", FEEDBACK_WITHDRAW_ROUTES.withdraw, decodeFeedbackWithdrawResult, {
          agentId: input.agentId,
          messageId: input.messageId,
        });
    },
    get nearWallet() {
      if (!adminRequest || !onHostEvent || !administers(NEAR_WALLET_CAPABILITY)) return undefined;
      nearWallet ??= webNearWalletApi(adminRequest, onHostEvent);
      return nearWallet;
    },
    get retryTurn() {
      if (!adminRequest || hasCapability?.(AGENT_TURN_RETRY_CAPABILITY) !== true) return undefined;
      return (input: RetryTurnInput) =>
        runTeamEffect(retryAgentTurn(adminRequest(), input).pipe(Effect.mapError((error) => error.cause)));
    },
    get saveSkillSuggestion() {
      if (!adminRequest || skillLearningEnabled?.() !== true) return undefined;
      return async (input: SaveSkillSuggestionInput) =>
        adminRequest()("POST", SKILL_LEARNING_ROUTES.save, decodeSaveSkillSuggestionResult, {
          agentId: input.agentId,
          messageId: input.messageId,
        });
    },
    agentMemories,
    get agentFolders() {
      return administers(AGENT_FOLDERS_CAPABILITY) ? agentFolders : undefined;
    },
    get agentInstructions() {
      return administers(AGENT_INSTRUCTIONS_CAPABILITY) ? agentInstructions : undefined;
    },
    get routineResultCalls() {
      return administers(ROUTINE_RESULTS_CAPABILITY) ? routineResults : undefined;
    },
    get routineRunCommand() {
      if (!adminRequest || !administers(ROUTINE_RUN_COMMAND_CAPABILITY)) return undefined;
      return async (input: TestRoutineInput) =>
        adminRequest()("POST", ROUTINE_RUN_COMMAND_ROUTES.command, decodeRoutineRunCommandResponse, {
          agentId: input.agentId,
          routineId: input.routineId,
        });
    },
    get agentMemoryLimit() {
      return administers(AGENT_MEMORY_LIMIT_CAPABILITY) ? agentMemoryLimit : undefined;
    },
    get storageCalls() {
      return hasCapability?.(STORAGE_CAPABILITY) === true ? storageCalls?.() : undefined;
    },
    agentNotificationLevels: listLevels ? { list: () => listLevels(hostId()) } : undefined,
    get browserProfiles() {
      return browserProfilesEnabled?.() === true ? browserProfiles : undefined;
    },
    previewAttachment: files.preview,
    attachmentMedia,
    imageCopies: {
      mediaSource: attachmentMedia.withCopies,
      copyUrl: (image) => attachmentMedia.copyUrl(image.id),
      fullUrl: (image) => attachmentMedia.url(image.id),
      loadFull: (image) => attachmentMedia.load(image, "generated"),
    },
    visualPage: files.visualPage,
    async importFiles(files) {
      if (files.length > 0) await importPick(files);
    },
    cancelImportFiles,
    routines: routineRequest
      ? {
          ...teamAgentRoutinesApi(
            (...args) => routineRequest()(...args),
            () => routineRunPlaceEnabled?.() === true,
            routinesOnceEnabled,
            routinePauseReasonsEnabled,
            routineCheckScriptsEnabled,
            routineEndTimesEnabled,
          ),
          onEvent: (listener) =>
            onHostEvent?.((event) => {
              if (event.type === "routines-changed") listener(event);
            }) ?? (() => {}),
        }
      : undefined,
    admin: routineRequest
      ? webHostAdmin(
          routineRequest,
          onHostEvent,
          eventsEnabled,
          sessionSettingsEnabled,
          routineRecoveryEnabled,
          webhookTestsEnabled,
          webhookSenderSecretEnabled,
          routineRunPlaceEnabled,
          routinesOnceEnabled,
          routinePauseReasonsEnabled,
          () => eventsEnabled?.() === true && hasCapability?.(WEBHOOK_AGENT_SECRET_CAPABILITY) === true,
          () =>
            canAdminister?.(AGENT_MEMORY_SOURCE_CAPABILITY) === true &&
            hasCapability?.(SIGN_IN_RELAY_CAPABILITY) === true,
          () => eventsEnabled?.() === true && hasCapability?.(WEBHOOK_DOMAIN_CAPABILITY) === true,
          () => canAdminister?.(AGENT_EMAIL_SEND_CAPABILITY) === true,
          () => hasCapability?.(SIGN_IN_RELAY_RETURN_CAPABILITY) === true,
          () => canAdminister?.(AGENT_MEMORY_SOURCE_SELF_HOSTED_CAPABILITY) === true,
        )
      : undefined,
  };
}
