import {
  type GithubSkillSource,
  type HostSkillmdMarketplace,
  type InstalledSkill,
  type InstallSkillInput,
  type InstallSkillmdSkillInput,
  type LibrarySkill,
  LOCAL_SERVER_ID,
  type MarketplaceSkillDetail,
  type MarketplaceSkillPage,
  type OpenBotDesktopApi,
  type SetEnabledSkillInput,
  type SkillmdSkillQuery,
  type UninstallSkillInput,
} from "@openbot/contracts/ipc";

export interface SkillsPort {
  agent: Pick<
    OpenBotDesktopApi["agent"],
    | "addMarketplaceAgent"
    | "cancelMcpSignIn"
    | "completeMcpSignInRelay"
    | "copyMcpSignInLink"
    | "deleteLibrarySkills"
    | "getMcpAccess"
    | "getSkillmdSkill"
    | "installAgentSkill"
    | "installAgentSkillmd"
    | "listAgentSkills"
    | "listInstalledSkills"
    | "listLibrarySkills"
    | "listMcpServers"
    | "listMcpSignIns"
    | "mcpSignInApp"
    | "mcpSignInPage"
    | "mcpSignInRelay"
    | "openMcpSignInRelay"
    | "onEvent"
    | "readGithubSkills"
    | "removeMcpServer"
    | "removeMcpSignInApp"
    | "saveMcpServer"
    | "saveMcpSignInApp"
    | "searchSkillmd"
    | "setAgentSkillEnabled"
    | "setMcpAccess"
    | "setMcpServerEnabled"
    | "signInMcpServer"
    | "signOutMcpServer"
    | "testMcpServer"
    | "uninstallAgentSkill"
  >;
  hostAdmin: Pick<OpenBotDesktopApi["hostAdmin"], "getAgentAccess" | "getSkillmdMarketplace">;
  marketplaceAgents: Pick<OpenBotDesktopApi["marketplaceAgents"], "get" | "getListing" | "install" | "list">;
  macAutomation: Pick<OpenBotDesktopApi["macAutomation"], "request">;
  skills: Pick<
    OpenBotDesktopApi["skills"],
    | "get"
    | "getBySlug"
    | "install"
    | "list"
    | "listInstalled"
    | "localGet"
    | "localInstall"
    | "localList"
    | "pluginCatalog"
    | "setEnabled"
    | "uninstall"
  >;
}

export function skillsPort(): SkillsPort {
  return window.openbot;
}

export type SkillCatalogCalls = Pick<SkillsPort["skills"], "get" | "list">;

export interface AgentSkillCalls {
  listInstalled(agentId: string): Promise<InstalledSkill[]>;
  install(input: InstallSkillInput): Promise<InstalledSkill>;
  uninstall(input: UninstallSkillInput): Promise<void>;
  setEnabled(input: SetEnabledSkillInput): Promise<InstalledSkill>;
  readGithub?(link: string): Promise<GithubSkillSource>;
  listLibrary?(): Promise<LibrarySkill[]>;
  deleteLibrary?(skillIds: readonly string[]): Promise<void>;
  searchSkillmd?(query: SkillmdSkillQuery): Promise<MarketplaceSkillPage>;
  getSkillmdSkill?(slug: string): Promise<MarketplaceSkillDetail>;
  installSkillmd?(input: InstallSkillmdSkillInput): Promise<InstalledSkill>;
  skillmdSettings?(serverId?: string): Promise<HostSkillmdMarketplace>;
  onChanged?(listener: (agentId: string) => void): () => void;
}

export function agentSkillCalls(hostServerId?: string): AgentSkillCalls {
  const port = skillsPort();
  const onChanged = (listener: (agentId: string) => void) =>
    port.agent.onEvent((event) => {
      if (event.type === "skills-changed") listener(event.agentId);
    });
  if (!hostServerId)
    return {
      listInstalled: (agentId) => port.skills.listInstalled(agentId),
      install: (input) => port.skills.install(input),
      uninstall: (input) => port.skills.uninstall(input),
      setEnabled: (input) => port.skills.setEnabled(input),
      readGithub: (link) => port.agent.readGithubSkills(link, LOCAL_SERVER_ID),
      listLibrary: () => port.agent.listLibrarySkills(LOCAL_SERVER_ID),
      deleteLibrary: (skillIds) => port.agent.deleteLibrarySkills({ skillIds: [...skillIds] }, LOCAL_SERVER_ID),
      searchSkillmd: (query) => port.agent.searchSkillmd(query, LOCAL_SERVER_ID),
      getSkillmdSkill: (slug) => port.agent.getSkillmdSkill(slug, LOCAL_SERVER_ID),
      installSkillmd: (input) => port.agent.installAgentSkillmd(input, LOCAL_SERVER_ID),
      skillmdSettings: () => port.hostAdmin.getSkillmdMarketplace(LOCAL_SERVER_ID),
      onChanged,
    };
  return {
    listInstalled: (agentId) => port.agent.listAgentSkills(agentId, hostServerId),
    install: (input) => port.agent.installAgentSkill(input, hostServerId),
    uninstall: (input) => port.agent.uninstallAgentSkill(input, hostServerId),
    setEnabled: (input) => port.agent.setAgentSkillEnabled(input, hostServerId),
    readGithub: (link) => port.agent.readGithubSkills(link, hostServerId),
    listLibrary: () => port.agent.listLibrarySkills(hostServerId),
    deleteLibrary: (skillIds) => port.agent.deleteLibrarySkills({ skillIds: [...skillIds] }, hostServerId),
    searchSkillmd: (query) => port.agent.searchSkillmd(query, hostServerId),
    getSkillmdSkill: (slug) => port.agent.getSkillmdSkill(slug, hostServerId),
    installSkillmd: (input) => port.agent.installAgentSkillmd(input, hostServerId),
    skillmdSettings: () => port.hostAdmin.getSkillmdMarketplace(hostServerId),
    onChanged,
  };
}
