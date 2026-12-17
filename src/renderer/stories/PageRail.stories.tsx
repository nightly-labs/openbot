import type { CreditsState } from "@openbot/contracts/credits";
import type { MachineMetrics } from "@openbot/contracts/ipc";
import {
  type AccountUsageProviderRow,
  type AccountUsageWindowRow,
  accountUsageProviderRows,
} from "@openbot/ui/features/account/account-usage-view";
import { createRailCreditMove, creditsRailMenu } from "@openbot/ui/features/credits/credits-store";
import { RailMoveCreditsDialog } from "@openbot/ui/features/credits/MoveCreditsDialog";
import { ServerMenu } from "@openbot/ui/features/servers/ServerMenu";
import { HelpMenu } from "@openbot/ui/features/updates/HelpMenu";
import {
  type CustomAgentUsageRailRow,
  type MediaCreditsRailRow,
  PageRail,
  type PageRailHideableItem,
  type PageRailPage,
  type PageRailPinnablePage,
  type PageRailProps,
} from "@openbot/ui/features/window/PageRail";
import { useText } from "@openbot/ui/text";
import { createMemo, createSignal, Show } from "solid-js";
import { fn } from "storybook/test";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { createMockCredits } from "../src/preview/mock-credits";
import { STORY_SERVERS } from "./fixtures";

const nowSeconds = Math.floor(Date.now() / 1_000);

const GB = 1024 ** 3;

type ServerLoad = "normal" | "warning" | "high";

const SERVER_LOADS = {
  normal: { memoryAvailableGb: 4.6, cpuPercent: 23 },
  warning: { memoryAvailableGb: 1.5, cpuPercent: 61 },
  high: { memoryAvailableGb: 0.4, cpuPercent: 93 },
} as const satisfies Record<ServerLoad, { memoryAvailableGb: number; cpuPercent: number }>;

function serverMetrics(load: ServerLoad): MachineMetrics {
  return {
    diskUsedBytes: 31 * GB,
    diskFreeBytes: 45 * GB,
    diskTotalBytes: 76 * GB,
    memoryAvailableBytes: Math.round(SERVER_LOADS[load].memoryAvailableGb * GB),
    memoryTotalBytes: 8 * GB,
    cpuPercent: SERVER_LOADS[load].cpuPercent,
    cpuMillicores: 4000,
    checkedAt: "2026-12-11T12:00:00.000Z",
  };
}

const usageRows = accountUsageProviderRows({
  limits: [
    {
      id: "codex",
      primary: { usedPercent: 28, windowDurationMins: 300, resetsAt: nowSeconds + 2 * 3_600 },
      secondary: { usedPercent: 15, windowDurationMins: 10_080, resetsAt: nowSeconds + 4 * 86_400 },
    },
    {
      id: "cursor",
      primary: { usedPercent: 37, windowDurationMins: 43_200, resetsAt: nowSeconds + 18 * 86_400 },
      secondary: { usedPercent: 82, windowDurationMins: 43_200, resetsAt: nowSeconds + 18 * 86_400 },
      tertiary: { usedPercent: 60, windowDurationMins: 43_200, resetsAt: nowSeconds + 18 * 86_400 },
    },
  ],
});

const sharedQuotaRows = accountUsageProviderRows({
  limits: [
    {
      id: "grok",
      primary: null,
      secondary: { usedPercent: 64, windowDurationMins: 10_080, resetsAt: nowSeconds + 3 * 86_400 },
    },
    {
      id: "cursor",
      primary: { usedPercent: 64, windowDurationMins: 43_200, resetsAt: nowSeconds + 18 * 86_400 },
      secondary: null,
      sharedQuotaWith: "grok",
    },
  ],
});

const readFailedRows = accountUsageProviderRows({
  limits: [
    {
      id: "codex",
      primary: { usedPercent: 28, windowDurationMins: 300, resetsAt: nowSeconds + 2 * 3_600 },
      secondary: { usedPercent: 15, windowDurationMins: 10_080, resetsAt: nowSeconds + 4 * 86_400 },
    },
    { id: "grok", primary: null, secondary: null, readFailed: true },
  ],
});

const account = (id: string, label: string) =>
  ({ id, label, email: `${label.toLowerCase()}@example.com`, state: "connected", message: null }) as const;
