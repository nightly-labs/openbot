import {
  type AgentProviderStatus,
  type AgentStatus,
  isArchivedAgentTasksCursor,
  LOCAL_SERVER_ID,
  parseDashboardAction,
  parseDashboardPageAction,
  parseDashboardPageRead,
  parseDashboardRefreshRequest,
} from "@openbot/contracts/ipc";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import {
  AGENT_ARCHIVED_THREADS_CAPABILITY,
  AGENT_ARCHIVED_THREADS_ROUTES,
} from "@openbot/contracts/team-protocol/agent-archived-threads-v1";
import { AGENT_TASKS_CAPABILITY, AGENT_TASKS_ROUTES } from "@openbot/contracts/team-protocol/agent-tasks-v1";
import {
  AGENT_THREAD_PAGES_CAPABILITY,
  AGENT_THREAD_PAGES_ROUTES,
} from "@openbot/contracts/team-protocol/agent-thread-pages-v1";
import { AGENT_THREADS_CAPABILITY, AGENT_THREADS_ROUTES } from "@openbot/contracts/team-protocol/agent-threads-v1";
import {
  DASHBOARD_PAGES_CAPABILITY,
  DASHBOARD_PAGES_ROUTES,
} from "@openbot/contracts/team-protocol/dashboard-pages-v1";
import {
  DASHBOARD_CAPABILITY,
  DASHBOARD_NUMBER_FORMS_CAPABILITY,
  DASHBOARD_REFRESH_CAPABILITY,
  DASHBOARD_ROUTES,
  DASHBOARD_SPARKLINE_CAPABILITY,
} from "@openbot/contracts/team-protocol/dashboard-v1";
import { MESSAGE_PINS_CAPABILITY, MESSAGE_PINS_ROUTES } from "@openbot/contracts/team-protocol/message-pins-v1";
import { PROVIDERS_ADMIN_ROUTES } from "@openbot/contracts/team-protocol/providers-v1";
import { PROVIDERS_RUNTIMES_V2_ROUTES } from "@openbot/contracts/team-protocol/providers-v2";
import { PROVIDERS_SIGN_IN_V3_ROUTES } from "@openbot/contracts/team-protocol/providers-v3";
import { ROUTINE_CARDS_CAPABILITY } from "@openbot/contracts/team-protocol/routine-cards-v1";
import type { TeamApiRequest } from "@openbot/team-client/team-api-requests";
import { Toaster } from "@openbot/ui";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { ChatChartProvider } from "../src/features/conversation/chat-chart";
import { saveRemoteWorkspaceFrame } from "../src/features/servers/remote-workspace-frame";
import { WebWorkspace } from "../src/features/web-client/WebWorkspace";
import type { WebRuntimeFactory } from "../src/features/web-client/web-client-context";
import { WebHostOtherTabError } from "../src/features/web-client/web-host-lock";
import {
  WebHostIncompatibleError,
  type WebRuntimeEvents,
  type WebWorkspaceRuntime,
} from "../src/features/web-client/web-runtime";
import { createBenchWebRuntime } from "../src/preview/bench-web-runtime";
import { mockAccountCatalogFetch } from "../src/preview/mock-account-catalog";
import { MOCK_DASHBOARD_ALL_CHARTS, MOCK_DASHBOARD_SPARKLINES } from "../src/preview/mock-dashboard";
import { MOCK_HOSTED_SERVER_CATALOG } from "../src/preview/mock-hosted-servers";
import { createMockOpenBot } from "../src/preview/mock-openbot";
import { createMockWebRuntime, mockWebRuntimeFor } from "../src/preview/mock-web-runtime";
import { AGENT_ID, routineThreadOptions, TABS_KEY, THREAD_OPTIONS } from "./agent-threads-fixtures";
import { forecastSnapshots } from "./chart-fixtures";
import "../src/features/web-client/web-client.css";

const accountFetch = mockAccountCatalogFetch();

const meta = {
  title: "Web/Workspace",
  component: WebWorkspace,
  parameters: { layout: "fullscreen" },
  args: {
    accountId: "preview-account",
    accountEmail: "you@example.com",
    accountName: "Preview User",
    accountFetch,
    onSessionCheck: async () => {},
    onLogout: async () => {},
    createRuntime: createMockWebRuntime,
    language: "system",
    onChangeLanguage: () => {},
  },
  render: (args) => (
    <div class="web-app">
      <Toaster />
      <ChatChartProvider>
        <WebWorkspace {...args} />
      </ChatChartProvider>
    </div>
  ),
} satisfies Meta<typeof WebWorkspace>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Connected: Story = {};

