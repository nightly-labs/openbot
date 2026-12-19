import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import type { DashboardCard } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { z } from "zod";
import { type AgentDashboard, dashboardToolSchema, runDashboardTool } from "../src/backend/agent/dashboard-tools";
import { DashboardRefresher, dashboardCommandEnvironment } from "../src/backend/dashboard-refresher";
import { DASHBOARD_FILE, DashboardStore } from "../src/backend/dashboard-store";
import { runCauseEffect } from "../src/backend/effect-boundary";

const OUT = resolve(import.meta.dirname, "../.openbot-build/dashboard-number-forms-e2e");
const { values: options } = parseArgs({
  options: { "user-data": { type: "string" }, "agent-id": { type: "string", default: "agent-number-forms" } },
});
const agentId = options["agent-id"] ?? "agent-number-forms";
const scratch = await mkdtemp(join(tmpdir(), "openbot-dashboard-number-forms-"));
const userData = options["user-data"] ?? join(scratch, "user-data");
const workspace = join(scratch, "workspace");
mkdirSync(workspace, { recursive: true });

const store = new DashboardStore(join(userData, DASHBOARD_FILE));
await runCauseEffect(store.initialize());
const refresher = new DashboardRefresher({
  store,
  context: () => Effect.succeed({ cwd: workspace, env: dashboardCommandEnvironment(process.env.PATH ?? null) }),
});
const dashboard: AgentDashboard = {
  getSnapshot: () => store.getSnapshot(),
  mutate: (change) => store.mutate(change),
  removeAgent: (id) => store.removeAgent(id),
  runRefresh: (cardId) => refresher.runNow(cardId),
};

const listedCardSchema = z.object({
  cardId: z.string(),
  change: z.object({ text: z.string(), direction: z.string(), tone: z.string() }).optional(),
  trend: z.array(z.number()).optional(),
  sparkline: dashboardToolSchema.shape.sparkline,
  progress: z.object({ shape: z.string() }).optional(),
  numbers: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
});
const toolResultSchema = z.object({
  cardId: z.string().optional(),
  cols: z.number().optional(),
  rows: z.number().optional(),
  error: z.string().optional(),
  firstUpdate: z.string().optional(),
  schemaError: z.array(z.string()).optional(),
  card: listedCardSchema.optional(),
  cards: z.array(listedCardSchema).optional(),
});
type ToolResult = z.infer<typeof toolResultSchema>;

let nextId = 0;
const steps: Array<{ step: string; success: boolean; result: ToolResult }> = [];

async function call(step: string, input: z.input<typeof dashboardToolSchema>) {
  const parsed = dashboardToolSchema.safeParse(input);
  if (!parsed.success) {
    const result: ToolResult = { schemaError: parsed.error.issues.map((issue) => issue.path.join(".")) };
    steps.push({ step, success: false, result });
    return { success: false, result };
  }
  const response = await runCauseEffect(
    runDashboardTool(dashboard, agentId, parsed.data, () => `number-forms-${++nextId}`),
  );
  const result = toolResultSchema.parse(JSON.parse(response.contentItems[0]?.text ?? "{}"));
  steps.push({ step, success: response.success, result });
  return { success: response.success, result };
}

function card(cardId: string | undefined): DashboardCard {
  const found = store.getSnapshot().cards.find((candidate) => candidate.id === cardId);
  assert.ok(found, `card ${cardId} exists`);
  return found;
}

function storedVersion(path: string): number {
  return z.object({ version: z.number() }).parse(JSON.parse(readFileSync(path, "utf8"))).version;
}

function shellJson(value: unknown): string {
  return `printf '%s' '${JSON.stringify(value)}'`;
}

function printing(content: Parameters<typeof shellJson>[0]) {
  return { command: shellJson(content), everySeconds: 3600 };
}

const missingRefresh = await call("refuse a card with no refresh command", {
  action: "add",
  title: "Runs this week",
  number: "412",
});
assert.equal(missingRefresh.success, false);
assert.match(missingRefresh.result.error ?? "", /^add needs refresh\./);
assert.equal(store.getSnapshot().cards.length, 0);

