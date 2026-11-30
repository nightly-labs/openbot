import type { MessagingConnection, WeChatLinkState } from "@openbot/contracts/ipc";
import {
  WECHAT_LINK_IDLE,
  type WeChatIntegrationAgent,
  WeChatIntegrationPanel,
} from "@openbot/ui/features/settings/WeChatIntegrationPanel";
import { fn } from "storybook/test";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { STORY_AGENT_SUMMARIES } from "./fixtures";
import { SettledArgs } from "./settled-args";

const meta = {
  title: "Settings/WeChatIntegrationPanel",
  component: WeChatIntegrationPanel,
  parameters: { layout: "padded", a11y: { test: "error" } },
  render: (args) => <SettledArgs>{() => <WeChatIntegrationPanel {...args} />}</SettledArgs>,
} satisfies Meta<typeof WeChatIntegrationPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

const AGENTS: WeChatIntegrationAgent[] = STORY_AGENT_SUMMARIES.map((agent) => ({
  id: agent.id,
  name: agent.name,
  title: agent.title,
  avatarSeed: agent.avatarSeed,
  avatarHue: agent.avatarHue,
  avatarUrl: null,
}));

const ORCHESTRATOR: WeChatIntegrationAgent = {
  id: "agent-wechat-orchestrator",
  name: "WeChat Orchestrator",
  title: "Answers in WeChat and asks the team",
  avatarSeed: "wechat-orchestrator",
  avatarHue: 150,
  avatarUrl: null,
};

function account(update: Partial<MessagingConnection> = {}): MessagingConnection {
  return {
    workspaceId: "bot123456@im.bot",
    platform: "wechat",
    enabled: true,
    state: "connected",
    workspaceName: "bot123456@im.bot",
    botUserId: "bot123456@im.bot",
    missingScopes: [],
    retryAt: null,
    credentials: "saved",
    orchestratorAgentId: ORCHESTRATOR.id,
    ...update,
  };
}

const args = (connections: MessagingConnection[], link: WeChatLinkState = WECHAT_LINK_IDLE, busy = false) => ({
  agents: [ORCHESTRATOR, ...AGENTS],
  connections,
  busy,
  link,
  onStartLink: fn(),
  onEndLink: fn(),
  onDisconnectAccount: fn(),
  onDisconnectAll: fn(),
  onReconnect: fn(),
  onSetEnabled: fn(),
  onAddOrchestrator: fn(),
});

export const NotSetUp: Story = { args: args([]) };

export const Connected: Story = { args: args([account()]) };

export const NoOrchestrator: Story = { args: args([account({ orchestratorAgentId: null })]) };

export const Paused: Story = { args: args([account({ enabled: false, state: "paused" })]) };

export const LoggedOut: Story = { args: args([account({ state: "invalid_token" })]) };

export const ErrorState: Story = { args: args([account({ state: "error" })]) };
