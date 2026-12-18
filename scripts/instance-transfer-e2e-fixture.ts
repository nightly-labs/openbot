import { dirname, join } from "node:path";
import { GOOGLE_APPS_DEFAULT_LIMIT, NO_GOOGLE_APP_CALLS } from "@openbot/contracts/google-apps-usage";
import {
  type ContextCompactionSize,
  DEFAULT_AGENT_DEFAULTS,
  DEFAULT_MACHINE_ALERT_SETTINGS,
  DEFAULT_MEDIA_APPROVAL_CREDITS_SETTING,
  type HostTurnLimitsInput,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { type InstanceTransferOptions, InstanceTransferService } from "../src/main/instance-transfer-service";
import { LocalSkillFailure } from "../src/main/local-skill-library";
import { SkillMarketplaceFailure } from "../src/main/skill-marketplace-service";

function unexpected(operation: string): Error {
  return new Error(`Unexpected boundary call: ${operation}`);
}

type AgentSummary = ReturnType<InstanceTransferOptions["agents"]["listAgents"]>[number];

export function emptyInstanceTransferService(
  uploadDirectory: string,
  exported: readonly AgentSummary[] = [],
  ownerMemberId?: () => string | null,
  settingsOverrides: Partial<InstanceTransferOptions["settings"]> = {},
): InstanceTransferService {
  const forExported =
    <T>(operation: string, value: T) =>
    (agentId: string): T => {
      if (exported.some((agent) => agent.id === agentId)) return value;
      throw unexpected(operation);
    };
  const agents: InstanceTransferOptions["agents"] = {
    listAgents: () => [...exported],
    agentLimit: () => 100,
    listRoutines: forExported("listRoutines", []),
    listRoutineRuns: (_input) => [],
    importRoutineRuns: (_agentId, _routineId, _runs) => {
      throw unexpected("importRoutineRuns");
    },
    listChannelRoutineRuns: (_input) => [],
    importChannelRoutineRuns: (_channelId, _routineId, _runs) => {
      throw unexpected("importChannelRoutineRuns");
    },
    listMemories: forExported("listMemories", []),
    listArchivedMemories: forExported("listArchivedMemories", []),
    importArchivedMemories: () => {
      throw unexpected("importArchivedMemories");
    },
    getMemorySelection: forExported("getMemorySelection", { selections: [] }),
    setMemoryInclusion: (_input) => {
      throw unexpected("setMemoryInclusion");
    },
    resolveAvatar: forExported("resolveAvatar", null),
    listModels: () => {
      throw unexpected("listModels");
    },
    createAgentProfile: (_input) => Effect.fail(unexpected("createAgentProfile")),
    updateAgent: (_input) => Effect.fail(unexpected("updateAgent")),
    setMarketplaceSource: (_agentId, _source) => {
      throw unexpected("setMarketplaceSource");
    },
    createRoutine: (_input, _options) => {
      throw unexpected("createRoutine");
    },
    createMemory: (_input) => {
      throw unexpected("createMemory");
    },
    memoryLimit: () => {
      throw unexpected("memoryLimit");
    },
    initializeMemorySelection: (_agentId) => {
      throw unexpected("initializeMemorySelection");
    },
    setAvatar: (_agentId, _image) => Effect.fail(unexpected("setAvatar")),
    deleteAgent: (_agentId) => Effect.fail(unexpected("deleteAgent")),
    setAgentHidden: (_input) => Effect.fail(unexpected("setAgentHidden")),
    readTransferHistory: (_agentId) => {
      throw unexpected("readTransferHistory");
    },
    resolveTransferFile: (_attachmentId) => Effect.die(unexpected("resolveTransferFile")),
    importTransferHistory: (_input, _readerId) => Effect.die(unexpected("importTransferHistory")),
    channels: {
      store: {
        ids: () => [],
        get: (_channelId) => {
          throw unexpected("channels.get");
        },
        messages: (_channelId) => {
          throw unexpected("channels.messages");
        },
        update: (_channel, _changes) => {
          throw unexpected("channels.update");
        },
        context: (_channelId, _agentId) => {
          throw unexpected("channels.context");
        },
      },
      mailbox: {
        stageGeneratedCopy: (_input) => Effect.die(unexpected("mailbox.stageGeneratedCopy")),
        persistGeneratedAttachmentsWith: (_ids, _eventType, _write) => {
          throw unexpected("mailbox.persistGeneratedAttachmentsWith");
        },
        discardStagedGeneratedAttachments: (_ids) =>
          Effect.die(unexpected("mailbox.discardStagedGeneratedAttachments")),
      },
      images: {
        resolve: (_channel) => {
          throw unexpected("channels.images.resolve");
        },
      },
      command: (_command, _actor) => Effect.fail(unexpected("channels.command")),
      setImage: (_channelId, _image) => Effect.fail(unexpected("channels.setImage")),
    },
    listChannelMemories: (_channelId) => {
      throw unexpected("listChannelMemories");
    },
    listChannelRoutines: (_channelId) => {
      throw unexpected("listChannelRoutines");
    },
    createChannelMemory: (_input) => {
      throw unexpected("createChannelMemory");
    },
    createChannelRoutine: (_input) => {
      throw unexpected("createChannelRoutine");
    },
    deleteChannel: (_channelId) => Effect.fail(unexpected("deleteChannel")),
  };
  const library: ReturnType<InstanceTransferOptions["skills"]["library"]> = {
    list: () => Effect.fail(new LocalSkillFailure({ cause: unexpected("library.list") })),
    create: (_agentId, _folder) => Effect.fail(new LocalSkillFailure({ cause: unexpected("library.create") })),
    revise: (_agentId, _id, _revision, _folder) =>
      Effect.fail(new LocalSkillFailure({ cause: unexpected("library.revise") })),
    withdraw: (_id, _revision) => Effect.fail(new LocalSkillFailure({ cause: unexpected("library.withdraw") })),
  };
  const skills: InstanceTransferOptions["skills"] = {
    library: () => library,
    installLocal: (_input) => Effect.fail(new SkillMarketplaceFailure({ cause: unexpected("installLocal") })),
  };
  const settings: InstanceTransferOptions["settings"] = {
    mcpServers: () => {
      throw unexpected("mcpServers");
    },
    saveMcpServer: (_config) => Effect.fail(unexpected("saveMcpServer")),
    customProviders: () => {
      throw unexpected("customProviders");
    },
    saveCustomProvider: (_input) => Effect.fail(unexpected("saveCustomProvider")),
    customAgents: () => Effect.fail(unexpected("customAgents")),
    providersOff: () => {
      throw unexpected("providersOff");
    },
    sidebar: () => {
      throw unexpected("sidebar");
    },
    mutateSidebar: (_action) => Effect.fail(unexpected("mutateSidebar")),
    routineFlowLinks: (_agentId) => Effect.fail(unexpected("routineFlowLinks")),
    connectRoutineFlow: (_input) => Effect.fail(unexpected("connectRoutineFlow")),
    signedInProviders: () => [],
    ...settingsOverrides,
  };
  const preference = <T>(name: string, value: T) => ({
    get: () => value,
    set: (_value: T) => Effect.fail(unexpected(`serverPreferences.${name}.set`)),
  });
  const serverPreferences: InstanceTransferOptions["serverPreferences"] = {
    timezone: preference<string | null>("timezone", "Europe/Warsaw"),
    personality: preference("personality", { responseStyle: "natural" as const }),
    sharedInstructions: preference("sharedInstructions", { enabled: false, aboutUser: "", rules: "" }),
    busyMessageMode: preference("busyMessageMode", { mode: "queue" as const }),
    agentDefaults: preference("agentDefaults", DEFAULT_AGENT_DEFAULTS),
    memoryLimit: preference("memoryLimit", { limit: 128 as const }),
    memoryReview: preference("memoryReview", { interval: 0 as const }),
    skillLearning: preference("skillLearning", { mode: "automatic" as const }),
    promptCacheTtl: preference("promptCacheTtl", "5m" as const),
    ownerNotificationLevel: preference<"all" | "needs-me" | "nothing" | null>("ownerNotificationLevel", "needs-me"),
    browsingMemory: preference("browsingMemory", { enabled: true }),
    claudeUserSetup: preference("claudeUserSetup", false),
    cacheExpiryCompaction: preference("cacheExpiryCompaction", true),
    backgroundCompaction: preference("backgroundCompaction", false),
    promptSuggestions: preference("promptSuggestions", true),
    mediaApprovalCredits: preference("mediaApprovalCredits", DEFAULT_MEDIA_APPROVAL_CREDITS_SETTING),
    claudeCompactWindow: preference<number | null>("claudeCompactWindow", null),
    contextCompactionSizes: preference<ContextCompactionSize[]>("contextCompactionSizes", []),
    machineAlerts: preference("machineAlerts", DEFAULT_MACHINE_ALERT_SETTINGS),
    modelVisibility: preference<{ provider: string; hidden: string[] }[]>("modelVisibility", []),
    turnLimits: preference<HostTurnLimitsInput>("turnLimits", { turnLimit: null, agentTaskLimit: null }),
    googleAppsUsage: preference("googleAppsUsage", {
      month: "2026-12",
      calls: NO_GOOGLE_APP_CALLS,
      paidCredits: 0,
      limitCredits: GOOGLE_APPS_DEFAULT_LIMIT,
    }),
  };
  const options: InstanceTransferOptions = {
    uploadDirectory,
    ...(ownerMemberId ? { ownerMemberId } : {}),
    serverPreferences,
    channelActor: () => ({ id: "local", name: "You" }),
    sharedRoot: join(dirname(uploadDirectory), "shared"),
    userDataPath: dirname(uploadDirectory),
    appVersion: "e2e",
    agents,
    skills,
    settings,
    timezone: () => "UTC",
  };
  return new InstanceTransferService(options);
}
