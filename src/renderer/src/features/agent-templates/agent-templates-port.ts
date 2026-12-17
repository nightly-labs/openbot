import type { OpenBotDesktopApi, ServerSummary } from "@openbot/contracts/ipc";

export interface AgentTemplatesPort {
  agent: Pick<
    OpenBotDesktopApi["agent"],
    "addTemplateAgent" | "previewAgentTemplate" | "publishAgentTemplate" | "unpublishAgentTemplate"
  >;
  agentTemplates: Pick<OpenBotDesktopApi["agentTemplates"], "get" | "install" | "preview" | "publish" | "unpublish">;
}

export type AgentTemplatePublishCalls = Pick<AgentTemplatesPort["agentTemplates"], "preview" | "publish" | "unpublish">;

export interface AgentTemplateInstallCalls {
  agent: Pick<AgentTemplatesPort["agent"], "addTemplateAgent">;
  agentTemplates: Pick<AgentTemplatesPort["agentTemplates"], "get" | "install">;
}

export function agentTemplatesPort(): AgentTemplatesPort {
  return window.openbot;
}

export function serverAgentTemplatePublishCalls(
  server: ServerSummary | undefined,
  admin?: { agentTemplates: AgentTemplatePublishCalls } | undefined,
): AgentTemplatePublishCalls {
  if (admin) return admin.agentTemplates;
  if (server?.kind !== "remote") return agentTemplatesPort().agentTemplates;
  const { agent } = agentTemplatesPort();
  return {
    preview: (agentId) => agent.previewAgentTemplate(agentId, server.id),
    publish: (input) => agent.publishAgentTemplate(input, server.id),
    unpublish: (agentId) => agent.unpublishAgentTemplate(agentId, server.id),
  };
}
