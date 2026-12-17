import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";
import { isDynamicRecord, type DynamicRecord as RpcRecord } from "@openbot/contracts/runtime-values";

if (process.argv.includes("--version")) {
  process.stdout.write("1.6.0\n");
  process.exit(0);
}
if (process.argv[2] === "update") process.exit(0);

type RequestHook = (event: { payload: RpcRecord }) => RpcRecord | undefined;

let sessionFile = join(process.env.FAKE_DIR ?? process.cwd(), `pi-${process.pid}.jsonl`);
let model = { provider: "openrouter", id: "" };
const usage = { input: 1, output: 1, cacheRead: 0, cacheWrite: 0 };
const requestHooks: RequestHook[] = [];
let extensionLoaded: Promise<void> | undefined;

function log(entry: RpcRecord): void {
  const path = process.env.FAKE_LOG;
  if (path) appendFileSync(path, `${JSON.stringify({ ...entry, pid: process.pid })}\n`);
}

function write(record: RpcRecord): void {
  process.stdout.write(`${JSON.stringify(record)}\n`);
}

function answer(command: RpcRecord, data: RpcRecord = {}): void {
  write({ type: "response", id: command.id, command: command.type, success: true, data });
}

function refuse(command: RpcRecord, error: string): void {
  write({ type: "response", id: command.id, command: command.type, success: false, error });
}

function keyExtensionPath(): string | undefined {
  const args = process.argv.slice(2);
  return args.find((value, index) => args[index - 1] === "--extension" && value.endsWith("openrouter.mjs"));
}

function loadKeyExtension(): Promise<void> {
  extensionLoaded ??= (async () => {
    const path = keyExtensionPath();
    if (!path) return;
    const extension = await import(pathToFileURL(path).href);
    extension.default({
      registerProvider: () => undefined,
      on: (event: string, handler: RequestHook) => {
        if (event === "before_provider_request") requestHooks.push(handler);
      },
    });
  })();
  return extensionLoaded;
}

function providerRequest(): RpcRecord {
  let payload: RpcRecord = { model: model.id, max_tokens: 200_000, messages: [] };
  for (const hook of requestHooks) payload = hook({ payload }) ?? payload;
  return payload;
}

async function turn(text: string): Promise<void> {
  await loadKeyExtension();
  log({ event: "request", text, model: model.id, payload: providerRequest() });
  write({
    type: "message_update",
    assistantMessageEvent: { type: "text_delta", contentIndex: 0, delta: "Done." },
  });
  write({
    type: "message_end",
    message: { role: "assistant", content: [{ type: "text", text: "Done." }], stopReason: "stop", usage },
  });
  write({ type: "agent_settled" });
}

const handlers: Record<string, (command: RpcRecord) => void> = {
  get_state: (command) => answer(command, { sessionFile, isStreaming: false, isCompacting: false }),
  switch_session: (command) => {
    sessionFile = String(command.sessionPath);
    answer(command, { cancelled: false });
  },
  get_session_stats: (command) => answer(command, { tokens: { ...usage } }),
  prompt: (command) => {
    const text = String(command.message ?? "");
    if (text.startsWith("/")) {
      answer(command, { disposition: "handled" });
      return;
    }
    answer(command, { disposition: "started" });
    void turn(text);
  },
  abort: (command) => answer(command),
  clear_queue: (command) => answer(command, { steering: [], followUp: [] }),
  get_messages: (command) => answer(command, { messages: [] }),
  get_available_models: (command) =>
    answer(command, {
      models: [
        { provider: "openrouter", id: "deepseek/deepseek-v4.1-flash-1214", name: "DeepSeek V4.1 Flash" },
        { provider: "openrouter", id: "fake/plain", name: "Fake plain" },
      ],
    }),
  set_model: (command) => {
    model = { provider: String(command.provider), id: String(command.modelId) };
    answer(command, model);
  },
  set_thinking_level: (command) => answer(command),
};

let exited = false;
function exit(): void {
  if (exited) return;
  exited = true;
  process.exit(0);
}

process.on("SIGTERM", exit);
createInterface({ input: process.stdin })
  .on("line", (line) => {
    const command = line.trim() ? JSON.parse(line) : null;
    if (!isDynamicRecord(command)) return;
    const handler = handlers[String(command.type)];
    if (handler) handler(command);
    else refuse(command, `The fake Pi does not implement ${String(command.type)}.`);
  })
  .on("close", exit);