const change = await call("add number with change", {
  action: "add",
  title: "Runs this week",
  request: "How many runs this week?",
  number: "412",
  caption: "vs last week",
  change: { text: "18%", direction: "up", tone: "good" },
  refresh: printing({ number: "412", caption: "vs last week", change: { text: "18%", direction: "up", tone: "good" } }),
});
assert.equal(change.success, true);
assert.equal(change.result.firstUpdate, "done");
assert.deepEqual(card(change.result.cardId).body, {
  kind: "stat",
  value: "412",
  caption: "vs last week",
  change: { text: "18%", direction: "up", tone: "good" },
});
assert.deepEqual([card(change.result.cardId).cols, card(change.result.cardId).rows], [1, 1]);

const trend = await call("add number with trend", {
  action: "add",
  title: "Replies per day",
  number: "27",
  caption: "Last 8 days",
  change: { text: "4 fewer", direction: "down", tone: "bad" },
  trend: [18, 22, 31, 29, 35, 33, 31, 27],
  refresh: printing({
    number: "27",
    caption: "Last 8 days",
    change: { text: "4 fewer", direction: "down", tone: "bad" },
    trend: [18, 22, 31, 29, 35, 33, 31, 27],
  }),
});
assert.equal(trend.success, true);
assert.deepEqual([card(trend.result.cardId).cols, card(trend.result.cardId).rows], [2, 1]);

const bar = await call("add number with bar", {
  action: "add",
  title: "Spend this month",
  number: "$84.20",
  caption: "Of a $120 budget",
  progress: { value: 84.2, max: 120 },
  refresh: printing({
    number: "$84.20",
    caption: "Of a $120 budget",
    progress: { value: 84.2, max: 120, shape: "bar" },
  }),
});
assert.equal(bar.success, true);
const barBody = card(bar.result.cardId).body;
assert.ok(barBody.kind === "stat");
assert.deepEqual(barBody.progress, {
  value: 84.2,
  max: 120,
  shape: "bar",
});

const ring = await call("add number with ring", {
  action: "add",
  title: "Tasks done",
  number: "68%",
  caption: "34 of 50",
  progress: { value: 34, max: 50, shape: "ring" },
  refresh: printing({ number: "68%", caption: "34 of 50", progress: { value: 34, max: 50, shape: "ring" } }),
});
assert.equal(ring.success, true);

const numbers = await call("add numbers row", {
  action: "add",
  title: "Pipeline",
  numbers: [
    { value: "42", label: "Leads" },
    { value: "17", label: "Calls" },
    { value: "6", label: "Deals" },
    { value: "$18.4k", label: "Won" },
  ],
  refresh: printing({
    numbers: [
      { value: "42", label: "Leads" },
      { value: "17", label: "Calls" },
      { value: "6", label: "Deals" },
      { value: "$18.4k", label: "Won" },
    ],
  }),
});
assert.equal(numbers.success, true);
assert.equal(card(numbers.result.cardId).body.kind, "numbers");
assert.deepEqual([card(numbers.result.cardId).cols, card(numbers.result.cardId).rows], [2, 1]);

const tooSmall = await call("resize numbers row to 1x1", {
  action: "resize",
  cardId: numbers.result.cardId,
  cols: 1,
  rows: 1,
});
assert.equal(tooSmall.success, false);
assert.deepEqual([tooSmall.result.cols, tooSmall.result.rows], [2, 1]);

const tall = await call("resize numbers row to 1x2", {
  action: "resize",
  cardId: numbers.result.cardId,
  cols: 1,
  rows: 2,
});
assert.equal(tall.success, true);

const both = await call("refuse trend with progress", {
  action: "add",
  title: "Both",
  number: "1",
  trend: [1, 2],
  progress: { value: 1, max: 2 },
});
assert.equal(both.success, false);
assert.equal(both.result.error, "Give trend or progress, not both.");

const orphan = await call("refuse change with no number", {
  action: "add",
  title: "Orphan",
  text: "x",
  change: { text: "1", direction: "up", tone: "good" },
});
assert.equal(orphan.success, false);

const single = await call("refuse numbers with one item", {
  action: "add",
  title: "Single",
  numbers: [{ value: "1", label: "One" }],
});
assert.equal(single.success, false);
assert.deepEqual(single.result.schemaError, ["numbers"]);

