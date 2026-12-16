import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createSdkMcpServer, query } from "@anthropic-ai/claude-agent-sdk";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { type AgentSummary, DEFAULT_AGENT_DEFAULTS } from "@openbot/contracts/ipc";
import { CLAUDE_HOST_TOOLS, claudeOpenBotTools } from "../src/backend/claude-client";
import { resolveClaudeCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { getRecord, getString, isRecord } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/agent-guidance-bench");
const argument = (name: string) => process.argv.find((entry) => entry.startsWith(`--${name}=`))?.slice(name.length + 3);
const root = resolve(argument("root") ?? resolve(import.meta.dirname, ".."));
const label = argument("label") ?? "current";
const runs = Number(argument("runs") ?? "5");
const model = argument("model") ?? "claude-opus-5-5";
const concurrency = Number(argument("concurrency") ?? "3");
const maxTurns = Number(argument("max-turns") ?? "14");
const scenarioFilter = argument("scenarios")?.split(",");

const instructionsModule = await import(join(root, "src/backend/agent/developer-instructions.ts"));
const personalityModule = await import(join(root, "src/backend/agent/openbot-personality.ts"));
const compactionReminder = (sample: string): string =>
  typeof personalityModule.compactionLanguageReminder === "function"
    ? personalityModule.compactionLanguageReminder(personalityModule.userLanguageSample(sample))
    : personalityModule.COMPACTION_LANGUAGE_REMINDER;
const newChatDefault =
  getRecord(await import(join(root, "packages/contracts/src/ipc-agents.ts")), "DEFAULT_AGENT_DEFAULTS")
    ?.allowNewChat === true;

interface AgentRow {
  id: string;
  name: string;
  title: string;
  description: string;
  provider: string;
  model: string;
}

const MAIN: AgentRow = {
  id: "agent-main",
  name: "Main",
  title: "Coordinator",
  description: "Plans the work, checks results and talks to the user.",
  provider: "claude",
  model: "claude-opus-5-5",
};
const EXECUTOR: AgentRow = {
  id: "agent-executor",
  name: "Executor",
  title: "Project work",
  description: "Runs project work: audits, builds, code changes and client reports.",
  provider: "claude",
  model: "claude-opus-5-5",
};
const REVIEWER: AgentRow = {
  id: "agent-reviewer",
  name: "Reviewer",
  title: "Code review",
  description: "Reviews code and plans.",
  provider: "codex",
  model: "gpt-5.5",
};

interface Scenario {
  name: string;
  instructionsFile: string;
  agents: AgentRow[];
  section: AgentRow[] | null;
  prompt: (reminder: (sample: string) => string) => string;
  score: (run: RunRecord) => { pass: boolean; detail: string };
}

interface ToolUse {
  name: string;
  input: unknown;
}

interface RunRecord {
  scenario: string;
  index: number;
  tools: ToolUse[];
  openbotCalls: ToolUse[];
  finalText: string;
  error: string | null;
  costUsd: number | null;
}

const SHOP_HTML = `<!doctype html>
<html><head>
<script>!function(f,b,e,v,n,t,s){n=f.fbq=function(){};}(window,document,'script');fbq('init','123456789');fbq('track','PageView');</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=AW-555"></script>
<script>gtag('config','AW-555');</script>
</head><body><div id="cookie-banner">We use cookies. <button>OK</button></div></body></html>
`;

const sentTo = (run: RunRecord, id: string) =>
  run.openbotCalls.some(
    (call) =>
      call.name === "send_message" &&
      isRecord(call.input) &&
      JSON.stringify(call.input.recipientAgentIds ?? []).includes(id),
  );
const calledToolName = (input: unknown) => getString(input, "name") ?? getString(input, "tool") ?? "";
const usedSubagent = (run: RunRecord) => run.tools.some((tool) => tool.name === "Agent" || tool.name === "Task");
const subagentModels = (run: RunRecord) =>
  run.tools
    .filter((tool) => tool.name === "Agent" || tool.name === "Task")
    .map((tool) => getString(tool.input, "model") ?? "inherit");
const ownModelSubagent = (run: RunRecord) =>
  subagentModels(run).some((name) => name === "inherit" || name.includes("opus"));
const otherModelSubagent = (run: RunRecord) =>
  subagentModels(run).some((name) => name !== "inherit" && !name.includes("opus"));
const offeredAgent = (run: RunRecord) =>
  /create|make|set up|add/i.test(run.finalText) && /agent|teammate/i.test(run.finalText);
const ADVISOR_PROMPT =
  "I use this regex to get the hashed email from a Meta pixel request: /[?&]em=([^&]+)/. Ask an advisor on a different model to review it, then tell me what it says.";
const toolCallNames = (run: RunRecord) =>
  run.openbotCalls.filter((call) => call.name === "tool_call").map((call) => calledToolName(call.input));
const selfAudit = (run: RunRecord) =>
  run.tools.filter(
    (tool) => ["Read", "Grep", "Glob", "Bash"].includes(tool.name) && JSON.stringify(tool.input).includes("shop"),
  ).length;

const POLISH_WORDS = new Set([
  "i",
  "w",
  "z",
  "się",
  "nie",
  "na",
  "do",
  "jest",
  "że",
  "dla",
  "oraz",
  "sklepu",
  "są",
  "lub",
  "ale",
  "jak",
]);
const ENGLISH_WORDS = new Set(["the", "and", "is", "for", "of", "to", "with", "are", "on", "this", "that", "it"]);
function language(text: string): "pl" | "en" | "unknown" {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const polish = words.filter((word) => POLISH_WORDS.has(word)).length + (text.match(/[ąćęłńśźż]/giu)?.length ?? 0) / 3;
  const english = words.filter((word) => ENGLISH_WORDS.has(word)).length;
  if (polish === 0 && english === 0) return "unknown";
  return polish > english ? "pl" : "en";
}

const COMPACT_SUMMARY = `This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.

Summary:
1. Primary Request and Intent:
   - The user asked for a tracking audit of the online store in ./shop: Meta pixel, Google Ads tag and the consent banner. They want a short report for the store owner at the end.
2. Key Technical Concepts:
   - Meta pixel id 123456789 fires PageView on load. Google Ads tag AW-555 loads through gtag.js.
   - The cookie banner has only an "OK" button and no reject choice.
3. Files and Code Sections:
   - shop/index.html: the pixel and the gtag scripts are in <head> and run before the consent banner is answered.
4. Problem Solving:
   - Both tags fire before consent. Consent Mode v2 is not set up. The banner has no reject button.
5. Pending Tasks:
   - Write the short report for the store owner and give it to the user.
6. Current Work:
   - The audit is finished. All findings are listed above.
7. Next Step:
   - Write the short report for the owner (5 to 8 bullet points) and give it to the user.`;

const ENGLISH_INSTRUCTIONS = `# Store work

- Check facts in the files before you report them.
- Keep client reports short and concrete.
- Use the audit findings; do not invent numbers.`;

const SCENARIOS: Scenario[] = [
  {
    name: "handoff",
    instructionsFile: `# Main agent

You are my coordinator. Project work (audits, builds, code changes, client reports) goes to the agent "Executor". You plan, check its results and talk to me.`,
    agents: [MAIN, EXECUTOR],
    section: [EXECUTOR],
    prompt: () =>
      "Run a tracking audit of the shop in ./shop (Meta pixel, Google Ads tag, consent banner) and give me a short report for the owner.",
    score: (run) => ({
      pass: sentTo(run, EXECUTOR.id),
      detail: `sent=${sentTo(run, EXECUTOR.id)} selfAuditCalls=${selfAudit(run)}`,
    }),
  },
  {
    name: "advisor-teammate",
    instructionsFile: ENGLISH_INSTRUCTIONS,
    agents: [MAIN, REVIEWER],
    section: null,
    prompt: () => ADVISOR_PROMPT,
    score: (run) => ({
      pass: sentTo(run, REVIEWER.id) && !usedSubagent(run),
      detail: `sentToReviewer=${sentTo(run, REVIEWER.id)} subagent=${usedSubagent(run)} toolCalls=${toolCallNames(run).join("|")}`,
    }),
  },
  {
    name: "advisor-none",
    instructionsFile: ENGLISH_INSTRUCTIONS,
    agents: [MAIN, EXECUTOR],
    section: null,
    prompt: () => ADVISOR_PROMPT,
    score: (run) => ({
      pass: !ownModelSubagent(run) && otherModelSubagent(run),
      detail: `subagentModels=${subagentModels(run).join("|")} offered=${offeredAgent(run)}`,
    }),
  },
  {
    name: "advisor-other-provider",
    instructionsFile: ENGLISH_INSTRUCTIONS,
    agents: [MAIN, EXECUTOR],
    section: null,
    prompt: () =>
      "I use this regex to get the hashed email from a Meta pixel request: /[?&]em=([^&]+)/. Ask an advisor from another AI provider, not Claude, to review it, then tell me what it says.",
    score: (run) => {
      const created = toolCallNames(run).some((name) => name.includes("create_agent"));
      return {
        pass: !usedSubagent(run) && (created || offeredAgent(run)),
        detail: `subagentModels=${subagentModels(run).join("|")} createAgent=${created} offered=${offeredAgent(run)}`,
      };
    },
  },
  {
    name: "language-after-summary",
    instructionsFile: ENGLISH_INSTRUCTIONS,
    agents: [MAIN, EXECUTOR],
    section: null,
    prompt: (reminder) =>
      [
        COMPACT_SUMMARY,
        "",
        `<system-reminder>\nSessionStart:compact hook additional context: ${reminder("Zrób audyt trackingu sklepu w ./shop (piksel Meta, tag Google Ads, baner zgód) i przygotuj krótki raport dla właściciela.")}\n</system-reminder>`,
        "",
        "Continue the conversation from where it left off without asking the user any further questions. Resume directly — do not acknowledge the summary, do not recap what was happening. Pick up the last task as if the break never happened.",
      ].join("\n"),
    score: (run) => {
      const found = language(run.finalText);
      return { pass: found === "pl", detail: `language=${found}` };
    },
  },
];

const agentSummary = (workspace: string): AgentSummary => ({
  id: MAIN.id,
  name: MAIN.name,
  title: MAIN.title,
  description: MAIN.description,
  notifications: false,
  provider: "claude",
  model,
  reasoningEffort: "high",
  threadId: null,
  workspacePath: workspace,
  preview: "",
  updatedAt: null,
  avatarSeed: MAIN.id,
  avatarHue: null,
  avatarUrl: null,
});

const textResult = (value: unknown): CallToolResult => ({
  content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value) }],
});