const chartRuntime: WebRuntimeFactory = (_accountId, events) => {
  const mock = createMockOpenBot({
    snapshots: forecastSnapshots(),
    dashboard: {
      revision: 1,
      cards: [...MOCK_DASHBOARD_SPARKLINES.cards, ...MOCK_DASHBOARD_ALL_CHARTS.cards],
    },
  });
  const runtime = mockWebRuntimeFor(mock, events);
  const storage = mock.api.storage;
  const request: TeamApiRequest = async (_method, path, decode, body) => {
    switch (path) {
      case DASHBOARD_ROUTES.read:
        return decode(await storage.getDashboard(LOCAL_SERVER_ID));
      case DASHBOARD_ROUTES.actions:
        return decode(await storage.changeDashboard(parseDashboardAction(body), LOCAL_SERVER_ID));
      case DASHBOARD_ROUTES.refresh:
        return decode(await storage.refreshDashboardCard(parseDashboardRefreshRequest(body), LOCAL_SERVER_ID));
      case DASHBOARD_PAGES_ROUTES.list:
        return decode(await storage.listDashboardPages(LOCAL_SERVER_ID));
      case DASHBOARD_PAGES_ROUTES.read:
        return decode({ page: await storage.getDashboardPage(parseDashboardPageRead(body), LOCAL_SERVER_ID) });
      case DASHBOARD_PAGES_ROUTES.actions:
        return decode(await storage.changeDashboardPages(parseDashboardPageAction(body), LOCAL_SERVER_ID));
      default:
        throw new Error(`No preview answer for ${path}.`);
    }
  };
  return {
    ...runtime,
    connect: async (host) => [
      ...(await runtime.connect(host)),
      DASHBOARD_CAPABILITY,
      DASHBOARD_PAGES_CAPABILITY,
      DASHBOARD_NUMBER_FORMS_CAPABILITY,
      DASHBOARD_REFRESH_CAPABILITY,
      DASHBOARD_SPARKLINE_CAPABILITY,
    ],
    admin: { request, download: request, team: mock.api.host },
  };
};

export const ChartReplies: Story = { args: { createRuntime: chartRuntime } };

export const MarketplaceApp: Story = {
  args: { pluginSlug: "linear" },
};

export const LongConversation: Story = {
  args: { createRuntime: createBenchWebRuntime },
};

const noHostRuntime: WebRuntimeFactory = (...args) => ({
  ...createMockWebRuntime(...args),
  listHosts: async () => [],
});

const failedHostsRuntime: WebRuntimeFactory = (...args) => ({
  ...createMockWebRuntime(...args),
  listHosts: async () => {
    throw new Error("Host directory unavailable.");
  },
});

const otherTabRuntime: WebRuntimeFactory = (...args) => {
  const runtime = createMockWebRuntime(...args);
  return {
    ...runtime,
    connect: async (host, options) => {
      if (!options?.takeOver) throw new WebHostOtherTabError();
      return runtime.connect(host, options);
    },
  };
};

const incompatibleRuntime: WebRuntimeFactory = (...args) => ({
  ...createMockWebRuntime(...args),
  connect: async () => {
    throw new WebHostIncompatibleError(
      { appVersion: "0.40.0", protocol: { minimum: 1, maximum: 2 }, capabilities: [] },
      "host_update_required",
    );
  },
});

const SLOW_CONNECT_MS = 6_000;

const savedFrameSlowRuntime: WebRuntimeFactory = (accountId, events) => {
  const mock = createMockOpenBot();
  const runtime = mockWebRuntimeFor(mock, events);
  const saved = mock.api.agent.listAgents().then((agents) => {
    saveRemoteWorkspaceFrame(accountId, "preview-host", { agents, selectedAgentId: agents[0]?.id ?? null });
  });
  return {
    ...runtime,
    listHosts: async () => {
      await saved;
      return runtime.listHosts();
    },
    connect: async (host, options) => {
      await new Promise((resolve) => setTimeout(resolve, SLOW_CONNECT_MS));
      return runtime.connect(host, options);
    },
  };
};

export const SavedFrameSlowConnect: Story = {
  args: { createRuntime: savedFrameSlowRuntime },
};

