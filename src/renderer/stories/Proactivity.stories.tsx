import type { ServerSummary } from "@openbot/contracts/ipc";
import {
  defaultFollowUpSettings,
  FOLLOW_UPS_CAPABILITY,
  type FollowUpItem,
  type FollowUpSnapshot,
} from "@openbot/contracts/team-protocol/follow-ups-v1";
import {
  ASSISTANCE_CAPABILITY,
  defaultAssistanceSettings,
} from "@openbot/contracts/team-protocol/proactive-assistance-v1";
import { onSettled, untrack } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { useI18n } from "../src/i18n-context";
import { STORY_AGENTS, STORY_SERVERS, STORY_SNAPSHOTS } from "../src/preview/fixtures";
import type { MockOpenBotControls, MockOpenBotOptions } from "../src/preview/mock-openbot";
import { PrototypeApp } from "./prototype-support";

const meta = {
  title: "Settings/Proactivity",
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;
type Example =
  | "empty"
  | "busy"
  | "offline"
  | "many"
  | "limited"
  | "mixed"
  | "unsupported"
  | "sign-in"
  | "pending"
  | "many-mixed";

function example(scenario: Example): MockOpenBotOptions {
  const now = new Date();
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const at = (days: number, hour: number) => {
    const date = new Date(now);
    date.setDate(now.getDate() + days);
    date.setHours(hour, 0, 0, 0);
    return date.toISOString();
  };
  const limited = scenario === "limited";
  const legacy = scenario === "mixed" || scenario === "unsupported";
  const remoteOnly = limited || scenario === "unsupported";
  const servers: ServerSummary[] = STORY_SERVERS.filter((server) =>
    remoteOnly ? server.id === "team" : scenario === "offline" || server.state === "online",
  ).map((server) =>
    server.kind === "local"
      ? server
      : {
          ...server,
          active: remoteOnly || server.active,
          role: scenario === "unsupported" ? "member" : server.role,
          compatibility: {
            localAppVersion: "0.2.1",
            hostAppVersion: legacy ? "0.91.1" : "0.2.1",
            localProtocol: { minimum: 10, maximum: 10 },
            hostProtocol: { minimum: 10, maximum: 10 },
            negotiatedProtocol: 10,
            capabilities:
              legacy || scenario === "pending"
                ? ["host-update-v1"]
                : limited
                  ? [FOLLOW_UPS_CAPABILITY]
                  : [FOLLOW_UPS_CAPABILITY, ASSISTANCE_CAPABILITY],
          },
          ...(scenario === "sign-in"
            ? {
                state: "error" as const,
                compatibility: null,
                issue: { code: "authentication_required" as const, message: "", retryable: true },
              }
            : {}),
          ...(scenario === "pending" ? { capabilitiesPending: true as const } : {}),
        },
  );
  if (scenario === "many" || scenario === "many-mixed") {
    const team = servers.find((server) => server.id === "team");
    if (team) {
      if (scenario === "many-mixed" && team.compatibility) {
        servers.push({
          ...team,
          id: "archive",
          name: "Archive",
          compatibility: { ...team.compatibility, capabilities: [] },
        });
      }
      for (const name of ["Design", "Engineering", "Marketing", "Product", "Operations", "Research"]) {
        servers.push({ ...team, id: name.toLowerCase(), name });
      }
    }
  }
  const task = (
    id: string,
    topic: FollowUpItem["topic"],
    title: string,
    evidence: string,
    dueAt: string | null,
  ): FollowUpItem => ({
    id,
    topic,
    title,
    evidence,
    reason: evidence,
    dueAt,
    agentId: "chief",
    source: "chat",
    messageId: id,
    draft: null,
    pinned: false,
    state: "open",
    snoozedUntil: null,
    updatedAt: now.toISOString(),
    sourceAt: now.toISOString(),
  });
  const earlier: FollowUpItem = {
    ...task("quote", "commitment", "Send Maya the quote", "I’ll send Maya the quote at 9.", at(0, 9)),
    agentId: "sales",
    messageId: "quote-earlier",
    sourceAt: new Date(now.getTime() - 3_600_000).toISOString(),
  };
  const dueHour = Math.max(11, Math.min(23, now.getHours() + 2));
  const evidence = `I’ll send Maya the quote at ${dueHour}:00 instead. Include both options.`;
  const quote: FollowUpItem = {
    ...task("quote", "commitment", earlier.title, evidence, at(0, dueHour)),
    agentId: "sales",
    draft:
      "Hi Maya,\n\nHere are the two options we discussed. The design work is €1,200. With the prototype included, the total is €1,800.\n\nWhich option works better for you?",
    previous: { messageId: "quote-earlier", evidence: earlier.evidence, sourceAt: earlier.sourceAt },
  };
  const budget = task(
    "budget",
    "waiting",
    "Leo’s reply about the budget",
    "I’m waiting for Leo to confirm the budget before I book the venue.",
    null,
  );
  budget.agentId = "research";
  const launch = task(
    "launch",
    "goal",
    "Review the launch plan",
    "Tomorrow at 2 PM I’ll review the launch plan before the team meeting.",
    at(1, 14),
  );
  const snapshot = (items: FollowUpItem[]): FollowUpSnapshot => ({
    preferences: null,
    included: true,
    agents: STORY_AGENTS.map(({ id, name }) => ({ id, name })),
    settings: defaultFollowUpSettings(zone),
    revision: 0,
    items,
    today: items
      .filter((item) => item.state === "open" && !item.snoozedUntil)
      .slice(0, 3)
      .map((item) => item.id),
    pending: 0,
    reviewing: false,
    watches: [],
    unwatched: [],
    lastCheckedAt: items.length ? now.toISOString() : null,
    nextCheckAt: null,
    reviewsToday: items.length,
    issue: null,
    mailboxes: scenario === "busy" ? [{ id: "inbox", address: "launch@example.com" }] : [],
    githubAvailable: false,
  });
  const local = scenario === "empty" ? [] : [launch];
  if (scenario === "busy")
    local.push(
      task(
        "quote",
        "commitment",
        "Confirm the final numbers with the accountant before sending the revised estimate to the client",
        "Check the figures with our accountant before we send the revision.",
        at(2, 9),
      ),
      {
        ...task("room", "waiting", "Confirm the meeting room", "The venue will reply next week.", null),
        snoozedUntil: at(6, 10),
      },
      { ...task("agenda", "goal", "Send the agenda", "I sent the agenda.", null), state: "done" },
    );
  const team = scenario === "empty" ? [] : [quote, budget];
  const snapshots = structuredClone(STORY_SNAPSHOTS);
  const sources = team.length ? [earlier, ...team, ...local] : local;
  for (const chat of Object.values(snapshots)) {
    chat.messages = sources
      .filter((item) => item.agentId === chat.agentId)
      .map((item) => ({
        id: item.messageId ?? item.id,
        author: "user",
        source: "user",
        text: item.evidence,
        createdAt: item.sourceAt,
        status: "completed",
      }));
  }
  const teamSnapshot = snapshot(team);
  if (limited) teamSnapshot.settings = { ...teamSnapshot.settings, enabled: false, agentIds: [] };
  return {
    servers,
    snapshots,
    assistance:
      scenario === "busy"
        ? {
            local: {
              revision: 1,
              settings: { ...defaultAssistanceSettings(), agentId: "chief", selection: "chief", frequency: "active" },
              choices: STORY_AGENTS.map((agent) => ({
                agentId: agent.id,
                provider: agent.provider,
                model: agent.model,
                selection: agent.id,
                priced: agent.id !== "research",
                remainingPercent: agent.id === "research" ? null : 82,
              })),
              lastCheckedAt: now.toISOString(),
              nextCheckAt: at(1, 9),
              pending: 0,
              issue: null,
              quiet: [],
              stopped: [],
              ratings: [],
              usage: {
                reviews: 13,
                investigations: 1,
                tokens: 12490,
                unknown: 0,
                costMicros: 23100,
                reservedMicros: 0,
                resetAt: at(1, 0),
              },
              account: { revision: 0, dailyLimitCents: null, costMicros: 23100, reservedMicros: 0, unknown: 0 },
              routines: [],
              offers: [
                {
                  id: "launch-offer",
                  version: 1,
                  kind: "nextStep",
                  message: "I drafted a short checklist for your launch review.",
                  draft: "Check the release date, support coverage and the rollback plan.",
                  expiresAt: at(1, 14),
                  laterUntil: null,
                  sources: [{ messageId: launch.messageId, evidence: launch.evidence, at: launch.sourceAt }],
                },
              ],
            },
          }
        : {},
    followUps: {
      local: { snapshot: snapshot(local) },
      team: { snapshot: teamSnapshot, previous: [earlier] },
    },
  };
}

function ProactivityPage(props: { scenario: Example; notice?: boolean }) {
  const { language, t } = useI18n();
  const options = untrack(() => ({ ...example(props.scenario), languagePreference: { language: language() } }));
  let host!: HTMLDivElement;
  let mock: MockOpenBotControls | undefined;
  onSettled(() => {
    let opened = false;
    const sync = () => {
      if (opened) {
        const tab = Array.from(host.querySelectorAll<HTMLElement>('.settings-modal-nav [role="tab"]')).find(
          (item) => item.textContent?.trim() === t("followUps.title"),
        );
        if (!tab) return;
        observer.disconnect();
        tab.click();
        return;
      }
      const button = host.querySelector<HTMLElement>(
        `.window-rail-button[aria-label^="${CSS.escape(t("app.rail.settings"))}"]`,
      );
      if (!button) return;
      opened = true;
      if (props.notice) {
        observer.disconnect();
        mock?.emitAgentEvent({ type: "follow-ups-changed", alert: true, ready: false });
        return;
      }
      button.focus({ preventScroll: true });
      button.click();
    };
    const observer = new MutationObserver(sync);
    observer.observe(host, { subtree: true, childList: true });
    const frame = requestAnimationFrame(sync);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  });
  return (
    <div ref={host} style={{ height: "100dvh" }}>
      <PrototypeApp
        options={options}
        setup={(controls) => {
          mock = controls;
        }}
      />
    </div>
  );
}

export const FirstVisit: Story = { render: () => <ProactivityPage scenario="empty" /> };
export const MultipleServers: Story = { render: () => <ProactivityPage scenario="busy" /> };
export const PrivateNotice: Story = { render: () => <ProactivityPage scenario="busy" notice /> };
export const ManyServers: Story = { render: () => <ProactivityPage scenario="many" /> };
export const OfflineServer: Story = { render: () => <ProactivityPage scenario="offline" /> };
export const ManyMixedServers: Story = { render: () => <ProactivityPage scenario="many-mixed" /> };
export const MixedSupport: Story = { render: () => <ProactivityPage scenario="mixed" /> };
export const UnsupportedServer: Story = { render: () => <ProactivityPage scenario="unsupported" /> };
export const ServerSignIn: Story = { render: () => <ProactivityPage scenario="sign-in" /> };
export const PendingSupport: Story = { render: () => <ProactivityPage scenario="pending" /> };
export const PausedServer: Story = { render: () => <ProactivityPage scenario="limited" /> };
