import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, MANAGED_SKILL_FOLDERS } from "@openbot/contracts/agent-providers";
import { parseChatChart } from "@openbot/contracts/chat-chart";
import {
  type AgentSummary,
  DEFAULT_AGENT_DEFAULTS,
  dashboardCardChart,
  decodeDashboardRefreshResult,
  decodeDashboardSnapshot,
  parseDashboardStats,
  withRefreshedDashboardCard,
} from "@openbot/contracts/ipc";
import {
  DASHBOARD_CAPABILITY,
  DASHBOARD_NUMBER_FORMS_CAPABILITY,
  DASHBOARD_REFRESH_CAPABILITY,
  DASHBOARD_ROUTES,
  DASHBOARD_SPARKLINE_CAPABILITY,
} from "@openbot/contracts/team-protocol/dashboard-v1";
import { teamSideRouteCodec } from "@openbot/contracts/team-protocol/side-routes";
import { TEAM_CAPABILITIES_HEADER, TEAM_PROTOCOL_VERSION_HEADER } from "@openbot/contracts/team-protocol/v1";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import { translateFor } from "@openbot/i18n";
import { Effect } from "effect";
import { marked, type Tokens } from "marked";
import { z } from "zod";
import { dashboardPageToolSchema, runDashboardPageTool } from "../src/backend/agent/dashboard-page-tools";
import { dashboardToolSchema, runDashboardTool } from "../src/backend/agent/dashboard-tools";
import { developerInstructions } from "../src/backend/agent/developer-instructions";
import { DASHBOARD_PAGES_FILE, DashboardPagesStore } from "../src/backend/dashboard-pages-store";
import { DashboardRefresher, dashboardCommandEnvironment, runShellCommand } from "../src/backend/dashboard-refresher";
import { DASHBOARD_FILE, DashboardStore } from "../src/backend/dashboard-store";
import { publishedDashboardPage } from "../src/main/dashboard-page-static";
import { DashboardPagesService } from "../src/main/dashboard-pages-service";
import { DashboardService } from "../src/main/dashboard-service";
import { listManagedSkillsForChat, managedSkillsAt } from "../src/main/managed-skill-service";
import { HttpError } from "../src/main/team-api/http-error";
import { requestCapabilities, requestProtocol } from "../src/main/team-api/request-helpers";
import { routeDashboard } from "../src/main/team-api/route-dashboard";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "chart-generation-e2e");
const SKILL = "openbot-charts";
const DATE = "2026-04-04T00:00:00.000Z";

async function installSkill(workspacePath: string) {
  const agent: AgentSummary = {
    id: "agent-charts",
    name: "Charts",
    title: "",
    description: "",
    notifications: false,
    provider: "claude",
    model: "claude-sonnet-5-5",
    reasoningEffort: "medium",
    threadId: null,
    workspacePath,
    preview: "",
    updatedAt: null,
    avatarSeed: "agent-charts",
    avatarHue: null,
    avatarUrl: null,
  };
  const root = join(ROOT, "resources", "managed-skills");
  const source = await readFile(join(root, SKILL, "SKILL.md"), "utf8");
  const services = managedSkillsAt(root);
  await Effect.runPromise(
    Effect.forEach(services, (service) => service.syncAll([agent]), { concurrency: "unbounded", discard: true }),
  );
  await Effect.runPromise(Effect.forEach(services, (service) => service.syncAgent(agent), { discard: true }));
  for (const folder of MANAGED_SKILL_FOLDERS) {
    assert.equal(await readFile(join(workspacePath, folder, SKILL, "SKILL.md"), "utf8"), source);
  }
  for (const provider of AGENT_PROVIDERS) {
    const skills = await Effect.runPromise(listManagedSkillsForChat({ ...agent, provider }));
    assert.ok(skills.some((skill) => skill.slug === SKILL && skill.enabled && skill.origin === "managed"));
  }
  const prompt = developerInstructions(agent, workspacePath, [], workspacePath, DEFAULT_AGENT_DEFAULTS, {
    agentCursorDrawn: true,
    sideThread: false,
    passwordVault: false,
    storedMemoryCount: 0,
    memoriesInTurns: true,
    teammatesInTurns: true,
    sectionTeammates: null,
    homeSkills: [],
  });
  assert.ok(prompt.includes(SKILL));
  return { agent, prompt, source };
}

