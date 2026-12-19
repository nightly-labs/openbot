import {
  assertStorageUsageScope,
  decodeChannelStorageUsage,
  decodeDashboardPageList,
  decodeDashboardSnapshot,
  decodeLibraryFoldersSnapshot,
  decodeMachineMetrics,
  decodeOptionalDashboardPageView,
  decodeStorageDisk,
  decodeStorageUsage,
  parseClearStorageInput,
  parseDashboardAction,
  parseDashboardPageAction,
  parseDashboardPageImport,
  parseDashboardPageRead,
  parseDeleteStoredFileInput,
  parseGetStorageUsageInput,
  parseLibraryFolderAction,
  parseOpenStorageLocationInput,
  parseOpenStoredFileInput,
  STORAGE_CAPABILITY,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import type { TeamCurrentCapability } from "@openbot/contracts/team-protocol/current";
import {
  DASHBOARD_PAGE_IMPORT_CAPABILITY,
  DASHBOARD_PAGES_CAPABILITY,
  DASHBOARD_PAGES_ROUTES,
} from "@openbot/contracts/team-protocol/dashboard-pages-v1";
import { DASHBOARD_CAPABILITY, DASHBOARD_ROUTES } from "@openbot/contracts/team-protocol/dashboard-v1";
import {
  LIBRARY_FOLDERS_CAPABILITY,
  LIBRARY_FOLDERS_ROUTES,
} from "@openbot/contracts/team-protocol/library-folders-v1";
import {
  MACHINE_RESOURCES_CAPABILITY,
  MACHINE_RESOURCES_ROUTES,
} from "@openbot/contracts/team-protocol/machine-resources-v1";
import {
  STORAGE_CHANNEL_CAPABILITY,
  STORAGE_CHANNEL_ROUTES,
} from "@openbot/contracts/team-protocol/storage-channel-v1";
import { STORAGE_DISK_CAPABILITY, STORAGE_DISK_ROUTES } from "@openbot/contracts/team-protocol/storage-disk-v1";
import {
  STORAGE_USER_FILES_CAPABILITY,
  STORAGE_USER_FILES_ROUTES,
} from "@openbot/contracts/team-protocol/storage-user-files-v1";
import { STORAGE_ROUTES } from "@openbot/contracts/team-protocol/storage-v1";
import { sourceText } from "@openbot/i18n/source";
import type { Effect } from "effect";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { StorageAgent, StorageUsageService } from "../../backend/storage-usage";
import type { DashboardPagesService } from "../dashboard-pages-service";
import type { DashboardService } from "../dashboard-service";
import type { LibraryFoldersService } from "../library-folders-service";
import type { MachineAlertMonitor } from "../machine-alerts";
import type { ProviderRuntimeManager } from "../provider-runtime-manager";
import type { ResponseDecoder } from "../remote-host-decoding";
import type { RemoteRequestInit } from "../remote-server-client";
import type { RemoteWorkflowError } from "../remote-service-effects";
import { agentRequest } from "./agent-inputs";
import { type OpenAttachmentDependencies, openAttachmentForServer } from "./attachment-handlers";
import { handler, type IpcGroupHandlers, payloadHandler } from "./define-ipc-group";
import { scopedHandler, scopedQueryHandler } from "./scoped-handler";

interface StorageRemoteServers extends Pick<OpenAttachmentDependencies["remoteServers"], "downloadAttachment"> {
  forgetCachedAttachments(serverId: string): void;
  supportsCapability(serverId: string, capability: TeamCurrentCapability): boolean;
  request<T>(
    serverId: string,
    path: string,
    decoder: ResponseDecoder<T>,
    init?: RemoteRequestInit,
  ): Effect.Effect<T, RemoteWorkflowError>;
}

export interface StorageIpcDependencies extends Omit<OpenAttachmentDependencies, "remoteServers"> {
  storage: Pick<StorageUsageService, "usage" | "deleteFile" | "clear" | "disk">;
  libraryFolders: Pick<LibraryFoldersService, "snapshot" | "change" | "removeFiles">;
  dashboard: Pick<DashboardService, "snapshot" | "change">;
  dashboardPages: Pick<DashboardPagesService, "list" | "read" | "importPage" | "change">;
  machine: Pick<MachineAlertMonitor, "metrics">;
  providerRuntimes: Pick<ProviderRuntimeManager, "removableRuntimes" | "removeRemovableRuntimes">;
  remoteServers: StorageRemoteServers;
  agents: () => StorageAgent[];
  openPath: (path: string) => Promise<string>;
}

function decodeRemoteDashboardPage(value: unknown) {
  if (!isDynamicRecord(value) || Object.keys(value).some((key) => key !== "page"))
    throw new Error("The remote server returned an invalid dashboard page.");
  return decodeOptionalDashboardPageView(value.page);
}

function decodeStorageChange(value: unknown): undefined {
  if (value !== undefined && value !== null && !(isDynamicRecord(value) && Object.keys(value).length === 0))
    throw new Error("The remote server returned data.");
  return undefined;
}

export function storageIpcHandlers({
  storage,
  libraryFolders,
  dashboard,
  dashboardPages,
  machine,
  providerRuntimes,
  mailbox,
  remoteServers,
  getMainWindow,
  translate,
  agents,
  openPath,
}: StorageIpcDependencies): Pick<IpcGroupHandlers, "storage"> {
  async function remoteChange(serverId: string, path: string, body: unknown): Promise<void> {
    if (!remoteServers.supportsCapability(serverId, STORAGE_CAPABILITY))
      throw new Error(sourceText("error.storage.unsupported"));
    try {
      await runCauseEffect(remoteServers.request(serverId, path, decodeStorageChange, { method: "POST", body }));
    } finally {
      remoteServers.forgetCachedAttachments(serverId);
    }
  }

  return {
    storage: {
      getUsage: scopedHandler(parseGetStorageUsageInput, {
        local: (parsed) => runCauseEffect(storage.usage(parsed)),
        remote: async (parsed, serverId) => {
          if (parsed.scope === "channel") {
            if (!remoteServers.supportsCapability(serverId, STORAGE_CHANNEL_CAPABILITY)) return null;
            const usage = await runCauseEffect(
              remoteServers.request(serverId, STORAGE_CHANNEL_ROUTES.files, decodeChannelStorageUsage, {
                method: "POST",
                body: { channelId: parsed.channelId, ...(parsed.force === undefined ? {} : { force: parsed.force }) },
              }),
            );
            return assertStorageUsageScope(usage, parsed);
          }
          if (!remoteServers.supportsCapability(serverId, STORAGE_CAPABILITY)) return null;
          const usage = await runCauseEffect(
            remoteServers.request(serverId, STORAGE_ROUTES.usage, decodeStorageUsage, {
              method: "POST",
              body: parsed,
            }),
          );
          return assertStorageUsageScope(usage, parsed);
        },
      }),
      getDisk: scopedQueryHandler({
        local: () => runCauseEffect(storage.disk()),
        remote: (serverId) => {
          if (remoteServers.supportsCapability(serverId, STORAGE_USER_FILES_CAPABILITY))
            return runCauseEffect(
              remoteServers.request(serverId, STORAGE_USER_FILES_ROUTES.disk, decodeStorageDisk, {
                method: "POST",
                body: {},
              }),
            );
          if (!remoteServers.supportsCapability(serverId, STORAGE_DISK_CAPABILITY)) return null;
          return runCauseEffect(
            remoteServers.request(serverId, STORAGE_DISK_ROUTES.disk, decodeStorageDisk, { method: "POST", body: {} }),
          );
        },
      }),
      getMachineMetrics: scopedQueryHandler({
        local: () => runCauseEffect(machine.metrics()),
        remote: (serverId) => {
          if (!remoteServers.supportsCapability(serverId, MACHINE_RESOURCES_CAPABILITY)) return null;
          return runCauseEffect(
            remoteServers.request(serverId, MACHINE_RESOURCES_ROUTES.metrics, decodeMachineMetrics, {
              method: "POST",
              body: {},
            }),
          );
        },
      }),
      deleteFile: scopedHandler(parseDeleteStoredFileInput, {
        local: async (parsed) => {
          await runCauseEffect(storage.deleteFile(parsed.fileId));
          await runCauseEffect(libraryFolders.removeFiles([parsed.fileId]));
        },
        remote: (parsed, serverId) => remoteChange(serverId, STORAGE_ROUTES.deleteFile, parsed),
      }),
      clear: scopedHandler(parseClearStorageInput, {
        local: (parsed) => runCauseEffect(storage.clear(parsed.category)),
        remote: (parsed, serverId) => remoteChange(serverId, STORAGE_ROUTES.clear, parsed),
      }),
      openFile: payloadHandler(agentRequest(parseOpenStoredFileInput), (scoped) => {
        const parsed = scoped.payload;
        return openAttachmentForServer({ mailbox, remoteServers, getMainWindow, translate }, scoped.serverId, {
          attachmentId: parsed.fileId,
          action: parsed.action,
          ...(parsed.size === undefined ? {} : { size: parsed.size }),
        });
      }),
      getLibraryFolders: scopedQueryHandler({
        local: () => libraryFolders.snapshot(),
        remote: (serverId) => {
          if (!remoteServers.supportsCapability(serverId, LIBRARY_FOLDERS_CAPABILITY)) return null;
          return runCauseEffect(
            remoteServers.request(serverId, LIBRARY_FOLDERS_ROUTES.read, decodeLibraryFoldersSnapshot, {
              method: "POST",
              body: {},
            }),
          );
        },
      }),
      changeLibraryFolders: scopedHandler(parseLibraryFolderAction, {
        local: (action) => runCauseEffect(libraryFolders.change(action)),
        remote: (action, serverId) => {
          if (!remoteServers.supportsCapability(serverId, LIBRARY_FOLDERS_CAPABILITY))
            throw new Error(sourceText("error.team.libraryFoldersUnsupported"));
          return runCauseEffect(
            remoteServers.request(serverId, LIBRARY_FOLDERS_ROUTES.actions, decodeLibraryFoldersSnapshot, {
              method: "POST",
              body: action,
            }),
          );
        },
      }),
      getDashboard: scopedQueryHandler({
        local: () => dashboard.snapshot(),
        remote: (serverId) => {
          if (!remoteServers.supportsCapability(serverId, DASHBOARD_CAPABILITY)) return null;
          return runCauseEffect(
            remoteServers.request(serverId, DASHBOARD_ROUTES.read, decodeDashboardSnapshot, {
              method: "POST",
              body: {},
            }),
          );
        },
      }),
      changeDashboard: scopedHandler(parseDashboardAction, {
        local: (action) => runCauseEffect(dashboard.change(action)),
        remote: (action, serverId) => {
          if (!remoteServers.supportsCapability(serverId, DASHBOARD_CAPABILITY))
            throw new Error(sourceText("error.team.dashboardUnsupported"));
          return runCauseEffect(
            remoteServers.request(serverId, DASHBOARD_ROUTES.actions, decodeDashboardSnapshot, {
              method: "POST",
              body: action,
            }),
          );
        },
      }),
      listDashboardPages: scopedQueryHandler({
        local: () => dashboardPages.list(),
        remote: (serverId) => {
          if (!remoteServers.supportsCapability(serverId, DASHBOARD_PAGES_CAPABILITY)) return null;
          return runCauseEffect(
            remoteServers.request(serverId, DASHBOARD_PAGES_ROUTES.list, decodeDashboardPageList, {
              method: "POST",
              body: {},
            }),
          );
        },
      }),
      importDashboardPage: scopedHandler(parseDashboardPageImport, {
        local: (input) =>
          runCauseEffect(dashboardPages.importPage(input, (id) => agents().some((agent) => agent.id === id))),
        remote: (input, serverId) => {
          if (!remoteServers.supportsCapability(serverId, DASHBOARD_PAGE_IMPORT_CAPABILITY))
            throw new Error(sourceText("error.team.dashboardPagesUnsupported"));
          return runCauseEffect(
            remoteServers.request(serverId, DASHBOARD_PAGES_ROUTES.import, parseDashboardPageRead, {
              method: "POST",
              body: input,
            }),
          );
        },
      }),
      getDashboardPage: scopedHandler(parseDashboardPageRead, {
        local: ({ pageId }) => dashboardPages.read(pageId),
        remote: (read, serverId) => {
          if (!remoteServers.supportsCapability(serverId, DASHBOARD_PAGES_CAPABILITY)) return null;
          return runCauseEffect(
            remoteServers.request(serverId, DASHBOARD_PAGES_ROUTES.read, decodeRemoteDashboardPage, {
              method: "POST",
              body: read,
            }),
          );
        },
      }),
      changeDashboardPages: scopedHandler(parseDashboardPageAction, {
        local: (action) => runCauseEffect(dashboardPages.change(action)),
        remote: (action, serverId) => {
          if (!remoteServers.supportsCapability(serverId, DASHBOARD_PAGES_CAPABILITY))
            throw new Error(sourceText("error.team.dashboardPagesUnsupported"));
          return runCauseEffect(
            remoteServers.request(serverId, DASHBOARD_PAGES_ROUTES.actions, decodeDashboardPageList, {
              method: "POST",
              body: action,
            }),
          );
        },
      }),
      openLocation: payloadHandler(parseOpenStorageLocationInput, async ({ agentId }) => {
        const agent = agents().find((candidate) => candidate.id === agentId);
        if (!agent) throw new Error(sourceText("error.storage.agentMissing"));
        const error = await openPath(agent.workspacePath);
        if (error) throw new Error(error);
      }),
      getRemovableRuntimes: handler(() => runCauseEffect(providerRuntimes.removableRuntimes())),
      removeRemovableRuntimes: handler(() => runCauseEffect(providerRuntimes.removeRemovableRuntimes())),
    },
  };
}
