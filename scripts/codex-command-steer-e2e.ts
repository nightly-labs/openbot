import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { readCapturedSteps } from "../src/backend/agent/handoff-tool-steps";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { resolveCodexCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { getRecord, getString, isRecord } from "../src/backend/protocol";
import { CODE_MODE_MODEL, MODEL_CATALOG, SEARCH_MODEL } from "./provider-fakes/codex-code-mode-model";

const longWait = process.argv.includes("--long-wait");
const nativeWait = process.argv.includes("--native-wait");
const blockingWait = 30000;
const terminalInput = "continue once\n";
const delayedWorkers = longWait ? ["same-response-left", "reversed-right"] : [];
const OUT = resolve(
  import.meta.dirname,
  "../.openbot-build/codex-command-steer-e2e",
  nativeWait ? "native-wait" : longWait ? "long-wait" : ".",
);
const cli = await runCauseEffect(resolveCodexCli());
await mkdir(OUT, { recursive: true });
const root = await mkdtemp(join(OUT, "run-"));
const home = join(root, "home");
const codexHome = join(home, ".codex");
await mkdir(codexHome, { recursive: true });
Object.assign(process.env, { HOME: home, CODEX_HOME: codexHome, OPENBOT_CODEX_PATH: cli.executable });
const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const turns = new Map<string, { client: CodexAppServerClient; threadId: string }>();
const turnEnds: string[] = [];
const nativeWaitMs: number[] = [];
const PAIR_CASES = [
  "baseline",
  "same-response",
  "same-response-steer",
  "same-response-early",
  "same-response-stop",
  "together",
  "reversed",
  "early",
  "poll",
  "poll-early",
  "poll-stop",
  "poll-move-stop",
  "mixed",
  "long",
  "stop",
] as const;
type PairCase = (typeof PAIR_CASES)[number];
const pairs: {
  name: PairCase;
  starts: number;
  requests: number;
  waits: number;
  deliveryMs: number[];
  quietMs?: number;
}[] = [];
const sessionIds = new Map<string, number>();
const completed = new Set<string>();
let pair: (typeof pairs)[number] | undefined;
const report = {
  codex: cli.version,
  waits: 0,
  commands: 0,
  turnEnds,
  answeredBeforeExit: false,
  stoppedWaitedCommand: false,
  keptOtherCommand: false,
  nativeWaitMs,
  keptMessageOrder: false,
  keptWorkHistory: false,
  keptIdleCommand: false,
  steeredQueuedMessage: false,
  recoveredCommandOutput: false,
  stoppedAfterSteer: false,
  keptBackgroundTerminal: false,
  stoppedBeforeSteer: false,
  stoppedCodeMode: false,
  stoppedConcurrentCells: false,
  keptIndependentCellTerminal: false,
  nextCommandFinished: false,
  keptOlderCommand: false,
  keptQuietPollMinutes: 0,
  stoppedOnlyPolledCommand: false,
  cellResult: false,
  nativePollBeforeStopMs: 0,
  nativePollMs: 0,
  nativeInputWaitMs: 0,
  requestsWhileWaiting: 0,
  pairs,
  passed: false,
};
const STEER = "Include Tokyo time.";
const PROGRESS = "The command is running.";
const FINAL = "UTC 11:00, Tokyo 20:00.";
const FIRST = "What is running? Include Berlin time.";
const ALSO = "Use a 24-hour clock.";
const SECOND = "Is it still running? Give Paris time instead.";
const BEFORE = "The original command is running.";
const AFTER = "I will include Paris time.";
const NATIVE_FINAL = "UTC 11:00, Paris 12:00.";
const STOP = "Report the command status.";
const STOP_REPLY = "The command is active.";
const CELL_STATUS = "What is the status of the code mode command?";
const CELL_REPLY = "The command is still running in the cell.";
const CELLS_STATUS = "Are both commands running in their cells?";
const CELLS_REPLY = "Both cells are still running.";
const pairStatus = (name: PairCase) => `What is the status of the ${name} commands?`;
const pairReply = (name: PairCase) => `I have the ${name} update.`;
const pairResult = (name: PairCase) => `The ${name} commands finished.`;
const SECOND_UPDATE = "Give the second result first.";
const SECOND_ACK = "I will change the result order.";
let requests = 0;
let failure: unknown;
let sessionId = 0;
let processId: string | null = null;
let sentAt = 0;
let idleStart: number | undefined;

function modelOutput(input: { type?: string; output?: unknown }[]) {
  const call = (name: string, args: unknown) => ({
    type: "function_call",
    name,
    arguments: JSON.stringify(args),
    call_id: `call_${requests}`,
    id: `fc_${requests}`,
  });
  const reply = (text: string, phase = "final_answer") => ({
    type: "message",
    id: `msg_${requests}`,
    role: "assistant",
    phase,
    content: [{ type: "output_text", text }],
  });
  const commandArgs = (name: string, yieldTime: number) => ({
    workdir: root,
    cmd: `node worker.cjs ${name}`,
    yield_time_ms: yieldTime,
  });
  const command = (name: string, yieldTime = 1000) => call("exec_command", commandArgs(name, yieldTime));
  const poll = () => call("write_stdin", { session_id: sessionId, chars: "", yield_time_ms: 60000 });
  const execCell = (worker: string, code: string) => ({
    type: "custom_tool_call",
    id: `exec_${worker}`,
    call_id: `exec_${worker}`,
    name: "exec",
    input: code,
  });
  const cellCommand = (worker: string, cellYield: number, commandYield: number) =>
    execCell(
      worker,
      `// @exec: {"yield_time_ms": ${cellYield}}\ntext(await tools.exec_command(${JSON.stringify(commandArgs(worker, commandYield))}))`,
    );
  const pollInCell = (worker: string, withInput = false) => {
    const args = { ...commandArgs(worker, withInput ? blockingWait : 250), tty: withInput };
    const write = withInput
      ? `text(await tools.write_stdin({session_id:run.session_id,chars:${JSON.stringify(terminalInput)},yield_time_ms:${blockingWait}}));`
      : "";
    return execCell(
      worker,
      `const run=await tools.exec_command(${JSON.stringify(args)});text("WAITING "+run.session_id);${write}text(await tools.write_stdin({session_id:run.session_id,yield_time_ms:2e9}))`,
    );
  };
  const wait = () => ({
    ...call("tool_call", { name: "openbot.wait_for_command", arguments: { session_id: sessionId } }),
    namespace: "openbot",
  });
  const waitForStarts = (count: number) => ({
    ...call("tool_call", { name: "openbot.wait_for_command", arguments: { new_commands: count } }),
    namespace: "openbot",
  });
  const toolOutput = input.filter((item) => item.type === "function_call_output").at(-1)?.output;
  const output = JSON.stringify(toolOutput ?? "");
  const session = /session ID (\d+)/iu.exec(output);
  if (session) sessionId = Number(session[1]);
  function checkResume(text: string) {
    const history = JSON.stringify(input);
    assert.equal(history.split(text).length, 2, "Codex receives the message once.");
    const terminal = [...history.matchAll(/Terminal session (\d+) is the original command/gu)].at(-1)?.[1];
    assert.ok(terminal);
    assert.equal(terminal, processId);
    sessionId = Number(terminal);
    report.nativeWaitMs.push(Date.now() - sentAt);
  }
  requests++;
  if (idleStart !== undefined) return requests === idleStart + 1 ? [command("idle", 250)] : [];
  if (pair) {
    const name = pair.name;
    const polling = name.startsWith("poll") || name === "mixed";
    const step = ++pair.requests;
    const left = `${name}-left`;
    const right = `${name}-right`;
    const interactive = longWait && (name === "poll-stop" || name === "poll");
    const item = (worker: string) => ({
      ...call("exec_command", {
        ...commandArgs(worker, polling && !(name === "mixed" && worker === right) ? 250 : blockingWait),
        ...(interactive && worker === right ? { tty: true } : {}),
      }),
      id: `fc_${worker}`,
      call_id: `call_${worker}`,
    });
    if (step === 1) {
      if (name.startsWith("same-response")) return [item(left), item(right), waitForStarts(2)];
      const first = item(left);
      if (name === "poll-stop") first.arguments += " ".repeat(600 * 1024);
      return name === "mixed" ? [first] : [first, item(right)];
    }
    if (name === "mixed" && step === 2) {
      assert.ok(session);
      return [item(right), poll()];
    }
    const ids = [left, right].map((worker) => {
      const id = sessionIds.get(`call_${worker}`);
      assert.ok(id);
      return id;
    });
    if (name === "baseline") {
      assert.equal(step, 2);
      for (const worker of [left, right]) assert.ok(JSON.stringify(input).includes(`END ${worker}`));
      return [reply(pairResult(name))];
    }
    const selected = name === "poll" || name === "poll-stop" || name === "poll-move-stop" ? [ids[1]] : ids;
    if (polling && step === 2)
      return selected.map((id) => ({
        ...call("write_stdin", {
          session_id: id,
          chars: interactive ? terminalInput : "",
          yield_time_ms: name === "poll-stop" ? 2e9 : 60000,
        }),
        call_id: `call_poll_${id}`,
        id: `fc_poll_${id}`,
      }));
    const batch = () => ({
      ...call("tool_call", {
        name: "openbot.wait_for_command",
        arguments: { session_ids: name === "long" ? [...ids, ids[0], 9999999999] : selected },
      }),
      namespace: "openbot",
    });
    const history = JSON.stringify(input);
    if (name !== "same-response" && step === (polling ? 3 : 2)) {
      pair.deliveryMs.push(Date.now() - sentAt);
      assert.equal(history.split(pairStatus(name)).length, 2);
      const note = history.split("OpenBot interrupted only the wait.").at(-1)?.split("</openbot_steer>")[0] ?? "";
      for (const id of ids) assert.ok(note.includes(String(id)), `Missing ${name} terminal ${id}.`);
      if (polling) assert.match(note, /only the IDs/u);
      return [reply(pairReply(name), "commentary"), batch()];
    }
    if (name === "reversed" && step === 3) {
      pair.deliveryMs.push(Date.now() - sentAt);
      assert.match(output, /message/u);
      assert.equal(history.split(SECOND_UPDATE).length, 2);
      return [reply(SECOND_ACK, "commentary"), batch()];
    }
    assert.equal(step, name === "same-response" ? 2 : name === "reversed" || polling ? 4 : 3);
    const body = Array.isArray(toolOutput) ? getString(toolOutput[0], "text") : toolOutput;
    assert.ok(typeof body === "string");
    const response = JSON.parse(body);
    assert.ok(isRecord(response) && Array.isArray(response.results) && response.results.every(isRecord));
    assert.equal(response.status, "completed");
    const results = response.results;
    assert.equal(results.length, name === "long" ? 3 : 2);
    if (name === "long") assert.deepEqual(results[2], { session_id: 9999999999, status: "check_output" });
    for (const [index, worker] of [left, right].entries()) {
      const result: (typeof results)[number] | undefined =
        name === "same-response" ? results.find((entry) => entry.call_id === `call_${worker}`) : results[index];
      assert.ok(result && typeof result.output === "string");
      assert.equal(result.session_id, ids[index]);
      assert.equal(result.call_id, `call_${worker}`);
      assert.equal(result.status, "completed");
      assert.equal(result.exitCode, index);
      assert.equal(result.truncated, name === "long");
      assert.ok(result.output.length <= 32000 / results.length);
      assert.ok(result.output.includes(`BEGIN ${worker}`) && result.output.includes(`END ${worker}`));
      assert.match(result.output, /\[redacted\]/u);
      assert.doesNotMatch(result.output, /sk-ant-abcdefgh1234/u);
    }
    return [reply(pairResult(name))];
  }
  switch (requests) {
    case 1:
      assert.ok(
        JSON.stringify(input).includes("openbot.wait_for_command") && JSON.stringify(input).includes("new_commands"),
        "Codex gets the command wait instructions.",
      );
      return [command("main")];
    case 2:
      assert.ok(session);
      return [wait()];
    case 3:
      assert.ok(JSON.stringify(input).includes(STEER));
      assert.match(output, /message/u);
      return [reply(PROGRESS, "commentary"), wait()];
    case 4:
      assert.match(output, /completed/u);
      assert.match(output, /UTC 11:00/u);
      return [reply(FINAL)];
    case 5:
      return [command("other")];
    case 6:
      assert.ok(session);
      return [command("stop")];
    case 7:
      assert.ok(session);
      return [wait()];
    case 8:
      return [command("native", blockingWait)];
    case 9:
      checkResume(FIRST);
      assert.equal(JSON.stringify(input).split(ALSO).length, 2);
      assert.ok(JSON.stringify(input).indexOf(FIRST) < JSON.stringify(input).indexOf(ALSO));
      report.keptMessageOrder = true;
      return [reply(BEFORE, "commentary"), poll()];
    case 10:
      checkResume(SECOND);
      return [reply(AFTER, "commentary"), wait()];
    case 11:
      assert.match(output, /completed/u);
      assert.match(output, /Before the wait/u);
      assert.match(output, /UTC 11:00/u);
      assert.match(output, /\[redacted\]/u);
      assert.doesNotMatch(output, /sk-ant-abcdefgh1234/u);
      report.recoveredCommandOutput = true;
      return [reply(NATIVE_FINAL)];
    case 12:
      return [command("sibling")];
    case 13:
      assert.ok(session);
      return [command("native-stop", blockingWait)];
    case 14:
      checkResume(STOP);
      return [reply(STOP_REPLY, "commentary"), poll()];
    case 15:
      return [command("stop-first", blockingWait)];
    case 16:
      return [call("exec_command", { cmd: "echo SHORT_RESULT", yield_time_ms: 30000 })];
    case 17:
      assert.match(output, /SHORT_RESULT/u);
      return [reply("The short command finished.")];
    case 18:
      return [nativeWait ? pollInCell("cell") : cellCommand("cell", blockingWait, blockingWait)];
    case 19: {
      const history = JSON.stringify(input);
      assert.equal(history.split(CELL_STATUS).length, 2);
      assert.doesNotMatch(history, /OpenBot interrupted only the wait/u);
      if (nativeWait) assert.ok(history.includes(`WAITING ${processId}`));
      const cell = /Script running with cell ID (\d+)/u.exec(history);
      assert.ok(cell);
      return [reply(CELL_REPLY, "commentary"), call("wait", { cell_id: cell[1], yield_time_ms: 2e9 })];
    }
    case 20:
      if (!longWait) return [cellCommand("cell-independent", 30000, 250)];
      return [
        execCell(
          "cell-independent",
          ["cell-independent", "cell-first"]
            .map((worker) => `text(await tools.exec_command(${JSON.stringify(commandArgs(worker, 250))}))`)
            .join(";"),
        ),
      ];
    case 21:
      if (longWait) {
        assert.ok(processId);
        return [
          execCell(
            "cell-first",
            `// @exec: {"yield_time_ms": 1}\ntext(await tools.write_stdin({session_id:${processId},yield_time_ms:2e9}))`,
          ),
        ];
      }
      return [cellCommand("cell-first", 1, 30000)];
    case 22:
      return [cellCommand("cell-second", 1, 30000)];
    case 23:
    case 24: {
      const history = JSON.stringify(input);
      const cell = [...history.matchAll(/Script running with cell ID (\d+)/gu)].at(-1)?.[1];
      assert.ok(cell);
      const resume = call("wait", { cell_id: cell, yield_time_ms: 30000 });
      if (requests === 23) return [resume];
      assert.equal(history.split(CELLS_STATUS).length, 2);
      return [reply(CELLS_REPLY, "commentary"), resume];
    }
    case 25:
      return [cellCommand("cell-same", 30000, 250), waitForStarts(1)];
    case 26:
      assert.match(output, /completed/u);
      assert.match(output, /UTC 11:00/u);
      return [reply("The cell finished.")];
    case 27:
      return [command("older", 250)];
    case 28:
      assert.ok(session);
      return [{ ...call("exec_command", {}), id: "fc_invalid", call_id: "call_invalid" }, waitForStarts(1)];
    case 29:
      assert.match(output, /check_output/u);
      return [reply("The new command did not start.")];
    case 30:
      return [pollInCell("native-poll", longWait)];
    case 31:
      assert.match(
        JSON.stringify(input.filter((entry) => entry.type === "custom_tool_call_output").at(-1)),
        /UTC 11:00/u,
      );
      return [reply("The native poll finished.")];
    default:
      throw new Error("Unexpected model request.");
  }
}

const server = createServer((request, response) => {
  let raw = "";
  request.on("data", (chunk) => {
    raw += chunk;
  });
  request.on("end", async () => {
    if (!request.url?.endsWith("/responses")) {
      response.writeHead(404).end();
      return;
    }
    try {
      const body = JSON.parse(raw);
      const output = modelOutput(body.input);
      if (!output.length || (pair?.name === "poll-move-stop" && pair.requests === 3)) return;
      if (requests === 22) await waitFor("the first command to appear in code mode", () => report.commands === 11);
      const id = `response_${requests}`;
      const send = (event: { type: string; response?: object; output_index?: number; item?: object }) => {
        response.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
      };
      response.writeHead(200, { "content-type": "text/event-stream" });
      send({ type: "response.created", response: { id, status: "in_progress" } });
      for (const [output_index, item] of output.entries())
        send({ type: "response.output_item.done", output_index, item });
      send({
        type: "response.completed",
        response: { id, status: "completed", output, usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } },
      });
      response.end();
    } catch (error) {
      failure ??= error;
      response.writeHead(400).end();
    }
  });
});
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
const address = server.address();
assert(address && typeof address !== "string");
const catalog = join(codexHome, "catalog.json");
await writeFile(catalog, JSON.stringify(MODEL_CATALOG));
await writeFile(
  join(codexHome, "config.toml"),
  `model_provider="fixture"
model_catalog_json=${JSON.stringify(catalog)}
[model_providers.fixture]
name="Fixture"
base_url="http://127.0.0.1:${address.port}/v1"
wire_api="responses"
env_key="FIXTURE_KEY"
`,
);
await writeFile(
  join(root, "worker.cjs"),
  `const fs=require("node:fs");
const name=process.argv[2];
fs.appendFileSync(name+".pid",process.pid+"\\n");
if(name==="native")console.log("Before the wait sk-ant-abcdefgh1234");
const paired=name.endsWith("-left")||name.endsWith("-right");
if(paired)console.log("BEGIN "+name+" "+(name.startsWith("baseline")?"":"sk-ant-abcdefgh1234"));
if(name.startsWith("long-"))console.log("Z".repeat(21000));
const interactive=process.stdin.isTTY;
if(interactive)process.stdin.on("data",data=>fs.appendFileSync(name+".input",data));
const timeout=setTimeout(()=>process.exit(1),name==="native-poll"?360000:${longWait ? 100000 : 30000});
function finish(){
  clearTimeout(timeout);
  if(interactive)process.stdin.destroy();
  fs.writeFileSync(name+".finished","done");
  console.log(paired?"END "+name:"UTC 11:00");
  if(name.endsWith("-right"))process.exitCode=1;
}
const timer=setInterval(()=>{
  if(!fs.existsSync(name+".release"))return;
  clearInterval(timer);
  if(${JSON.stringify(delayedWorkers)}.includes(name))setTimeout(finish,65000);
  else finish();
},25);
`,
);

