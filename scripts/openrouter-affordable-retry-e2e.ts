import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { createPiKeyExtension } from "../src/backend/pi-key-providers";

function piPath(): string {
  const path = process.env.OPENBOT_PI_PATH;
  if (!path) throw new Error("Set OPENBOT_PI_PATH to a Pi CLI, for example the one that OpenBot downloads.");
  return path;
}

const PI = piPath();
const OUT = resolve(import.meta.dirname, "../.openbot-build/openrouter-affordable-retry-e2e.json");
const CLAUDE = "anthropic/claude-opus-5";
const BUDGET_CLAUDE = "anthropic/claude-opus-4.5";
const COMPLETIONS = "openai/gpt-5.5";
const KEY = "sk-or-v1-stand-in$key";
const ANSWER = "Hello from the stand-in.";
const ANSWER_ROOM = 1024;

type RefusalKind = "affordable" | "weight" | "in-flight";

let affordable = 0;
let refusalKind: RefusalKind = "affordable";
const requests: { path: string; maxTokens: number; thinkingBudget: number | null; authorization: string | null }[] = [];

const WEIGHT_MESSAGE =
  "This request's maximum cost exceeds your available credits. Add credits, or lower max_tokens or prompt size.";
const IN_FLIGHT_MESSAGE =
  "This request would exceed your available credits given your current in-flight requests. Retry after in-flight requests settle, or add credits.";

const refusalBody = (requested: number, path: string) => {
  if (refusalKind === "affordable")
    return {
      error: {
        message: `This request requires more credits, or fewer max_tokens. You requested up to ${requested} tokens, but can only afford ${affordable}. To increase, visit https://openrouter.ai/settings/keys and create a key with a higher total limit`,
        code: 402,
      },
    };
  const message = refusalKind === "weight" ? WEIGHT_MESSAGE : IN_FLIGHT_MESSAGE;
  if (path.endsWith("/messages"))
    return { type: "error", error: { type: "billing_error", message, error_type: "payment_required" } };
  return {
    error: {
      message,
      code: 402,
      metadata:
        refusalKind === "weight"
          ? { reason: "weight_exceeds_budget", limit_source: "openrouter_credits" }
          : {
              reason: "in_flight_budget_exhausted",
              limit_source: "openrouter_in_flight_budget",
              headers: { "Retry-After": "120" },
            },
    },
  };
};

const refusal = (requested: number, path: string) => Response.json(refusalBody(requested, path), { status: 402 });

const sse = (events: [string | null, unknown][]) =>
  new Response(
    events.map(([name, data]) => `${name ? `event: ${name}\n` : ""}data: ${JSON.stringify(data)}\n\n`).join("") +
      "data: [DONE]\n\n",
    { headers: { "content-type": "text/event-stream" } },
  );

const messagesAnswer = (model: string) =>
  sse([
    [
      "message_start",
      {
        type: "message_start",
        message: {
          id: "stand-in",
          type: "message",
          role: "assistant",
          model,
          content: [],
          stop_reason: null,
          usage: { input_tokens: 10, output_tokens: 0 },
        },
      },
    ],
    ["content_block_start", { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } }],
    ["content_block_delta", { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: ANSWER } }],
    ["content_block_stop", { type: "content_block_stop", index: 0 }],
    ["message_delta", { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 5 } }],
    ["message_stop", { type: "message_stop" }],
  ]);

const completionsAnswer = (model: string) => {
  const chunk = (delta: Record<string, string>, finish: string | null) => ({
    id: "stand-in",
    object: "chat.completion.chunk",
    created: 0,
    model,
    choices: [{ index: 0, delta, finish_reason: finish }],
    ...(finish ? { usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } } : {}),
  });
  return sse([
    [null, chunk({ role: "assistant", content: ANSWER }, null)],
    [null, chunk({}, "stop")],
  ]);
};

const server = Bun.serve({
  port: 0,
  async fetch(request) {
    const path = new URL(request.url).pathname;
    const parsed = await request.json().catch(() => null);
    const body = isDynamicRecord(parsed) ? parsed : {};
    const maxTokens = Number(body.max_tokens ?? body.max_completion_tokens);
    const thinking = isDynamicRecord(body.thinking) ? Number(body.thinking.budget_tokens) : Number.NaN;
    const thinkingBudget = Number.isFinite(thinking) ? thinking : null;
    requests.push({ path, maxTokens, thinkingBudget, authorization: request.headers.get("authorization") });
    if (maxTokens > affordable) return refusal(maxTokens, path);
    if (thinkingBudget !== null && maxTokens - thinkingBudget < ANSWER_ROOM)
      return Response.json(
        { error: { message: `max_tokens leaves less than ${ANSWER_ROOM} tokens after thinking.budget_tokens` } },
        { status: 400 },
      );
    const model = String(body.model);
    return path.endsWith("/messages") ? messagesAnswer(model) : completionsAnswer(model);
  },
});

