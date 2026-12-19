import {
  type GithubSkillSource,
  type InstalledSkill,
  type InstallSkillInput,
  type LibrarySkill,
  LOCAL_SERVER_ID,
  type OpenBotDesktopApi,
  type SetEnabledSkillInput,
  type UninstallSkillInput,
} from "@openbot/contracts/ipc";

export interface SkillsPort {
  communityMarketplace: OpenBotDesktopApi["communityMarketplace"];
  agent: Pick<
    OpenBotDesktopApi["agent"],
    | "addMarketplaceAgent"
    | "cancelMcpSignIn"
    | "completeMcpSignInRelay"
    | "copyMcpSignInLink"
    | "deleteLibrarySkills"
    | "getMcpAccess"
    | "installAgentSkill"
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
    | "setAgentSkillEnabled"
    | "setMcpAccess"
    | "setMcpServerEnabled"
    | "signInMcpServer"
    | "signOutMcpServer"
    | "testMcpServer"
    | "uninstallAgentSkill"
  >;
  hostAdmin: Pick<OpenBotDesktopApi["hostAdmin"], "getAgentAccess">;
  marketplaceAgents: Pick<OpenBotDesktopApi["marketplaceAgents"], "get" | "getListing" | "install" | "list">;
  macAutomation: Pick<OpenBotDesktopApi["macAutomation"], "request">;
  t3Code: Pick<OpenBotDesktopApi["t3Code"], "find">;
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
    onChanged,
  };
}
