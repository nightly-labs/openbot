import type { ServerSummary } from "@openbot/contracts/ipc";
import { MARKETPLACE_INSTALL_PIN_CAPABILITY } from "@openbot/contracts/team-protocol/current";
import { Toaster } from "@openbot/ui";
import { X_APP_ID } from "@openbot/ui/features/marketplace/marketplace-model";
import type { MarketplaceNavigation, MarketplaceTab } from "@openbot/ui/features/marketplace/marketplace-view";
import { createSignal, onCleanup } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { createConversationController } from "../src/features/conversation/conversation-controller";
import { ConversationControllerProvider } from "../src/features/conversation/conversation-controller-context";
import {
  requireFixture,
  STORY_AGENT_SUMMARIES,
  STORY_MARKETPLACE_AGENTS,
  STORY_MARKETPLACE_PLUGINS,
  STORY_MARKETPLACE_SKILLS,
  STORY_MCP_SERVERS,
  STORY_SERVERS,
} from "../src/preview/fixtures";
import { createMockOpenBot } from "../src/preview/mock-openbot";
import { MarketplaceOverlay } from "../src/WorkspaceOverlayViews";
import { APP_LISTING, FROST_LISTING, RELEASE } from "./marketplace-community-data";
import { FeedbackMap } from "./marketplace-community-feedback";
import { LOCAL_SKILL, MarketplaceStory, type StoryProps } from "./marketplace-story-support";
import { CONNECT_OUTCOMES } from "./mcp-connect-stage";

const meta = {
  title: "Settings/Marketplace",
  component: MarketplaceStory,
  args: { outcome: "connects" },
  argTypes: { outcome: { control: "select", options: CONNECT_OUTCOMES } },
  parameters: {
    layout: "fullscreen",
    a11y: { test: "error" },
    viewport: {
      options: {
        marketplaceDesktop: { name: "Marketplace — 1280 × 880", styles: { width: "1280px", height: "880px" } },
        marketplaceNarrow: { name: "Marketplace — 720 × 780", styles: { width: "720px", height: "780px" } },
      },
    },
  },
} satisfies Meta<typeof MarketplaceStory>;

export default meta;
type Story = StoryObj<typeof meta>;

const tab = (value: MarketplaceTab) => (nav: MarketplaceNavigation) =>
  nav.set((draft) => {
    draft.tab = value;
  });

const at = (start: (nav: MarketplaceNavigation) => void, props: Omit<StoryProps, "start"> = {}): Story => ({
  render: (args) => <MarketplaceStory {...props} outcome={args.outcome} start={start} />,
});

export const Apps: Story = {};

export const Narrow: Story = { parameters: { viewport: { defaultViewport: "marketplaceNarrow" } } };

export const Agents = at(tab("agents"));

export const CommunityApp = at((nav) => nav.show("apps", { kind: "community", id: APP_LISTING.id }));

export const Dashboards = at(tab("dashboards"));

export const Dashboard = at((nav) => nav.show("dashboards", { kind: "community", id: RELEASE.id }));

export const Themes = at(tab("themes"));

export const Submit = at((nav) =>
  nav.set((draft) => {
    draft.submissionDialog = { mode: "new", kind: "app" };
  }),
);

export const Submission = at((nav) => nav.show("dashboards", { kind: "submission", id: RELEASE.id }));

export const RetrySubmissions = at(tab("apps"), { submissionLoadFailed: true });

export const ChangesRequested = at((nav) => nav.show("themes", { kind: "submission", id: FROST_LISTING.id }));

export const NewVersion = at((nav) => {
  nav.show("dashboards", { kind: "submission", id: RELEASE.id });
  nav.set((draft) => {
    draft.submissionDialog = { mode: "version", id: RELEASE.id };
  });
});

export const Feedback: Story = { name: "Feedback map", render: () => <FeedbackMap /> };

export const PluginApp = at((nav) => {
  nav.go({ kind: "app", id: STORY_MARKETPLACE_PLUGINS[0]?.slug ?? "" });
});

const plugin = (slug: string) => (nav: MarketplaceNavigation) => nav.go({ kind: "app", id: slug });

export const PluginKey = at(plugin("resend"), { held: { resend: "connected" } });

export const PluginKeyConnect = at(plugin("resend"), { held: {} });

export const PluginSignInNeeded = at(plugin("notion"), { held: { notion: "signInNeeded" } });

export const PluginAccounts = at(plugin("notion"), {
  accounts: {
    notion: [
      { id: "notion-work", name: "Notion Work", signInNeeded: false, signedIn: true, renamable: true },
      { id: "notion-personal", name: "Notion Personal", signInNeeded: false, signedIn: true, renamable: true },
      { id: "notion-client", name: "Notion Acme", signInNeeded: true, signedIn: true, renamable: true },
    ],
  },
});

export const PluginComposio = at(plugin("composio"), { catalog: ["composio"], held: {} });

export const PluginDesktop = at(plugin("figma"), { held: { figma: "connected" } });

export const PluginAppleApps = at(plugin("apple-apps"), { macOS: true });

export const PluginAppleAppsConnected = at(plugin("apple-apps"), {
  macOS: true,
  held: { "apple-apps": "connected" },
});

export const OnePassword = at((nav) => {
  nav.go({ kind: "app", id: "onepassword" });
});

export const GitHub = at((nav) => {
  nav.go({ kind: "app", id: "github" });
});