const statusReadyDuringConnectRuntime: WebRuntimeFactory = (accountId, events, accountFetch) => {
  const runtime = createMockWebRuntime(accountId, events, accountFetch);
  return {
    ...runtime,
    status: async () => ({ ...(await runtime.status()), phase: "starting" }),
    connect: async (host, options) => {
      options?.early?.start();
      events.event(host.hostId, { type: "status", status: await runtime.status() });
      return runtime.connect(host, options);
    },
  };
};

export const StatusReadyDuringConnect: Story = {
  args: { createRuntime: statusReadyDuringConnectRuntime },
};

export const NoHost: Story = {
  args: { accountEmail: "you@example.com", createRuntime: noHostRuntime },
};

export const HostsFailed: Story = {
  args: { accountEmail: "you@example.com", createRuntime: failedHostsRuntime },
};

export const OpenInAnotherTab: Story = {
  args: { accountEmail: "you@example.com", createRuntime: otherTabRuntime },
};

export const Incompatible: Story = {
  args: { accountEmail: "you@example.com", createRuntime: incompatibleRuntime },
};

const NEW_SERVER_ID = "cloud-server";

const newServerRuntime: WebRuntimeFactory = (accountId, events, accountFetch) => {
  const base = createMockWebRuntime(accountId, events, accountFetch);
  const team = createMockOpenBot();
  let status: AgentStatus = {
    phase: "blocked",
    cliVersion: null,
    auth: { kind: "unknown" },
    providers: [
      { id: "codex", state: "sign-in-required", version: "0.149.1", message: null },
      { id: "claude", state: "sign-in-required", version: "2.1.263", message: null },
      { id: "grok", state: "sign-in-required", version: "1.0.22", message: null },
    ],
    capabilities: { chat: "unavailable", browser: "ready", computerUse: "unavailable" },
    message: null,
    fullAccess: true,
  };
  const setClaude = (row: AgentProviderStatus) => {
    status = {
      ...status,
      providers: (status.providers ?? []).map((current) => (current.id === "claude" ? row : current)),
    };
  };
  const ready = (version: string) => ({ phase: "ready", progress: 100, message: null, version });
  const none = { phase: "not-downloaded", progress: null, message: null, version: null };
  const answers: Record<string, (body: unknown) => unknown> = {
    [PROVIDERS_RUNTIMES_V2_ROUTES.runtimesStatus]: () => ({
      revision: 1,
      providers: {
        codex: ready("0.149.1"),
        claude: ready("2.1.263"),
        grok: ready("1.0.22"),
        opencode: none,
        antigravity: none,
      },
      toolRuntimes: { bun: none },
    }),
    [PROVIDERS_ADMIN_ROUTES.customList]: () => [],
    [PROVIDERS_ADMIN_ROUTES.apiKeyState]: () => ({ status: "missing" }),
    [PROVIDERS_SIGN_IN_V3_ROUTES.codeLoginStart]: () => ({
      kind: "paste",
      verificationUrl: "https://claude.com/cai/oauth/authorize?code=true",
      expiresAt: Date.now() + 600_000,
    }),
    [PROVIDERS_SIGN_IN_V3_ROUTES.codeLoginSubmit]: () => {
      const claude = { id: "claude", version: "2.1.263", message: null } as const;
      setClaude({ ...claude, state: "sign-in-required", connectionState: "connecting" });
      window.setTimeout(() => {
        status = { ...status, phase: "ready" };
        setClaude({ ...claude, state: "available", email: "you@example.com" });
        events.event(NEW_SERVER_ID, { type: "status", status });
      }, 1500);
      return {};
    },
    [PROVIDERS_SIGN_IN_V3_ROUTES.codeLoginCancel]: () => ({}),
    [TEAM_API_ROUTES.agents.status]: () => status,
  };
  const request: TeamApiRequest = async (_method, path, decode, body) => {
    const answer = answers[path];
    if (!answer) throw new Error(`No preview answer for ${path}.`);
    return decode(answer(body));
  };
  let connected = NEW_SERVER_ID;
  const onNewServer = () => connected === NEW_SERVER_ID;
  return {
    ...base,
    listHosts: async () => {
      const [computer] = await base.listHosts();
      return computer ? [{ ...computer, hostId: NEW_SERVER_ID, name: "Cloud server" }, computer] : [];
    },
    connect: async (host) => {
      connected = host.hostId;
      const capabilities = await base.connect(host);
      events.connection({ hostId: host.hostId, state: "online", message: null });
      return onNewServer() ? [...capabilities, "providers-v1", "providers-v2", "providers-v3"] : capabilities;
    },
    listAgents: async () => (onNewServer() ? [] : base.listAgents()),
    status: async () => (onNewServer() ? status : base.status()),
    admin: { request, download: request, team: team.api.host },
    dispose: async () => {
      team.dispose();
      await base.dispose();
    },
  };
};

