import type { Channel, ServerSummary } from "@openbot/contracts/ipc";
import { NOTIFICATION_RULES_CAPABILITY } from "@openbot/contracts/team-protocol/notification-rules-v1";
import { Toaster, toast } from "@openbot/ui";
import { DEFAULT_GENERAL_SETTINGS, type GeneralSettingsValue } from "@openbot/ui/features/settings/app-settings";
import { createSignal, onCleanup } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { SettingsModal } from "../src/features/settings/SettingsModal";
import { LayoutProvider } from "../src/layout";
import { PlatformProvider } from "../src/platform";
import { requireFixture, STORY_SERVERS } from "../src/preview/fixtures";
import type { MockChannelSeed } from "../src/preview/mock-channels";
import { createMockOpenBot } from "./mock-openbot";
import { SettingsPageStory } from "./settings-page-story";

const storyLocalServer = requireFixture(STORY_SERVERS[0], "local server");
const storyTeamServer = requireFixture(STORY_SERVERS[1], "team server");
const storyOfflineServer = requireFixture(STORY_SERVERS[2], "offline server");

const storyTeamWithRules: ServerSummary = {
  ...storyTeamServer,
  name: "Acme Studio",
  compatibility: {
    localAppVersion: "0.2.1",
    hostAppVersion: "0.2.1",
    localProtocol: { minimum: 10, maximum: 10 },
    hostProtocol: { minimum: 10, maximum: 10 },
    negotiatedProtocol: 10,
    capabilities: [NOTIFICATION_RULES_CAPABILITY, "agent-notification-levels-v1"],
  },
};

const storyOlderTeam: ServerSummary = {
  ...storyTeamServer,
  name: "Acme Studio",
  compatibility: {
    localAppVersion: "0.2.1",
    hostAppVersion: "0.1.9",
    localProtocol: { minimum: 10, maximum: 10 },
    hostProtocol: { minimum: 10, maximum: 10 },
    negotiatedProtocol: 10,
    capabilities: ["agent-notification-levels-v1"],
  },
};

function storyChannel(id: string, name: string): MockChannelSeed {
  const channel: Channel = {
    id,
    name,
    title: name,
    instructions: "",
    members: [{ agentId: "chief" }, { agentId: "research" }],
    leadAgentId: "chief",
    archived: false,
    revision: 1,
    createdAt: "2026-11-20T09:00:00.000Z",
  };
  return { channel, messages: [] };
}

const storyChannels = [storyChannel("channel-releases", "releases"), storyChannel("channel-support", "support")];

type RulesLoad = "ready" | "loading" | "failed";

function NotificationRulesStory(props: {
  servers: readonly ServerSummary[];
  focusServerId?: string;
  load?: RulesLoad;
}) {
  const previousApi = window.openbot;
  const mock = createMockOpenBot({ channels: storyChannels });
  const load = props.load ?? "ready";
  const getRules = mock.api.agent.getNotificationRules;
  window.openbot = {
    ...mock.api,
    agent: {
      ...mock.api.agent,
      getNotificationRules: (serverId) => {
        if (load === "loading" && serverId !== "local") return new Promise(() => undefined);
        if (load === "failed" && serverId !== "local") return Promise.reject(new Error("The server did not answer."));
        return getRules(serverId);
      },
    },
  };
  onCleanup(() => {
    mock.dispose();
    toast.dismiss();
    if (window.openbot !== previousApi) window.openbot = previousApi;
  });
  const [value, setValue] = createSignal<GeneralSettingsValue>({ ...DEFAULT_GENERAL_SETTINGS });
  return (
    <PlatformProvider>
      <LayoutProvider>
        <SettingsPageStory title="Settings">
          {(page) => (
            <SettingsModal
              page={page()}
              initialTab="notifications"
              open
              value={value()}
              onValueChange={setValue}
              appInfo={{ name: "OpenBot", version: "0.2.1", platform: "darwin", variant: "dev" }}
              servers={props.servers}
              onSetServerNotificationLevel={async () => undefined}
              onSetServerMuted={async () => undefined}
              notificationFocusRequest={props.focusServerId ? { serverId: props.focusServerId, nonce: 1 } : null}
              updateStatus={{
                phase: "idle",
                currentVersion: "0.2.1",
                availableVersion: null,
                progress: null,
                checkedAt: null,
                message: null,
                errorCode: null,
              }}
              onUpdateAction={async () => undefined}
              account={{ id: "user-1", email: "person@example.com", name: "Norbert", avatarUrl: null }}
              onUpdateAccountName={async () => undefined}
              onUpdateAccountAvatar={async () => undefined}
              onSetChatColor={async () => undefined}
            />
          )}
        </SettingsPageStory>
      </LayoutProvider>
      <Toaster />
    </PlatformProvider>
  );
}

const meta = {
  title: "Settings/Notification rules",
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => <NotificationRulesStory servers={[storyLocalServer, storyTeamWithRules]} />,
};

export const PanelOpen: Story = {
  render: () => (
    <NotificationRulesStory servers={[storyLocalServer, storyTeamWithRules]} focusServerId={storyLocalServer.id} />
  ),
};

export const ServerWithoutRules: Story = {
  render: () => <NotificationRulesStory servers={[storyLocalServer, storyOlderTeam, storyOfflineServer]} />,
};

export const Loading: Story = {
  render: () => <NotificationRulesStory servers={[storyLocalServer, storyTeamWithRules]} load="loading" />,
};

export const LoadFailed: Story = {
  render: () => <NotificationRulesStory servers={[storyLocalServer, storyTeamWithRules]} load="failed" />,
};
