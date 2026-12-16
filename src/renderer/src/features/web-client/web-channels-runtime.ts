import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { AgentEvent, AttachmentSummary, TeamRealtimeEvent } from "@openbot/contracts/ipc";
import { currentText } from "@openbot/ui/text";
import { onCleanup } from "solid-js";
import type { ChannelsPort } from "../channels/channels-port";
import { webEventRoutinesApi } from "../conversation/routine-webhooks-api";
import { webChannelFoldersApi } from "./web-agent-settings";
import { createWebAttachmentMedia } from "./web-attachment-media";
import { createWebAttachmentFiles, openWebLink } from "./web-attachments";
import type { WebWorkspaceRuntime } from "./web-runtime";

const unavailable = async (): Promise<never> => {
  throw new Error(currentText().t("webClient.error.desktopOnly"));
};

export function chooseFiles(options: { multiple?: boolean; accept?: string } = {}): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = options.multiple ?? true;
    if (options.accept) input.accept = options.accept;
    input.addEventListener("change", () => resolve(Array.from(input.files ?? [])), { once: true });
    input.addEventListener("cancel", () => resolve([]), { once: true });
    input.click();
  });
}

export function createWebChannelsPort(
  remote: WebWorkspaceRuntime,
  onHostEvent: (listener: (event: AgentEvent | TeamRealtimeEvent) => void) => () => void,
  hostId: () => string,
  eventsEnabled: () => boolean,
  routineRecoveryEnabled: () => boolean,
  webhookTestsEnabled: () => boolean,
  webhookSenderSecretEnabled: () => boolean,
  routinesOnceEnabled: () => boolean,
  webhookDomainEnabled: () => boolean,
  webhookSenderFormatsEnabled: () => boolean,
): ChannelsPort {
  const attachmentMedia = createWebAttachmentMedia(remote, hostId);
  onCleanup(() => attachmentMedia.dispose());
  const files = createWebAttachmentFiles(remote, hostId, attachmentMedia);
  const channels = remote.channels;
  const admin = remote.admin;
  const eventRoutines = admin
    ? webEventRoutinesApi(
        admin.request,
        routineRecoveryEnabled,
        webhookTestsEnabled,
        webhookSenderSecretEnabled,
        undefined,
        routinesOnceEnabled,
        undefined,
        undefined,
        webhookDomainEnabled,
        webhookSenderFormatsEnabled,
      )
    : undefined;
  async function importAttachments(chosen: File[]): Promise<AttachmentSummary[]> {
    if (chosen.length > INPUT_LIMITS.attachments)
      throw new Error(currentText().t("webClient.error.attachmentLimit", { limit: INPUT_LIMITS.attachments }));
    const serverId = hostId();
    const uploaded: AttachmentSummary[] = [];
    try {
      for (const file of chosen) uploaded.push(await remote.upload(file));
    } catch (error) {
      if (hostId() === serverId) await Promise.allSettled(uploaded.map((attachment) => remote.discard(attachment.id)));
      throw error;
    }
    return uploaded;
  }
  return {
    agent: {
      listChannels: channels?.listChannels ?? unavailable,
      readChannel: channels?.readChannel ?? unavailable,
      channelCommand: channels?.channelCommand ?? unavailable,
      setChannelImage: channels?.setChannelImage ?? unavailable,
      listChannelMemories: channels?.listChannelMemories ?? unavailable,
      createChannelMemory: channels?.createChannelMemory ?? unavailable,
      updateChannelMemory: channels?.updateChannelMemory ?? unavailable,
      deleteChannelMemory: channels?.deleteChannelMemory ?? unavailable,
      clearChannelMemories: channels?.clearChannelMemories ?? unavailable,
      listChannelRoutines: channels?.listChannelRoutines ?? unavailable,
      listChannelRoutineRuns: channels?.listChannelRoutineRuns ?? unavailable,
      createChannelRoutine: channels?.createChannelRoutine ?? unavailable,
      updateChannelRoutine: channels?.updateChannelRoutine ?? unavailable,
      deleteChannelRoutine: channels?.deleteChannelRoutine ?? unavailable,
      testChannelRoutine: channels?.testChannelRoutine ?? unavailable,
      onEvent: (listener) =>
        onHostEvent((event) => {
          if (event.type === "channel-memories-changed" || event.type === "channel-routines-changed") listener(event);
        }),
      chooseAttachments: async () => importAttachments(await chooseFiles()),
      openAttachment: ({ attachmentId }) => files.download(attachmentId),
      respondToApproval: (input) => remote.approve(input),
      readMediaApproval: (input) => remote.readMediaApproval?.(input) ?? Promise.resolve({ media: null, hold: null }),
      respondToMediaApproval: (input) => remote.respondToMediaApproval?.(input) ?? unavailable(),
      respondToCreditsHold: (input) => remote.respondToCreditsHold?.(input) ?? unavailable(),
      setCreditsAskMuted: (input) => remote.setCreditsAskMuted?.(input) ?? unavailable(),
      respondToPrompt: (input) => remote.answer(input),
      respondToBrowserTakeover: (input) => remote.respondToTakeover(input),
      respondToBrowserSecret: (input) => remote.respondToBrowserSecret?.(input) ?? unavailable(),
      deleteChannelMessage: (input) => remote.deleteMessage?.({ kind: "channel", ...input }) ?? unavailable(),
      clearChannelContext: (channelId) => remote.clearChannelContext?.(channelId) ?? unavailable(),
      compactChannelContext: (channelId) => remote.compactChannelContext?.(channelId) ?? unavailable(),
      channelCompactAvailability: (channelId) =>
        remote.channelCompactAvailability?.(channelId) ?? Promise.resolve({ available: true }),
      deleteChannelHistory: (channelId) => remote.deleteHistory?.({ kind: "channel", channelId }) ?? unavailable(),
      ...(admin ? webChannelFoldersApi(() => admin.request) : {}),
    },
    get eventRoutines() {
      return eventsEnabled() ? eventRoutines : undefined;
    },
    browser: { capturePreview: remote.browserPreview ?? unavailable },
    openUrl: openWebLink,
    fileActions: "browser",
    previewAttachment: files.preview,
    attachmentMedia,
    visualPage: files.visualPage,
    importAttachments,
  };
}
