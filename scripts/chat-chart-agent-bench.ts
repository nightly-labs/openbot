import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { agentProviderDescriptor } from "@openbot/contracts/agent-providers";
import { type ChatChartSpec, isChatChartLanguage, parseChatChart } from "@openbot/contracts/chat-chart";
import { type AgentSummary, DEFAULT_AGENT_DEFAULTS } from "@openbot/contracts/ipc";
import { Schema } from "effect";
import { developerInstructions } from "../src/backend/agent/developer-instructions";
import { toolGuidance } from "../src/backend/agent/tool-guidance";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, ".openbot-build/chat-chart-agent-bench");

type Prompt = Readonly<{
  id: string;
  expect: string;
  text: string;
  check?: (chart: ChatChartSpec) => boolean;
}>;

const PROMPTS: readonly Prompt[] = [
  {
    id: "signups-week",
    expect: "line|bar|area",
    text: "Signups last week: Mon 120, Tue 135, Wed 160, Thu 150, Fri 190, Sat 80, Sun 70. Can you visualize that?",
  },
  {
    id: "revenue-quarters",
    expect: "bar|line|area",
    text: "Revenue per quarter in 2026. Product A: 10k, 12k, 15k, 18k. Product B: 8k, 9k, 14k, 20k. Show me a chart comparing them.",
  },
  {
    id: "browser-share",
    expect: "pie|bar",
    text: "Browser share on our site: Chrome 65%, Safari 19%, Edge 5%, Firefox 3%, other 8%. Chart it please.",
  },
  {
    id: "signup-funnel",
    expect: "funnel|bar",
    text: "Our conversion: 10,000 visits, 2,400 signups, 900 trials, 210 paid. Visualize where people drop off.",
  },
  {
    id: "height-weight",
    expect: "scatter",
    text: "Plot height against weight: Ann 165cm 58kg, Bob 180cm 82kg, Cid 172cm 70kg, Dee 158cm 52kg, Eve 190cm 95kg, Fay 168cm 61kg, Gus 176cm 77kg.",
  },
  {
    id: "launch-timeline",
    expect: "gantt",
    text: "Make a timeline for the launch: design Dec 1-10 2026, build Dec 8-24, test Dec 20-31, launch Jan 2-5 2027.",
  },
  {
    id: "budget-flow",
    expect: "sankey",
    text: "Show how my 5000 USD salary flows: rent 1800, food 700, savings 1500, other 1000.",
  },
  {
    id: "btc-ohlc",
    expect: "candlestick",
    text: "BTC daily open/high/low/close: Nov 24 91000 93500 90200 92800; Nov 25 92800 94100 92000 93900; Nov 26 93900 94000 90500 91000; Nov 27 91000 92500 89800 92200; Nov 28 92200 95600 92100 95300. Chart it like a trader would.",
  },
  {
    id: "skills-radar",
    expect: "radar|bar",
    text: "Compare us and the competitor on speed, quality, cost, support and docs. Us: 8, 9, 5, 7, 6. Them: 7, 7, 8, 6, 8. Visual please.",
  },
  {
    id: "commit-heatmap",
    expect: "heatmap|bar|line",
    text: "My commits per day in November 2026, from Nov 1: 3 0 5 7 2 0 0 4 6 8 1 3 0 0 9 5 4 2 6 0 0 7 3 5 8 2 0 1 4 6. Show it like a GitHub contribution graph.",
  },
  {
    id: "cpu-gauge",
    expect: "gauge",
    text: "Server CPU is at 73 percent right now. Show it as a gauge.",
  },
  {
    id: "us-population",
    expect: "line|bar|area",
    text: "Chart how the US population changed from 1950 to 2020, by decade.",
  },
];

function rowsMatch(
  chart: ChatChartSpec,
  expected: readonly [RegExp, ...(number | null)[]][],
  columns?: readonly number[],
) {
  return (
    chart.rows.length === expected.length &&
    expected.every(([label, ...values], index) => {
      const row = chart.rows[index];
      if (!row || !label.test(String(row[0]))) return false;
      return isDeepStrictEqual(columns ? columns.map((column) => row[column]) : row.slice(1), values);
    })
  );
}

