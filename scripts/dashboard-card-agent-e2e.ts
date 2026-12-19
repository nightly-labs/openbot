import { appendFile, mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Effect } from "effect";
import { dashboardToolSchema, runDashboardTool } from "../src/backend/agent/dashboard-tools";
import { openBotToolFailure, openBotToolResult } from "../src/backend/agent/routine-tools";
import { discoverTools, resolveDeferredTool, visibleDynamicTools } from "../src/backend/agent/tool-catalog";
import { DashboardRefresher, dashboardCommandEnvironment } from "../src/backend/dashboard-refresher";
import { DASHBOARD_FILE, DashboardStore } from "../src/backend/dashboard-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import {
  type AppServerNotification,
  type DynamicToolCallParams,
  getRecord,
  getString,
  isRecord,
} from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { DashboardService } from "../src/main/dashboard-service";
import { argument, writeReport } from "./channel-e2e-support";
import { measuredPiCli, takeInceptionKey, usageTokens } from "./pi-measured-cli";
import { stopClients } from "./provider-fakes/host";

const TURN_DEADLINE_MS = 10 * 60_000;
const MODEL_CALL = /\b(claude|codex|gemini|ollama|openai|anthropic|inceptionlabs|openbot)\b|\bpi\s/iu;

const MODEL = argument("model") ?? "mercury-3";
const BUDGET = Number(argument("budget") ?? 120_000);
const KEY = takeInceptionKey();

const ORDERS = ["id,total", "1001,40", "1002,18", "1003,77", "1004,12", "1005,63"];
const REVIEWS = [
  "Fast delivery and the box was intact.",
  "Support answered in minutes. Great.",
  "The app crashed twice during checkout.",
];

interface Turn {
  step: string;
  prompt: string;
  needsRoutine: boolean;
}

const TURNS: Turn[] = [
  {
    step: "live-count-card",
    prompt: "Add a Dashboard card that shows how many orders are in orders.csv. Keep it up to date.",
    needsRoutine: false,
  },
  {
    step: "model-summary-card",
    prompt:
      "Add a Dashboard card with a one-sentence summary of the customer mood in reviews.txt. Update it every day.",
    needsRoutine: true,
  },
];

const root = await realpath(await mkdtemp(join(tmpdir(), "openbot-dashboard-card-agent-")));
const workspace = join(root, "workspace");
await mkdir(workspace, { recursive: true });
await writeFile(join(workspace, "orders.csv"), `${ORDERS.join("\n")}\n`);
await writeFile(join(workspace, "reviews.txt"), `${REVIEWS.join("\n")}\n`);
const { piCli: cli, cli: smokeCli, readNewRecords } = await measuredPiCli(root);

const store = new DashboardStore(join(root, DASHBOARD_FILE));
await runCauseEffect(store.initialize());
const refresher = new DashboardRefresher({
  store,
  context: () => Effect.succeed({ cwd: workspace, env: dashboardCommandEnvironment(process.env.PATH ?? null) }),
});
const service = new DashboardService({ store, refresher });
const AGENT_ID = "agent-dashboard-e2e";
let nextCard = 0;

const client = requireProviderDriver("inception").createClient(smokeCli, 120_000, {
  apiKey: (provider) => (provider === "inception" ? KEY : null),
  customProviders: () => [],
  mcpServers: () => [],
  providerStateDirectory: join(root, "state"),
});

interface ToolCall {
  tool: string;
  arguments: unknown;
  result: string;
  success: boolean;
}
let calls: ToolCall[] = [];
let turnsStarted = 0;
const failures: string[] = [];
let completed: (() => void) | null = null;

async function answer(params: DynamicToolCallParams) {
  if (params.tool === "tool_search") return openBotToolResult(discoverTools(params, "pi"));
  const resolved = params.tool === "tool_call" ? resolveDeferredTool(params, "pi") : params;
  if (!resolved) return openBotToolFailure("Unknown tool.");
  if (resolved.tool === "dashboard") {
    const parsed = dashboardToolSchema.safeParse(resolved.arguments ?? {});
    if (!parsed.success) return openBotToolFailure(parsed.error.message);
    return runCauseEffect(runDashboardTool(service.forAgents(), AGENT_ID, parsed.data, () => `card-${++nextCard}`));
  }
  if (resolved.tool === "create_routine") return openBotToolResult({ routineId: "routine-1", active: true });
  return openBotToolFailure(`This test answers only dashboard and create_routine, not ${resolved.tool}.`);
}