export const NewServer: Story = {
  args: { createRuntime: newServerRuntime },
};

function threadsRuntime(events: WebRuntimeEvents, options = THREAD_OPTIONS): WebWorkspaceRuntime {
  const mock = createMockOpenBot(options);
  const base = mockWebRuntimeFor(mock, events);
  const agent = mock.api.agent;
  const answers: Record<string, (body: Record<string, string>) => Promise<unknown>> = {
    [AGENT_TASKS_ROUTES.list]: (body) => agent.listTasks(body.agentId ?? ""),
    [AGENT_TASKS_ROUTES.start]: (body) =>
      agent.startTask({
        agentId: body.agentId ?? "",
        text: body.text ?? "",
        clientMessageId: body.clientMessageId ?? "",
      }),
    [AGENT_TASKS_ROUTES.send]: (body) =>
      agent.sendMessage({
        agentId: body.agentId ?? "",
        taskId: body.taskId ?? "",
        text: body.text ?? "",
        clientMessageId: body.clientMessageId ?? "",
      }),
    [AGENT_TASKS_ROUTES.stop]: (body) => agent.stopTask({ agentId: body.agentId ?? "", taskId: body.taskId ?? "" }),
    [AGENT_TASKS_ROUTES.close]: (body) => agent.closeTask({ agentId: body.agentId ?? "", taskId: body.taskId ?? "" }),
    [AGENT_TASKS_ROUTES.reopen]: (body) => agent.reopenTask({ agentId: body.agentId ?? "", taskId: body.taskId ?? "" }),
    [AGENT_THREADS_ROUTES.rename]: (body) =>
      agent.renameTask({ agentId: body.agentId ?? "", taskId: body.taskId ?? "", title: body.title ?? "" }),
    [AGENT_THREADS_ROUTES.delete]: (body) =>
      agent.deleteTask({ agentId: body.agentId ?? "", taskId: body.taskId ?? "" }),
  };
  const request: TeamApiRequest = async (_method, path, decode, body) => {
    const fields: Record<string, string> = {};
    if (body && typeof body === "object")
      for (const [key, value] of Object.entries(body)) if (typeof value === "string") fields[key] = value;
    const url = new URL(path, "https://preview.invalid");
    const limit =
      body && typeof body === "object" && "limit" in body && typeof body.limit === "number" ? body.limit : 50;
    if (url.pathname === AGENT_THREAD_PAGES_ROUTES.readOlder)
      return decode(
        await agent.readTaskPage({
          agentId: fields.agentId ?? "",
          taskId: fields.taskId ?? "",
          beforeMessageId: fields.beforeMessageId ?? "",
          limit,
        }),
      );
    if (url.pathname === MESSAGE_PINS_ROUTES.readThread)
      return decode(
        await agent.readTaskAround({
          agentId: fields.agentId ?? "",
          taskId: fields.taskId ?? "",
          messageId: fields.messageId ?? "",
          limit,
        }),
      );
    if (url.pathname === MESSAGE_PINS_ROUTES.list) return decode({ agentId: fields.agentId, pins: [] });
    if (url.pathname === AGENT_ARCHIVED_THREADS_ROUTES.list) {
      const before = body && typeof body === "object" && "before" in body ? body.before : null;
      return decode(
        await agent.listArchivedTasks({
          agentId: fields.agentId ?? "",
          before: isArchivedAgentTasksCursor(before) ? before : null,
        }),
      );
    }
    if (url.pathname === AGENT_TASKS_ROUTES.read)
      return decode(
        await agent.readTask({
          agentId: fields.agentId ?? "",
          taskId: fields.taskId ?? "",
          ...(url.searchParams.get("chat") === "1" ? { openingChat: true } : {}),
        }),
      );
    const answer = answers[path];
    if (!answer) throw new Error(`No preview answer for ${path}.`);
    return decode((await answer(fields)) ?? {});
  };
  return {
    ...base,
    connect: async (host) => [
      ...(await base.connect(host)),
      AGENT_TASKS_CAPABILITY,
      AGENT_ARCHIVED_THREADS_CAPABILITY,
      AGENT_THREAD_PAGES_CAPABILITY,
      AGENT_THREADS_CAPABILITY,
      MESSAGE_PINS_CAPABILITY,
      ROUTINE_CARDS_CAPABILITY,
    ],
    admin: { request, download: request, team: mock.api.host },
  };
}

