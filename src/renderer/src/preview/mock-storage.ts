import {
  applyLibraryFolderAction,
  EMPTY_LIBRARY_FOLDERS,
  type GetStorageUsageInput,
  type StorageDesktopApi,
  type StorageUsage,
  type StoredFileRow,
} from "@openbot/contracts/ipc";
import {
  FILES_AGENT_USAGE,
  FILES_BREAKDOWN,
  FILES_CHIEF_BREAKDOWN,
  FILES_CONVERSATIONS,
  FILES_REMOVABLE_RUNTIMES,
  FILES_ROWS,
  FILES_WORKFLOW_ROWS,
} from "../../stories/files-fixtures";

const GB = 1024 ** 3;
const FREE_BYTES = 182 * GB;

function placeableAgent(file: StoredFileRow | undefined): string | null | undefined {
  return file?.agentId === null && file.workflow === undefined ? undefined : file?.agentId;
}

export function createMockStorage(
  onFoldersChanged: () => void = () => undefined,
): Omit<
  StorageDesktopApi,
  | "getDashboard"
  | "changeDashboard"
  | "refreshDashboardCard"
  | "listDashboardPages"
  | "getDashboardPage"
  | "changeDashboardPages"
> {
  let files = structuredClone([...FILES_ROWS, ...FILES_WORKFLOW_ROWS]);
  let breakdown = structuredClone(FILES_BREAKDOWN);
  let removableRuntimes = structuredClone(FILES_REMOVABLE_RUNTIMES);
  let libraryFolders = structuredClone(EMPTY_LIBRARY_FOLDERS);

  const usage = (input: GetStorageUsageInput): StorageUsage => {
    const inScope = (agentId: string | null, conversationId: string | null) =>
      input.scope === "host" ||
      (input.scope === "agent" && agentId === input.agentId) ||
      (input.scope === "conversation" && conversationId === input.conversationId);
    const scopedFiles = files.filter((file) => inScope(file.agentId, file.conversation?.id ?? null));
    const agentBreakdown = input.scope === "agent" && input.agentId === "chief" ? FILES_CHIEF_BREAKDOWN : [];
    return structuredClone({
      scope: input.scope,
      agentId: input.agentId ?? null,
      conversationId: input.conversationId ?? null,
      ...(input.channelId === undefined ? {} : { channelId: input.channelId }),
      scannedAt: new Date().toISOString(),
      freeBytes: FREE_BYTES,
      breakdown: input.scope === "host" ? breakdown : agentBreakdown,
      agents: FILES_AGENT_USAGE.filter((row) => input.scope === "host" || row.agentId === input.agentId),
      conversations: FILES_CONVERSATIONS.filter((row) => inScope(row.agentId, row.id)),
      files: scopedFiles,
      truncated: false,
    });
  };

  return {
    getUsage: async (input) => usage(input),
    getDisk: async () => ({ freeBytes: FREE_BYTES, totalBytes: 994 * GB }),
    getMachineMetrics: async () => ({
      diskUsedBytes: 812 * GB,
      diskFreeBytes: FREE_BYTES,
      diskTotalBytes: 994 * GB,
      memoryAvailableBytes: Math.round(4.8 * GB),
      memoryTotalBytes: 16 * GB,
      cpuPercent: 42,
      cpuMillicores: 10_000,
      checkedAt: new Date().toISOString(),
    }),
    deleteFile: async ({ fileId }) => {
      if (!files.some((file) => file.id === fileId)) throw new Error("The file does not exist or is already deleted.");
      files = files.filter((file) => file.id !== fileId);
      const { [fileId]: _folder, ...placement } = libraryFolders.placement;
      libraryFolders = { ...libraryFolders, placement };
    },
    clear: async ({ category }) => {
      breakdown = breakdown.map((row) => (row.category === category ? { ...row, bytes: 0 } : row));
    },
    openFile: async () => undefined,
    openLocation: async () => undefined,
    getLibraryFolders: async () => structuredClone(libraryFolders),
    changeLibraryFolders: async (action) => {
      libraryFolders = applyLibraryFolderAction(libraryFolders, action, {
        agentIds: { has: () => true },
        fileAgent: (fileId) => placeableAgent(files.find((file) => file.id === fileId)),
      });
      onFoldersChanged();
      return structuredClone(libraryFolders);
    },
    getRemovableRuntimes: async () => structuredClone(removableRuntimes),
    removeRemovableRuntimes: async () => {
      const { bytes } = removableRuntimes;
      breakdown = breakdown.map((row) => (row.category === "runtimes" ? { ...row, bytes: row.bytes - bytes } : row));
      removableRuntimes = { bytes: 0, providers: [] };
      return structuredClone(removableRuntimes);
    },
  };
}