function ordersMatch(chart: ChatChartSpec) {
  if (chart.plot?.kind !== "composed" || chart.plot.marks.length !== 2) return false;
  const actual = chart.plot.marks.indexOf("bar") + 1;
  const plan = chart.plot.marks.indexOf("line") + 1;
  if (!actual || !plan) return false;
  return (
    /actual|orders|observed/iu.test(chart.columns[actual] ?? "") &&
    /plan|target|expected/iu.test(chart.columns[plan] ?? "") &&
    rowsMatch(
      chart,
      [
        [/^jan/iu, 310, 340],
        [/^feb/iu, 400, 350],
        [/^mar/iu, 415, 410],
      ],
      [actual, plan],
    )
  );
}

const SKILL_PROMPTS: readonly Prompt[] = [
  {
    id: "balance",
    expect: "bar",
    text: "Show a waterfall of June cash in USD. Opening 18500, client payments +6000, materials -2100, wages -3700. Include the closing balance.",
    check: (chart) =>
      chart.plot?.kind === "waterfall" &&
      chart.unit === "USD" &&
      rowsMatch(chart, [
        [/open|start|begin|initial/iu, null, 18500],
        [/client|payment|receipt/iu, 6000, null],
        [/material|supplies/iu, -2100, null],
        [/wage|payroll|salar/iu, -3700, null],
        [/clos|end|final/iu, null, 18700],
      ]),
  },
  {
    id: "latency",
    expect: "line",
    text: "Plot morning latency in ms as a range band with a median line. Low, high, median from Mon to Fri are (85,150,103), (75,155,91), (unknown,unknown,118), (79,148,101), (78,130,98). Keep the gap.",
    check: (chart) =>
      chart.plot?.kind === "band" &&
      chart.unit === "ms" &&
      /median|p50/iu.test(chart.columns[3] ?? "") &&
      rowsMatch(chart, [
        [/^mon/iu, 85, 150, 103],
        [/^tue/iu, 75, 155, 91],
        [/^wed/iu, null, null, 118],
        [/^thu/iu, 79, 148, 101],
        [/^fri/iu, 78, 130, 98],
      ]),
  },
  {
    id: "plan",
    expect: "bar",
    text: "Compare orders with plan. Use bars for actual orders and a line for plan on the same chart. Actual and plan are Jan 310/340, Feb 400/350, Mar 415/410.",
    check: ordersMatch,
  },
  {
    id: "forecast",
    expect: "line|area",
    text: "Chart daily sessions for March 1 to 5, 2026. Use YYYY-MM-DD dates. We observed 80, 120 and 132. Analysts forecast 145 and 150. Mark the product launch on March 2, the goal of 160 and the forecast period.",
    check: (chart) =>
      /sessions?/iu.test(chart.columns[1] ?? "") &&
      chart.forecastAfter === 2 &&
      chart.markers?.length === 1 &&
      chart.markers[0]?.row === 1 &&
      /launch/iu.test(chart.markers[0].label) &&
      chart.target?.value === 160 &&
      isDeepStrictEqual(
        chart.rows,
        [80, 120, 132, 145, 150].map((value, index) => [`2026-03-0${index + 1}`, value]),
      ),
  },
];

const CHART_FENCE = /(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)\n[ \t]*\1/gu;
const MARKDOWN_TABLE = /^\s*\|.*\|\s*\n\s*\|[\s:|-]+\|/mu;

const TextsSchema = Schema.Record(Schema.String, Schema.String);
const decodeTexts = Schema.decodeUnknownSync(Schema.fromJsonString(TextsSchema));
const Usage = Schema.Struct({ output_tokens: Schema.Number });
const decodeClaudeResult = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ result: Schema.String, usage: Schema.optional(Usage) })),
);
const decodeCodexEvent = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      type: Schema.String,
      item: Schema.optional(Schema.Struct({ type: Schema.String, text: Schema.optional(Schema.String) })),
      usage: Schema.optional(Usage),
    }),
  ),
);
const decodeReport = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({ results: Schema.Array(Schema.Struct({ id: Schema.String, reply: Schema.String })) }),
  ),
);

