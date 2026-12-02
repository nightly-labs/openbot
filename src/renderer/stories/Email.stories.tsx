import { Toaster } from "@openbot/ui";
import { onCleanup } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { EmailScreen } from "../src/features/email/EmailScreen";
import { desktopEmailHost } from "../src/features/email/email-port";
import { PlatformProvider } from "../src/platform";
import { STORY_MODELS } from "../src/preview/fixtures";
import { type MockEmailMessage, type MockEmailSeed, mockEmailDemo } from "../src/preview/mock-email";
import { createMockOpenBot } from "./mock-openbot";

function EmailStory(props: { seed: MockEmailSeed; canManage?: boolean }) {
  const previousApi = window.openbot;
  const mock = createMockOpenBot({ email: props.seed });
  window.openbot = mock.api;
  onCleanup(() => {
    mock.dispose();
    window.openbot = previousApi;
  });
  const canManage = props.canManage !== false;
  return (
    <PlatformProvider>
      <div style={{ height: "100vh", "--left-header-height": "38px" }}>
        <EmailScreen
          host={desktopEmailHost("local")}
          canManage={() => canManage}
          features={() => ({ suggest: true, files: true })}
          serverId="local"
          dictation={{}}
          models={() => STORY_MODELS}
          sendShortcut="enter"
        />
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
export const LongInbox: Story = { render: () => <EmailStory seed={longInboxSeed()} /> };
export const Connect: Story = { render: () => <EmailStory seed={{}} /> };
export const MemberWithoutAccount: Story = { render: () => <EmailStory seed={{}} canManage={false} /> };
