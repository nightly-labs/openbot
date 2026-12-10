import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import type { AgentClient } from "../src/backend/agent-client";
import { ClaudeAgentClient } from "../src/backend/claude-client";
import { resolveClaudeCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { decodeRecordResponse, decodeThreadResponse, decodeTurnResponse } from "../src/backend/protocol";

type ToolInput =
  | { to: string; message: string }
  | { description: string; prompt: string; subagent_type: string; name: string };
type Step = { name: string; tool: string; input: ToolInput; refusal: string | null };
type ReplyBlock = { type: "tool_use"; id: string; name: string; input: ToolInput } | { type: "text"; text: string };

const MARK = "E2E-TEAMMATE-SEND";
const SELF = { id: "agent-11111111-1111-4111-8111-111111111111", name: "Worker" };
const LEAD = { id: "agent-22222222-2222-4222-8222-222222222222", name: "Lead" };
const REVIEWER = { id: "agent-33333333-3333-4333-8333-333333333333", name: "Reviewer" };
const TWINS = [
  { id: "agent-44444444-4444-4444-8444-444444444444", name: "Twin" },
  { id: "agent-55555555-5555-4555-8555-555555555555", name: "Twin" },
];
const REFUSAL_START = sourceText("error.backend.claudeSendMessageTeammate", { name: "", id: "" }).split(".")[0] ?? "";
const leadRefusal = sourceText("error.backend.claudeSendMessageTeammate", { name: LEAD.name, id: LEAD.id });
const send = (to: string) => ({ to, message: "Status: done" });
const subagent = (subagentType: string, name: string) => ({
  description: "Check",
  prompt: "Answer done.",
  subagent_type: subagentType,
  name,
});

const steps: Step[] = [
  { name: "teammate name", tool: "SendMessage", input: send("lead"), refusal: leadRefusal },
  { name: "teammate id", tool: "SendMessage", input: send(LEAD.id), refusal: leadRefusal },
  {
    name: "name of two teammates",
    tool: "SendMessage",
    input: send("Twin"),
    refusal: sourceText("error.backend.claudeSendMessageTeammates", {
      name: "Twin",
      ids: TWINS.map((twin) => `"${twin.id}"`).join(", "),
    }),
  },
  { name: "unknown name", tool: "SendMessage", input: send("Helper"), refusal: null },
  { name: "own name", tool: "SendMessage", input: send(SELF.name), refusal: null },
  {
    name: "refused subagent named like a teammate",
    tool: "Agent",
    input: subagent("claude", LEAD.name),
    refusal: null,
  },
  { name: "teammate name after a refused subagent", tool: "SendMessage", input: send(LEAD.name), refusal: leadRefusal },
  {
    name: "subagent named like a teammate",
    tool: "Agent",
    input: subagent("general-purpose", REVIEWER.name),
    refusal: null,
  },
  { name: "subagent with a teammate name", tool: "SendMessage", input: send(REVIEWER.name), refusal: null },
];

const outputRoot = resolve(".openbot-build/claude-teammate-send-e2e");
await mkdir(outputRoot, { recursive: true });
const runRoot = await mkdtemp(join(outputRoot, "run-"));
const workspace = join(runRoot, "workspace");
await mkdir(workspace, { recursive: true });
const results = new Map<number, string>();

const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: fakeAnthropic });
Object.assign(process.env, {
  ANTHROPIC_BASE_URL: `http://127.0.0.1:${server.port}`,
  ANTHROPIC_API_KEY: "sk-ant-e2e-fake",
  CLAUDE_CONFIG_DIR: join(runRoot, "claude-config"),
  CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
});
await mkdir(join(runRoot, "claude-config"), { recursive: true });

