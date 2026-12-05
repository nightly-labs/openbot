import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { decodeModelListResponse } from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { CustomAgentStore } from "../src/main/custom-agent-store";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients, xorCipher } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/custom-acp-resumed-model-e2e");

interface LogEntry {
  event: "request";
  method: string;
  sessionId: string | null;
  model: string | null;
}

interface Report {
  passed: boolean;
  pickerModels?: string[];
  refusal?: { message: string; promptsOnOldSession: number };
  newChat?: { reply: string };
}

const root = await mkdtemp(join(tmpdir(), "openbot-custom-acp-resumed-model-e2e-"));
const report: Report = { passed: false };
const clients: AgentClient[] = [];

try {
  const executable = join(root, "bin", "jcode");
  const workspace = join(root, "workspace");
  const log = join(root, "jcode.jsonl");
  await mkdir(workspace);
  await installFakeAgent(executable, "custom-acp-resumed-models");

  const store = new CustomAgentStore({ path: join(root, "custom-agents.json"), cipher: xorCipher });
  await runCauseEffect(store.load());
  await runCauseEffect(
    store.save({
      id: "jcode",
      name: "Jcode",
      command: executable,
      args: [],
      env: [{ name: "FAKE_LOG", value: log }],
      usagePrompt: null,
    }),
  );
  const driver = requireProviderDriver("acp");
  const cli = await runCauseEffect(driver.resolveCli());
  const context = {
    apiKey: () => null,
    customProviders: () => [],
    mcpServers: () => [],
    customAgents: () => store.configs(),
  };
  const open = () => {
    const client = driver.createClient(cli, 20_000, context, undefined);
    clients.push(client);
    client.start();
    return client;
  };

  let client = open();
  const models = await runCauseEffect(client.request("model/list", {}, decodeModelListResponse));
  const pickerModels = models.data.flatMap((entry) => entry.model ?? []);
  assert.ok(pickerModels.includes("jcode/minimax-m4"), `The picker lists MiniMax-M4: ${pickerModels.join(", ")}`);
  report.pickerModels = pickerModels;

  const oldChat = await startThread(client, { model: "jcode/deepseek-flash", cwd: workspace });
  const first = await runTurn(client, oldChat, { model: "jcode/deepseek-flash", text: "hello" });
  assert.equal(first.error, null);
  assert.match(first.reply, /ran on deepseek-flash$/);

  await runCauseEffect(client.stop());
  client = open();
  await runCauseEffect(
    client.request("thread/resume", { threadId: oldChat, model: "jcode/deepseek-flash", cwd: workspace }, (v) => v),
  );
  const oldSession = oldChat.split(":").at(-1) ?? "";
  const promptsBefore = (await readJsonl<LogEntry>(log)).filter(
    (entry) => entry.method === "session/prompt" && entry.sessionId === oldSession,
  ).length;
  const refused = await runCauseEffect(
    client.request(
      "turn/start",
      { threadId: oldChat, model: "jcode/minimax-m4", input: [{ type: "text", text: "switch", text_elements: [] }] },
      (v) => v,
    ),
  ).catch((error: unknown) => error);
  assert.ok(refused instanceof Error, "The resumed chat refuses a model that its session does not offer.");
  assert.equal(
    refused.message,
    sourceText("error.provider.acpModelNotOfferedInChat", { provider: "Jcode", model: "MiniMax-M4" }),
    "The text tells the user to start a new chat.",
  );
  const promptsAfter = (await readJsonl<LogEntry>(log)).filter(
    (entry) => entry.method === "session/prompt" && entry.sessionId === oldSession,
  ).length;
  assert.equal(promptsAfter, promptsBefore, "No prompt runs on the old model.");
  report.refusal = { message: refused.message, promptsOnOldSession: promptsAfter - promptsBefore };

  const newChat = await startThread(client, { model: "jcode/minimax-m4", cwd: workspace });
  const fresh = await runTurn(client, newChat, { model: "jcode/minimax-m4", text: "hello again" });
  assert.equal(fresh.error, null);
  assert.match(fresh.reply, /ran on minimax-m4$/, "A new chat runs on MiniMax-M4.");
  report.newChat = { reply: fresh.reply };

  report.passed = true;
} finally {
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
