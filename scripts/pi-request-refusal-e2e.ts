import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { PiAgentClient } from "../src/backend/pi-client";
import { type AppServerNotification, getString, isRecord } from "../src/backend/protocol";

const out = resolve(import.meta.dirname, "../.openbot-build/pi-request-refusal-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-pi-refusal-"));

const fakePi = String.raw`
const readline = require("node:readline");
const [sessionFile, errorMessage] = process.argv.slice(2);
const send = (frame) => process.stdout.write(JSON.stringify(frame) + "\n");
readline.createInterface({ input: process.stdin }).on("line", (line) => {
  const message = JSON.parse(line);
  if (message.id === undefined) return;
  const reply = (data) => send({ type: "response", id: message.id, command: message.type, success: true, data });
  if (message.type === "get_state") return reply({ sessionFile });
  if (message.type === "get_session_stats") return reply({ tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } });
  if (["switch_session", "set_model"].includes(message.type)) return reply({});
  if (message.type === "prompt") {
    reply({});
    send({ type: "agent_start" });
    send({ type: "message_end", message: { role: "assistant", content: [], stopReason: "error", errorMessage } });
    send({ type: "agent_settled" });
    return;
  }
  send({ type: "response", id: message.id, command: message.type, success: false, error: "Not implemented: " + message.type });
});
`;

const plainText = sourceText("error.provider.modelServiceRefused");
const cases = [
  {
    name: "upstream grammar refusal",
    errorMessage:
      '400: {"message":"Provider returned error","code":400,"metadata":{"raw":"bad request: guided_decoding.structural_tag grammar is over 65536 bytes","provider_name":"Decart"}}',
    expectPlain: true,
  },
  { name: "bare provider error", errorMessage: "400 Provider returned error", expectPlain: true },
  { name: "request body limit", errorMessage: "400: request body exceeds 4194304 bytes", expectPlain: false },
  {
    name: "context overflow",
    errorMessage: "400: This model's maximum context length is 131072 tokens. However, you requested 150000 tokens",
    expectPlain: false,
  },
  {
    name: "invalid key sent as 400",
    errorMessage: "400: API key not valid. Please pass a valid API key. API_KEY_INVALID",
    expectPlain: false,
  },
  { name: "plan limit sent as 400", errorMessage: "400: daily limit exhausted", expectPlain: false },
  { name: "balance sent as 400", errorMessage: '400: {"error":"余额不足"}', expectPlain: false },
];
const providers = ["pi", "openrouter"] as const;

function shellQuote(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

async function failedTurnText(
  provider: (typeof providers)[number],
  errorMessage: string,
  index: number,
): Promise<{ status: string | null; error: string }> {
  const executable = join(root, `pi-${index}`);
  const args = [process.execPath, join(root, "fake-pi.cjs"), join(root, `session-${index}.jsonl`), errorMessage];
  await writeFile(executable, `#!/bin/sh\nexec ${args.map(shellQuote).join(" ")}\n`);
  await chmod(executable, 0o700);
  const client = new PiAgentClient(
    { executable, version: "fixture" },
    {
      requestTimeoutMs: 15_000,
      providerStateDirectory: root,
      ...(provider === "openrouter" ? { keyProvider: { id: provider, apiKey: () => "fixture-key" } } : {}),
    },
  );
  client.start();
  try {
    const opened = await runCauseEffect(client.request("thread/start", { cwd: root }, (value) => value));
    const threadId = isRecord(opened) ? getString(opened.thread, "id") : null;
    assert.ok(threadId, "thread/start must return an id.");
    let error = "";
    const completed = new Promise<string | null>((resolveTurn, reject) => {
      const timer = setTimeout(() => reject(new Error("Turn completion deadline expired.")), 15_000);
      client.on("notification", (event: AppServerNotification) => {
        if (getString(event.params, "threadId") !== threadId) return;
        if (event.method === "error" && isRecord(event.params)) error = getString(event.params.error, "message") ?? "";
        if (event.method === "turn/completed") {
          clearTimeout(timer);
          resolveTurn(isRecord(event.params) ? getString(event.params.turn, "status") : null);
        }
      });
    });
    await runCauseEffect(
      client.request("turn/start", { threadId, input: [{ type: "text", text: "Hello" }] }, (value) => value),
    );
    return { status: await completed, error };
  } finally {
    await runCauseEffect(client.stop());
  }
}

const report: { passed: boolean; cases: object[]; errors: string[] } = { passed: false, cases: [], errors: [] };
try {
  await writeFile(join(root, "fake-pi.cjs"), fakePi);
  for (const [index, { provider, item }] of providers
    .flatMap((provider) => cases.map((item) => ({ provider, item })))
    .entries()) {
    const { status, error } = await failedTurnText(provider, item.errorMessage, index);
    const shownPlain = error === plainText;
    report.cases.push({
      provider,
      name: item.name,
      status,
      shown: error,
      expectPlain: item.expectPlain,
      passed: status === "failed" && error.length > 0 && shownPlain === item.expectPlain,
    });
  }
} catch (error) {
  report.errors.push(error instanceof Error ? error.message : String(error));
} finally {
  report.passed =
    report.errors.length === 0 &&
    report.cases.length === cases.length * providers.length &&
    report.cases.every((item) => isRecord(item) && item.passed === true);
  await rm(root, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  await writeFile(join(out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify({ passed: report.passed, report: join(out, "report.json") })}\n`);
  process.exitCode = report.passed ? 0 : 1;
}