const { values } = parseArgs({
  options: {
    provider: { type: "string" },
    model: { type: "string" },
    variant: { type: "string", default: "main" },
    replace: { type: "string" },
    with: { type: "string" },
    only: { type: "string" },
    skill: { type: "boolean" },
    replay: { type: "string" },
    concurrency: { type: "string", default: "4" },
  },
});

const provider = values.provider ?? (values.model?.startsWith("gpt-") ? "codex" : "claude");
if (provider !== "codex" && provider !== "claude") throw new Error("Use --provider=codex or --provider=claude.");
const selectedModel = values.model ?? (provider === "codex" ? agentProviderDescriptor("codex").defaultModel : "haiku");

const agent: AgentSummary = {
  id: "agent-1",
  name: "Tester",
  title: "",
  description: "",
  notifications: false,
  provider,
  model: selectedModel,
  reasoningEffort: "medium",
  threadId: null,
  workspacePath: "/workspace",
  preview: "",
  updatedAt: null,
  avatarSeed: "agent-1",
  avatarHue: null,
  avatarUrl: null,
};

function systemPrompt(): string {
  const base = developerInstructions(agent, "/shared", [], "/automation", DEFAULT_AGENT_DEFAULTS, {
    agentCursorDrawn: true,
    sideThread: false,
    passwordVault: false,
    storedMemoryCount: 0,
    memoriesInTurns: true,
    teammatesInTurns: true,
    sectionTeammates: null,
    homeSkills: [],
  });
  const sections = [base, ...toolGuidance("openbot", "html_render")];
  if (values.skill)
    sections.push(readFileSync(resolve(ROOT, "resources/managed-skills/openbot-charts/SKILL.md"), "utf8"));
  const text = sections.join("\n\n");
  if (!values.replace || !values.with) return text;
  const replacements = decodeTexts(readFileSync(values.with, "utf8"));
  const old = decodeTexts(readFileSync(values.replace, "utf8"));
  let next = text;
  for (const [key, from] of Object.entries(old)) {
    if (!next.includes(from)) throw new Error(`Text to replace not found: ${key}`);
    next = next.replace(from, replacements[key] ?? "");
  }
  return next;
}

function codexResult(output: string) {
  let result = "";
  let usage: typeof Usage.Type | undefined;
  for (const line of output.trim().split("\n")) {
    const event = decodeCodexEvent(line);
    if (event.type === "item.completed" && event.item?.type === "agent_message") result = event.item.text ?? "";
    if (event.type === "turn.completed") usage = event.usage;
  }
  if (!result || !usage) throw new Error("Codex did not return a complete reply with token counts.");
  return { result, usage };
}

async function runPrompt(system: string, prompt: string) {
  const args =
    provider === "codex"
      ? [
          "exec",
          "--model",
          selectedModel,
          "--ephemeral",
          "--ignore-user-config",
          "--skip-git-repo-check",
          "--no-subagents",
          "--sandbox",
          "read-only",
          "--disable",
          "shell_tool",
          "--disable",
          "apps",
          "--disable",
          "plugins",
          "--disable",
          "image_generation",
          "-c",
          'web_search="disabled"',
          "-c",
          "project_doc_max_bytes=0",
          "-c",
          `developer_instructions=${JSON.stringify(system)}`,
          "--json",
          prompt,
        ]
      : [
          "-p",
          "--model",
          selectedModel,
          "--system-prompt",
          system,
          "--tools",
          "",
          "--strict-mcp-config",
          "--setting-sources",
          "",
          "--no-session-persistence",
          "--output-format",
          "json",
          prompt,
        ];
  const output = await new Promise<string>((done, fail) => {
    const child = execFile(provider, args, { cwd: tmpdir(), timeout: 120_000 }, (error, stdout) => {
      if (error) fail(new Error(`${provider} failed: ${error.code ?? error.signal ?? "unknown error"}`));
      else done(stdout);
    });
    child.stdin?.end();
  });
  return provider === "codex" ? codexResult(output) : decodeClaudeResult(output);
}

