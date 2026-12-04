import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { isChatChartLanguage, parseChatChart } from "@openbot/contracts/chat-chart";
import { type AgentSummary, DEFAULT_AGENT_DEFAULTS } from "@openbot/contracts/ipc";
import { Schema } from "effect";
import { developerInstructions } from "../src/backend/agent/developer-instructions";
import { toolGuidance } from "../src/backend/agent/tool-guidance";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, ".openbot-build/chat-chart-agent-bench");

const PROMPTS: readonly Readonly<{ id: string; expect: string; text: string }>[] = [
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

const CHART_FENCE = /(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)\n[ \t]*\1/gu;
const MARKDOWN_TABLE = /^\s*\|.*\|\s*\n\s*\|[\s:|-]+\|/mu;

const TextsSchema = Schema.Record(Schema.String, Schema.String);
const decodeTexts = Schema.decodeUnknownSync(Schema.fromJsonString(TextsSchema));
const ClaudeResultSchema = Schema.Struct({
  result: Schema.optional(Schema.String),
  usage: Schema.optional(Schema.Struct({ output_tokens: Schema.optional(Schema.Number) })),
});
type ClaudeResult = typeof ClaudeResultSchema.Type;
const decodeClaudeResult = Schema.decodeUnknownSync(Schema.fromJsonString(ClaudeResultSchema));

const { values } = parseArgs({
  options: {
    model: { type: "string", default: "haiku" },
    variant: { type: "string", default: "main" },
    replace: { type: "string" },
    with: { type: "string" },
    only: { type: "string" },
    concurrency: { type: "string", default: "4" },
  },
});

const agent: AgentSummary = {
  id: "agent-1",
  name: "Tester",
  title: "",
  description: "",
  notifications: false,
  provider: "claude",
  model: "claude-sonnet-5-5",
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
    computerUseInOwnChat: false,
    agentCursorDrawn: true,
    sideThread: false,
    passwordVault: false,
    storedMemoryCount: 0,
    memoriesInTurns: true,
    teammatesInTurns: true,
    sectionTeammates: null,
    homeSkills: [],
  });
  const text = [base, ...toolGuidance("openbot", "html_render")].join("\n\n");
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

function runClaude(system: string, prompt: string): Promise<ClaudeResult> {
  return new Promise((done, fail) => {
    const child = spawn(
      "claude",
      [
        "-p",
        "--model",
        values.model ?? "haiku",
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
      ],
      { cwd: tmpdir(), stdio: ["ignore", "pipe", "pipe"] },
    );
    let out = "";
    let err = "";
    child.stdout.on("data", (chunk: Buffer) => {
      out += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      err += chunk.toString();
    });
    child.on("error", fail);
    child.on("close", (code) => {
      if (code !== 0) return fail(new Error(`claude exited ${code}: ${err.slice(0, 400)}`));
      done(decodeClaudeResult(out));
    });
  });
}

function charts(reply: string) {
  return [...reply.matchAll(CHART_FENCE)]
    .filter((match) => isChatChartLanguage(match[2]))
    .map((match) => {
      const spec = parseChatChart(match[3] ?? "", match[2]);
      return { source: match[3] ?? "", parsed: spec !== null, type: spec?.type ?? null };
    });
}

async function runOne(system: string, prompt: (typeof PROMPTS)[number]) {
  const result = await runClaude(system, prompt.text);
  const reply = result.result ?? "";
  const blocks = charts(reply);
  const outside = reply.replace(CHART_FENCE, "").trim();
  const types = blocks.map((block) => block.type);
  return {
    id: prompt.id,
    expect: prompt.expect,
    chartBlocks: blocks.length,
    parsed: blocks.length > 0 && blocks.every((block) => block.parsed),
    expectedType: types.some((type) => type !== null && prompt.expect.split("|").includes(type)),
    types,
    tableToo: MARKDOWN_TABLE.test(outside),
    outsideChars: outside.length,
    replyChars: reply.length,
    outputTokens: result.usage?.output_tokens ?? 0,
    reply,
  };
}

async function main() {
  const system = systemPrompt();
  const selected = values.only ? PROMPTS.filter((prompt) => values.only?.split(",").includes(prompt.id)) : PROMPTS;
  const limit = Number(values.concurrency);
  const results: Awaited<ReturnType<typeof runOne>>[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (next < selected.length) {
        const prompt = selected[next];
        next += 1;
        if (!prompt) continue;
        results.push(await runOne(system, prompt));
      }
    }),
  );
  results.sort((a, b) => selected.findIndex((p) => p.id === a.id) - selected.findIndex((p) => p.id === b.id));
  const summary = {
    model: values.model,
    variant: values.variant,
    systemBytes: Buffer.byteLength(system),
    prompts: results.length,
    withChart: results.filter((r) => r.chartBlocks > 0).length,
    parsed: results.filter((r) => r.parsed).length,
    expectedType: results.filter((r) => r.expectedType).length,
    tableToo: results.filter((r) => r.tableToo).length,
    outputTokens: results.reduce((sum, r) => sum + r.outputTokens, 0),
    outsideChars: results.reduce((sum, r) => sum + r.outsideChars, 0),
  };
  mkdirSync(OUT, { recursive: true });
  const file = resolve(OUT, `${values.variant}-${values.model}.json`);
  writeFileSync(file, `${JSON.stringify({ summary, results }, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(summary)}\n`);
  for (const r of results) {
    process.stdout.write(
      `${r.parsed ? "OK  " : "FAIL"} ${r.id.padEnd(17)} blocks=${r.chartBlocks} types=${r.types.join("/") || "-"} expected=${r.expectedType} table=${r.tableToo} out=${r.outputTokens} prose=${r.outsideChars}\n`,
    );
  }
  process.stdout.write(`${file}\n`);
}

await main();