const window5h = (usedPercent: number) => ({ usedPercent, windowDurationMins: 300, resetsAt: nowSeconds + 7_200 });
const windowWeek = (usedPercent: number) => ({
  usedPercent,
  windowDurationMins: 10_080,
  resetsAt: nowSeconds + 4 * 86_400,
});

const manyAccountRows = accountUsageProviderRows(
  {
    limits: [
      { id: "codex", primary: window5h(28), secondary: windowWeek(41) },
      { id: "codex", accountId: "a1a2b3c4d5e6f7081", primary: window5h(74), secondary: windowWeek(58) },
      { id: "codex", accountId: "a2a2b3c4d5e6f7082", primary: window5h(6), secondary: windowWeek(12) },
      { id: "claude", primary: window5h(91), secondary: windowWeek(64) },
      { id: "claude", accountId: "a3a2b3c4d5e6f7083", primary: window5h(35), secondary: windowWeek(20) },
      { id: "claude", accountId: "a4a2b3c4d5e6f7084", primary: window5h(52), secondary: windowWeek(97) },
      { id: "grok", primary: null, secondary: windowWeek(22) },
      { id: "cursor", primary: windowWeek(37), secondary: windowWeek(82) },
      { id: "antigravity", primary: window5h(15), secondary: windowWeek(30) },
      { id: "kimi", primary: window5h(44), secondary: windowWeek(18) },
    ],
  },
  [
    {
      id: "codex",
      state: "available",
      accounts: [
        account("default", "Personal"),
        account("a1a2b3c4d5e6f7081", "Work"),
        account("a2a2b3c4d5e6f7082", "Client"),
      ],
    },
    {
      id: "claude",
      state: "available",
      accounts: [
        account("default", "Personal"),
        account("a3a2b3c4d5e6f7083", "Team"),
        account("a4a2b3c4d5e6f7084", "Client"),
      ],
    },
  ],
);

const heldModel: AccountUsageWindowRow = {
  label: "GPT-6.3 Astra",
  remainingPercent: 0,
  tone: "critical",
  durationMins: null,
  resetsAt: null,
  resetsAtLabel: null,
  limitReached: true,
};
const withHeldModel = (row: AccountUsageProviderRow): AccountUsageProviderRow =>
  row.provider === "codex" && row.accountId === null
    ? { ...row, windows: [...row.windows, heldModel], ringWindows: [heldModel], remainingPercent: 0, tone: "critical" }
    : row;
const modelLimitRows = accountUsageProviderRows({
  limits: [
    { id: "codex", primary: window5h(38), secondary: windowWeek(20) },
    { id: "claude", primary: window5h(100), secondary: windowWeek(64) },
  ],
}).map(withHeldModel);
const manyAccountModelLimitRows = manyAccountRows.map(withHeldModel);
const customAgentUsage: CustomAgentUsageRailRow[] = [
  { id: "devin", name: "Devin", text: "Plan: Team\nACUs used this cycle: 42 of 250\nThe cycle resets in 12 days." },
];

const teamCredits: MediaCreditsRailRow[] = [
  { key: "sunra", provider: "sunra", name: "Sunra", available: 120, quota: 500 },
];

const personalCredits: MediaCreditsRailRow[] = [
  { key: "sunra", provider: "sunra", name: "Sunra", available: 2140, quota: null },
];

const bothCredits: MediaCreditsRailRow[] = [
  ...teamCredits,
  { key: "higgsfield", provider: "higgsfield", name: "Higgsfield", available: 860, quota: null, number: 1 },
];

const twoAccountCredits: MediaCreditsRailRow[] = [
  { key: "higgsfield:first", provider: "higgsfield", name: "Higgsfield", available: 860, quota: null, number: 1 },
  { key: "higgsfield:second", provider: "higgsfield", name: "Higgsfield 2", available: 95, quota: null, number: 2 },
];

const lowCredits: MediaCreditsRailRow[] = [
  { key: "sunra", provider: "sunra", name: "Sunra", available: 140, quota: 2000 },
  { key: "higgsfield", provider: "higgsfield", name: "Higgsfield", available: 0, quota: null },
];

const creditTeam = [{ kind: "remote", id: "team", active: true }] as const;

function previewWallet(balance: number, name?: string) {
  const state: CreditsState = {
    available: true,
    currency: "eur",
    currencies: ["eur"],
    balance: name ? 0 : balance,
    servers: name ? [{ serverId: "team", name, role: "owner", balance }] : [],
  };
  return creditsRailMenu({ state, onRefresh: fn() }, creditTeam);
}