function charts(reply: string) {
  return [...reply.matchAll(CHART_FENCE)]
    .filter((match) => isChatChartLanguage(match[2]))
    .map((match) => parseChatChart(match[3] ?? "", match[2]));
}

function score(prompt: Prompt, reply: string, outputTokens = 0) {
  const blocks = charts(reply);
  const outside = reply.replace(CHART_FENCE, "").trim();
  const types = blocks.map((block) => block?.type ?? null);
  const parsed = blocks.length > 0 && blocks.every((block) => block !== null);
  const expectedType = types.some((type) => type !== null && prompt.expect.split("|").includes(type));
  const tableToo = MARKDOWN_TABLE.test(outside);
  const requestedChart = !prompt.check || (blocks.length === 1 && !!blocks[0] && prompt.check(blocks[0]));
  return {
    id: prompt.id,
    expect: prompt.expect,
    chartBlocks: blocks.length,
    parsed,
    expectedType,
    passed: parsed && expectedType && requestedChart && (!prompt.check || !tableToo),
    requestedChart,
    types,
    tableToo,
    outsideChars: outside.length,
    replyChars: reply.length,
    outputTokens,
    reply,
  };
}

async function main() {
  const prompts = values.skill ? SKILL_PROMPTS : PROMPTS;
  const model = values.replay === undefined ? selectedModel : "replay";
  const file = resolve(OUT, `${values.variant}-${values.skill ? "skill-" : ""}${model}.json`);
  if (dirname(file) !== OUT || (values.replay && file === resolve(values.replay)))
    throw new Error("Choose a different output with --variant.");
  const selected = values.only ? prompts.filter((prompt) => values.only?.split(",").includes(prompt.id)) : prompts;
  if (!selected.length) throw new Error("No benchmark prompts match --only.");
  const limit = Number(values.concurrency);
  if (!Number.isSafeInteger(limit) || limit < 1) throw new Error("Use a positive integer for --concurrency.");
  const replay = values.replay === undefined ? undefined : decodeReport(readFileSync(values.replay, "utf8")).results;
  const system = replay ? "" : systemPrompt();
  const results: ReturnType<typeof score>[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, selected.length) }, async () => {
      while (next < selected.length) {
        const prompt = selected[next];
        next += 1;
        if (!prompt) continue;
        if (replay) {
          const saved = replay.find((entry) => entry.id === prompt.id);
          if (!saved) throw new Error(`The report has no reply for ${prompt.id}.`);
          results.push(score(prompt, saved.reply));
        } else {
          const { result, usage } = await runPrompt(system, prompt.text);
          results.push(score(prompt, result, usage?.output_tokens));
        }
      }
    }),
  );
  results.sort((a, b) => selected.findIndex((p) => p.id === a.id) - selected.findIndex((p) => p.id === b.id));
  const summary = {
    provider: replay ? "replay" : provider,
    model,
    suite: values.skill ? "skill" : "base",
    variant: values.variant,
    systemBytes: Buffer.byteLength(system),
    prompts: results.length,
    passed: results.filter((r) => r.passed).length,
    withChart: results.filter((r) => r.chartBlocks > 0).length,
    parsed: results.filter((r) => r.parsed).length,
    expectedType: results.filter((r) => r.expectedType).length,
    tableToo: results.filter((r) => r.tableToo).length,
    outputTokens: results.reduce((sum, r) => sum + r.outputTokens, 0),
    outsideChars: results.reduce((sum, r) => sum + r.outsideChars, 0),
  };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(file, `${JSON.stringify({ summary, results }, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(summary)}\n`);
  for (const r of results) {
    process.stdout.write(
      `${r.passed ? "OK  " : "FAIL"} ${r.id.padEnd(17)} blocks=${r.chartBlocks} types=${r.types.join("/") || "-"} expected=${r.expectedType} matches=${r.requestedChart} table=${r.tableToo} out=${r.outputTokens} prose=${r.outsideChars}\n`,
    );
  }
  process.stdout.write(`${file}\n`);
  if (replay && summary.passed !== summary.prompts) process.exitCode = 1;
}

await main();