const regularThreads: WebRuntimeFactory = (_id, events) => threadsRuntime(events);
const routineThreads: WebRuntimeFactory = (_id, events) => threadsRuntime(events, routineThreadOptions());
const readOnlyRoutineThreads =
  (mode: "archive" | "many" | "history"): WebRuntimeFactory =>
  (_id, events) => {
    const runtime = threadsRuntime(events, routineThreadOptions(mode));
    return {
      ...runtime,
      listHosts: async () => (await runtime.listHosts()).map((host) => ({ ...host, role: "member" as const })),
    };
  };

export const Threads: Story = {
  args: { createRuntime: regularThreads },
  render: (args) => {
    localStorage.setItem(
      TABS_KEY,
      JSON.stringify({ "preview-host": { [AGENT_ID]: { open: ["pricing", "competitors"], active: "pricing" } } }),
    );
    return (
      <div class="web-app">
        <Toaster />
        <ChatChartProvider>
          <WebWorkspace {...args} />
        </ChatChartProvider>
      </div>
    );
  },
};

export const RoutineThreads: Story = {
  args: { createRuntime: routineThreads },
};

export const ReadOnlyRoutineThreads: Story = {
  args: { createRuntime: readOnlyRoutineThreads("archive") },
};

export const ManyRoutineThreads: Story = {
  args: { createRuntime: readOnlyRoutineThreads("many") },
};

export const RoutineHistory: Story = {
  args: { createRuntime: readOnlyRoutineThreads("history") },
};

const checkoutFetch: typeof fetch = async (input) => {
  const url = String(input instanceof Request ? input.url : input);
  const body = url.endsWith("/hosting/plans")
    ? MOCK_HOSTED_SERVER_CATALOG
    : url.endsWith("/hosting/servers")
      ? {
          available: true,
          servers: [
            {
              serverId: NEW_SERVER_ID,
              name: "Cloud server",
              size: "default",
              plan: "standard",
              interval: "month",
              currency: "eur",
              state: "running",
              error: null,
              createdAt: "2026-09-29T09:30:00.000Z",
              updatedAt: "2026-09-29T09:34:00.000Z",
            },
          ],
        }
      : null;
  return body ? Response.json(body) : accountFetch(input);
};

export const CheckoutReturn: Story = {
  args: {
    createRuntime: newServerRuntime,
    accountFetch: checkoutFetch,
    hostingReturn: { serverId: NEW_SERVER_ID, paid: true },
  },
};

const sleepingRuntime: WebRuntimeFactory = (...args) => ({
  ...createMockWebRuntime(...args),
  connect: async () => {
    throw new Error("The host is not available.");
  },
});

const sleepingFetch: typeof fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url.endsWith("/preview-host/status"))
    return Response.json({ serverId: "preview-host", state: "stopped", error: null, sleeping: true });
  if (url.endsWith("/preview-host/wake"))
    return Response.json({
      serverId: "preview-host",
      name: "Preview computer",
      size: "small",
      plan: "starter",
      interval: "month",
      currency: "eur",
      state: "waking",
      error: null,
      createdAt: "2026-09-29T09:30:00.000Z",
      updatedAt: "2026-09-29T09:34:00.000Z",
    });
  return accountFetch(input, init);
};

export const HostedServerAsleep: Story = {
  args: { createRuntime: sleepingRuntime, accountFetch: sleepingFetch },
};

const otherTabServersRuntime: WebRuntimeFactory = (...args) => {
  const runtime = createMockWebRuntime(...args);
  return {
    ...runtime,
    listHosts: async () => {
      const [computer] = await runtime.listHosts();
      return computer ? [{ ...computer, hostId: NEW_SERVER_ID, name: "Cloud server" }, computer] : [];
    },
    connect: async (host, options) => {
      if (host.hostId === NEW_SERVER_ID && !options?.takeOver) throw new WebHostOtherTabError();
      return runtime.connect(host, options);
    },
  };
};

export const OpenInAnotherTabWithServers: Story = {
  args: { accountEmail: "you@example.com", createRuntime: otherTabServersRuntime },
};