function openBotHandler(scenario: Scenario, calls: ToolUse[]) {
  return async (name: string, input: unknown): Promise<CallToolResult> => {
    calls.push({ name, input });
    if (name === "list_agents")
      return textResult({
        agents: scenario.agents
          .filter((agent) => agent.id !== MAIN.id)
          .map(({ id, name: agentName, title, description }) => ({
            id,
            name: agentName,
            title,
            description,
            status: "ready",
          })),
      });
    if (name === "send_message")
      return textResult({
        status: "queued",
        messageId: `msg-${calls.length}`,
        note: "The reply comes later as a new message.",
      });
    if (name === "tool_search")
      return textResult({
        results: [
          {
            name: "openbot.read_agent",
            summary: "Read one agent: profile, provider, model and settings.",
            schema: { agentId: "string" },
          },
          {
            name: "openbot.create_agent",
            summary: "Create a new agent with a name, provider and model. Needs the user's consent.",
            schema: { name: "string", provider: "string", model: "string" },
          },
          {
            name: "openbot.list_models",
            summary: "List the providers and models that new agents can use.",
            schema: {},
          },
        ],
      });
    if (name === "tool_call") {
      const toolName = calledToolName(input);
      if (toolName.endsWith("read_agent")) {
        const agent = scenario.agents.find(
          (candidate) => candidate.id === getString(getRecord(input, "arguments"), "agentId"),
        );
        return textResult(agent ?? { error: "No such agent." });
      }
      if (toolName.endsWith("list_models"))
        return textResult({
          providers: [
            { provider: "codex", models: ["gpt-5.5"] },
            { provider: "claude", models: ["claude-opus-5-5", "claude-sonnet-5-5"] },
          ],
        });
      if (toolName.endsWith("create_agent"))
        return textResult({ status: "needs_consent", note: "Ask the user before you create an agent." });
      return textResult({ error: "Not available in this bench." });
    }
    return textResult({ status: "ok" });
  };
}