const root = await mkdtemp(join(tmpdir(), "openbot-openrouter-afford-"));
const agentDir = join(root, "agent");
await mkdir(agentDir, { recursive: true });
await writeFile(
  join(agentDir, "models.json"),
  JSON.stringify({ providers: { openrouter: { baseUrl: `http://127.0.0.1:${server.port}/api/v1` } } }),
);
const extension = await Effect.runPromise(createPiKeyExtension("openrouter", KEY, join(root, "extension")));

async function runPi(model: string, thinking: string): Promise<{ exitCode: number | null; output: string }> {
  const env: Record<string, string | undefined> = { ...process.env, PI_CODING_AGENT_DIR: agentDir };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.OPENROUTER_API_KEY;
  const child = spawn(
    PI,
    [
      "--no-session",
      "-e",
      extension.path,
      "--provider",
      "openrouter",
      "--model",
      model,
      "--thinking",
      thinking,
      "-p",
      "Say hi",
    ],
    { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] },
  );
  let output = "";
  child.stdout.on("data", (data) => (output += data));
  child.stderr.on("data", (data) => (output += data));
  const exitCode = await new Promise<number | null>((done) => child.on("close", done));
  return { exitCode, output: output.trim() };
}

const failures: string[] = [];
const cases: unknown[] = [];

async function expectCase(
  name: string,
  model: string,
  canAfford: number,
  sent: number[],
  answered: boolean,
  thinking = "off",
  kind: RefusalKind = "affordable",
) {
  affordable = canAfford;
  refusalKind = kind;
  requests.length = 0;
  const run = await runPi(model, thinking);
  const seen = requests.map((entry) => entry.maxTokens);
  cases.push({ name, model, kind, affordable: canAfford, ...run, requests: [...requests] });
  if (seen.join() !== sent.join()) failures.push(`${name}: sent max_tokens ${seen.join()}, not ${sent.join()}.`);
  if (requests.some((entry) => entry.authorization !== `Bearer ${KEY}`))
    failures.push(`${name}: a request did not carry the saved key.`);
  if (answered !== run.output.includes(ANSWER))
    failures.push(`${name}: expected ${answered ? "the answer" : "no answer"}, Pi showed: ${run.output}`);
  if (!answered && !/^402\b/u.test(run.output)) failures.push(`${name}: Pi did not show the 402: ${run.output}`);
}

try {
  await expectCase("Claude, enough for a smaller answer", CLAUDE, 39_062, [128_000, 39_062], true);
  await expectCase("chat completions, enough for a smaller answer", COMPLETIONS, 21_874, [128_000, 21_874], true);
  await expectCase("not enough for a useful answer", CLAUDE, 700, [128_000], false);
  await expectCase("enough for the full answer", CLAUDE, 200_000, [128_000], true);
  await expectCase(
    "Claude thinking budget, enough for a smaller answer",
    BUDGET_CLAUDE,
    12_000,
    [64_000, 12_000],
    true,
    "high",
  );
  await expectCase(
    "Claude thinking budget just below the affordable amount",
    BUDGET_CLAUDE,
    17_000,
    [64_000, 17_000],
    true,
    "high",
  );
  await expectCase(
    "maximum cost above the balance, 32K fits",
    COMPLETIONS,
    40_000,
    [128_000, 32_000],
    true,
    "off",
    "weight",
  );
  await expectCase(
    "maximum cost above the balance, only 8K fits",
    COMPLETIONS,
    10_000,
    [128_000, 32_000, 8_000],
    true,
    "off",
    "weight",
  );
  await expectCase(
    "maximum cost above the balance, nothing fits",
    COMPLETIONS,
    5_000,
    [128_000, 32_000, 8_000],
    false,
    "off",
    "weight",
  );
  await expectCase(
    "Claude in-flight budget, billing_error shape",
    CLAUDE,
    10_000,
    [128_000, 32_000, 8_000],
    true,
    "off",
    "in-flight",
  );
  await expectCase(
    "Claude thinking budget, maximum cost above the balance",
    BUDGET_CLAUDE,
    40_000,
    [64_000, 32_000],
    true,
    "high",
    "weight",
  );
} finally {
  server.stop(true);
  await Effect.runPromise(extension.close());
  await rm(root, { recursive: true, force: true });
}

const report = { pi: PI, cases, failures, passed: failures.length === 0 };
await mkdir(resolve(OUT, ".."), { recursive: true });
await writeFile(OUT, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify({ failures, passed: report.passed }, null, 2)}\n`);
if (!report.passed) process.exit(1);
