import type { MessagingConnection } from "@openbot/contracts/ipc";
import { WhatsAppConnectorPanel } from "@openbot/ui/features/settings/WhatsAppAgentPanel";
import { WHATSAPP_LINK_IDLE } from "@openbot/ui/features/settings/WhatsAppIntegrationPanel";
import { fn } from "storybook/test";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { STORY_AGENT_SUMMARIES } from "./fixtures";
import { SettledArgs } from "./settled-args";

const meta = {
  title: "Settings/WhatsAppConnectorPanel",
  component: WhatsAppConnectorPanel,
  parameters: { layout: "padded", a11y: { test: "error" } },
  render: (args) => <SettledArgs>{() => <WhatsAppConnectorPanel {...args} />}</SettledArgs>,
} satisfies Meta<typeof WhatsAppConnectorPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

const AGENTS = STORY_AGENT_SUMMARIES.map((agent) => ({
  id: agent.id,
  name: agent.name,
  title: agent.title,
  avatarSeed: agent.avatarSeed,
  avatarHue: agent.avatarHue,
  avatarColor: null,
  avatarUrl: null,
}));

function agentChat(index: number, update: Partial<MessagingConnection> = {}): MessagingConnection {
  const agent = AGENTS[index % AGENTS.length];
  return {
    workspaceId: `wa-preview-${index}`,
    platform: "whatsapp-agent",
    enabled: true,
    state: "connected",
    workspaceName: agent?.name ?? "WhatsApp agent",
    botUserId: "agent",
    missingScopes: [],
    retryAt: null,
    credentials: "saved",
    orchestratorAgentId: agent?.id ?? null,
    ...update,
  };
}

const LEGACY_NUMBER: MessagingConnection = {
  workspaceId: "447700900123",
  platform: "whatsapp",
  enabled: true,
  state: "connected",
  workspaceName: "Ada Lovelace",
  botUserId: "447700900123",
  missingScopes: [],
  retryAt: null,
  credentials: "saved",
  orchestratorAgentId: null,
};

const args = (agentChats: MessagingConnection[], legacy: MessagingConnection[] = []) => ({
  agents: AGENTS,
  connections: legacy,
  accounts: [],
  busy: false,
  link: WHATSAPP_LINK_IDLE,
  onStartLink: fn(),
  onEndLink: fn(),
  onDisconnectNumber: fn(),
  onDisconnectAll: fn(),
  onReconnect: fn(),
  onSetEnabled: fn(),
  onSetOwnNumber: fn(),
  onSetWorkingMessage: fn(),
  onSetStatusReactions: fn(),
  onSetFailureNotices: fn(),
  onAddOrchestrator: fn(),
  loadGroups: fn(async () => []),
  onAddSender: fn(),
  onRemoveSender: fn(),
  onSetSenderReadOnly: fn(),
  onSetGroupEveryMessage: fn(),
  onAnswerRequest: fn(),
  agentSetup: {
    agents: AGENTS,
    connections: agentChats,
    busy: false,
    onConnect: fn(),
    onDisconnect: fn(),
  },
});

export const NotSetUp: Story = { args: args([]) };

export const Connected: Story = { args: args([agentChat(0), agentChat(1)]) };

export const KeyRefused: Story = { args: args([agentChat(0, { state: "invalid_token" }), agentChat(1)]) };

export const LegacyNumberLinked: Story = { args: args([], [LEGACY_NUMBER]) };
