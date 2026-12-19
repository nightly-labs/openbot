import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  CHAT_CHART_TYPES,
  type ChatChartType,
  canonicalChatChartSource,
  chatChartSource,
  isChatChartLanguage,
  parseChatChart,
} from "@openbot/contracts/chat-chart";
import type { ConversationMessage } from "@openbot/contracts/ipc";
import { mobileTranslateFor } from "@openbot/i18n/mobile";
import { createOpenBotLogger } from "@openbot/logging";
import { Schema } from "effect";
import type { Tokens } from "marked";
import type { Locator, Page } from "playwright-core";
import { assertMutationAllowed, connectToDevApp, withNarrowDevWindow } from "./dev-automation/cdp-client";
import { readDevInstanceRecords } from "./dev-automation/instance-registry";

const OUT = resolve(import.meta.dirname, "../.openbot-build/chat-chart-e2e");
const SEED_FILE = join(OUT, "seed.json");
const WAIT_MS = 30_000;
const HEADING = "Chart block check.";
const REPLIES_HEADING = "Agent chart replies.";
const CHART_FENCE = /^(`{3,}|~{3,})([^\n]*)\n[\s\S]*?\n[ \t]*\1[ \t]*$/gmu;
const INVALID_TEXT = "Cannot draw the chart.";

const SeedSchema = Schema.Struct({ agentId: Schema.String, agentName: Schema.String, agentCharts: Schema.Number });
const BenchReportSchema = Schema.Struct({ results: Schema.Array(Schema.Struct({ reply: Schema.String })) });
const decodeBenchReport = Schema.decodeUnknownSync(Schema.fromJsonString(BenchReportSchema));
type Seed = typeof SeedSchema.Type;
const decodeSeed = Schema.decodeUnknownSync(Schema.fromJsonString(SeedSchema));

interface Check {
  name: string;
  passed: boolean;
  detail: unknown;
}

const SAMPLES: Readonly<Record<ChatChartType, readonly string[]>> = {
  line: [
    "type: line",
    "title: Tokens per day",
    "day,Claude,Codex",
    "2026-11-01,1200,800",
    "2026-11-02,1500,950",
    "2026-11-03,1100,1300",
  ],
  area: [
    "type: area",
    "title: Weekly revenue",
    "unit: USD",
    "week,Revenue",
    "W1,1200",
    "W2,1850",
    "W3,1600",
    "W4,2400",
  ],
  bar: [
    "type: bar",
    "title: Runs per month",
    "stacked: true",
    "month,Routines,Chats",
    "Sep,40,22",
    "Oct,52,30",
    "Nov,61,28",
  ],
  pie: ["type: pie", "title: Tokens per agent", "agent,Tokens", "Scout,42000", "Writer,28000", "Coder,19000"],
  radar: [
    "type: radar",
    "title: Agent scores",
    "metric,Scout,Writer",
    "Speed,8,6",
    "Quality,7,9",
    "Cost,9,5",
    "Tools,6,7",
  ],
  funnel: [
    "type: funnel",
    "title: Onboarding",
    "step,Users",
    "Visited,1000",
    "Signed up,420",
    "Made agent,260",
    "Paid,80",
  ],
  scatter: [
    "type: scatter",
    "title: Duration and tokens",
    "Duration,Tokens,Agent",
    "120,3400,Scout",
    "340,9100,Coder",
    "90,2100,Scout",
    "410,12000,Coder",
  ],
  heatmap: [
    "type: heatmap",
    "title: Runs per day",
    "day,Runs",
    "2026-10-01,3",
    "2026-10-02,7",
    "2026-10-03,0",
    "2026-10-04,5",
    "2026-10-05,9",
  ],
  sankey: [
    "type: sankey",
    "title: Token flow",
    "from,to,Tokens",
    "Claude,Scout,500",
    "Claude,Coder,300",
    "Codex,Coder,400",
  ],
  gauge: ["type: gauge", "title: Credits used", "Used,Budget", "1460,2000"],
  candlestick: [
    "type: candlestick",
    "title: NEAR price",
    "unit: USD",
    "day,Open,High,Low,Close",
    "2026-11-01,2.1,2.4,2.0,2.3",
    "2026-11-02,2.3,2.5,2.2,2.25",
    "2026-11-03,2.25,2.6,2.2,2.55",
  ],
  gantt: [
    "type: gantt",
    "title: Project plan",
    "Task,Start,End,Team",
    "Design,2026-11-02,2026-11-09,Product",
    "Build,2026-11-09,2026-11-23,Engineering",
    "Test,2026-11-20,2026-11-27,Engineering",
  ],
};

const INVALID_SAMPLE = ["type: pie", "title: Broken pie", "agent,Tokens", "Scout,lots"];
const TYPED_FENCE_CODE = "let bar = foo.bar();";

const titleOf = (type: ChatChartType) => parseChatChart(SAMPLES[type].join("\n"))?.title ?? type;

function fenced(lines: readonly string[]): string {
  return ["```chart", ...lines, "```"].join("\n");
}

function messageBody(): string {
  return [
    HEADING,
    "",
    ...CHAT_CHART_TYPES.flatMap((type) => [fenced(SAMPLES[type]), ""]),
    fenced(INVALID_SAMPLE),
    "",
    ["```bar", TYPED_FENCE_CODE, "```"].join("\n"),
  ].join("\n");
}

function benchReplies(): readonly string[] {
  const file = argument("replies");
  return file ? decodeBenchReport(readFileSync(file, "utf8")).results.map((result) => result.reply) : [];
}

function chartCount(text: string): number {
  return [...text.matchAll(CHART_FENCE)].filter((match) => isChatChartLanguage(match[2])).length;
}

function argument(name: string): string | undefined {
  return process.argv.find((value) => value.startsWith(`--${name}=`))?.slice(name.length + 3);
}

async function seed(): Promise<void> {
  const profile = argument("profile");
  assert.ok(profile && existsSync(profile), "Pass --profile=<userData of this worktree's dev profile>.");
  const { isDevelopmentProfileActive } = await import("./seed-dev-state");
  assert.equal(await isDevelopmentProfileActive(profile), false, "Stop the app first: bun run dev:stop");
  const { OpenBotDatabase } = await import("../src/backend/openbot-database");
  const { runCauseEffect } = await import("../src/backend/effect-boundary");
  const database = new OpenBotDatabase(profile);
  await runCauseEffect(database.initialize());
  try {
    const agent = database.listAgents()[0];
    assert.ok(agent, "The profile has no agent.");
    const threadId = agent.threadId;
    assert.ok(threadId, "The agent has no chat thread.");
    const now = Date.now();
    const replies = benchReplies();
    const bodies = replies.length > 0 ? [messageBody(), [REPLIES_HEADING, ...replies].join("\n\n")] : [messageBody()];
    for (const [index, text] of bodies.entries()) {
      const message: ConversationMessage = {
        id: `chat-chart-e2e-${now}-${index}`,
        author: "assistant",
        source: "assistant",
        text,
        createdAt: new Date(now + index).toISOString(),
        status: "completed",
      };
      database.appendConversationMessage({
        agentId: agent.id,
        threadId,
        activeTurnId: null,
        message,
        eventType: "dev-seed.chat-chart-e2e",
      });
    }
    mkdirSync(OUT, { recursive: true });
    const result: Seed = { agentId: agent.id, agentName: agent.name, agentCharts: chartCount(bodies[1] ?? "") };
    writeFileSync(SEED_FILE, `${JSON.stringify(result, null, 2)}\n`);
    process.stdout.write(`Seeded ${bodies.length} chart messages for ${agent.name}.\n`);
  } finally {
    database.close();
  }
}

function checkSamples(check: (name: string, passed: boolean, detail: unknown) => void): void {
  const parsed = CHAT_CHART_TYPES.map((type) => ({ type, spec: parseChatChart(SAMPLES[type].join("\n")) }));
  check(
    "each sample chart block parses to its type",
    parsed.every((entry) => entry.spec?.type === entry.type),
    parsed.map((entry) => ({ type: entry.type, parsed: entry.spec?.type ?? null })),
  );
  check(
    "a chart block with a word in a number column does not parse",
    parseChatChart(INVALID_SAMPLE.join("\n")) === null,
    null,
  );
  const edges = {
    groupedThousands: parseChatChart('type: pie\nagent,Tokens\nScout,"1,200"')?.rows[0]?.[1] ?? null,
    decimalComma: parseChatChart('type: pie\nagent,Tokens\nScout,"1,5"'),
    symbolOnly: parseChatChart("type: pie\nagent,Tokens\nScout,$"),
    missingValue: parseChatChart("type: line\nday,Runs\n2026-11-01,3\n2026-11-02,n/a")?.rows[1]?.[1],
    spaceDate: parseChatChart("type: heatmap\nday,Runs\n2026-11-01 10:00,3")?.rows[0]?.[0] ?? null,
    wideHeatmap: parseChatChart("type: heatmap\nday,Runs\n0024-01-01,1\n2024-01-01,5"),
  };
  check(
    "number, missing value, date and date span edges parse safely",
    edges.groupedThousands === 1200 &&
      edges.decimalComma === null &&
      edges.symbolOnly === null &&
      edges.missingValue === null &&
      edges.spaceDate === "2026-11-01T10:00" &&
      edges.wideHeatmap === null,
    edges,
  );
  const agentForms = {
    fenceType: parseChatChart("value,max\n73,100", "gauge")?.type ?? null,
    otherFence: parseChatChart("day,Runs\n2026-11-01,3", "java"),
    unknownOption: parseChatChart("type: scatter\nx: height (cm)\nheight,weight\n165,58\n180,82")?.rows.length ?? 0,
    gaugeLabel: parseChatChart('type: gauge\nlabel,value,max\nCPU,"1,073",2000'),
    headerlessGantt:
      parseChatChart("type: gantt\nDesign,2026-12-01,2026-12-10\nBuild,2026-12-08,2026-12-24")?.rows.length ?? 0,
    headerlessPie: parseChatChart("type: pie\nbrowser,2026\nChrome,65")?.columns ?? null,
  };
  check(
    "a chart type as fence name, unknown option lines, a gauge label column and a gantt with no header parse",
    agentForms.fenceType === "gauge" &&
      agentForms.otherFence === null &&
      agentForms.unknownOption === 2 &&
      agentForms.gaugeLabel?.title === "CPU" &&
      agentForms.gaugeLabel.rows[0]?.[0] === 1073 &&
      agentForms.gaugeLabel.columns.join() === "CPU,max" &&
      agentForms.headerlessGantt === 2 &&
      agentForms.headerlessPie?.join() === "browser,2026",
    agentForms,
  );
  const hints = {
    unordered: parseChatChart("type: bar\nvariant: boxplot\nItem,Min,Q1,Median,Q3,Max\nA,1,4,3,7,10"),
    double: parseChatChart("type: bar\nvariant: waterfall\nItem,Change,Balance\nA,1,2"),
    duplicate: parseChatChart("type: line\nforecastAfter: A\nmarker: A | Launch\nKey,N\nA,1\nA,2\nB,3"),
    crossed: parseChatChart("type: line\nvariant: band\nDay,Low,High\nFri,2,1"),
    header: parseChatChart("type: bar\ntarget: audience,Count\nmarker: audience,7"),
    invalid: parseChatChart("type: bar\ntarget: Infinity\nrange: 90..70\nmarks: bar line\nItem,Count\nA,1"),
  };
  check(
    "incompatible options leave the base chart and its source cells intact",
    Object.values(hints).every(
      (spec) => spec && !spec.plot && !spec.target && !spec.range && !spec.markers && spec.forecastAfter === undefined,
    ) &&
      hints.header?.columns[0] === "target: audience" &&
      hints.header.rows[0]?.[0] === "marker: audience",
    hints,
  );
  const donutRows = "share,Percent\nJewellery,44\nBars and coins,21\nCentral banks,18";
  const donuts = {
    typeLine: parseChatChart(`type: donut\nunit: %\n${donutRows}`)?.type ?? null,
    capitalTypeLine: parseChatChart(`type: Doughnut\n${donutRows}`)?.type ?? null,
    fence: parseChatChart(donutRows, "donut")?.type ?? null,
    capitalFence: parseChatChart(donutRows, "Doughnut")?.type ?? null,
    fenceIsChart: isChatChartLanguage("donut") && isChatChartLanguage("doughnut"),
    fenceSource: parseChatChart(chatChartSource(donutRows, "donut"))?.type ?? null,
    unknownType: parseChatChart(`type: ring\n${donutRows}`),
    unknownFence: isChatChartLanguage("ring"),
    savedCard: canonicalChatChartSource(`title: Gold demand\ntype: DONUT\n${donutRows}`),
    savedPie: canonicalChatChartSource(`type: Pie\n${donutRows}`),
    savedRows: canonicalChatChartSource("type: bar\nkind,Runs\ntype: donut,3"),
    savedCrlf: canonicalChatChartSource("type: donut\r\nshare,Percent\r\nJewellery,44"),
  };
  check(
    "donut and doughnut draw as a pie, a dashboard card saves them as pie, and an unknown type still does not parse",
    donuts.typeLine === "pie" &&
      donuts.capitalTypeLine === "pie" &&
      donuts.fence === "pie" &&
      donuts.capitalFence === "pie" &&
      donuts.fenceIsChart &&
      donuts.fenceSource === "pie" &&
      donuts.unknownType === null &&
      !donuts.unknownFence &&
      donuts.savedCard === `title: Gold demand\ntype: pie\n${donutRows}` &&
      donuts.savedPie === `type: Pie\n${donutRows}` &&
      donuts.savedRows === "type: bar\nkind,Runs\ntype: donut,3" &&
      donuts.savedCrlf === "type: pie\r\nshare,Percent\r\nJewellery,44",
    donuts,
  );
}

async function checkMobileCharts(check: (name: string, passed: boolean, detail: unknown) => void): Promise<void> {
  const { parseChatMarkdownDocument } = await import("../apps/mobile/src/features/chat/model/chat-markdown-parser");
  const { chatChartTable, chatChartTableTokens, closedChatChart } = await import(
    "../apps/mobile/src/features/chat/model/chat-chart-table"
  );
  const forecastLabel = mobileTranslateFor("de")("mobile.chat.chart.forecast");
  const formatNumber = (value: number) => new Intl.NumberFormat("en").format(value);
  const codeOf = (markdown: string) =>
    parseChatMarkdownDocument(markdown).find((token): token is Tokens.Code => token.type === "code");
  const closed = codeOf(fenced(SAMPLES.pie));
  const open = codeOf(["```chart", ...SAMPLES.pie].join("\n"));
  const typedFence = codeOf("```gauge\nvalue,max\n73,100\n```");
  const donutFence = codeOf("```donut\nshare,Percent\nJewellery,44\nBars and coins,21\n```");
  const closedSpec = closed ? closedChatChart(closed) : null;
  const typedSpec = typedFence ? closedChatChart(typedFence) : null;
  const shownTyped = typedFence ? parseChatChart(chatChartSource(typedFence.text, typedFence.lang)) : null;
  const shownClosed = closed ? parseChatChart(chatChartSource(closed.text, closed.lang)) : null;
  const table = closed && closedSpec ? chatChartTable(closedSpec, closed.raw, formatNumber, forecastLabel) : null;
  const annotated = codeOf(
    fenced([
      "type: line",
      "title: Delays",
      "unit: s",
      "target: 10 | Goal",
      "marker: Wed | Start",
      "forecastAfter: Thu",
      "Day,Wait",
      "Wed,0",
      "Thu,",
      "Fri,12",
    ]),
  );
  const spec = annotated ? closedChatChart(annotated) : null;
  const copied = annotated && spec ? chatChartTable(spec, annotated.raw, formatNumber, forecastLabel) : null;
  const copiedRows = copied?.rows.map((row) => row.map((cell) => cell.text));
  const headings =
    annotated && spec
      ? chatChartTableTokens(spec, annotated.raw, formatNumber, forecastLabel)
          .filter((token) => token.type === "paragraph")
          .map((token) => token.raw)
      : [];
  check(
    "a table keeps the unit, goal, event, measured zero, gap and translated forecast label",
    headings.join() === "Delays · s,Goal · 10" &&
      copiedRows?.[0]?.join() === "Wed · Start,0" &&
      copiedRows[1]?.join() === "Thu," &&
      copiedRows[2]?.join() === "Fri · Prognose,12",
    { headings, copiedRows },
  );
  const detail = {
    closed: closedSpec?.type ?? null,
    open: open ? closedChatChart(open) : "no code token",
    typedFence: typedSpec?.type ?? null,
    viewClosed: shownClosed?.type ?? null,
    viewTyped: shownTyped?.type ?? null,
    donutFence: donutFence ? (closedChatChart(donutFence)?.type ?? null) : null,
    firstRow: table?.rows[0]?.map((cell) => cell.text) ?? null,
    inBubble:
      closed && closedSpec
        ? chatChartTableTokens(closedSpec, closed.raw, formatNumber, forecastLabel).map((token) => token.type)
        : null,
  };
  check(
    "mobile draws a closed chart block with the chart view, shows it as a title and a table inside a bubble, keeps an open one as code, and copies its values as a table",
    detail.closed === "pie" &&
      detail.open === null &&
      detail.typedFence === "gauge" &&
      detail.viewClosed === "pie" &&
      detail.viewTyped === "gauge" &&
      detail.donutFence === "pie" &&
      detail.firstRow?.join() === "Scout,42,000" &&
      detail.inBubble?.join() === "paragraph,table",
    detail,
  );
}

