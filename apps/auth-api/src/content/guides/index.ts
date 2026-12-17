import type { ArticleBody } from "../body";
import { AgenticAIDefinition } from "./agentic-ai-definition";
import { AIAgentProductivity } from "./ai-agent-productivity";
import { AIAgentTutorial } from "./ai-agent-tutorial";
import { AIAgentWorkflows } from "./ai-agent-workflows";
import { AIAgentsExamples } from "./ai-agents-examples";
import { AIAgentsForContentCreation } from "./ai-agents-for-content-creation";
import { AIAgentsVsAgenticAI } from "./ai-agents-vs-agentic-ai";
import { AITeammatesVsAIChatbots } from "./ai-teammates-vs-ai-chatbots";
import { AIWorkspaceVsChat } from "./ai-workspace-vs-chat";
import { FixAgentErrors } from "./fix-agent-errors";
import { ImportGrokBotAgents } from "./import-grok-bot-agents";
import { ImportHermesAgents } from "./import-hermes-agents";
import { InstallOpenBotVPS } from "./install-openbot-vps";
import { IsOpenBotOpenSource } from "./is-openbot-open-source";
import { OpenBot101 } from "./openbot-101";
import { OpenBotHostedServers } from "./openbot-hosted-servers";
import { OpenBotMarketplace } from "./openbot-marketplace";
import { UpgradeOpenBotHostedServer } from "./upgrade-openbot-hosted-server";
import { WhatAreAIAgents } from "./what-are-ai-agents";
import { WhatsAppAIAgent } from "./whatsapp-ai-agent";
import { WtfIsOpenBot } from "./wtf-is-openbot";

export const GUIDE_BODIES: Readonly<Record<string, ArticleBody>> = {
  "ai-agents-for-content-creation": AIAgentsForContentCreation,
  "ai-agent-tutorial": AIAgentTutorial,
  "whatsapp-ai-agent": WhatsAppAIAgent,
  "upgrade-openbot-hosted-server": UpgradeOpenBotHostedServer,
  "is-openbot-open-source": IsOpenBotOpenSource,
  "fix-agent-errors": FixAgentErrors,
  "ai-agent-workflows": AIAgentWorkflows,
  "ai-agent-productivity": AIAgentProductivity,
  "ai-teammates-vs-ai-chatbots": AITeammatesVsAIChatbots,
  "ai-workspace-vs-chat": AIWorkspaceVsChat,
  "install-openbot-vps": InstallOpenBotVPS,
  "import-hermes-agents": ImportHermesAgents,
  "import-grok-bot-agents": ImportGrokBotAgents,
  "ai-agents-examples": AIAgentsExamples,
  "ai-agents-vs-agentic-ai": AIAgentsVsAgenticAI,
  "agentic-ai-definition": AgenticAIDefinition,
  "what-are-ai-agents": WhatAreAIAgents,
  "openbot-101": OpenBot101,
  "openbot-hosted-servers": OpenBotHostedServers,
  "openbot-marketplace": OpenBotMarketplace,
  "wtf-is-openbot": WtfIsOpenBot,
};