function RailPreview(props: {
  updateReady?: boolean;
  logo?: PageRailProps["logo"];
  customAgentUsage?: readonly CustomAgentUsageRailRow[];
  usageRows?: PageRailProps["usageRows"];
  mediaCredits?: readonly MediaCreditsRailRow[];
  creditBalance?: number | undefined;
  creditWallet?: PageRailProps["creditWallet"];
  creditAgents?: boolean;
  creditAsk?: boolean;
  creditMove?: boolean;
  creditWalletName?: string | undefined;
  onCreditMove?: PageRailProps["onCreditMove"];
  hiddenItems?: readonly PageRailHideableItem[];
  crm?: boolean;
  serverLoad?: ServerLoad;
}) {
  const { t } = useText();
  const [current, setCurrent] = createSignal<PageRailPage | null>("agents");
  const [pinned, setPinned] = createSignal<readonly PageRailPinnablePage[]>(props.crm ? ["usage", "crm"] : ["usage"]);
  const [creditAgents, setCreditAgents] = createSignal(props.creditAgents);
  const [creditAsk, setCreditAsk] = createSignal(props.creditAsk);
  const [hidden, setHidden] = createSignal<readonly PageRailHideableItem[]>(props.hiddenItems ?? []);
  const [paceShown, setPaceShown] = createSignal<readonly string[]>([]);
  function crmAction(): (() => void) | undefined {
    if (!props.crm) return undefined;
    return () => setCurrent("crm");
  }
  function crmConnectorsAction(): (() => void) | undefined {
    if (!props.crm) return undefined;
    return () => setCurrent("crm");
  }
  const wallet = createMemo(
    () =>
      props.creditWallet ??
      (props.creditBalance === undefined ? null : previewWallet(props.creditBalance, props.creditWalletName)),
  );
  function creditsAction(): (() => void) | undefined {
    if (!wallet()) return undefined;
    return () => setCurrent("credits");
  }
  return (
    <div class="app-window" style={{ height: "100vh" }}>
      <div style={{ display: "flex" }}>
        <PageRail
          hidden={false}
          current={current()}
          pinned={pinned()}
          onPinChange={(page, pin) =>
            setPinned((pages) => (pin ? [...pages, page] : pages.filter((other) => other !== page)))
          }
          usageRows={props.usageRows ?? usageRows}
          usagePace={{
            shown: paceShown(),
            onChange: (key, shown) =>
              setPaceShown((keys) => (shown ? [...keys, key] : keys.filter((other) => other !== key))),
          }}
          customAgentUsage={props.customAgentUsage}
          serverResources={
            props.serverLoad
              ? { title: "Hetzner VPS", metrics: serverMetrics(props.serverLoad), onOpenChange: fn() }
              : undefined
          }
          mediaCredits={props.mediaCredits}
          onMediaCredits={fn()}
          onAgents={() => setCurrent("agents")}
          onSchedule={() => setCurrent("schedule")}
          onUsage={() => setCurrent("usage")}
          onCrm={crmAction()}
          onCrmConnectors={crmConnectorsAction()}
          onCredits={creditsAction()}
          creditWallet={wallet()}
          creditAgents={creditAgents()}
          onCreditAgentsChange={creditAgents() === undefined ? undefined : setCreditAgents}
          creditAsk={creditAsk()}
          onCreditAskChange={creditAsk() === undefined ? undefined : setCreditAsk}
          onCreditMove={props.onCreditMove ?? (props.creditMove ? fn() : undefined)}
          hiddenItems={hidden()}
          onHiddenChange={(item, hide) =>
            setHidden((items) => (hide ? [...items, item] : items.filter((other) => other !== item)))
          }
          onMarketplace={fn()}
          onSettings={() => setCurrent("settings")}
          settingsNotice={props.updateReady ? t("account.update.ready") : undefined}
          logo={props.logo}
          server={
            <ServerMenu
              rail
              serverName={STORY_SERVERS.find((server) => server.active)?.name ?? ""}
              servers={STORY_SERVERS}
              view="menu"
              onViewChange={fn()}
              onSelect={fn()}
              onAdd={fn()}
              onSetMuted={fn()}
              onOpenNotificationSettings={fn()}
              onOpenSettings={fn()}
            />
          }
          help={
            <HelpMenu
              news={[]}
              triggerClass="window-rail-button"
              onOpenWhatsNew={fn()}
              onOpenChangelog={fn()}
              onOpenGuides={fn()}
              onOpenDiscord={fn()}
              onReportProblem={fn()}
              onSendFeedback={fn()}
            />
          }
        />
      </div>
    </div>
  );
}