async function run(): Promise<void> {
  const checks: Check[] = [];
  const screenshots: string[] = [];
  const check = (name: string, passed: boolean, detail: unknown) => {
    checks.push({ name, passed, detail });
    process.stdout.write(`${passed ? "PASS" : "FAIL"} ${name}\n`);
  };
  const finish = () => {
    const passed = checks.every((entry) => entry.passed);
    mkdirSync(OUT, { recursive: true });
    writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ passed, checks, screenshots }, null, 2)}\n`);
    process.stdout.write(`${passed ? "PASSED" : "FAILED"}: ${join(OUT, "report.json")}\n`);
    if (!passed) process.exitCode = 1;
  };
  checkSamples(check);
  await checkMobileCharts(check);
  if (process.argv.includes("--parse-only")) {
    finish();
    return;
  }
  assert.ok(existsSync(SEED_FILE), "Seed first: bun scripts/chat-chart-e2e.ts --seed --profile=<userData>");
  const seedData = decodeSeed(readFileSync(SEED_FILE, "utf8"));
  const instances = readDevInstanceRecords().filter(
    (record) => record.service === "app" && resolve(record.projectRoot) === resolve(process.cwd()),
  );
  assert.equal(instances.length, 1, "Start one dev app for this worktree first.");
  const instance = instances[0];
  assert.ok(instance);
  assertMutationAllowed({
    command: "chat-chart-e2e",
    allowMutations: process.argv.includes("--allow-mutations"),
    instanceNamed: true,
    target: instance.instanceId,
  });
  const session = await connectToDevApp(instance.remoteDebuggingPort, createOpenBotLogger("chat-chart-e2e"), {
    expectedRendererPort: instance.rendererPort,
    ownerPid: instance.pid,
  });
  const page: Page = session.page;
  page.setDefaultTimeout(WAIT_MS);
  const shot = async (label: string, target: Locator) => {
    const path = join(OUT, `${label}.png`);
    await target.screenshot({ path });
    screenshots.push(path);
  };
  const article = page
    .getByRole("main", { name: "Conversation" })
    .getByRole("article")
    .filter({ hasText: HEADING })
    .last();

  try {
    await page.reload();
    const chats = page.getByRole("navigation", { name: "Chat list" });
    await chats.getByRole("button", { name: new RegExp(`^${seedData.agentName}[,.]`) }).click();
    await article.waitFor();
    const pie = article.getByRole("img", { name: new RegExp(`^${titleOf("pie")}`) }).first();
    const openDashboard = page.getByRole("button", { name: "Dashboard", exact: true }).first();
    const agents = page.getByRole("button", { name: "Agents", exact: true }).first();
    const dashboard = page.getByRole("region", { name: "Dashboard", exact: true });
    await pie.waitFor();
    await openDashboard.click();
    await dashboard.waitFor();
    await agents.click();
    await pie.waitFor();
    check("the chat keeps its charts when the Dashboard opens and closes", await pie.isVisible(), null);
    const drawn: { type: ChatChartType; title: string; found: boolean }[] = [];
    for (const type of CHAT_CHART_TYPES) {
      const title = titleOf(type);
      const chart = article.getByRole("img", { name: new RegExp(`^${title}`) }).first();
      await chart.scrollIntoViewIfNeeded();
      const found = await chart
        .waitFor()
        .then(() => true)
        .catch(() => false);
      drawn.push({ type, title, found });
      if (found) await shot(`chart-${type}`, chart.locator("xpath=ancestor::figure[1]"));
    }
    check(
      "each of the 12 chart types draws in the agent reply",
      drawn.every((entry) => entry.found),
      drawn,
    );

    const failure = article.getByRole("status").filter({ hasText: INVALID_TEXT });
    await failure.scrollIntoViewIfNeeded();
    const failureShown = await failure
      .waitFor()
      .then(() => true)
      .catch(() => false);
    const failureCount = await failure.count();
    const typedFenceCode = await article
      .getByText(TYPED_FENCE_CODE)
      .waitFor()
      .then(() => true)
      .catch(() => false);
    check(
      "a chart block that does not parse shows the failure line, and a bar fence with code shows only the code",
      failureShown && failureCount === 1 && typedFenceCode,
      { failureShown, failureCount, typedFenceCode },
    );

    const firstChart = article.getByRole("img", { name: new RegExp(`^${titleOf("line")}`) }).first();
    await firstChart.scrollIntoViewIfNeeded();
    const card = article.getByRole("region", { name: /chart code block/iu }).first();
    await card.getByRole("button", { name: "Expand" }).click();
    const dialog = page.getByRole("dialog");
    const dialogChart = dialog.getByRole("img", { name: new RegExp(`^${titleOf("line")}`) });
    const expanded = await dialogChart
      .waitFor()
      .then(() => true)
      .catch(() => false);
    if (expanded) await shot("chart-line-expanded", dialog);
    check("Expand opens the chart in a dialog", expanded, null);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });

    const codeTab = card.getByRole("tab", { name: "Code" });
    await codeTab.click();
    const codeShown = await card
      .getByRole("tabpanel", { name: "Code" })
      .getByText("type: line")
      .waitFor()
      .then(() => true)
      .catch(() => false);
    check("the Code tab shows the chart block source", codeShown, null);
    await codeTab.press("ArrowLeft");
    const preview = card.getByRole("tabpanel", { name: "Preview" });
    await preview.getByRole("img").first().waitFor();
    check("the arrow key restores Preview and hides Code", (await card.getByRole("tabpanel").count()) === 1, null);
    await openDashboard.click();
    await dashboard.waitFor();
    await withNarrowDevWindow(page, async () => {
      await dashboard.waitFor();
      check("the narrow Dashboard hides the chat charts", !(await pie.isVisible()), null);
    });
    await agents.click();
    await preview.getByRole("img").first().waitFor();
    check("Preview remains selected after a resize on the Dashboard", await firstChart.isVisible(), null);

    if (seedData.agentCharts > 0) {
      const replies = page
        .getByRole("main", { name: "Conversation" })
        .getByRole("article")
        .filter({ hasText: REPLIES_HEADING })
        .last();
      await replies.scrollIntoViewIfNeeded();
      const charts = replies.getByRole("img");
      await charts.nth(seedData.agentCharts - 1).waitFor();
      const count = await charts.count();
      for (let index = 0; index < count; index += 1) {
        const chart = charts.nth(index);
        await chart.scrollIntoViewIfNeeded();
        await shot(`agent-chart-${index + 1}`, chart.locator("xpath=ancestor::figure[1]"));
      }
      const failures = await replies.getByRole("status").filter({ hasText: INVALID_TEXT }).count();
      check("each chart block that a model wrote draws", count === seedData.agentCharts && failures === 0, {
        expected: seedData.agentCharts,
        drawn: count,
        failures,
      });
    }
  } catch (error) {
    check("the run finished", false, error instanceof Error ? error.message : String(error));
  } finally {
    await session.close();
    finish();
  }
}

if (process.argv.includes("--seed")) await seed();
else await run();