export const CustomServer = at((nav) => {
  nav.go({ kind: "app", id: `custom:${STORY_MCP_SERVERS[0]?.id ?? ""}` });
});

export const CustomServerSignInApp = at(
  (nav) => {
    nav.go({ kind: "app", id: `custom:${STORY_MCP_SERVERS[1]?.id ?? ""}` });
  },
  { signInAppNeeded: true },
);

export const CustomServerOff = at((nav) => nav.go({ kind: "appGroup", category: "other" }), {
  startServers: [
    ...STORY_MCP_SERVERS.slice(0, 1),
    {
      id: "mcp-moved-notes",
      name: "Moved Notes Server",
      transport: "http",
      enabled: false,
      command: "",
      args: [],
      env: [],
      envPassthrough: [],
      workingDirectory: "",
      url: "https://mcp.example.com/notes",
      headers: [],
    },
  ],
});

export const CustomServerAdd = at((nav) => {
  nav.go({ kind: "server", id: null });
});

export const CustomServerEdit = at((nav) => {
  nav.go({ kind: "server", id: STORY_MCP_SERVERS[0]?.id ?? "" });
});

export const Skills = at(tab("skills"));

export const SkillsFirstUse = at(tab("skills"), { noSkills: true });

export const SkillGroup = at((nav) => {
  tab("skills")(nav);
  nav.go({ kind: "skillGroup", group: "coding" });
});

const firstSkillPage = (nav: MarketplaceNavigation) => {
  const listing = STORY_MARKETPLACE_SKILLS[0];
  tab("skills")(nav);
  if (listing) nav.go({ kind: "skill", listing });
};

export const SkillPage = at(firstSkillPage, { manyAgents: true });

export const LocalSkillPage = at((nav) => {
  tab("skills")(nav);
  nav.go({ kind: "localSkill", skillId: LOCAL_SKILL.skillId });
});

export const SkillAgentsDialog = at(firstSkillPage, {
  manyAgents: true,
  dialogSkill: STORY_MARKETPLACE_SKILLS[0]?.id ?? "",
});

export const AgentPage = at((nav) => {
  const listing = STORY_MARKETPLACE_AGENTS[0];
  tab("agents")(nav);
  if (listing) nav.go({ kind: "agent", listing });
});

export const NoMatch = at((nav) =>
  nav.set((draft) => {
    draft.query = "no listing has this name";
  }),
);

export const EmptyCatalog = at(tab("agents"), { empty: true });

export const Member: Story = { args: { member: true } };

function JoinedMarketplace(props: { serverRole: "member" | "owner" }) {
  const previous = window.openbot;
  const mock = createMockOpenBot();
  window.openbot = mock.api;
  onCleanup(() => {
    mock.dispose();
    window.openbot = previous;
  });
  const server: ServerSummary = {
    ...requireFixture(
      STORY_SERVERS.find((item) => item.kind === "remote"),
      "remote server",
    ),
    role: props.serverRole,
    active: true,
    compatibility: {
      localAppVersion: "1.0.0",
      hostAppVersion: "1.0.0",
      localProtocol: { minimum: 10, maximum: 10 },
      hostProtocol: { minimum: 10, maximum: 10 },
      negotiatedProtocol: 10,
      capabilities:
        props.serverRole === "member"
          ? ["skills-admin-v1", "agent-install-v1", MARKETPLACE_INSTALL_PIN_CAPABILITY]
          : ["skills-admin-v1", "agent-install-v1"],
    },
  };
  const [open, setOpen] = createSignal(true);
  const controller = createConversationController({ onTypingChange: () => {} }, false);
  return (
    <ConversationControllerProvider controller={controller}>
      <MarketplaceOverlay
        accountId="storybook"
        open={open()}
        onOpenChange={setOpen}
        server={server}
        agents={STORY_AGENT_SUMMARIES}
        activeAgentId={STORY_AGENT_SUMMARIES[0]?.id ?? ""}
        composerAvailable={false}
        onOpenAgent={() => {}}
        onOpenDashboardPage={() => {}}
        onAgentInstalled={() => {}}
        onPluginSlugConsumed={() => {}}
      />
      <Toaster />
    </ConversationControllerProvider>
  );
}

export const JoinedMember: Story = { render: () => <JoinedMarketplace serverRole="member" /> };

export const JoinedOlderHost: Story = { render: () => <JoinedMarketplace serverRole="owner" /> };

export const MemberPluginApp = at(plugin("cloudflare"), {
  catalog: ["cloudflare"],
  member: true,
  held: {},
  blocked: { reason: "member", host: "Studio" },
});

export const PluginAppChecking = at(plugin("cloudflare"), {
  catalog: ["cloudflare"],
  member: true,
  held: {},
  blocked: { reason: "checking" },
});

const connector = (id: string) => at((nav) => nav.go({ kind: "app", id }), { connected: true });

export const XApp = at((nav) => nav.go({ kind: "app", id: X_APP_ID }));

export const XAppSetup = at((nav) => nav.go({ kind: "app", id: X_APP_ID, setup: true }));

export const XAppAdded = at((nav) => nav.go({ kind: "app", id: X_APP_ID }), { xAgent: true });

export const SlackConnected = connector("slack");

export const TelegramConnected = connector("telegram");

export const OnePasswordConnected = connector("onepassword");

export const BitwardenConnected = connector("bitwarden");