const listed = await call("list", { action: "list" });
const byId = (id: string | undefined) => listed.result.cards?.find((entry) => entry.cardId === id);
assert.deepEqual(byId(change.result.cardId)?.change, { text: "18%", direction: "up", tone: "good" });
assert.equal(byId(trend.result.cardId)?.trend?.length, 8);
assert.equal(byId(ring.result.cardId)?.progress?.shape, "ring");
assert.equal(byId(numbers.result.cardId)?.numbers?.length, 4);

const refreshedStat = await call("refresh number from JSON", {
  action: "add",
  title: "Open tickets",
  number: "0",
  refresh: {
    command: shellJson({
      number: "7",
      caption: "Since Monday",
      change: { text: "2 more", direction: "up", tone: "bad" },
      trend: [3, 4, 5, 7],
    }),
    everySeconds: 3600,
  },
});
assert.equal(refreshedStat.success, true);
assert.equal(refreshedStat.result.firstUpdate, "done");
assert.deepEqual(card(refreshedStat.result.cardId).body, {
  kind: "stat",
  value: "7",
  caption: "Since Monday",
  change: { text: "2 more", direction: "up", tone: "bad" },
  trend: [3, 4, 5, 7],
});

const refreshedNumbers = await call("refresh numbers from JSON", {
  action: "add",
  title: "Inbox",
  numbers: [
    { value: "0", label: "Unread" },
    { value: "0", label: "Flagged" },
  ],
  refresh: {
    command: shellJson({
      numbers: [
        { value: "128", label: "Unread" },
        { value: "9", label: "Flagged" },
      ],
    }),
    everySeconds: 3600,
  },
});
assert.equal(refreshedNumbers.success, true);
assert.deepEqual(card(refreshedNumbers.result.cardId).body, {
  kind: "numbers",
  items: [
    { value: "128", label: "Unread" },
    { value: "9", label: "Flagged" },
  ],
});

const plainLines = await call("refresh number from plain lines", {
  action: "add",
  title: "Leads found",
  number: "0",
  refresh: { command: "printf '1,240\\nSince Monday\\n'", everySeconds: 3600 },
});
assert.equal(plainLines.success, true);
assert.deepEqual(card(plainLines.result.cardId).body, { kind: "stat", value: "1,240", caption: "Since Monday" });

const jsonNumbers = await call("refresh numbers given as JSON numbers", {
  action: "add",
  title: "Open issues",
  number: "0",
  refresh: { command: shellJson({ number: 12, caption: "On GitHub" }), everySeconds: 3600 },
});
assert.equal(jsonNumbers.result.firstUpdate, "done");
assert.deepEqual(card(jsonNumbers.result.cardId).body, { kind: "stat", value: "12", caption: "On GitHub" });

const otherJson = await call("keep other JSON output as the value", {
  action: "add",
  title: "Health",
  number: "?",
  refresh: { command: shellJson({ status: "ok" }), everySeconds: 3600 },
});
assert.equal(otherJson.result.firstUpdate, "done");
assert.deepEqual(card(otherJson.result.cardId).body, { kind: "stat", value: '{"status":"ok"}' });
await call("remove health card", { action: "remove", cardId: otherJson.result.cardId });

const badJson = await call("refuse refresh JSON that does not fit", {
  action: "add",
  title: "Broken",
  numbers: [
    { value: "1", label: "A" },
    { value: "2", label: "B" },
  ],
  refresh: { command: shellJson({ numbers: [{ value: "1" }] }), everySeconds: 3600 },
});
assert.equal(badJson.success, true);
assert.notEqual(badJson.result.firstUpdate, "done");
assert.deepEqual(card(badJson.result.cardId).body, {
  kind: "numbers",
  items: [
    { value: "1", label: "A" },
    { value: "2", label: "B" },
  ],
});
await call("remove broken card", { action: "remove", cardId: badJson.result.cardId });

const revenue = await call("add the original revenue card", {
  action: "add",
  title: "Revenue",
  number: "$7,800",
  refresh: printing({ number: "$7,800" }),
});
const revenueId = revenue.result.cardId;
assert.ok(revenueId);
const original = card(revenueId);
assert.ok(original.body.kind === "stat");
const readings = { number: "$7,800", trend: [6400, 7100, 7800] };
const dated = { labels: ["Apr 12", "Apr 13", "Apr 14"], unit: "$", variant: "area", decimals: 0 } satisfies z.input<
  typeof dashboardToolSchema.shape.sparkline
