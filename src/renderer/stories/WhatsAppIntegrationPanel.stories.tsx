import type { MessagingConnection, WhatsAppAccount, WhatsAppLinkState } from "@openbot/contracts/ipc";
import {
  WHATSAPP_LINK_IDLE,
  type WhatsAppIntegrationAgent,
  WhatsAppIntegrationPanel,
  WhatsAppLinkDialog,
} from "@openbot/ui/features/settings/WhatsAppIntegrationPanel";
import { fn } from "storybook/test";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { createMockMessaging } from "../src/preview/mock-messaging";
import { STORY_AGENT_SUMMARIES } from "./fixtures";
import { SettledArgs } from "./settled-args";

const meta = {
  title: "Settings/WhatsAppIntegrationPanel",
  component: WhatsAppIntegrationPanel,
  parameters: { layout: "padded", a11y: { test: "error" } },
  render: (args) => <SettledArgs>{() => <WhatsAppIntegrationPanel {...args} />}</SettledArgs>,
} satisfies Meta<typeof WhatsAppIntegrationPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

const AGENTS: WhatsAppIntegrationAgent[] = STORY_AGENT_SUMMARIES.map((agent) => ({
  id: agent.id,
  name: agent.name,
  title: agent.title,
  avatarSeed: agent.avatarSeed,
  avatarHue: agent.avatarHue,
  avatarUrl: null,
}));

const ORCHESTRATOR: WhatsAppIntegrationAgent = {
  id: "agent-whatsapp-orchestrator",
  name: "WhatsApp Orchestrator",
  title: "Answers in WhatsApp and asks the team",
  avatarSeed: "whatsapp-orchestrator",
  avatarHue: 150,
  avatarUrl: null,
};

function number(update: Partial<MessagingConnection> = {}): MessagingConnection {
  return {
    workspaceId: "447700900123",
    platform: "whatsapp",
    enabled: true,
    state: "connected",
    workspaceName: "Ada Lovelace",
    botUserId: "447700900123",
    missingScopes: [],
    retryAt: null,
    credentials: "saved",
    orchestratorAgentId: ORCHESTRATOR.id,
    ...update,
  };
}

const PERSONAL: WhatsAppAccount = {
  workspaceId: "447700900123",
  ownNumber: true,
  workingMessage: true,
  statusReactions: true,
  failureNotices: { privateGroups: false, language: "system" },
  allowedSenders: [
    { id: "447700900456", kind: "contact", name: "Charles Babbage", readOnly: false },
    { id: "120363000000000001@g.us", kind: "group", name: "Family", readOnly: true, everyMessage: false },
    { id: "120363000000000002@g.us", kind: "group", name: "Support", readOnly: false, everyMessage: true },
  ],
  pendingRequests: [],
};

const DEDICATED_NUMBER = number({ workspaceId: "447700900999", workspaceName: "Acme assistant" });

const DEDICATED: WhatsAppAccount = {
  workspaceId: "447700900999",
  ownNumber: false,
  workingMessage: false,
  statusReactions: false,
  failureNotices: { privateGroups: true, language: "pt" },
  allowedSenders: [{ id: "447700900456", kind: "contact", name: "Charles Babbage" }],
  pendingRequests: [
    { code: "K7Q2ZP", senderId: "447700900555", name: "Grace Hopper", expiresAt: "2026-10-30T15:00:00.000Z" },
    { code: "M4X9RT", senderId: "14155550100", name: "", expiresAt: "2026-10-30T15:10:00.000Z" },
  ],
};

const args = (connections: MessagingConnection[], accounts: WhatsAppAccount[], link = WHATSAPP_LINK_IDLE) => ({
  agents: [ORCHESTRATOR, ...AGENTS],
  connections,
  accounts,
  busy: false,
  statusMessages: createMockMessaging(() => ORCHESTRATOR.id).statusMessages,
  link,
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
  loadGroups: fn(async () => [
    { id: "120363000000000001@g.us", name: "Family" },
    { id: "120363000000000002@g.us", name: "Book club" },
  ]),
  onAddSender: fn(),
  onRemoveSender: fn(),
  onSetSenderReadOnly: fn(),
  onSetGroupEveryMessage: fn(),
  onAnswerRequest: fn(),
});

export const NotSetUp: Story = { args: args([], []) };

export const Linked: Story = { args: args([number(), DEDICATED_NUMBER], [PERSONAL, DEDICATED]) };

export const NoOrchestrator: Story = {
  args: args([number({ orchestratorAgentId: null })], [{ ...PERSONAL, allowedSenders: [] }]),
};

export const Paused: Story = { args: args([number({ enabled: false, state: "paused" })], [PERSONAL]) };

export const LoggedOut: Story = { args: args([number({ state: "invalid_token" })], [PERSONAL]) };

type DialogStory = StoryObj<typeof WhatsAppLinkDialog>;

const LINK_QR: WhatsAppLinkState = {
  status: "waiting",
  qr: "2@openbot-story-ref,openbot-story-noise-key,openbot-story-identity-key,story",
  code: null,
  workspaceId: null,
  error: null,
};

const dialogArgs = (
  link: WhatsAppLinkState,
  connections: MessagingConnection[] = [],
  start: "number" | "agent" = "number",
) => ({
  open: true,
  start,
  connections,
  agents: [ORCHESTRATOR, ...AGENTS],
  busy: false,
  link,
  onStartLink: fn(),
  onAddOrchestrator: fn(),
  onClose: fn(),
});

const renderDialog = (props: Parameters<typeof WhatsAppLinkDialog>[0]) => <WhatsAppLinkDialog {...props} />;

export const LinkChoose: DialogStory = { render: renderDialog, args: dialogArgs(WHATSAPP_LINK_IDLE) };

export const LinkingQr: DialogStory = { render: renderDialog, args: dialogArgs(LINK_QR) };

export const LinkingCode: DialogStory = {
  render: renderDialog,
  args: dialogArgs({ ...LINK_QR, qr: null, code: "K7Q2ZPMX" }),
};

export const LinkFailed: DialogStory = {
  render: renderDialog,
  args: dialogArgs({ ...LINK_QR, status: "failed", qr: null, error: "timeout" }),
};

export const AddOrchestrator: DialogStory = {
  render: renderDialog,
  args: dialogArgs({ status: "linked", qr: null, code: null, workspaceId: "447700900123", error: null }, [
    number({ orchestratorAgentId: null }),
  ]),
};

export const LinkDone: DialogStory = {
  render: renderDialog,
  args: dialogArgs(WHATSAPP_LINK_IDLE, [number()], "agent"),
};