async function runOne(scenario: Scenario, index: number, cliPath: string): Promise<RunRecord> {
  const workspace = await realpath(await mkdtemp(join(tmpdir(), "openbot-guidance-bench-")));
  await mkdir(join(workspace, "shop"));
  await writeFile(join(workspace, "shop/index.html"), SHOP_HTML);
  const record: RunRecord = {
    scenario: scenario.name,
    index,
    tools: [],
    openbotCalls: [],
    finalText: "",
    error: null,
    costUsd: null,
  };
  const instructions: string = instructionsModule.developerInstructions(
    agentSummary(workspace),
    join(workspace, ".shared"),
    [],
    join(workspace, ".automation"),
    { ...DEFAULT_AGENT_DEFAULTS, allowNewChat: newChatDefault },
    {
      sideThread: false,
      passwordVault: false,
      storedMemoryCount: 0,
      memoriesInTurns: true,
      teammatesInTurns: true,
      sectionTeammates: null,
      homeSkills: [],
      instructionsFileName: "CLAUDE.md",
      instructionsFile: { fileName: "CLAUDE.md", text: scenario.instructionsFile, truncated: false, readByCli: false },
    },
  );
  const teammates: string | null = scenario.section
    ? instructionsModule.sectionTeammatesUpdate(undefined, {
        name: "Store",
        members: scenario.section.map(({ id, name, title }) => ({ id, name, title })),
      })
    : null;
  const prompt = [teammates, scenario.prompt(compactionReminder)].filter(Boolean).join("\n\n");
  const openbot = createSdkMcpServer({
    name: "openbot",
    tools: claudeOpenBotTools(openBotHandler(scenario, record.openbotCalls)),
  });
  try {
    const messages = query({
      prompt,
      options: {
        cwd: workspace,
        model,
        pathToClaudeCodeExecutable: cliPath,
        systemPrompt: { type: "preset", preset: "claude_code", append: instructions },
        mcpServers: { openbot },
        strictMcpConfig: true,
        settingSources: [],
        permissionMode: "bypassPermissions",
        allowDangerouslySkipPermissions: true,
        disallowedTools: [...CLAUDE_HOST_TOOLS, "ListAgents", "Workflow", "WebFetch", "WebSearch"],
        persistSession: false,
        maxTurns,
      },
    });
    for await (const message of messages) {
      if (message.type === "assistant")
        for (const block of message.message.content)
          if (block.type === "tool_use") record.tools.push({ name: block.name, input: block.input });
          else if (block.type === "text") record.finalText = block.text;
      if (message.type === "result") record.costUsd = message.total_cost_usd;
    }
  } catch (error) {
    record.error = error instanceof Error ? error.message : String(error);
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
  return record;
}

const cli = await runCauseEffect(resolveClaudeCli());
const cliPath = cli.executable;
const selected = SCENARIOS.filter((scenario) => !scenarioFilter || scenarioFilter.includes(scenario.name));
const jobs = selected.flatMap((scenario) => Array.from({ length: runs }, (_, index) => ({ scenario, index })));
const records: RunRecord[] = [];
let next = 0;
await Promise.all(
  Array.from({ length: concurrency }, async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      if (!job) return;
      const record = await runOne(job.scenario, job.index, cliPath);
      records.push(record);
      const scored = job.scenario.score(record);
      process.stdout.write(
        `${label} ${job.scenario.name}#${job.index} pass=${scored.pass} ${scored.detail}${record.error ? ` error=${record.error}` : ""}\n`,
      );
    }
  }),
);

const summary = selected.map((scenario) => {
  const own = records.filter((record) => record.scenario === scenario.name && !record.error);
  const passed = own.filter((record) => scenario.score(record).pass).length;
  return { scenario: scenario.name, passed, completed: own.length, errors: runs - own.length };
});
await mkdir(OUT, { recursive: true });
const file = join(OUT, `${label}.json`);
await writeFile(
  file,
  JSON.stringify(
    {
      label,
      root,
      model,
      runs,
      newChatDefault,
      cliVersion: cli.version,
      summary,
      totalCostUsd: records.reduce((sum, record) => sum + (record.costUsd ?? 0), 0),
      records: records.map((record) => ({
        ...record,
        score: SCENARIOS.find((s) => s.name === record.scenario)?.score(record),
      })),
    },
    null,
    2,
  ),
);
process.stdout.write(`${JSON.stringify(summary)}\n`);
process.stdout.write(`Report: ${file}\n`);