function CreditMovePreview(props: { personal: number; server: number }) {
  const calls = createMockCredits({
    balance: props.personal,
    servers: [{ serverId: "team", name: "OpenBot team", role: "owner", balance: props.server }],
  });
  const [state, setState] = createSignal<CreditsState | null>(null);
  void calls.getState().then(setState);
  const wallet = createMemo(() => creditsRailMenu({ state: state(), onRefresh: fn() }, creditTeam));
  const creditMove = createRailCreditMove(wallet);
  return (
    <>
      <RailPreview creditWallet={wallet()} creditAgents creditAsk onCreditMove={creditMove.open} />
      <Show when={creditMove.current()}>
        {(move) => (
          <RailMoveCreditsDialog
            calls={() => calls}
            credits={move().credits}
            server={move().server}
            direction={move().direction}
            onChange={setState}
            onClose={creditMove.close}
          />
        )}
      </Show>
    </>
  );
}

const meta = {
  title: "Window/PageRail",
  component: RailPreview,
} satisfies Meta<typeof RailPreview>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SettingsNotice: Story = {
  args: { updateReady: true },
};

export const CustomAgentUsage: Story = {
  args: { customAgentUsage },
};

export const SharedQuota: Story = {
  args: { usageRows: sharedQuotaRows },
};

export const UsageReadFailed: Story = {
  args: { usageRows: readFailedRows },
};

export const ManyAccounts: Story = {
  args: { usageRows: manyAccountRows },
};

export const ModelLimitReached: Story = {
  args: { usageRows: modelLimitRows },
};

export const ManyAccountsModelLimitReached: Story = {
  args: { usageRows: manyAccountModelLimitRows },
};

export const WebLogo: Story = {
  args: { logo: { variant: "production", href: "/" } },
};

export const DesktopLogo: Story = {
  args: { logo: { variant: "production" } },
};

export const Credits: Story = {
  args: { creditBalance: 1250 },
};

export const CreditsAdmin: Story = {
  args: {
    creditBalance: 1250,
    creditAgents: true,
    creditAsk: true,
    creditMove: true,
    creditWalletName: "Studio server",
  },
};

export const CreditsMember: Story = {
  args: { creditBalance: 1250, creditAsk: false },
};

export const CreditsHundredThousand: Story = {
  args: {
    creditBalance: 100_000,
    creditAgents: true,
    creditAsk: true,
    creditMove: true,
    creditWalletName: "OpenBot team",
  },
};

export const CreditsMove: Story = {
  render: () => <CreditMovePreview personal={100_000} server={1_799.5} />,
};

export const CreditsAgentsOff: Story = {
  args: { creditBalance: 1250, creditAgents: false },
};

export const CreditsLarge: Story = {
  args: { creditBalance: 48_250.5, creditAgents: true },
};

export const HiddenItems: Story = {
  args: { creditBalance: 1250, hiddenItems: ["marketplace", "help"] },
};

export const MediaCreditsQuota: Story = {
  args: { mediaCredits: teamCredits },
};

export const MediaCreditsPersonal: Story = {
  args: { mediaCredits: personalCredits },
};

export const MediaCreditsTwoServices: Story = {
  args: { mediaCredits: bothCredits },
};

export const MediaCreditsTwoAccounts: Story = {
  args: { mediaCredits: twoAccountCredits },
};

export const MediaCreditsLow: Story = {
  args: { mediaCredits: lowCredits },
};

export const CrmMenu: Story = {
  args: { crm: true },
};

export const ServerResources: Story = {
  args: { serverLoad: "normal", hiddenItems: [] },
};

export const ServerResourcesHiddenUntilHigh: Story = {
  args: { serverLoad: "normal", hiddenItems: ["serverResources"] },
};

export const ServerResourcesWarning: Story = {
  args: { serverLoad: "warning", hiddenItems: [] },
};

export const ServerResourcesHigh: Story = {
  args: { serverLoad: "high", hiddenItems: ["serverResources"] },
};
