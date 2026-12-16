import type { CreditServerWallet } from "@openbot/contracts/credits";
import type { ServerSummary } from "@openbot/contracts/ipc";
import { untrack } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { App } from "../src/App";
import { useI18n } from "../src/i18n-context";
import { createMockCredits } from "../src/preview/mock-credits";
import { createMockOpenBot } from "../src/preview/mock-openbot";
import { OpenBotPlayground } from "../src/preview/OpenBotPlayground";
import { STORY_HOST_STATUS, STORY_SERVERS } from "./fixtures";

const local = { serverId: "local-host", name: "Local computer", role: "owner", balance: 0 } as const;
const servers: CreditServerWallet[] = [
  local,
  { serverId: "team", name: "OpenBot team", role: "owner", balance: 1799.5 },
  { serverId: "design", name: "Design team", role: "member", balance: 300 },
  { serverId: "research", name: "Research server", role: "owner", balance: 0 },
  { serverId: "studio", name: "Film studio", role: "owner", balance: 925 },
  { serverId: "engineering", name: "Engineering", role: "admin", balance: 112.5 },
  { serverId: "support", name: "Support", role: "member", balance: 0 },
  { serverId: "marketing", name: "Marketing", role: "owner", balance: 0 },
  { serverId: "sales", name: "Sales", role: "member", balance: 56 },
  { serverId: "home", name: "Home server", role: "owner", balance: 20 },
];

const empty = servers.map((wallet) => ({ ...wallet, balance: 0 }));

function CreditWorkspace(props: { wallets: CreditServerWallet[]; personal: number; welcome?: number }) {
  const { language } = useI18n();
  return (
    <OpenBotPlayground
      dependencies={{
        createMock: () => {
          const mock = createMockOpenBot({
            languagePreference: { language: untrack(language) },
            hostStatus: { ...STORY_HOST_STATUS, serverId: local.serverId, serverName: local.name },
            servers: (props.wallets.length ? props.wallets : [local]).map((wallet): ServerSummary => {
              const base = STORY_SERVERS[0];
              if (wallet.serverId === local.serverId) return { ...base, name: local.name };
              return {
                ...base,
                kind: "remote",
                id: wallet.serverId,
                name: wallet.name,
                active: false,
                role: wallet.role,
              };
            }),
          });
          mock.api.credits = createMockCredits({
            balance: props.personal,
            welcome: props.welcome ?? 0,
            servers: props.wallets.map((wallet) => ({ ...wallet })),
          });
          return mock;
        },
        renderApp: () => <App />,
      }}
    />
  );
}

const meta = {
  title: "Account/Credits/Server balances",
  parameters: { layout: "fullscreen" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const TenServers: Story = {
  render: () => <CreditWorkspace wallets={servers} personal={640.5} />,
};

export const OnePersonalServer: Story = {
  render: () => <CreditWorkspace wallets={[{ ...local, personalCredits: true }]} personal={640.5} />,
};

export const PersonalAndServerCredits: Story = {
  render: () => <CreditWorkspace wallets={[{ ...local, personalCredits: true, balance: 40.5 }]} personal={600} />,
};

export const OneSharedServer: Story = {
  render: () => <CreditWorkspace wallets={[local]} personal={640.5} />,
};

export const OneServerWithCredits: Story = {
  render: () => (
    <CreditWorkspace
      wallets={empty.map((wallet) => (wallet.serverId === "home" ? { ...wallet, balance: 140 } : wallet))}
      personal={0}
    />
  ),
};

export const AllEmpty: Story = {
  render: () => <CreditWorkspace wallets={empty} personal={0} />,
};

export const PersonalAccount: Story = {
  render: () => <CreditWorkspace wallets={[]} personal={640.5} />,
};

export const WelcomeCredits: Story = {
  render: () => <CreditWorkspace wallets={servers.slice(0, 3)} personal={70} welcome={50} />,
};