client.on("notification", (notification: AppServerNotification) => {
  if (notification.method === "error") failures.push(JSON.stringify(notification.params));
  if (notification.method === "turn/started") turnsStarted += 1;
  if (notification.method !== "turn/completed") return;
  const status = getString(getRecord(notification.params, "turn"), "status");
  if (status !== "completed") failures.push(`turn ended as ${status ?? "unknown"}`);
  completed?.();
});
client.on("request", (request) => {
  if (request.method !== "item/tool/call") return client.respond(request.id, { decision: "accept" });
  const call = isRecord(request.params) ? request.params : {};
  const params: DynamicToolCallParams = {
    threadId: getString(call, "threadId") ?? "",
    turnId: getString(call, "turnId") ?? "",
    callId: getString(call, "callId") ?? "",
    namespace: getString(call, "namespace"),
    tool: getString(call, "tool") ?? "",
    arguments: call.arguments,
  };
  const resolved = params.tool === "tool_call" ? resolveDeferredTool(params, "pi") : params;
  void answer(params)
    .catch((error: unknown) => openBotToolFailure(error instanceof Error ? error.message : String(error)))
    .then((response) => {
      calls.push({
        tool: resolved?.tool ?? params.tool,
        arguments: resolved?.arguments ?? params.arguments,
        result: response.contentItems.map((item) => ("text" in item ? item.text : "")).join(""),
        success: response.success,
      });
      client.respond(request.id, response);
    });
});
client.start();

interface Usage {
  requests: number;
  tokens: number;
}
async function readUsage(): Promise<Usage> {
  const usage = { requests: 0, tokens: 0 };
  for (const record of await readNewRecords()) {
    if (record.kind === "request") usage.requests += 1;
    if (record.kind === "usage") {
      const { prompt, output } = usageTokens(record.usage);
      usage.tokens += prompt + output;
    }
  }
  return usage;
}

function hostCard(cardId: string) {
  return store.getSnapshot().cards.find((card) => card.id === cardId);
}

type RefreshCheck = Awaited<ReturnType<typeof refreshWithoutModel>>;
type HostCard = NonNullable<ReturnType<typeof hostCard>>;

interface TurnEntry {
  step: string;
  creation: Usage;
  calls: ToolCall[];
  refusedWithoutRefresh: number;
  routines: number;
  card?: Pick<HostCard, "title" | "body" | "refresh">;
  commandChars?: number;
  cardFile?: string | null;
  refresh?: RefreshCheck & { shown?: HostCard["body"] };
  problems?: string[];
}

async function refreshWithoutModel(cardId: string) {
  await readUsage();
  const turnsBefore = turnsStarted;
  const started = performance.now();
  const result = await Effect.runPromise(service.refresh(cardId));
  const button = performance.now() - started;
  const scheduledStart = performance.now();
  const scheduled = await Effect.runPromise(refresher.runNow(cardId));
  const timer = performance.now() - scheduledStart;
  const after = await readUsage();
  return {
    ok: result.ok,
    scheduled,
    buttonMs: Math.round(button),
    scheduledMs: Math.round(timer),
    modelRequests: after.requests,
    tokens: after.tokens,
    newTurns: turnsStarted - turnsBefore,
  };
}

const report: {
  cli: { executable: string; version: string };
  model: string;
  tokensUsed: number;
  turns: TurnEntry[];
  problems: string[];
} = { cli: { executable: cli.executable, version: cli.version }, model: MODEL, tokensUsed: 0, turns: [], problems: [] };