function blocks(markdown: string, language: string) {
  return marked
    .lexer(markdown)
    .filter((token): token is Tokens.Code => token.type === "code" && token.lang === language)
    .map((token) => token.text);
}

const CARD_CAPABILITIES = [DASHBOARD_CAPABILITY, DASHBOARD_NUMBER_FORMS_CAPABILITY, DASHBOARD_SPARKLINE_CAPABILITY];

async function dashboardRequest(
  service: DashboardService,
  agentId: string,
  capabilities: readonly string[],
  refresh?: { cardId: string; access: "view" | "chat" | "hidden" },
) {
  const path = refresh ? DASHBOARD_ROUTES.refresh : DASHBOARD_ROUTES.read;
  const codec = teamSideRouteCodec(path);
  assert.ok(codec);
  const server = createServer((request, response) => {
    void routeDashboard(
      {
        request,
        response,
        url: new URL(request.url ?? "/", "http://127.0.0.1"),
        protocol: requestProtocol(request),
        capabilities: requestCapabilities(request),
        method: request.method ?? "",
        member: {
          id: "member-1",
          role: "member",
          username: "A",
          name: "A",
          email: "a@example.com",
          createdAt: DATE,
          disabled: false,
        },
        token: "local",
        sessionId: "local",
        sessionExpiresAt: new Date(Date.now() + 60_000).toISOString(),
        fromChrome: false,
        sentMessage: () => undefined,
        agentLevel: () => (refresh?.access === "chat" ? "chat" : "view"),
        json: (status, data) => {
          response.writeHead(status).end(JSON.stringify(codec.response(path, status, data)));
          return "handled";
        },
        empty: (status) => {
          response.writeHead(status).end();
          return "handled";
        },
      },
      service,
      new Set(refresh?.access === "hidden" ? [agentId] : []),
      () => new Set([agentId]),
    )
      .then((outcome) => {
        if (outcome === "unmatched") response.writeHead(404).end();
      })
      .catch((error: unknown) => response.writeHead(error instanceof HttpError ? error.status : 500).end());
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  try {
    const address = server.address();
    assert.ok(address && typeof address === "object");
    const response = await fetch(`http://127.0.0.1:${address.port}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V10),
        [TEAM_CAPABILITIES_HEADER]: capabilities.join(","),
      },
      body: JSON.stringify(codec.request(path, refresh ? { cardId: refresh.cardId } : {})),
    });
    return {
      status: response.status,
      body: response.ok ? codec.response(path, response.status, await response.json()) : null,
    };
  } finally {
    server.close();
  }
}

async function joinedDashboard(
  service: DashboardService,
  agentId: string,
  capabilities: readonly string[] = CARD_CAPABILITIES,
) {
  const reply = await dashboardRequest(service, agentId, capabilities);
  assert.equal(reply.status, 200);
  return decodeDashboardSnapshot(reply.body);
}

function printFileCommand(name: string) {
  return process.platform === "win32" ? `Get-Content -Raw ${name}` : `cat ${name}`;
}

const CARD_FIELDS = new Set(["action", "title", "request", "refresh"]);

const exampleCardSchema = z.looseObject({
  action: z.literal("add"),
  title: z.string(),
  request: z.string(),
  refresh: z.strictObject({ command: z.string().min(1), everySeconds: z.number().int() }),
});

async function refreshCard(service: DashboardService, agentId: string, cardId: string, workspace: string) {
  const path = DASHBOARD_ROUTES.refresh;
  const codec = teamSideRouteCodec(path);
  assert.ok(codec);
  assert.throws(() => codec.request(path, { cardId, command: "unused" }));
  assert.throws(() => codec.request(path, { cardId: "" }));
  assert.throws(() => codec.response(path, 200, { ok: "true" }));
  const capabilities = [...CARD_CAPABILITIES, DASHBOARD_REFRESH_CAPABILITY];
  const request = (access: "view" | "chat" | "hidden") =>
    dashboardRequest(service, agentId, capabilities, { cardId, access });
  const before = service.snapshot();
  const saved = before.cards.find((card) => card.id === cardId);
  assert.ok(saved && !saved.refresh);
  assert.deepEqual(await request("chat"), { status: 200, body: { ok: true, card: saved } });
  assert.deepEqual(await Effect.runPromise(service.refresh(cardId)), { ok: true, card: saved });
  assert.equal((await request("view")).status, 403);
  assert.equal((await request("hidden")).status, 404);
  assert.throws(() =>
    codec.response(path, 200, { ok: true, card: { ...saved, refresh: { command: "unused", everySeconds: 30 } } }),
  );
  for (const features of [[DASHBOARD_CAPABILITY], [DASHBOARD_CAPABILITY, DASHBOARD_NUMBER_FORMS_CAPABILITY]]) {
    const supported = [...features, DASHBOARD_REFRESH_CAPABILITY];
    const snapshot = await joinedDashboard(service, agentId, supported);
    const card = snapshot.cards.find((item) => item.id === cardId);
    const result = await dashboardRequest(service, agentId, supported, { cardId, access: "chat" });
    assert.deepEqual(result, { status: 200, body: { ok: true, card } });
  }
  assert.deepEqual(service.snapshot(), before);
  const file = join(workspace, "latest.json");
  const command = printFileCommand("latest.json");
  await Effect.runPromise(
    service.forAgents().mutate({ type: "update", cardId, patch: { refresh: { command, everySeconds: 3600 } } }),
  );
  const initial = await joinedDashboard(service, agentId);
  const target = initial.cards.find((card) => card.id === cardId);
  assert.ok(target);
  assert.deepEqual(target.refresh, { everySeconds: 3600 });
  const denied = [
    (await dashboardRequest(service, agentId, CARD_CAPABILITIES, { cardId, access: "chat" })).status,
    (await request("view")).status,
    (await request("hidden")).status,
    (await dashboardRequest(service, agentId, capabilities, { cardId: "missing", access: "chat" })).status,
  ];
  assert.deepEqual(denied, [400, 403, 404, 404]);
  assert.deepEqual(service.snapshot(), initial);
  await writeFile(file, "");
  const failed = await request("chat");
  assert.deepEqual(failed, { status: 200, body: { ok: false } });
  const stale = (await joinedDashboard(service, agentId)).cards.find((card) => card.id === cardId);
  assert.deepEqual(stale?.body, target.body);
  assert.equal(stale?.updatedAt, target.updatedAt);
  assert.equal(stale?.refresh?.failure, "output");
  const data = { number: "$8,100", trend: [7800, 8100], sparkline: { labels: ["Apr 14", "Apr 15"], unit: "$" } };
  await writeFile(file, JSON.stringify(data));
  const success = await request("chat");
  assert.deepEqual(success, { status: 200, body: { ok: true } });
  assert.ok(decodeDashboardRefreshResult(success.body).ok);
  const next = await joinedDashboard(service, agentId);
  const current = next.cards.find((card) => card.id === cardId);
  assert.deepEqual(current?.body, { kind: "stat", value: data.number, trend: data.trend, sparkline: data.sparkline });
  assert.deepEqual(current?.refresh, { everySeconds: 3600 });
  assert.deepEqual(
    next.cards.filter((card) => card.id !== cardId),
    initial.cards.filter((card) => card.id !== cardId),
  );
  assert.deepEqual(await Effect.runPromise(service.refresh(cardId)), { ok: true });
  assert.deepEqual(service.snapshot(), next);
  return {
    savedCardOnly: true,
    staticRevisionUnchanged: true,
    denied,
    failure: stale?.refresh?.failure,
    recovered: true,
    unchangedCards: next.cards.length - 1,
  };
}

async function refreshTogether(workspace: string, agentId: string) {
  const store = new DashboardStore(join(workspace, "commands", DASHBOARD_FILE));
  await Effect.runPromise(store.initialize());
  const release = Promise.withResolvers<void>();
  const started: string[] = [];
  let running = 0;
  let peak = 0;
  const refresher = new DashboardRefresher({
    store,
    context: () => Effect.succeed({ cwd: workspace, env: dashboardCommandEnvironment(null) }),
    runCommand: async (run) => {
      started.push(run.command);
      peak = Math.max(peak, ++running);
      try {
        await release.promise;
        return await runShellCommand(run);
      } finally {
        running -= 1;
      }
    },
  });
  const service = new DashboardService({ store, refresher });
  try {
    for (const id of ["first", "second", "third", "removed"]) {
      await Effect.runPromise(
        store.mutate({
          type: "add",
          card: {
            id,
            agentId,
            title: id,
            body: { kind: "stat", value: "old" },
            refresh: { command: `echo ${id}`, everySeconds: 3600 },
          },
        }),
      );
    }
    refresher.start();
    const requests = ["first", "first", "second", "third", "removed"].map((id) =>
      Effect.runPromise(service.refresh(id)),
    );
    await Effect.runPromise(store.mutate({ type: "remove", cardId: "removed" }));
    release.resolve();
    const results = await Promise.all(requests);
    assert.deepEqual(
      results.map(({ ok }) => ok),
      [true, true, true, true, false],
    );
    assert.deepEqual(started.toSorted(), ["echo first", "echo second", "echo third"]);
    assert.equal(peak, 2);
    for (const card of service.snapshot().cards) assert.deepEqual(card.body, { kind: "stat", value: card.id });
    return { requests: requests.length, commands: started.length, peak, removed: true };
  } finally {
    release.resolve();
    await Effect.runPromise(refresher.dispose());
  }
}

async function run(workspace: string) {
  const { agent, source, prompt } = await installSkill(workspace);
  const examples = blocks(source, "chart");
  const first = blocks(prompt, "chart");
  assert.ok(first.some((chart) => parseChatChart(chart)?.target));
  const sources = [...first, ...examples];
  const store = new DashboardStore(join(workspace, DASHBOARD_FILE));
  await Effect.runPromise(store.initialize());
  const refresher = new DashboardRefresher({
    store,
    context: () => Effect.succeed({ cwd: workspace, env: dashboardCommandEnvironment(null) }),
  });
  const service = new DashboardService({ store, refresher });
  let count = 0;
  async function call(input: unknown) {
    const args = dashboardToolSchema.parse(input);
    const response = await Effect.runPromise(
      runDashboardTool(service.forAgents(), agent.id, args, () => `card-${++count}`),
    );
    assert.ok(response.success, response.contentItems[0]?.text);
  }
  let savedFiles = 0;
  const fileRefresh = async (content: string) => {
    const name = `card-source-${++savedFiles}.txt`;
    await writeFile(join(workspace, name), content);
    return { command: printFileCommand(name), everySeconds: 3600 };
  };
  const plots: string[] = [];
  for (const chart of sources) {
    const spec = parseChatChart(chart);
    assert.ok(spec, chart);
    plots.push(spec.plot?.kind ?? spec.type);
    await call({ action: "add", title: spec.title, chart, refresh: await fileRefresh(chart) });
  }
  for (const expected of ["composed", "boxplot", "waterfall", "band", "lollipop"]) assert.ok(plots.includes(expected));
  const cards = blocks(source, "json");
  assert.ok(cards.length > 0);
  for (const card of cards) {
    const example = exampleCardSchema.parse(JSON.parse(card));
    const printed = Object.fromEntries(Object.entries(example).filter(([key]) => !CARD_FIELDS.has(key)));
    await call({ ...example, refresh: await fileRefresh(JSON.stringify(printed)) });
  }
  const unrefreshed = store.getSnapshot().cards.filter((card) => card.refresh?.command === undefined);
  assert.deepEqual(unrefreshed, []);
  const failedFirstRuns = store.getSnapshot().cards.filter((card) => card.refresh?.failure !== undefined);
  assert.deepEqual(failedFirstRuns, []);
  const remote = await joinedDashboard(service, agent.id);
  assert.deepEqual(remote, service.snapshot());
  const revenue = remote.cards.find(({ title }) => title === "Revenue");
  assert.ok(revenue?.body.kind === "stat");
  assert.deepEqual([revenue.cols, revenue.rows], [1, 1]);
  assert.equal(revenue.body.trend?.length, 14);
  assert.equal(revenue.body.sparkline?.labels?.at(-1), "Apr 14");
  assert.equal(revenue.body.sparkline?.unit, "$");
  const previous = await joinedDashboard(service, agent.id, [DASHBOARD_CAPABILITY, DASHBOARD_NUMBER_FORMS_CAPABILITY]);
  const plain = await joinedDashboard(service, agent.id, [DASHBOARD_CAPABILITY]);
  const number = { kind: "stat", value: "$7,800" };
  assert.deepEqual(previous.cards.find(({ id }) => id === revenue.id)?.body, { ...number, trend: revenue.body.trend });
  assert.deepEqual(plain.cards.find(({ id }) => id === revenue.id)?.body, number);
  assert.deepEqual(remote, service.snapshot());
  assert.deepEqual(
    remote.cards.flatMap(({ body }) => (body.kind === "chart" ? [body.source] : [])),
    sources,
  );
  const stats = blocks(source, "stats")[0];
  assert.ok(stats && parseDashboardStats(stats).length === 2);
  const markdown = [
    "Deliveries exceeded the goal by 5.",
    `\`\`\`stats\n${stats}\n\`\`\``,
    "## Chart examples",
    ...examples.map((chart) => `\`\`\`chart\n${chart}\n\`\`\``),
  ].join("\n\n");
  const pages = new DashboardPagesStore(join(workspace, DASHBOARD_PAGES_FILE));
  await Effect.runPromise(pages.initialize());
  const reports = new DashboardPagesService(pages);
  const input = dashboardPageToolSchema.parse({ action: "write", title: "Chart samples", markdown });
  const result = await Effect.runPromise(
    runDashboardPageTool(reports.forAgents(), agent.id, input, [], () => "report"),
  );
  assert.ok(result.success);
  const saved = pages.getSnapshot().pages[0];
  assert.ok(saved && saved.markdown === markdown);
  const page = publishedDashboardPage({ ...saved, updatedAt: DATE }, { locale: "de", translate: translateFor("de") });
  await writeFile(join(OUT, "report.html"), page.html);
  const amounts = [
    "type: bar",
    "Region,Revenue,Costs",
    "  North , 1200.50 , -40 ",
    '"West, coast","$1,250.25",N/A',
    '"East ""A""",1_020,',
  ].join("\n");
  await call({ action: "update", cardId: "card-1", title: "Sales by region", chart: amounts, refresh: null });
  const cached = await joinedDashboard(service, agent.id);
  const sales = cached.cards.find(({ id }) => id === "card-1");
  assert.ok(sales);
  const rows = dashboardCardChart(sales)?.rows;
  assert.deepEqual(rows, [
    ["North", 1200.5, -40],
    ["West, coast", 1250.25, null],
    ['East "A"', 1020, null],
  ]);
  const latency = examples.find((source) => parseChatChart(source)?.plot?.kind === "boxplot");
  assert.ok(latency);
  await call({ action: "update", cardId: "card-1", title: "Service delays", chart: latency });
  const updated = service.snapshot().cards.find(({ id }) => id === "card-1");
  assert.ok(updated?.body.kind === "chart" && updated.body.source === latency);
  assert.equal(dashboardCardChart(updated)?.title, "Service delays · ms");
  assert.equal(updated.title, "Service delays");
  const direct = await dashboardRequest(service, agent.id, [...CARD_CAPABILITIES, DASHBOARD_REFRESH_CAPABILITY], {
    cardId: sales.id,
    access: "chat",
  });
  assert.equal(direct.status, 200);
  const latest = decodeDashboardRefreshResult(direct.body).card;
  assert.ok(latest);
  const refreshed = withRefreshedDashboardCard(cached, sales, latest);
  assert.deepEqual(refreshed.cards, service.snapshot().cards);
  const preserved = cached.cards.filter((card, index) => card === refreshed.cards[index]);
  assert.equal(preserved.length, cached.cards.length - 1);
  assert.equal(withRefreshedDashboardCard(refreshed, sales, sales), refreshed);
  await call({ action: "remove", cardId: "card-1" });
  assert.ok(!service.snapshot().cards.some(({ id }) => id === "card-1"));
  await call({ action: "update", cardId: revenue.id, refresh: null });
  const refresh = await refreshCard(service, agent.id, revenue.id, workspace);
  await Effect.runPromise(refresher.dispose());
  const restarted = new DashboardStore(join(workspace, DASHBOARD_FILE));
  await Effect.runPromise(restarted.initialize());
  assert.deepEqual(restarted.getSnapshot(), store.getSnapshot());
  const concurrent = await refreshTogether(workspace, agent.id);
  const report = {
    skill: SKILL,
    providers: AGENT_PROVIDERS.length,
    promptExamples: first.length,
    skillExamples: examples.length,
    plots,
    cards: cards.length,
    joinedCards: remote.cards.length,
    sparklinePoints: revenue.body.trend?.length,
    sparklineSize: [revenue.cols, revenue.rows],
    previousNumberFormats: 2,
    staticReload: { title: latest.title, untouchedCards: preserved.length },
    refresh,
    concurrent,
    salesRows: rows.length,
  };
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`PASS ${JSON.stringify(report)}\n`);
}

await mkdir(OUT, { recursive: true });
const workspace = await mkdtemp(join(OUT, "workspace-"));
try {
  await run(workspace);
} finally {
  await rm(workspace, { recursive: true, force: true });
}
