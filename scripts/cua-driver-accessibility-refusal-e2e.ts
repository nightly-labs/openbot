import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { connect, createServer, type Server } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { CuaDriverActionTap } from "../src/main/cua-driver-action-tap";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build/cua-driver-accessibility-refusal-e2e");
const DEADLINE_MS = 10_000;

const UNRESOLVED_25211 =
  "ax_window_unresolved: window_id 4242 exists and is owned by pid 777, but reading that pid's AXWindows failed with AXError -25211 (kAXErrorAPIDisabled). The tree is returned EMPTY on purpose.";
const UNRESOLVED_25204 =
  "ax_window_unresolved: window_id 4242 exists and is owned by pid 777, but reading that pid's AXWindows failed with AXError -25204 (kAXErrorCannotComplete). The tree is returned EMPTY on purpose.";

interface WindowState {
  pid?: number;
  window_id?: number;
  degraded?: boolean;
  degraded_reason?: string;
  escalation?: { recommended: string };
  tree_markdown?: string;
  observation?: { state: WindowState };
}

interface Case {
  name: string;
  request: string;
  answer: string;
  refused: boolean;
}

interface CallArgs {
  pid?: number;
  window_id?: number;
  element_index?: number;
  steps?: { tool: string; args: CallArgs }[];
}

function callLine(name: string, args: CallArgs): string {
  return JSON.stringify({ method: "call", name, args });
}

function windowAnswer(structured: WindowState): string {
  return JSON.stringify({
    ok: true,
    result: { content: [{ type: "text", text: "window state" }], structuredContent: structured, isError: false },
  });
}

const CASES: Case[] = [
  {
    name: "window read degraded by AXError -25211",
    request: callLine("get_window_state", { pid: 777, window_id: 4242 }),
    answer: windowAnswer({
      pid: 777,
      window_id: 4242,
      degraded: true,
      degraded_reason: UNRESOLVED_25211,
      escalation: { recommended: "foreground" },
    }),
    refused: true,
  },
  {
    name: "run_steps observation degraded by AXError -25211",
    request: callLine("run_steps", { steps: [{ tool: "get_window_state", args: { pid: 777 } }] }),
    answer: windowAnswer({
      observation: { state: { pid: 777, window_id: 4242, degraded: true, degraded_reason: UNRESOLVED_25211 } },
    }),
    refused: true,
  },
  {
    name: "window read whose text shows AXError -25211",
    request: callLine("get_window_state", { pid: 777, window_id: 4243 }),
    answer: windowAnswer({
      pid: 777,
      window_id: 4243,
      tree_markdown: '[1] AXStaticText "AXError -25211 (kAXErrorAPIDisabled)"',
    }),
    refused: false,
  },
  {
    name: "window read degraded by another AXError",
    request: callLine("get_window_state", { pid: 777, window_id: 4244 }),
    answer: windowAnswer({ pid: 777, window_id: 4244, degraded: true, degraded_reason: UNRESOLVED_25204 }),
    refused: false,
  },
  {
    name: "failed click with AXError -25211",
    request: callLine("click", { pid: 777, element_index: 3 }),
    answer: JSON.stringify({ ok: false, error: "click failed: AXError -25211 (kAXErrorAPIDisabled)", exit_code: 1 }),
    refused: true,
  },
];

function fakeDriver(path: string, answers: ReadonlyMap<string, string>, answered: Set<string>): Promise<Server> {
  const server = createServer((socket) => {
    let pending = "";
    socket.on("data", (chunk) => {
      pending += chunk.toString("utf8");
      let newline = pending.indexOf("\n");
      while (newline >= 0) {
        const line = pending.slice(0, newline);
        pending = pending.slice(newline + 1);
        const answer = answers.get(line);
        if (answer !== undefined) answered.add(line);
        socket.write(`${answer ?? JSON.stringify({ ok: false, error: "unknown request" })}\n`);
        newline = pending.indexOf("\n");
      }
    });
  });
  return new Promise((done, fail) => {
    server.once("error", fail);
    server.listen(path, () => done(server));
  });
}

function call(tap: string, request: string): Promise<string> {
  return new Promise((done, fail) => {
    const socket = connect(tap);
    const timer = setTimeout(() => {
      socket.destroy();
      fail(new Error(`no answer through the tap for ${request}`));
    }, DEADLINE_MS);
    let received = "";
    socket.on("error", (error) => {
      clearTimeout(timer);
      fail(error);
    });
    socket.on("data", (chunk) => {
      received += chunk.toString("utf8");
      const newline = received.indexOf("\n");
      if (newline < 0) return;
      clearTimeout(timer);
      socket.end();
      done(received.slice(0, newline));
    });
    socket.write(`${request}\n`);
  });
}

async function main(): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), "openbot-cua-refusal-"));
  const upstream = join(dir, "driver.sock");
  const tapPath = join(dir, "tap.sock");
  const answers = new Map(CASES.map((entry) => [entry.request, entry.answer]));
  const answered = new Set<string>();
  const driver = await fakeDriver(upstream, answers, answered);
  const tap = new CuaDriverActionTap();
  let refusals = 0;
  tap.onAccessibilityRefused(() => {
    refusals += 1;
  });
  await Effect.runPromise(tap.listen({ upstream, tap: tapPath }));
  const results: { name: string; expected: boolean; refused: boolean; forwarded: boolean }[] = [];
  try {
    for (const entry of CASES) {
      const before = refusals;
      const answer = await call(tapPath, entry.request);
      results.push({
        name: entry.name,
        expected: entry.refused,
        refused: refusals > before,
        forwarded: answered.has(entry.request) && answer.length > 0,
      });
    }
  } finally {
    await Effect.runPromise(tap.close());
    await new Promise<void>((done) => driver.close(() => done()));
    await rm(dir, { recursive: true, force: true });
  }
  const passed = results.every((result) => result.forwarded && result.refused === result.expected);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ results, passed }, null, 2)}\n`);
  for (const result of results) {
    assert.ok(result.forwarded, `${result.name}: the planned driver answer did not reach the client`);
    assert.equal(result.refused, result.expected, result.name);
  }
  process.stdout.write(`cua-driver accessibility refusal e2e passed: ${join(OUT, "report.json")}\n`);
}

await main();