const sdkClaude = join(
  dirname(
    createRequire(import.meta.url).resolve(
      `@anthropic-ai/claude-agent-sdk-${process.platform}-${process.arch}/package.json`,
    ),
  ),
  "claude",
);
const cli = await runCauseEffect(resolveClaudeCli({ systemCandidates: [], bundledExecutable: sdkClaude }));
const client = new ClaudeAgentClient(
  cli,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  join(runRoot, "claude-state"),
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  () => [SELF, LEAD, REVIEWER, ...TWINS],
);
client.on("request", (request) => client.respond(request.id, { decision: "accept" }));
client.start();
try {
  await runCauseEffect(
    client.request(
      "initialize",
      { clientInfo: { name: "openbot_teammate_send_e2e", title: "OpenBot Teammate Send E2E", version: "0.1.0" } },
      decodeRecordResponse,
    ),
  );
  const threadParams = {
    model: "claude-sonnet-5",
    cwd: workspace,
    approvalPolicy: "never",
    sandbox: "danger-full-access",
    persistSession: false,
    openbotAgentId: SELF.id,
  };
  const started = await runCauseEffect(client.request("thread/start", threadParams, decodeThreadResponse));
  const completion = waitForTurn(client);
  await runCauseEffect(
    client.request(
      "turn/start",
      { ...threadParams, threadId: started.thread.id, input: [{ type: "text", text: `${MARK} Send the result.` }] },
      decodeTurnResponse,
    ),
  );
  await completion;
} finally {
  await runCauseEffect(client.stop());
  await server.stop(true);
}

const checks = steps.map((step, index) => {
  const output = results.get(index) ?? null;
  const refused = output?.includes(REFUSAL_START) === true;
  const expected = step.refusal === null ? !refused : output?.includes(step.refusal) === true;
  return { step: step.name, tool: step.tool, expectedRefusal: step.refusal, output, pass: output !== null && expected };
});
const report = { cliVersion: cli.version, checks, pass: checks.every((check) => check.pass) };
await writeFile(join(outputRoot, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
await rm(runRoot, { recursive: true, force: true });
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!report.pass) process.exit(1);

async function fakeAnthropic(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 });
  if (!url.pathname.endsWith("/v1/messages")) return Response.json({}, { status: 404 });
  const body = await request.json();
  const messages = isDynamicRecord(body) && Array.isArray(body.messages) ? body.messages : [];
  if (!JSON.stringify(messages[0] ?? "").includes(MARK) || body.stream !== true)
    return body.stream === true
      ? streamMessage({ type: "text", text: "done" }, "end_turn")
      : Response.json({
          id: "msg_e2e_check",
          type: "message",
          role: "assistant",
          model: "claude-sonnet-5",
          content: [{ type: "text", text: "done" }],
          stop_reason: "end_turn",
          stop_sequence: null,
          usage: { input_tokens: 1, output_tokens: 1 },
        });
  const toolResults = messages.flatMap((message) =>
    isDynamicRecord(message) && Array.isArray(message.content)
      ? message.content.filter((block) => isDynamicRecord(block) && block.type === "tool_result")
      : [],
  );
  for (const result of toolResults) {
    if (!isDynamicRecord(result) || !isString(result.tool_use_id)) continue;
    results.set(
      Number(result.tool_use_id.replace("toolu_e2e_", "")),
      isString(result.content) ? result.content : JSON.stringify(result.content ?? ""),
    );
  }
  const step = steps[toolResults.length];
  const block: ReplyBlock = step
    ? { type: "tool_use", id: `toolu_e2e_${toolResults.length}`, name: step.tool, input: step.input }
    : { type: "text", text: "done" };
  return streamMessage(block, step ? "tool_use" : "end_turn");
}

function streamMessage(block: ReplyBlock, stopReason: string): Response {
  const start = block.type === "tool_use" ? { ...block, input: {} } : { type: "text", text: "" };
  const delta =
    block.type === "tool_use"
      ? { type: "input_json_delta", partial_json: JSON.stringify(block.input) }
      : { type: "text_delta", text: block.text };
  const events = [
    {
      type: "message_start",
      message: {
        id: `msg_e2e_${Date.now()}`,
        type: "message",
        role: "assistant",
        model: "claude-sonnet-5",
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      },
    },
    { type: "content_block_start", index: 0, content_block: start },
    { type: "content_block_delta", index: 0, delta },
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: stopReason, stop_sequence: null }, usage: { output_tokens: 1 } },
    { type: "message_stop" },
  ];
  const text = events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join("");
  return new Response(text, { headers: { "content-type": "text/event-stream" } });
}

function waitForTurn(agent: AgentClient): Promise<void> {
  return new Promise((done, fail) => {
    const timeout = setTimeout(() => fail(new Error("The Claude turn did not finish in 180 seconds.")), 180_000);
    agent.on("notification", (notification) => {
      if (notification.method !== "turn/completed") return;
      clearTimeout(timeout);
      done();
    });
  });
}