async function waitFor(label: string, ready: () => boolean | Promise<boolean>, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (!(await ready())) {
    if (failure) throw failure;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

async function checkQuietHour(turnId: string, worker: string) {
  const turn = turns.get(turnId);
  const pollId = sessionIds.get(`call_${worker}`);
  assert.ok(turn && pollId);
  const sessions = join(codexHome, "sessions");
  await waitFor("the pending terminal poll in the session", () => {
    const file = readdirSync(sessions, { recursive: true, encoding: "utf8" }).find((name) =>
      name.endsWith(`-${turn.threadId}.jsonl`),
    );
    return !!file && readFileSync(join(sessions, file), "utf8").includes(`"call_id":"call_poll_${pollId}"`);
  });
  const from = Date.now();
  let probes = 0;
  for (let minute = 1; minute <= 61; minute++)
    probes += await runCauseEffect(turn.client.checkStalls(from + minute * 60000));
  assert.equal(probes, 1, "The host checked the quiet command.");
}

function alive(name: string) {
  const pid = Number(readFileSync(join(root, `${name}.pid`), "utf8").trim());
  assert.ok(Number.isSafeInteger(pid) && pid > 0, "A command must run once.");
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (getString(error, "code") === "ESRCH") return false;
    throw error;
  }
}

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};

