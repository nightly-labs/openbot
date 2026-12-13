import type { AgentStatus, ProviderRuntimeStatus } from "@openbot/contracts/ipc";
import { Toaster, toast } from "@openbot/ui";
import { merge, onCleanup } from "solid-js";
import { fn } from "storybook/test";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { hostSetupProviderProps } from "../src/features/onboarding/host-setup-provider-props";
import { ServerOnboarding } from "../src/features/onboarding/ServerOnboarding";
import type { HostProviderSettings } from "../src/features/settings/ProviderSettingsSection";
import { STORY_AGENT_STATUS } from "./fixtures";
import {
  FakeProviderDownloads,
  lazyProviderAgentStatus,
  lazyProviders,
  MockedOnboardingApi,
} from "./onboarding-fixture";
import { createFakeConnection } from "./provider-connection-fixture";

const newHostStatus: AgentStatus = {
  ...STORY_AGENT_STATUS,
  phase: "blocked",
  providers: [
    { id: "codex", state: "sign-in-required", version: "0.149.1", message: null },
    { id: "claude", state: "sign-in-required", version: "2.1.263", message: null },
    { id: "grok", state: "sign-in-required", version: "1.0.22", message: null },
    { id: "opencode", state: "sign-in-required", version: "1.18.27", message: null },
  ],
  capabilities: { ...STORY_AGENT_STATUS.capabilities, chat: "unavailable" },
};

const connectedHostStatus: AgentStatus = {
  ...newHostStatus,
  phase: "ready",
  providers: (newHostStatus.providers ?? []).map((provider) =>
    provider.id === "claude" ? { ...provider, state: "available", email: "person@example.com" } : provider,
  ),
};

const ready = (version: string): ProviderRuntimeStatus => ({ phase: "ready", progress: 100, message: null, version });

function host(agentStatus: () => AgentStatus): HostProviderSettings {
  return {
    get agentStatus() {
      return agentStatus();
    },
    providerRuntimeStatuses: {
      codex: ready("0.149.1"),
      claude: ready("2.1.263"),
      grok: ready("1.0.22"),
      opencode: ready("1.18.27"),
    },
    customProviders: [],
    connection: createFakeConnection({ connect: ["codex", "claude", "grok"], alternative: [], finishAfterMs: 0 }),
  };
}

type ServerOnboardingProps = Parameters<typeof ServerOnboarding>[0];

function Story(props: {
  agentStatus: AgentStatus;
  onContinue: ServerOnboardingProps["onContinue"];
  onClose: ServerOnboardingProps["onClose"];
}) {
  onCleanup(() => toast.dismiss());
  return (
    <div style={{ height: "100vh" }}>
      <ServerOnboarding
        serverName="Ada’s server"
        setup={hostSetupProviderProps(host(() => props.agentStatus))}
        onContinue={props.onContinue}
        onClose={props.onClose}
      />
      <Toaster />
    </div>
  );
}

const meta = {
  title: "Setup/ServerOnboarding",
  component: Story,
  args: { agentStatus: newHostStatus, onContinue: fn(), onClose: fn() },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Story>;

export default meta;
type StoryEntry = StoryObj<typeof meta>;

const freeInstalled: AgentStatus = {
  ...lazyProviderAgentStatus,
  providers: lazyProviders.map((option) =>
    option.id === "opencode" ? { ...option, state: "sign-in-required", version: "1.18.27" } : option,
  ),
};

export const ProviderSetup: StoryEntry = {
  render: (args) => (
    <MockedOnboardingApi>
      <FakeProviderDownloads
        initialAgentStatus={freeInstalled}
        failGrokOnce
        render={(settings) => (
          <ServerOnboarding
            serverName="OpenBot"
            setup={hostSetupProviderProps(settings)}
            onContinue={args.onContinue}
            onClose={args.onClose}
          />
        )}
      />
    </MockedOnboardingApi>
  ),
};

export const CustomProviderDownload: StoryEntry = {
  render: (args) => (
    <MockedOnboardingApi>
      <FakeProviderDownloads
        render={(settings) => {
          const setup = hostSetupProviderProps(
            merge(settings, {
              customProviders: [
                {
                  id: "studio-local",
                  name: "Studio Local",
                  baseUrl: "http://127.0.0.1:11434/v1",
                  hasApiKey: false,
                  models: [{ id: "qwen3-coder:30b", name: "Qwen3 Coder 30B" }],
                },
              ],
              onAddCustomProvider: fn(async () => "restarted" as const),
            }),
          );
          return (
            <ServerOnboarding serverName="OpenBot" setup={setup} onContinue={args.onContinue} onClose={args.onClose} />
          );
        }}
      />
    </MockedOnboardingApi>
  ),
};

export const NothingConnected: StoryEntry = {};

export const Connected: StoryEntry = {
  args: { agentStatus: connectedHostStatus },
};