>;
const update = { action: "update", cardId: revenueId, ...readings } as const;
for (const [step, invalid] of [
  ["missing trend", { trend: undefined, sparkline: dated }],
  ["empty settings", { sparkline: {} }],
  ["missing label", { sparkline: { labels: ["12", "13"] } }],
  ["blank label", { sparkline: { labels: ["12", "  ", "14"] } }],
  ["negative decimals", { sparkline: { decimals: -1 } }],
] satisfies [string, Partial<z.input<typeof dashboardToolSchema>>][]) {
  const refused = await call(`refuse ${step}`, { ...update, ...invalid });
  assert.equal(refused.success, false);
  assert.deepEqual(card(revenueId), original);
}
const enhanced = await call("add a sparkline to the same revenue card", { ...update, sparkline: dated });
assert.ok(enhanced.success);
assert.equal(card(revenueId).cols, original.cols);
assert.equal(card(revenueId).rows, original.rows);
const detailed = await call("read the dated trend", { action: "list", cardId: revenueId });
assert.deepEqual(detailed.result.card?.sparkline, dated);
assert.deepEqual(detailed.result.card?.trend, readings.trend);
assert.equal(storedVersion(join(userData, DASHBOARD_FILE)), 3);
const updated = {
  number: "$8,100",
  trend: [7100, 7800, 8100],
  sparkline: { ...dated, labels: ["Apr 13", "Apr 14", "Apr 15"], variant: "bar" },
};
const refreshed = await call("update the dates, readings and style together", {
  action: "update",
  cardId: revenueId,
  refresh: { command: shellJson(updated), everySeconds: 3600 },
});
assert.equal(refreshed.result.firstUpdate, "done");
const refreshedBody = { kind: "stat", value: updated.number, trend: updated.trend, sparkline: updated.sparkline };
assert.deepEqual(card(revenueId).body, refreshedBody);
const refusedRefresh = await call("retain the readings after a truncated refresh", {
  action: "update",
  cardId: revenueId,
  refresh: { command: shellJson({ ...updated, trend: [1, 2] }), everySeconds: 3600 },
});
assert.notEqual(refusedRefresh.result.firstUpdate, "done");
assert.deepEqual(card(revenueId).body, refreshedBody);
await runCauseEffect(store.flush());
const reloaded = new DashboardStore(join(userData, DASHBOARD_FILE));
await runCauseEffect(reloaded.initialize());
assert.deepEqual(reloaded.getSnapshot(), store.getSnapshot());
await call("remove the sparkline and restore the old number format", {
  action: "update",
  cardId: revenueId,
  number: original.body.value,
  refresh: null,
});
assert.deepEqual(card(revenueId).body, original.body);
await call("remove the test revenue card", { action: "remove", cardId: revenueId });

await runCauseEffect(refresher.dispose());
await runCauseEffect(store.flush());
assert.equal(storedVersion(join(userData, DASHBOARD_FILE)), 2);

const plainStore = new DashboardStore(join(scratch, "plain", DASHBOARD_FILE));
await runCauseEffect(plainStore.initialize());
await runCauseEffect(
  plainStore.mutate({
    type: "add",
    card: { id: "plain-1", agentId, title: "Plain", body: { kind: "stat", value: "1" } },
  }),
);
await runCauseEffect(plainStore.flush());
assert.equal(storedVersion(join(scratch, "plain", DASHBOARD_FILE)), 1);
steps.push({ step: "store writes version 1 with no number forms", success: true, result: {} });

mkdirSync(OUT, { recursive: true });
const report = {
  userData: options["user-data"] ? userData : "temporary",
  agentId,
  cards: store.getSnapshot().cards.map(({ id, title, cols, rows, body }) => ({ id, title, cols, rows, body })),
  steps,
};
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
await rm(scratch, { recursive: true, force: true });
process.stdout.write(
  `dashboard number forms e2e: ${steps.length} steps passed, report in ${join(OUT, "report.json")}\n`,
);
process.exit(0);
