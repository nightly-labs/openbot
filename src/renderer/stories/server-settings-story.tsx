import type { GoogleAppsUsage } from "@openbot/contracts/google-apps-usage";
import type { HostReleaseStatus, HostUpdateStatus, ServerAppearance } from "@openbot/contracts/ipc";
import { createSignal, onSettled, snapshot } from "solid-js";
import { fn } from "storybook/test";
import { ServerSettingsModal, type ServerSettingsModalProps } from "../src/features/servers/ServerSettingsModal";
import { STORY_HOST_STATUS, STORY_INVITES, STORY_PRESENCE, STORY_SERVERS } from "../src/preview/fixtures";
import { createMockOpenBot } from "./mock-openbot";
import { SettingsPageStory } from "./settings-page-story";

function storyServer(kind: (typeof STORY_SERVERS)[number]["kind"]) {
  const server = STORY_SERVERS.find((item) => item.kind === kind);
  if (!server) throw new Error(`Story server fixtures need a ${kind} server.`);
  return server;
}

export const STORY_LOCAL_SERVER = storyServer("local");
export const STORY_REMOTE_SERVER = storyServer("remote");

export const serverSettingsArgs = () =>
  ({
    open: true,
    platform: "darwin",
    server: STORY_LOCAL_SERVER,
    hostStatus: STORY_HOST_STATUS,
    members: STORY_PRESENCE.members,
    invites: STORY_INVITES,
    loading: false,
    loadError: null,
    onRetry: fn(async () => undefined),
    onSaveIdentity: fn(async () => undefined),
    onSaveAppearance: fn(async () => undefined),
    onSetPublished: fn(async () => undefined),
    onCreateInvite: fn(async (input) => ({
      id: "invite-story",
      inviteUrl: "https://team.example.com/invite/story",
      expiresAt: "2026-08-29T10:00:00.000Z",
      role: input.role,
      usedAt: null,
      email: input.email ?? null,
      permanent: input.permanent ?? false,
      useCount: 0,
    })),
    onUpdateMember: fn(async () => undefined),
    onRemoveMember: fn(async () => undefined),
    onRevokeInvite: fn(async () => undefined),
    onOpenScreenRecordingSettings: fn(async () => undefined),
    onRecheckScreenRecording: fn(async () => undefined),
  }) satisfies Omit<ServerSettingsModalProps, "page">;

export function ServerSettingsStory(props: {
  settings: Omit<ServerSettingsModalProps, "page">;
  hostUpdate?: HostUpdateStatus;
  hostRelease?: HostReleaseStatus;
  googleAppsUsage?: GoogleAppsUsage;
}) {
  const previous = window.openbot;
  const hostStatus = props.settings.hostStatus;
  const mock = createMockOpenBot({
    ...(hostStatus ? { hostStatus: snapshot(hostStatus) } : {}),
    ...(props.hostUpdate ? { hostUpdate: props.hostUpdate } : {}),
    ...(props.hostRelease ? { hostRelease: props.hostRelease } : {}),
    ...(props.googleAppsUsage ? { googleAppsUsage: props.googleAppsUsage } : {}),
  });
  window.openbot = mock.api;
  onSettled(() => () => {
    mock.dispose();
    window.openbot = previous;
  });
  const [appearance, setAppearance] = createSignal<ServerAppearance | null | undefined>(undefined);
  const server = () => {
    const saved = appearance();
    return saved === undefined ? props.settings.server : { ...props.settings.server, appearance: saved };
  };
  const saveAppearance = async (next: ServerAppearance | null) => {
    await props.settings.onSaveAppearance?.(next);
    setAppearance(next);
  };
  return (
    <SettingsPageStory title="Server settings">
      {(page) => (
        <ServerSettingsModal {...props.settings} server={server()} onSaveAppearance={saveAppearance} page={page()} />
      )}
    </SettingsPageStory>
  );
}