const database = new OpenBotDatabase(join(root, "data"));
const store = new AgentStore(database.userDataPath, home, database);
const mailbox = new MailboxStore(database.userDataPath, store.sharedRoot, database);
let busyMode: "steer" | "queue" = "steer";
const service = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((p) => p !== "codex"),
  busyMessageMode: () => busyMode,
  clientFactory(provider, info) {
    assert.equal(provider, "codex");
    const client = new CodexAppServerClient(
      info.executable,
      15000,
      { CODEX_HOME: codexHome, FIXTURE_KEY: "test" },
      undefined,
      [],
      undefined,
      undefined,
      info.version,
    );
    client.on("notification", ({ method, params }) => {
      if (method === "turn/started") {
        const id = getString(getRecord(params, "turn"), "id");
        const threadId = getString(params, "threadId");
        assert.ok(id && threadId);
        turns.set(id, { client, threadId });
      }
      const item = getRecord(params, "item");
      if (getString(item, "type") === "commandExecution" && method === "item/completed")
        completed.add(getString(item, "id") ?? "");
      if (method === "item/started" && getString(item, "type") === "commandExecution") {
        processId = getString(item, "processId");
        sessionIds.set(getString(item, "id") ?? "", Number(processId));
        report.commands++;
      }
      if (method === "turn/completed") report.turnEnds.push(getString(getRecord(params, "turn"), "status") ?? "");
    });
    client.on("request", ({ method, params }) => {
      if (
        method === "item/tool/call" &&
        getString(getRecord(params, "arguments"), "name") === "openbot.wait_for_command"
      )
        report.waits++;
    });
    return client;
  },
});
try {
  await runCauseEffect(service.initialize());
  const agent = await runCauseEffect(
    service.createAgent({
      name: "Maple",
      description: "Checks a running command.",
      avatarSeed: "maple",
      avatarHue: null,
      provider: "codex",
      model: SEARCH_MODEL,
      initialMessage: "Run one command and give the UTC time.",
    }),
  );
  const snapshot = () => runCauseEffect(service.readConversation(agent.id));
  await waitFor("the command wait", () => report.waits === 1);
  const firstTurn = (await snapshot()).activeTurnId;
  assert.ok(firstTurn);
  await runCauseEffect(service.sendMessage({ agentId: agent.id, text: STEER }));
  await waitFor(
    "the answer and second wait",
    async () => report.waits === 2 && (await snapshot()).messages.some((item) => item.text === PROGRESS),
  );
  assert.equal((await snapshot()).activeTurnId, firstTurn);
  assert.ok(alive("main"));
  assert.equal(report.commands, 1);
  report.answeredBeforeExit = true;
  await writeFile(join(root, "main.release"), "");
  await waitFor("the original result", async () => !(await snapshot()).activeTurnId && report.turnEnds.length > 0);
  const { messages } = await snapshot();
  for (const text of [STEER, PROGRESS, FINAL])
    assert.equal(messages.filter((message) => message.text === text).length, 1);
  assert.ok(existsSync(join(root, "main.finished")));
  assert.equal(report.commands, 1);
  assert.deepEqual(report.turnEnds, ["completed"]);
  await runCauseEffect(service.sendMessage({ agentId: agent.id, text: "Start two commands and wait for the second." }));
  await waitFor("the second command wait", () => report.waits === 3);
  const stopTurn = (await snapshot()).activeTurnId;
  assert.ok(stopTurn && alive("stop") && alive("other"));
  await runCauseEffect(service.interrupt(agent.id, stopTurn));
  await waitFor("the selected process to stop", () => !alive("stop"));
  report.stoppedWaitedCommand = true;
  assert.ok(alive("other"));
  await writeFile(join(root, "other.release"), "");
  await waitFor("the independent result", () => existsSync(join(root, "other.finished")));
  report.keptOtherCommand = true;
  await waitFor("the interrupted turn", async () => !(await snapshot()).activeTurnId);
  assert.deepEqual(report.turnEnds, ["completed", "interrupted"]);
  assert.equal(report.commands, 3);
  assert.ok(!existsSync(join(root, "stop.finished")));
  const send = (text: string) => runCauseEffect(service.sendMessage({ agentId: agent.id, text }));
  const received = async (text: string) => (await snapshot()).messages.some((message) => message.text === text);
  await send(`Run the command with a ${blockingWait / 1000}-second initial wait.`);
  await waitFor("the blocking command", () => report.commands === 4 && existsSync(join(root, "native.pid")));
  const nativeTurn = (await snapshot()).activeTurnId;
  assert.ok(nativeTurn);
  sentAt = Date.now();
  await send(FIRST);
  await send(ALSO);
  await waitFor("the first reply during exec_command", () => received(BEFORE));
  assert.equal((await snapshot()).activeTurnId, nativeTurn);
  assert.ok(alive("native"));
  busyMode = "queue";
  await send(SECOND);
  const queued = service.listQueue(agent.id).deliveries.find((delivery) => delivery.text === SECOND);
  assert.ok(queued && queued.status === "queued");
  assert.equal(requests, 9);
  sentAt = Date.now();
  await runCauseEffect(
    service.steerQueuedMessage({ agentId: agent.id, deliveryId: queued.id, expectedTurnId: nativeTurn }),
  );
  busyMode = "steer";
  await waitFor("the second reply during write_stdin", async () => report.waits === 4 && (await received(AFTER)));
  assert.equal((await snapshot()).activeTurnId, nativeTurn);
  report.steeredQueuedMessage = true;
  assert.ok(alive("native"));
  await writeFile(join(root, "native.release"), "");
  await waitFor(
    "the complete terminal output",
    async () => !(await snapshot()).activeTurnId && report.recoveredCommandOutput,
  );
  assert.equal(report.commands, 4);
  assert.deepEqual(report.turnEnds, ["completed", "interrupted", "completed"]);
  const source = turns.get(nativeTurn);
  assert.ok(source);
  const captured = await runCauseEffect(readCapturedSteps(source.client, source.threadId, nativeTurn));
  assert.deepEqual([...captured.keys()], [nativeTurn], "All command updates count as one turn.");
  const history = captured.get(nativeTurn);
  assert.ok(history, "The original turn has work steps.");
  assert.ok(history.includes("worker.cjs native") && history.includes(BEFORE) && history.includes(AFTER));
  assert.ok(history.indexOf(BEFORE) < history.indexOf(AFTER));
  assert.ok(history.length <= 4000);
  report.keptWorkHistory = true;
  const continued = (await snapshot()).messages;
  for (const text of [FIRST, ALSO, BEFORE, SECOND, AFTER, NATIVE_FINAL])
    assert.equal(continued.filter((message) => message.text === text).length, 1);
  await send("Start a background process and a blocking command.");
  await waitFor("the command to stop", () => report.commands === 6 && existsSync(join(root, "native-stop.pid")));
  const nativeStop = (await snapshot()).activeTurnId;
  assert.ok(nativeStop);
  sentAt = Date.now();
  await send(STOP);
  await waitFor("the reply before Stop", () => received(STOP_REPLY));
  assert.ok(alive("native-stop") && alive("sibling"));
  await runCauseEffect(service.interrupt(agent.id, nativeStop));
  await waitFor("the continued command to stop", async () => !alive("native-stop") && !(await snapshot()).activeTurnId);
  assert.deepEqual(report.turnEnds, ["completed", "interrupted", "completed", "interrupted"]);
  report.stoppedAfterSteer = true;
  assert.ok(alive("sibling"));
  await writeFile(join(root, "sibling.release"), "");
  await waitFor("the background process to finish", () => existsSync(join(root, "sibling.finished")));
  report.keptBackgroundTerminal = true;
  await send("Start a blocking command and wait for Stop.");
  await waitFor("the foreground process", () => report.commands === 7 && existsSync(join(root, "stop-first.pid")));
  const firstWait = (await snapshot()).activeTurnId;
  assert.ok(firstWait && alive("stop-first"));
  await runCauseEffect(service.interrupt(agent.id, firstWait));
  await waitFor("Stop before any message", async () => !alive("stop-first") && !(await snapshot()).activeTurnId);
  report.stoppedBeforeSteer = true;
  await send("Run a short command.");
  await waitFor(
    "a fresh command",
    async () => !(await snapshot()).activeTurnId && (await received("The short command finished.")),
  );
  assert.equal(report.commands, 8);
  report.nextCommandFinished = true;
  const codeMode = await runCauseEffect(
    service.createAgent({
      name: "Spruce",
      description: "Checks a command in code mode.",
      avatarSeed: "spruce",
      avatarHue: null,
      provider: "codex",
      model: CODE_MODE_MODEL.slug,
      initialMessage: "Start a command in code mode.",
    }),
  );
  const cellSnapshot = () => runCauseEffect(service.readConversation(codeMode.id));
  await waitFor("the command in the cell", () => report.commands === 9 && existsSync(join(root, "cell.pid")));
  const cellTurn = (await cellSnapshot()).activeTurnId;
  assert.ok(cellTurn);
  if (nativeWait) {
    const began = performance.now();
    await waitFor("the original code mode wait to pass", () => performance.now() - began >= 12000);
    assert.equal(requests, 18);
    report.nativePollBeforeStopMs = Math.round(performance.now() - began);
  }
  await runCauseEffect(service.sendMessage({ agentId: codeMode.id, text: CELL_STATUS }));
  await waitFor("the native code mode reply", async () =>
    (await cellSnapshot()).messages.some((message) => message.text === CELL_REPLY),
  );
  assert.equal((await cellSnapshot()).activeTurnId, cellTurn);
  assert.ok(alive("cell"));
  await runCauseEffect(service.interrupt(codeMode.id, cellTurn));
  await waitFor("Stop in code mode", async () => !alive("cell") && !(await cellSnapshot()).activeTurnId);
  assert.equal(report.turnEnds.at(-1), "interrupted");
  report.stoppedCodeMode = true;
  await runCauseEffect(service.sendMessage({ agentId: codeMode.id, text: "Start a background job and two cells." }));
  await waitFor(
    "both running cells",
    () => requests === 23 && report.commands === 12 && existsSync(join(root, "cell-second.pid")),
  );
  const cellsTurn = (await cellSnapshot()).activeTurnId;
  assert.ok(cellsTurn);
  await runCauseEffect(service.sendMessage({ agentId: codeMode.id, text: CELLS_STATUS }));
  await waitFor("the progress reply from the cells", async () =>
    (await cellSnapshot()).messages.some((message) => message.text === CELLS_REPLY),
  );
  assert.ok(alive("cell-first") && alive("cell-second") && alive("cell-independent"));
  await runCauseEffect(service.interrupt(codeMode.id, cellsTurn));
  await waitFor(
    "Stop in two separate cells",
    async () => !alive("cell-first") && !alive("cell-second") && !(await cellSnapshot()).activeTurnId,
  );
  report.stoppedConcurrentCells = true;
  assert.ok(alive("cell-independent"));
  await writeFile(join(root, "cell-independent.release"), "");
  await waitFor("the independent cell terminal", () => existsSync(join(root, "cell-independent.finished")));
  report.keptIndependentCellTerminal = true;
  const beforeCellWait = report.waits;
  await runCauseEffect(service.sendMessage({ agentId: codeMode.id, text: "Wait for a command in the same response." }));
  await waitFor(
    "the command and its wait",
    () => requests === 25 && existsSync(join(root, "cell-same.pid")) && report.waits === beforeCellWait + 1,
  );
  await writeFile(join(root, "cell-same.release"), "");
  await waitFor("the cell result", async () => !(await cellSnapshot()).activeTurnId && requests === 26);
  assert.ok((await cellSnapshot()).messages.some((message) => message.text === "The cell finished."));
  report.cellResult = true;
  await send("Start a background command, then try an invalid command.");
  await waitFor("the rejected command", async () => !(await snapshot()).activeTurnId && requests === 29);
  assert.ok(alive("older") && (await received("The new command did not start.")));
  await writeFile(join(root, "older.release"), "");
  await waitFor("the earlier command to finish", () => existsSync(join(root, "older.finished")));
  report.keptOlderCommand = true;
  const checkInput = (worker: string) => {
    const received = readFileSync(join(root, `${worker}.input`), "utf8").replaceAll("\r\n", "\n");
    assert.equal(received, terminalInput);
  };
  if (nativeWait || longWait) {
    const quietMs = nativeWait ? 305000 : 35000;
    const before = requests;
    await runCauseEffect(service.sendMessage({ agentId: codeMode.id, text: "Wait for the result in one cell." }));
    await waitFor("the native poll", () => existsSync(join(root, "native-poll.pid")));
    const began = performance.now();
    if (longWait) await waitFor("terminal input in the cell", () => existsSync(join(root, "native-poll.input")), 45000);
    const ready = performance.now();
    await waitFor("a quiet terminal wait", () => performance.now() - ready >= quietMs, quietMs + 10000);
    report.requestsWhileWaiting = requests - before - 1;
    assert.equal(report.requestsWhileWaiting, 0);
    assert.ok(alive("native-poll"));
    report.nativePollMs = Math.round(performance.now() - began);
    if (longWait) report.nativeInputWaitMs = Math.round(performance.now() - ready);
    await writeFile(join(root, "native-poll.release"), "");
    await waitFor(
      "the native poll result",
      async () => !(await cellSnapshot()).activeTurnId && requests === before + 2,
    );
    assert.ok((await cellSnapshot()).messages.some((message) => message.text === "The native poll finished."));
    if (longWait) checkInput("native-poll");
  }
  for (const name of PAIR_CASES) {
    const early = name === "early" || name === "poll-early" || name === "same-response-early";
    const steer =
      name !== "baseline" && name !== "same-response" && name !== "same-response-stop" && name !== "poll-stop";
    const initial: { commands: number; waits: number; turns: number } = {
      commands: report.commands,
      waits: report.waits,
      turns: turnEnds.length,
    };
    pair = { name, starts: 0, requests: 0, waits: 0, deliveryMs: [] };
    pairs.push(pair);
    const left = `${name}-left`;
    const right = `${name}-right`;
    const finish = async (worker: string) => {
      const delayed = delayedWorkers.includes(worker);
      const started = performance.now();
      await writeFile(join(root, `${worker}.release`), "");
      await waitFor(
        `${worker} completion`,
        () => completed.has(`call_${worker}`) && !alive(worker),
        delayed ? 80000 : 15000,
      );
      if (delayed) {
        assert.ok(pair);
        pair.quietMs = Math.round(performance.now() - started);
        assert.ok(pair.quietMs > 60000);
        assert.equal(report.waits, initial.waits + 1);
      }
    };
    const start = async () => {
      await send(`Start the ${name} commands together.`);
      await waitFor(`${name} commands`, () => [left, right].every((worker) => existsSync(join(root, `${worker}.pid`))));
      if (name.startsWith("poll")) await waitFor("the blocking terminal poll", () => pair?.requests === 2);
      if (longWait && (name === "poll-stop" || name === "poll"))
        await waitFor("terminal input", () => existsSync(join(root, `${right}.input`)));
    };
    await start();
    const turn = (await snapshot()).activeTurnId;
    assert.ok(turn && alive(left) && alive(right));
    if (name === "poll-stop") {
      await checkQuietHour(turn, right);
      assert.ok(alive(left) && alive(right));
      assert.equal((await snapshot()).activeTurnId, turn);
      assert.equal(pair.requests, 2);
      report.keptQuietPollMinutes = 61;
    }
    if (name.startsWith("same-response"))
      await waitFor(
        "the command wait in the first response",
        () => report.waits === initial.waits + 1 && report.commands === initial.commands + 2,
      );
    if (steer) {
      sentAt = Date.now();
      await send(pairStatus(name));
      if (name === "poll-move-stop") {
        await waitFor("the model request after the interrupt", () => pair?.requests === 3);
      } else {
        if (early) await finish(right);
        await waitFor(
          `${name} reply`,
          async () =>
            report.waits === initial.waits + (name.startsWith("same-response") ? 2 : 1) &&
            (await received(pairReply(name))),
        );
      }
      assert.equal((await snapshot()).activeTurnId, turn);
      assert.ok(alive(left));
      if (!early) assert.ok(alive(right));
    }
    const stopPoll = name === "poll" || name === "poll-stop" || name === "poll-move-stop";
    if (stopPoll || name === "stop" || name === "same-response-stop") {
      await runCauseEffect(service.interrupt(agent.id, turn));
      await waitFor(`${name} Stop`, async () => !alive(right) && !(await snapshot()).activeTurnId);
      if (stopPoll) {
        if (longWait && name !== "poll-move-stop") checkInput(right);
        assert.ok(alive(left));
        await finish(left);
        if (name === "poll-stop") report.stoppedOnlyPolledCommand = true;
      } else await waitFor("the second selected process to stop", () => !alive(left));
      assert.equal(turnEnds.at(-1), "interrupted");
    } else {
      if (!early) await finish(right);
      if (name === "reversed") {
        sentAt = Date.now();
        await send(SECOND_UPDATE);
        await waitFor(
          "a second message with one command left",
          async () => report.waits === initial.waits + 2 && (await received(SECOND_ACK)),
        );
        assert.equal((await snapshot()).activeTurnId, turn);
        assert.ok(alive(left));
      }
      await finish(left);
      await waitFor(
        `${name} final reply`,
        async () => !(await snapshot()).activeTurnId && (await received(pairResult(name))),
      );
      assert.equal(turnEnds.at(-1), "completed");
    }
    pair.starts = report.commands - initial.commands;
    pair.waits = report.waits - initial.waits;
    assert.equal(pair.starts, 2);
    assert.equal(turnEnds.length, initial.turns + 1);
    if (steer) {
      const expected = name === "poll-move-stop" ? [pairStatus(name)] : [pairStatus(name), pairReply(name)];
      for (const text of expected)
        assert.equal((await snapshot()).messages.filter((message) => message.text === text).length, 1);
    }
  }
  pair = undefined;
  const beforeIdle = requests;
  idleStart = beforeIdle;
  await send("Start an independent command.");
  await waitFor(
    "a model request with no terminal wait",
    () => requests === beforeIdle + 2 && existsSync(join(root, "idle.pid")),
  );
  const idleTurn = (await snapshot()).activeTurnId;
  assert.ok(idleTurn);
  await send("Do not wait for this command.");
  const grace = performance.now();
  await waitFor("the end of the command grace period", () => performance.now() - grace >= 2000);
  assert.equal(requests, beforeIdle + 2);
  await runCauseEffect(service.interrupt(agent.id, idleTurn));
  await waitFor("Stop with only an independent command", async () => !(await snapshot()).activeTurnId);
  assert.ok(alive("idle"));
  await writeFile(join(root, "idle.release"), "");
  await waitFor("the independent result", () => existsSync(join(root, "idle.finished")));
  report.keptIdleCommand = true;
  report.passed = true;
} finally {
  await runCauseEffect(service.stop());
  database.close();
  server.close();
  const result = `${JSON.stringify(report, null, 2)}\n`;
  await writeFile(join(OUT, "report.json"), result);
  process.stdout.write(result);
  await rm(root, { recursive: true, force: true });
}