try {
  const threadId = await runCauseEffect(
    client.request(
      "thread/start",
      {
        cwd: workspace,
        model: MODEL,
        developerInstructions: "You are Ada, a careful assistant in an end-to-end test. Use your OpenBot tools.",
        dynamicTools: visibleDynamicTools("pi"),
      },
      (value) => getString(getRecord(value, "thread"), "id"),
    ),
  );
  if (!threadId) throw new Error("thread/start returned no thread id.");
  for (const turn of TURNS) {
    if (report.tokensUsed >= BUDGET) {
      report.problems.push(`Budget of ${BUDGET} tokens reached before ${turn.step}.`);
      break;
    }
    calls = [];
    const cardsBefore = new Set(store.getSnapshot().cards.map((card) => card.id));
    const done = new Promise<void>((finish) => {
      completed = finish;
    });
    await runCauseEffect(
      client.request(
        "turn/start",
        { threadId, model: MODEL, input: [{ type: "text", text: turn.prompt, text_elements: [] }] },
        (value) => value,
      ),
    );
    let deadline: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      done,
      new Promise<never>((_, fail) => {
        deadline = setTimeout(() => fail(new Error(`${turn.step} did not complete in 10 minutes.`)), TURN_DEADLINE_MS);
      }),
    ]).finally(() => clearTimeout(deadline));
    const creation = await readUsage();
    report.tokensUsed += creation.tokens;
    const problems = [...failures.splice(0)];
    const added = store.getSnapshot().cards.filter((card) => !cardsBefore.has(card.id));
    const card = added.at(-1);
    const refusedWithoutRefresh = calls.filter(
      (call) => call.tool === "dashboard" && !call.success && call.result.includes("add needs refresh"),
    ).length;
    const routines = calls.filter((call) => call.tool === "create_routine" && call.success);
    const entry: TurnEntry = {
      step: turn.step,
      creation,
      calls,
      refusedWithoutRefresh,
      routines: routines.length,
    };
    if (!card) problems.push("The agent added no card.");
    else {
      const command = card.refresh?.command;
      entry.card = { title: card.title, body: card.body, ...(card.refresh ? { refresh: card.refresh } : {}) };
      if (!command) problems.push("The card has no refresh command.");
      else {
        entry.commandChars = command.length;
        if (MODEL_CALL.test(command)) problems.push(`The refresh command calls a model or agent: ${command}`);
        if (card.refresh?.failure) problems.push(`The first refresh failed: ${card.refresh.failure}`);
        if (turn.step === "live-count-card") {
          await appendFile(join(workspace, "orders.csv"), "1006,9\n1007,51\n");
          const refresh = await refreshWithoutModel(card.id);
          const shown = hostCard(card.id)?.body;
          entry.refresh = { ...refresh, ...(shown ? { shown } : {}) };
          const value = shown?.kind === "stat" ? shown.value : JSON.stringify(shown);
          if (!value.includes("7")) problems.push(`After two new orders the card shows ${value}, not 7.`);
          if (refresh.modelRequests || refresh.tokens || refresh.newTurns)
            problems.push("A refresh started a model request or a turn.");
        } else {
          if (!routines.length) problems.push("The agent made no routine for the model update.");
          const routineText = JSON.stringify(routines.map((routine) => routine.arguments));
          const fileName = command.match(/[\w./-]+\.(?:txt|json|md)\b/u)?.[0];
          entry.cardFile = fileName ?? null;
          if (!fileName || !routineText.includes(fileName.replace(/^\.\//u, "")))
            problems.push("The routine does not write the file that the card command prints.");
          const refresh = await refreshWithoutModel(card.id);
          entry.refresh = refresh;
          if (refresh.modelRequests || refresh.tokens || refresh.newTurns)
            problems.push("A refresh started a model request or a turn.");
        }
      }
    }
    entry.problems = problems;
    report.turns.push(entry);
    report.problems.push(...problems.map((problem) => `${turn.step}: ${problem}`));
    process.stdout.write(
      `${turn.step.padEnd(20)} requests=${creation.requests} tokens=${creation.tokens} ` +
        `command=${JSON.stringify(card?.refresh?.command ?? null)}${problems.length ? ` problems=${problems.length}` : ""}\n`,
    );
  }
} catch (error) {
  report.problems.push(error instanceof Error ? error.message : String(error));
} finally {
  await stopClients([client]);
  await Effect.runPromise(refresher.dispose());
  await rm(root, { recursive: true, force: true });
}

const reportPath = writeReport("dashboard-card-agent-e2e", report);
process.stdout.write(`\n${report.problems.length ? report.problems.join("\n") : "Passed."}\nReport: ${reportPath}\n`);
process.exit(report.problems.length ? 1 : 0);
