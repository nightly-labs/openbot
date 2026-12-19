import { ATTACHMENT_LIMITS } from "@openbot/contracts/input-limits";
import {
  type AgentAccessLevels,
  type AgentTaskInput,
  type ConversationSnapshot,
  type DraftAttachment,
  type EmailOverview,
  type EmailSettings,
  MESSAGING_LIMITS,
  type OpenBotDesktopApi,
  type ServerSummary,
  STORAGE_CAPABILITY,
  type StorageUsage,
  type StoredFileRow,
  WORKFLOW_ASSET_TYPES,
  WORKFLOW_PICTURE_TYPES,
  type WorkflowFileMediaKind,
  type WorkflowFolderAction,
  type WorkflowFoldersSnapshot,
  workflowAssetClipMedia,
  workflowAssetType,
} from "@openbot/contracts/ipc";
import { ATTACHMENT_PREVIEW_CAPABILITY } from "@openbot/contracts/team-protocol/attachment-preview-v1";
import { WORKFLOWS_SYNC_COLLECTION } from "@openbot/contracts/team-protocol/sync-collections";
import { WORKFLOW_BUILDER_CAPABILITY } from "@openbot/contracts/team-protocol/workflow-builder-v1";
import { WORKFLOW_FOLDERS_CAPABILITY } from "@openbot/contracts/team-protocol/workflow-folders-v1";
import {
  WORKFLOW_PRESENCE_CAPABILITY,
  WORKFLOW_SPOT_EVENT,
  type WorkflowSpotEvent,
  type WorkflowSpotInput,
} from "@openbot/contracts/team-protocol/workflow-presence-v1";
import { WORKFLOWS_AGENT_FILES_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-agent-files-v1";
import { WORKFLOWS_ANSWERS_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-answers-v1";
import { WORKFLOWS_CONCURRENCY_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-concurrency-v1";
import { WORKFLOWS_EMAIL_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-email-v1";
import { WORKFLOWS_MEDIA_ACCOUNT_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-media-account-v1";
import { WORKFLOWS_MEDIA_CLIPS_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-media-clips-v1";
import { WORKFLOWS_MEDIA_SIZE_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-media-size-v1";
import { WORKFLOWS_MEDIA_TRANSPARENT_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-media-transparent-v1";
import { WORKFLOWS_PAUSE_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-pause-v1";
import { WORKFLOWS_PORTABLE_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-portable-v1";
import { WORKFLOWS_STEP_SETTINGS_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-step-settings-v1";
import type {
  WorkflowChannel,
  WorkflowDiscordServer,
  WorkflowEmailMailbox,
  WorkflowPlace,
  WorkflowSlackWorkspace,
  WorkflowTelegramChat,
} from "@openbot/ui/features/workflows/workflow-model";
import { currentText } from "@openbot/ui/text";
import {
  type GitHubConnectorPort,
  githubConnectorPort,
  hostGitHubConnectorPort,
} from "../connectors/github-connector-port";
import { serverCanAdminister, serverRoleCanAdminister, serverSupportsCapability } from "../servers/server-capabilities";
import { isTaskEvent, type TaskEvent } from "../tasks/tasks-port";

type WorkflowsApi = OpenBotDesktopApi["workflows"];
type NoInputMethod = "list" | "githubCatalog" | "mediaProviders" | "mediaCredits" | "mediaCatalog" | "folders";
type BoundWorkflowsApi = {
  [Name in Exclude<keyof WorkflowsApi, NoInputMethod>]: (
    input: Parameters<WorkflowsApi[Name]>[0],
  ) => ReturnType<WorkflowsApi[Name]>;
} & { [Name in NoInputMethod]: () => ReturnType<WorkflowsApi[Name]> };

interface WorkflowBuilderPort {
  read(input: AgentTaskInput): Promise<ConversationSnapshot>;
  stop(input: AgentTaskInput): Promise<void>;
  onEvent(apply: (event: TaskEvent) => void, reload: () => void): () => void;
  importFiles(files: readonly File[]): Promise<DraftAttachment[]>;
  discardFile(attachmentId: string): Promise<void>;
}

export interface WorkflowHost {
  workflows: BoundWorkflowsApi;
  builderSupported(): boolean;
  builder: WorkflowBuilderPort;
  onChanged(changed: (workflowId: string | null, agentId?: string, fromSync?: boolean) => void): () => void;
  places(): Promise<WorkflowPlace[]>;
  channels(): Promise<WorkflowChannel[]>;
  discordServers(): Promise<WorkflowDiscordServer[]>;
  telegramChats(): Promise<WorkflowTelegramChat[]>;
  slackWorkspaces(): Promise<WorkflowSlackWorkspace[]>;
  emailMailboxes(): Promise<WorkflowEmailMailbox[]>;
  agentLevels(): Promise<AgentAccessLevels | null>;
  githubSupported(): boolean;
  githubManageSupported(): boolean;
  mediaSupported(): boolean;
  clipsSupported(): boolean;
  mediaAccountSupported(): boolean;
  mediaTransparentSupported(): boolean;
  mediaSizeSupported(): boolean;
  agentFilesSupported(): boolean;
  answersSupported(): boolean;
  stepSettingsSupported(): boolean;
  pauseSupported(): boolean;
  concurrencySupported(): boolean;
  portableSupported(): boolean;
  foldersSupported(): boolean;
  folders(): Promise<WorkflowFoldersSnapshot>;
  folderAction(action: WorkflowFolderAction): Promise<WorkflowFoldersSnapshot>;
  onFoldersChanged(changed: () => void): () => void;
  presenceSupported(): boolean;
  setSpot(input: WorkflowSpotInput): void;
  onSpot(changed: (event: WorkflowSpotEvent) => void): () => void;
  pictures(): Promise<readonly StoredFileRow[]>;
  uploadPicture(file: File): Promise<StoredFileRow>;
  downloadMedia?(attachmentId: string): Promise<void>;
  mediaUrl(attachmentId: string, kind: WorkflowFileMediaKind): string | null | undefined;
  mediaPreviewUrl(attachmentId: string): string | null | undefined;
  githubConnector: GitHubConnectorPort;
  hostName(): string | undefined;
  remote(): boolean;
  openUrl(url: string): Promise<void>;
}

export function libraryPictures(usage: StorageUsage | null, clips: boolean): readonly StoredFileRow[] {
  const types = clips ? WORKFLOW_ASSET_TYPES : WORKFLOW_PICTURE_TYPES;
  return (usage?.files ?? [])
    .filter((file) => file.status === "available" && types.has(file.mimeType))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export function checkPicture(file: File, maxBytes: number, clips: boolean): string {
  const { t } = currentText();
  const mimeType = workflowAssetType(file, clips);
  if (!mimeType) throw new Error(t(clips ? "error.workflow.assetType" : "error.workflow.pictureType"));
  if (file.size > maxBytes) throw new Error(t("error.attachment.fileTooLarge"));
  return mimeType;
}

export async function workflowEmailMailboxes(
  settings: () => Promise<EmailSettings>,
  overview: () => Promise<EmailOverview>,
): Promise<WorkflowEmailMailbox[]> {
  if (!(await settings()).enabled) return [];
  const { accounts, folders, rules, domainRules = [] } = await overview();
  return accounts.map((account) => {
    const watched = new Set(
      [...rules, ...domainRules].filter((rule) => rule.accountId === account.id).map((rule) => rule.folderPath),
    );
    return {
      accountId: account.id,
      address: account.address,
      folders: folders
        .filter(
          (folder) =>
            folder.accountId === account.id &&
            folder.selectable &&
            (folder.role === "inbox" || folder.path.toUpperCase() === "INBOX" || watched.has(folder.path)),
        )
        .map((folder) => ({ path: folder.path, name: folder.name })),
    };
  });
}

export function keptPicture(fileId: string, file: File, mimeType: string, previewUrl: string | null): StoredFileRow {
  const clip = workflowAssetClipMedia(mimeType);
  return {
    id: fileId,
    name: file.name,
    size: file.size,
    kind: clip ? "file" : "image",
    mimeType,
    previewKind: clip ? "none" : "image",
    previewUrl,
    source: "generated",
    agentId: null,
    conversation: null,
    messageId: null,
    createdAt: new Date().toISOString(),
    status: "available",
    deletable: true,
  };
}

export function desktopMediaCredits(serverId: string) {
  return window.openbot.workflows.mediaCredits(serverId);
}

export function desktopWorkflowList(serverId: string) {
  return window.openbot.workflows.list(serverId);
}

export function onDesktopWorkflowsChanged(
  changed: (serverId: string, workflowId: string, agentId: string | undefined) => void,
): () => void {
  return window.openbot.agent.onScopedEvent((scoped) => {
    if (scoped.event.type === "workflows-changed")
      changed(scoped.serverId, scoped.event.workflowId, scoped.event.agentId);
  });
}

export function desktopWorkflowHost(serverId: string, server: () => ServerSummary | undefined): WorkflowHost {
  const api = () => window.openbot.workflows;
  const local = () => server()?.kind !== "remote";
  const placesSupported = () => local() || serverCanAdminister(server(), "routine-results-v1");
  const chatsSupported = () => local() || (placesSupported() && serverCanAdminister(server(), "workflows-chats-v1"));
  const channelsSupported = () => local() || serverCanAdminister(server(), "workflows-channels-v1");
  let optionsCall: ReturnType<OpenBotDesktopApi["routineResults"]["options"]> | undefined;
  const options = () => {
    optionsCall ??= window.openbot.routineResults.options(serverId).finally(() => {
      optionsCall = undefined;
    });
    return optionsCall;
  };
  const githubSupported = () => serverSupportsCapability(server(), "workflows-github-v1");
  const mediaSupported = () => local() || serverSupportsCapability(server(), "workflows-media-v1");
  const mediaAccountSupported = () =>
    mediaSupported() && (local() || serverSupportsCapability(server(), WORKFLOWS_MEDIA_ACCOUNT_CAPABILITY));
  const mediaTransparentSupported = () =>
    mediaSupported() && (local() || serverSupportsCapability(server(), WORKFLOWS_MEDIA_TRANSPARENT_CAPABILITY));
  const mediaSizeSupported = () =>
    mediaSupported() && (local() || serverSupportsCapability(server(), WORKFLOWS_MEDIA_SIZE_CAPABILITY));
  const agentFilesSupported = () => local() || serverSupportsCapability(server(), WORKFLOWS_AGENT_FILES_CAPABILITY);
  const foldersSupported = () => local() || serverSupportsCapability(server(), WORKFLOW_FOLDERS_CAPABILITY);
  const presenceSupported = () => local() || serverSupportsCapability(server(), WORKFLOW_PRESENCE_CAPABILITY);
  const hostGitHub = hostGitHubConnectorPort(() => (githubSupported() ? serverId : undefined));
  const mediaUrl = (attachmentId: string) =>
    local()
      ? `openbot-attachment://file/${encodeURIComponent(attachmentId)}`
      : `openbot-remote-attachment://${encodeURIComponent(serverId)}/${encodeURIComponent(attachmentId)}`;
  const clipsSupported = () =>
    mediaSupported() && (local() || serverSupportsCapability(server(), WORKFLOWS_MEDIA_CLIPS_CAPABILITY));
  const mediaPreviewUrl = (attachmentId: string) =>
    local() || serverSupportsCapability(server(), ATTACHMENT_PREVIEW_CAPABILITY)
      ? `${mediaUrl(attachmentId)}?preview=1`
      : mediaUrl(attachmentId);
  return {
    workflows: {
      list: () => api().list(serverId),
      get: (workflowId) => api().get(workflowId, serverId),
      create: (input) => api().create(input, serverId),
      rename: (input) => api().rename(input, serverId),
      setPaused: (input) => api().setPaused(input, serverId),
      setConcurrency: (input) => api().setConcurrency(input, serverId),
      exportFile: (workflowId) => api().exportFile(workflowId, serverId),
      delete: (workflowId) => api().delete(workflowId, serverId),
      saveGraph: (input) => api().saveGraph(input, serverId),
      versions: (workflowId) => api().versions(workflowId, serverId),
      versionGraph: (input) => api().versionGraph(input, serverId),
      restoreVersion: (input) => api().restoreVersion(input, serverId),
      startRun: (input) => api().startRun(input, serverId),
      runStep: (input) => api().runStep(input, serverId),
      stopStep: (stepId) => api().stopStep(stepId, serverId),
      stopRun: (runId) => api().stopRun(runId, serverId),
      stopAllRuns: (workflowId) => api().stopAllRuns(workflowId, serverId),
      retryStep: (input) => api().retryStep(input, serverId),
      decide: (input) => api().decide(input, serverId),
      runs: (input) => api().runs(input, serverId),
      run: (runId) => api().run(runId, serverId),
      queue: (input) => api().queue(input, serverId),
      runQueued: (input) => api().runQueued(input, serverId),
      removeQueued: (input) => api().removeQueued(input, serverId),
      clearQueue: (workflowId) => api().clearQueue(workflowId, serverId),
      stepSettings: (stepId) => api().stepSettings(stepId, serverId),
      rotateWebhookSecret: (input) => api().rotateWebhookSecret(input, serverId),
      githubCatalog: () => api().githubCatalog(serverId),
      githubOptions: (input) => api().githubOptions(input, serverId),
      githubHistory: (workflowId) => api().githubHistory(workflowId, serverId),
      githubRunLastEvent: (input) => api().githubRunLastEvent(input, serverId),
      keepPicture: (draftId) => api().keepPicture(draftId, serverId),
      mediaProviders: () => api().mediaProviders(serverId),
      mediaCredits: () => api().mediaCredits(serverId),
      mediaCatalog: () => api().mediaCatalog(serverId),
      mediaPrice: (input) => api().mediaPrice(input, serverId),
      folders: () => api().folders(serverId),
      folderAction: (action) => api().folderAction(action, serverId),
      setSpot: (input) => api().setSpot(input, serverId),
      builderOpen: (input) => api().builderOpen(input, serverId),
      builderSend: (input) => api().builderSend(input, serverId),
      builderRuntime: (input) => api().builderRuntime(input, serverId),
    },
    builderSupported: () => local() || serverSupportsCapability(server(), WORKFLOW_BUILDER_CAPABILITY),
    builder: {
      read: (input) => window.openbot.agent.readTask(input, serverId),
      stop: (input) => window.openbot.agent.stopTask(input, serverId),
      onEvent(apply, reload) {
        const unsubscribe = window.openbot.agent.onScopedEvent((scoped) => {
          if (scoped.serverId === serverId && isTaskEvent(scoped.event)) apply(scoped.event);
        });
        let online = true;
        const reconnect = window.openbot.servers.onEvent((servers) => {
          const now = servers.some((entry) => entry.id === serverId && entry.state === "online");
          if (now && !online) reload();
          online = now;
        });
        return () => {
          unsubscribe();
          reconnect();
        };
      },
      async importFiles(files) {
        const data = await Promise.all(
          files.map(async (file) => ({
            name: file.name,
            mimeType: file.type || "application/octet-stream",
            bytes: new Uint8Array(await file.arrayBuffer()),
          })),
        );
        return window.openbot.agent.importAttachmentData(data, serverId);
      },
      discardFile: (attachmentId) => window.openbot.agent.discardDraftAttachment(attachmentId, serverId),
    },
    onChanged(changed) {
      const unsubscribe = window.openbot.agent.onScopedEvent((scoped) => {
        if (scoped.serverId !== serverId) return;
        if (scoped.event.type === "workflows-changed") changed(scoped.event.workflowId, scoped.event.agentId);
        else if (scoped.event.type === "agent-access-changed") changed(null);
      });
      const synced = window.openbot.agent.onSyncChanged((change) => {
        if (change.serverId === serverId && change.name === WORKFLOWS_SYNC_COLLECTION.name) changed(null);
      });
      let online = true;
      const reconnect = window.openbot.servers.onEvent((servers) => {
        const now = servers.some((server) => server.id === serverId && server.state === "online");
        if (now && !online) changed(null);
        online = now;
      });
      return () => {
        unsubscribe();
        synced();
        reconnect();
      };
    },
    foldersSupported,
    folders: () => api().folders(serverId),
    folderAction: (action) => api().folderAction(action, serverId),
    onFoldersChanged: (changed) =>
      window.openbot.agent.onScopedEvent((scoped) => {
        if (scoped.serverId === serverId && scoped.event.type === "workflow-folders-changed") changed();
      }),
    presenceSupported,
    setSpot(input) {
      if (presenceSupported())
        void api()
          .setSpot(input, serverId)
          .catch(() => undefined);
    },
    onSpot: (changed) =>
      window.openbot.agent.onScopedEvent((scoped) => {
        if (scoped.serverId === serverId && scoped.event.type === WORKFLOW_SPOT_EVENT) changed(scoped.event);
      }),
    async places() {
      if (!placesSupported()) return [];
      const connections = await options();
      return connections.flatMap((connection) =>
        connection.places.map((place) => ({
          connectionId: connection.connectionId,
          placeId: place.id,
          label: `${connection.connectionName} · ${place.name}`,
          platform: connection.platform,
          connection: connection.connectionName,
          name: place.name,
        })),
      );
    },
    async channels() {
      if (!channelsSupported()) return [];
      const channels = await window.openbot.agent.listChannels(serverId);
      return channels.filter((channel) => !channel.archived).map((channel) => ({ id: channel.id, name: channel.name }));
    },
    async discordServers() {
      if (!local()) return [];
      const [connections, overview] = await Promise.all([options(), window.openbot.messaging.getDiscordOverview()]);
      const discord = connections.filter((option) => option.platform === "discord");
      return Promise.all(
        discord.map(async (option) => {
          const guilds = overview.connections.filter(
            (connection) => connection.workspaceName.slice(0, MESSAGING_LIMITS.name) === option.connectionName,
          );
          const guild = guilds.length === 1 ? guilds[0] : undefined;
          const roles = guild
            ? await window.openbot.messaging.listDiscordRoles({ workspaceId: guild.workspaceId }).then(
                (list) => list.roles,
                () => [],
              )
            : [];
          return {
            connectionId: option.connectionId,
            name: option.connectionName,
            channels: option.places.map((place) => ({ id: place.id, name: place.name.replace(/^#/u, "") })),
            roles,
          };
        }),
      );
    },
    async telegramChats() {
      if (!chatsSupported()) return [];
      return (await options())
        .filter((option) => option.platform === "telegram")
        .map((option) => ({ connectionId: option.connectionId, name: option.connectionName }));
    },
    async slackWorkspaces() {
      if (!chatsSupported()) return [];
      return (await options())
        .filter((option) => option.platform === "slack")
        .map((option) => ({
          connectionId: option.connectionId,
          name: option.connectionName,
          channels: option.places.map((place) => ({ id: place.id, name: place.name.replace(/^#/u, "") })),
        }));
    },
    async emailMailboxes() {
      if (!serverCanAdminister(server(), WORKFLOWS_EMAIL_CAPABILITY)) return [];
      return workflowEmailMailboxes(
        () => window.openbot.email.settings(serverId),
        () => window.openbot.email.overview(serverId),
      ).catch(() => []);
    },
    async agentLevels() {
      if (local() || serverRoleCanAdminister(server())) return null;
      return (await window.openbot.hostAdmin.getAgentAccess(serverId)).mine;
    },
    async pictures() {
      if (!mediaSupported() || !(local() || serverSupportsCapability(server(), STORAGE_CAPABILITY))) return [];
      return libraryPictures(
        await window.openbot.storage.getUsage({ scope: "host", filesOnly: true }, serverId),
        clipsSupported(),
      );
    },
    async uploadPicture(file) {
      const mimeType = checkPicture(file, ATTACHMENT_LIMITS.fileBytes, clipsSupported());
      const bytes = new Uint8Array(await file.arrayBuffer());
      const [draft] = await window.openbot.agent.importAttachmentData([{ name: file.name, mimeType, bytes }], serverId);
      if (!draft) throw new Error(currentText().t("error.workflow.pictureMissing"));
      const fileId = await api()
        .keepPicture(draft.id, serverId)
        .catch(async (error: unknown) => {
          await window.openbot.agent.discardDraftAttachment(draft.id, serverId).catch(() => undefined);
          throw error;
        });
      return keptPicture(fileId, file, mimeType, mediaUrl(fileId));
    },
    downloadMedia: (attachmentId) =>
      window.openbot.agent.openAttachment({ attachmentId, action: "download" }, serverId),
    githubSupported,
    githubManageSupported: () => githubSupported() && serverCanAdminister(server()),
    mediaSupported,
    clipsSupported,
    mediaAccountSupported,
    mediaTransparentSupported,
    mediaSizeSupported,
    agentFilesSupported,
    answersSupported: () => local() || serverSupportsCapability(server(), WORKFLOWS_ANSWERS_CAPABILITY),
    stepSettingsSupported: () => local() || serverSupportsCapability(server(), WORKFLOWS_STEP_SETTINGS_CAPABILITY),
    pauseSupported: () => local() || serverSupportsCapability(server(), WORKFLOWS_PAUSE_CAPABILITY),
    concurrencySupported: () => local() || serverSupportsCapability(server(), WORKFLOWS_CONCURRENCY_CAPABILITY),
    portableSupported: () => local() || serverSupportsCapability(server(), WORKFLOWS_PORTABLE_CAPABILITY),
    mediaUrl,
    mediaPreviewUrl,
    get githubConnector() {
      return local() ? githubConnectorPort() : hostGitHub;
    },
    hostName: () => (local() ? undefined : server()?.name),
    remote: () => !local(),
    openUrl: (url) => window.openbot.openUrl(url),
  };
}
