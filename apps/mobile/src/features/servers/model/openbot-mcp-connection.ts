import { MCP_GRANT_AGENT_LIMIT, type McpManagementState } from "@openbot/contracts/openbot-mcp";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { create } from "zustand";

export const MCP_CONNECTION_NAME = /^[A-Za-z0-9-]{1,48}$/;
export const COMMON_MCP_ACTIONS: ReadonlySet<string> = new Set(["tasks", "control", "files", "agents"]);
const MANUAL_MCP_TARGETS: ReadonlySet<string> = new Set(["tables", "crm", "admin", "delegate"]);

export const MCP_ACTION_KEYS: Readonly<Record<string, MobileTextKey>> = {
  tasks: "mobile.server.incomingMcp.action.tasks",
  control: "mobile.server.incomingMcp.action.control",
  files: "mobile.server.incomingMcp.action.files",
  publish: "mobile.server.incomingMcp.action.publish",
  delegate: "mobile.server.incomingMcp.action.delegate",
  routines: "mobile.server.incomingMcp.action.routines",
  workflows: "mobile.server.incomingMcp.action.workflows",
  chats: "mobile.server.incomingMcp.action.chats",
  memory: "mobile.server.incomingMcp.action.memory",
  channels: "mobile.server.incomingMcp.action.channels",
  agents: "mobile.server.incomingMcp.action.agents",
  library: "mobile.server.incomingMcp.action.library",
  tables: "mobile.server.incomingMcp.action.tables",
  admin: "mobile.server.incomingMcp.action.admin",
  dashboard: "mobile.server.incomingMcp.action.dashboard",
  crm: "mobile.server.incomingMcp.action.crm",
};

export const MCP_SHORT_ACTION_KEYS: Readonly<Record<string, MobileTextKey>> = {
  tasks: "mobile.server.incomingMcp.short.tasks",
  control: "mobile.server.incomingMcp.short.control",
  publish: "mobile.server.incomingMcp.short.publish",
  delegate: "mobile.server.incomingMcp.short.delegate",
  admin: "mobile.server.incomingMcp.short.admin",
};

export type McpGrant = McpManagementState["grants"][number];

export interface ConnectionDraft {
  serverId: string;
  name: string;
  agentIds: string[];
  actions: string[];
  selected: string[];
  resourceIds: string;
  more: boolean;
  remoteKey: boolean;
  redirectUri: string;
}

interface CreatedConnection {
  serverId: string;
  name: string;
  url: string | null;
  apiKey: string | null;
  config: string | null;
  oauth: boolean;
}

interface ConnectionFlow {
  draft: ConnectionDraft | null;
  created: CreatedConnection | null;
  start: (serverId: string, state: McpManagementState) => void;
  update: (change: Partial<Omit<ConnectionDraft, "serverId">>) => void;
  finish: (created: CreatedConnection) => void;
  clear: () => void;
}

export const useConnectionFlow = create<ConnectionFlow>((set) => ({
  draft: null,
  created: null,
  start: (serverId, state) =>
    set({
      created: null,
      draft: {
        serverId,
        name: "",
        agentIds: state.agents.length <= MCP_GRANT_AGENT_LIMIT ? state.agents.map((agent) => agent.id) : [],
        actions: ["tasks", "control"].filter((action) => state.actions.includes(action)),
        selected: [],
        resourceIds: "",
        more: false,
        remoteKey: Boolean(state.publicOrigin),
        redirectUri: "",
      },
    }),
  update: (change) => set((flow) => (flow.draft ? { draft: { ...flow.draft, ...change } } : flow)),
  finish: (created) => set({ draft: null, created }),
  clear: () => set({ draft: null, created: null }),
}));

export const needsAgent = (draft: ConnectionDraft) => draft.actions.includes("tasks") && draft.agentIds.length === 0;
export const needsResourceIds = (draft: ConnectionDraft) =>
  draft.actions.some((action) => MANUAL_MCP_TARGETS.has(action));
export const nameTaken = (draft: ConnectionDraft, state: McpManagementState | undefined) =>
  Boolean(state?.grants.some((grant) => grant.name === draft.name));
export const draftNamed = (draft: ConnectionDraft, state: McpManagementState | undefined) =>
  MCP_CONNECTION_NAME.test(draft.name) && !nameTaken(draft, state);
export const draftValid = (draft: ConnectionDraft, state: McpManagementState | undefined) =>
  draftNamed(draft, state) && draft.actions.length > 0 && !needsAgent(draft);

export const missingResourceAgents = (draft: ConnectionDraft, state: McpManagementState | undefined, id: string) =>
  state?.resources?.find((item) => item.id === id)?.agentIds?.filter((agentId) => !draft.agentIds.includes(agentId)) ??
  [];

export function draftResourceIds(draft: ConnectionDraft, state: McpManagementState | undefined): string[] {
  const chosen = draft.selected.filter((id) =>
    (state?.resources ?? []).some((item) => item.id === id && draft.actions.includes(item.action)),
  );
  const typed = needsResourceIds(draft)
    ? draft.resourceIds
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean)
    : [];
  return [...chosen, ...typed].filter((id) => !missingResourceAgents(draft, state, id).length);
}

export const canInviteServer = (grant: McpGrant, state: McpManagementState | undefined) =>
  Boolean(state?.publicOrigin) && !grant.remote && grant.expiresAt === null;
