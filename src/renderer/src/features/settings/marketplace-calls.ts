import { CHROME_EXTENSION_URL } from "@openbot/contracts/browser-extension";
import type {
  AddedAgent,
  InstallMarketplaceAgentInput,
  McpAccessSnapshot,
  McpSignInRelayPage,
  SetMcpAccessInput,
} from "@openbot/contracts/ipc";
import { LOCAL_SERVER_ID } from "@openbot/contracts/ipc";
import type { PluginCatalog } from "@openbot/contracts/plugin-catalog";
import type { T3CodeFound } from "@openbot/ui/features/marketplace/T3CodeConnect";
import { appPort } from "../../app-port";
import { type AgentSkillCalls, agentSkillCalls, type SkillsPort, skillsPort } from "../../skills-port";
import { type DashboardPort, dashboardPort } from "../dashboard/dashboard-port";
import type { MarketplaceThemeCalls } from "./community-theme";

export interface MarketplaceCalls {
  community: SkillsPort["communityMarketplace"];
  theme: MarketplaceThemeCalls;
  dashboard: Pick<DashboardPort["storage"], "listDashboardPages" | "getDashboardPage" | "importDashboardPage">;
  onDashboardPagesChanged: DashboardPort["onDashboardPagesChanged"];
  skills: Pick<SkillsPort["skills"], "get" | "getBySlug" | "list">;
  pluginCatalog: () => Promise<PluginCatalog | null>;
  agents: Pick<SkillsPort["marketplaceAgents"], "get" | "getListing" | "list">;
  agentSkills: (hostServerId: string) => AgentSkillCalls;
  mcp: Pick<
    SkillsPort["agent"],
    | "cancelMcpSignIn"
    | "listMcpServers"
    | "listMcpSignIns"
    | "mcpSignInApp"
    | "removeMcpServer"
    | "removeMcpSignInApp"
    | "saveMcpServer"
    | "saveMcpSignInApp"
    | "setMcpServerEnabled"
    | "signInMcpServer"
    | "signOutMcpServer"
    | "testMcpServer"
  >;
  mcpAccess?: MarketplaceMcpAccessCalls | undefined;
  addAgent: (input: InstallMarketplaceAgentInput, serverId: string) => Promise<AddedAgent>;
  openUrl: (url: string) => Promise<void>;
  signInRelay?: MarketplaceSignInRelay | undefined;
  copySignInLink?: ((url: string, serverId: string) => Promise<void>) | undefined;
  macAutomation?: SkillsPort["macAutomation"]["request"] | undefined;
  shareOrigin?: string | undefined;
  t3Code?: { find: (serverId: string) => Promise<T3CodeFound | null> } | undefined;
}

interface MarketplaceMcpAccessCalls {
  get: (serverId: string) => Promise<McpAccessSnapshot>;
  set: (input: SetMcpAccessInput, serverId: string) => Promise<McpAccessSnapshot>;
  roles: (serverId: string) => Promise<readonly { id: string; name: string }[]>;
}

export interface MarketplaceSignInRelay {
  page: (url: string, serverId: string) => Promise<McpSignInRelayPage | null>;
  open: (url: string, serverId: string) => Promise<void>;
  paste: (url: string, address: string, serverId: string) => Promise<void>;
  hostTab?: ((url: string, serverId: string) => Promise<string | null>) | undefined;
}

export function desktopMarketplaceCalls(): MarketplaceCalls {
  const port = skillsPort();
  const dashboard = dashboardPort();
  return {
    theme: {
      read: () => appPort().getAppAppearancePreference(),
      listen: (listener) => appPort().onAppAppearancePreference(listener),
      set: (change) => appPort().setAppAppearancePreference(change),
    },
    dashboard: dashboard.storage,
    onDashboardPagesChanged: dashboard.onDashboardPagesChanged,
    community: port.communityMarketplace,
    skills: port.skills,
    pluginCatalog: () => port.skills.pluginCatalog(),
    agents: port.marketplaceAgents,
    agentSkills: (serverId) => agentSkillCalls(serverId === LOCAL_SERVER_ID ? undefined : serverId),
    mcp: port.agent,
    mcpAccess: {
      get: (serverId) => port.agent.getMcpAccess(serverId),
      set: (input, serverId) => port.agent.setMcpAccess(input, serverId),
      roles: async (serverId) => (await port.hostAdmin.getAgentAccess(serverId)).roles ?? [],
    },
    addAgent: async (input, serverId) =>
      serverId === LOCAL_SERVER_ID
        ? (await port.marketplaceAgents.install(input)).agent
        : port.agent.addMarketplaceAgent(input, serverId),
    openUrl: (url) =>
      url === CHROME_EXTENSION_URL ? appPort().openExternal("chrome-extension") : appPort().openUrl(url),
    signInRelay: {
      page: (url, serverId) => port.agent.mcpSignInRelay({ url }, serverId),
      open: (url, serverId) => port.agent.openMcpSignInRelay({ url }, serverId),
      paste: (url, address, serverId) => port.agent.completeMcpSignInRelay({ url, address }, serverId),
      hostTab: (url, serverId) => port.agent.mcpSignInPage({ url }, serverId),
    },
    copySignInLink: (url, serverId) => port.agent.copyMcpSignInLink({ url }, serverId),
    macAutomation: (targets) => port.macAutomation.request(targets),
    t3Code: { find: (serverId) => port.t3Code.find(serverId) },
  };
}
