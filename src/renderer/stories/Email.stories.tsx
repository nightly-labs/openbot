import type { TeamMemberSummary } from "@openbot/contracts/ipc";
import { Toaster } from "@openbot/ui";
import { EmailRulesDialog } from "@openbot/ui/features/email/EmailRules";
import { createEmailView } from "@openbot/ui/features/email/email-state";
import { onCleanup } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { EmailScreen } from "../src/features/email/EmailScreen";
import { createEmailController } from "../src/features/email/email-controller";
import { desktopEmailHost, type EmailLinkTarget } from "../src/features/email/email-port";
import { createRemoteChatContent, RemoteChatContentProvider } from "../src/features/servers/remote-chat-content";
import { PlatformProvider } from "../src/platform";
import { STORY_MODELS } from "../src/preview/fixtures";
import {
  type MockEmailMessage,
  type MockEmailSeed,
  mockEmailDemo,
  mockEmailTwoAccounts,
  mockEmailWithoutNames,
} from "../src/preview/mock-email";
import { createMockOpenBot } from "./mock-openbot";

const MEMBER_AVATAR = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#f3c9a8"/><circle cx="32" cy="26" r="12" fill="#7a4a2e"/><path d="M10 64c2-14 11-22 22-22s20 8 22 22z" fill="#2f6f73"/></svg>',
)}`;

const STORY_LINK_TARGET: EmailLinkTarget = {
  serverId: "story-server",
  webOrigin: "https://openbot.run",
  copy: async () => undefined,
};

function storyPeople(): TeamMemberSummary[] {
  return [
    {
      id: "member-ola",
      username: "ola",
      email: "ola@northwind.studio",
      name: "Ola Nowak",
      avatarUrl: MEMBER_AVATAR,
      role: "member",
      createdAt: "2026-11-02T09:00:00.000Z",
      disabled: false,
    },
  ];
}

function EmailStory(props: { seed: MockEmailSeed; canManage?: boolean }) {
  const previousApi = window.openbot;
  const mock = createMockOpenBot({ email: props.seed });
  window.openbot = mock.api;
  const remoteContent = createRemoteChatContent(mock.api.hostAdmin);
  const people = storyPeople();
  onCleanup(() => {
    remoteContent.dispose();
    mock.dispose();
    window.openbot = previousApi;
  });
  const canManage = props.canManage !== false;
  return (
    <PlatformProvider>
      <RemoteChatContentProvider value={remoteContent}>
        <div style={{ height: "100vh", "--left-header-height": "38px" }}>
          <EmailScreen
            host={desktopEmailHost("local")}
            canManage={() => canManage}
            multiAccount={() => true}
            templates={() => true}
            canReorder={() => true}
            features={() => ({
              suggest: true,
              files: true,
              signatureCards: true,
              domainRules: true,
              bcc: true,
              links: true,
            })}
            drafts={() => true}
            serverId="local"
            dictation={{}}
            models={() => STORY_MODELS}
            sendShortcut="enter"
            people={() => people}
            linkTarget={() => STORY_LINK_TARGET}
          />
        </div>
      </RemoteChatContentProvider>
      <Toaster />
    </PlatformProvider>
  );
}

function RulesStory(props: { domainRules: boolean }) {
  const previousApi = window.openbot;
  const mock = createMockOpenBot({ email: mockEmailDemo() });
  window.openbot = mock.api;
  onCleanup(() => {
    mock.dispose();
    window.openbot = previousApi;
  });
  const domainRules = props.domainRules;
  const model = createEmailController(
    desktopEmailHost("local"),
    {
      canManage: () => true,
      multiAccount: () => true,
      canReorder: () => true,
      drafts: () => true,
      templates: () => true,
    },
    () => ({ suggest: true, files: true, signatureCards: true, domainRules, bcc: true, links: true }),
    "local",
    () => STORY_LINK_TARGET,
  );
  const view = createEmailView(model);
  return (
    <PlatformProvider>
      <div style={{ height: "100vh" }}>
        <EmailRulesDialog view={view} onClose={() => undefined} />
      </div>
      <Toaster />
    </PlatformProvider>
  );
}

const OLDER_ROUNDS = 4;
const WEEK_MS = 7 * 86_400_000;
const UID_STEP = 1000;

function withUidOffset(message: MockEmailMessage, offset: number): MockEmailMessage {
  return { ...message, ref: { ...message.ref, uid: message.ref.uid + offset } };
}

function longInboxSeed(): MockEmailSeed {
  const demo = mockEmailDemo();
  const messages = demo.messages ?? [];
  const older = Array.from({ length: OLDER_ROUNDS }, (_, round) =>
    messages.map((message) => ({
      ...withUidOffset(message, (OLDER_ROUNDS - 1 - round) * UID_STEP),
      threadId: `${message.threadId}-older-${round}`,
      at: new Date(Date.parse(message.at) - (round + 1) * WEEK_MS).toISOString(),
      unread: false,
    })),
  );
  const newest = messages.map((message) => withUidOffset(message, OLDER_ROUNDS * UID_STEP));
  return { ...demo, messages: [...newest, ...older.flat()] };
}

const meta = {
  title: "Features/Email",
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Inbox: Story = { render: () => <EmailStory seed={mockEmailDemo()} /> };
export const TwoAccounts: Story = { render: () => <EmailStory seed={mockEmailTwoAccounts()} /> };
export const AccountsWithoutNames: Story = { render: () => <EmailStory seed={mockEmailWithoutNames()} /> };
export const LongInbox: Story = { render: () => <EmailStory seed={longInboxSeed()} /> };
function syncSeed(): MockEmailSeed {
  const demo = mockEmailDemo();
  const retryAt = new Date(Date.now() + 4 * 60_000).toISOString();
  const sync = (demo.accounts ?? []).map((account) => ({ accountId: account.id, loaded: 7, total: 20, retryAt }));
  return { ...demo, sync };
}

export const SyncStatus: Story = { render: () => <EmailStory seed={syncSeed()} /> };
export const Rules: Story = { render: () => <RulesStory domainRules /> };
export const RulesOnOlderServer: Story = { render: () => <RulesStory domainRules={false} /> };
export const Connect: Story = { render: () => <EmailStory seed={{}} /> };
export const MemberWithoutAccount: Story = { render: () => <EmailStory seed={{}} canManage={false} /> };
