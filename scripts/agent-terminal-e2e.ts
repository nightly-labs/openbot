import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  TERMINAL_OUTPUT_LIMIT,
  TERMINAL_SCROLLBACK_LIMIT,
  type TerminalExit,
  type TerminalOutput,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { AgentTerminals, type TerminalAgent } from "../src/main/agent-terminals";

const OUT = resolve(import.meta.dirname, "../.openbot-build/agent-terminal-e2e");
const WAIT_MS = 20_000;
const SIZE = { cols: 80, rows: 24 };
const BIG_OUTPUT_BYTES = 3_000_000;

interface Step {
  name: string;
  passed: boolean;
  details: unknown;
}

const report: { passed: boolean; platform: string; steps: Step[]; error?: string } = {
  passed: false,
  platform: `${process.platform}-${process.arch}`,
  steps: [],
};

const root = await mkdtemp(join(tmpdir(), "openbot-agent-terminal-e2e-"));
const home = join(root, "home");
const workspace = join(root, "workspace");
let agents: TerminalAgent[] = [
  { id: "agent-main", workspacePath: workspace },
  { id: "agent-deleted", workspacePath: workspace },
];
const outputs: TerminalOutput[] = [];
const exits: TerminalExit[] = [];
const text = new Map<string, string>();
const waiters = new Set<() => void>();

function notify(): void {
  for (const waiter of [...waiters]) waiter();
}

function until(check: () => boolean, label: string): Promise<void> {
  return new Promise((done, fail) => {
    const test = () => {
      if (!check()) return;
      clearTimeout(deadline);
      waiters.delete(test);
      done();
    };
    const deadline = setTimeout(() => {
      waiters.delete(test);
      fail(new Error(`No event for: ${label}`));
    }, WAIT_MS);
    waiters.add(test);
    test();
  });
}

const terminals = new AgentTerminals({
  agents: () => agents,
  platform: process.platform,
  environment: {
    PATH: process.env.PATH,
    HOME: home,
    SHELL: "/bin/sh",
    LANG: "C",
    TMUX: "/tmp/tmux-socket",
    ELECTRON_RUN_AS_NODE: "1",
    OPENBOT_DEV_INSTANCE: "dev",
    PORT: "5173",
  },
  sendOutput: (output) => {
    outputs.push(output);
    text.set(output.agentId, (text.get(output.agentId) ?? "") + output.data);
    notify();
  },
  sendExit: (exit) => {
    exits.push(exit);
    notify();
  },
});

const output = (agentId: string) => text.get(agentId) ?? "";

async function run(agentId: string, command: string, pattern: RegExp): Promise<RegExpExecArray> {
  const start = output(agentId).length;
  const found = () => pattern.exec(output(agentId).slice(start));
  terminals.write(agentId, `${command}\r`);
  await until(() => found() !== null, pattern.source);
  const match = found();
  if (!match) throw new Error(`No output for: ${pattern.source}`);
  return match;
}

async function step(name: string, body: () => Promise<unknown>): Promise<void> {
  process.stderr.write(`${name}\n`);
  const details = await body();
  report.steps.push({ name, passed: true, details });
}

async function holdShell(agentId: string, name: string): Promise<{ ended: Promise<number | null> }> {
  const fifo = join(root, `${name}.fifo`);
  assert.equal(spawnSync("mkfifo", [fifo]).status, 0, "mkfifo");
  const reader = spawn("cat", [fifo], { stdio: "ignore" });
  const ended = new Promise<number | null>((done, fail) => {
    const deadline = setTimeout(() => fail(new Error(`The shell of ${agentId} did not end`)), WAIT_MS);
    reader.once("exit", (code) => {
      clearTimeout(deadline);
      done(code);
    });
  });
  ended.catch(() => reader.kill());
  await run(agentId, `exec 3>'${fifo}'; echo HOLD-$((40+2))-${name}`, new RegExp(`HOLD-42-${name}`));
  return { ended };
}

try {
  if (process.platform === "win32") throw new Error("This E2E drives a POSIX shell. Run it on macOS or Linux.");
  await mkdir(home, { recursive: true });
  await mkdir(workspace, { recursive: true });

  await step("open starts a shell in the agent folder", async () => {
    const snapshot = await Effect.runPromise(terminals.open({ agentId: "agent-main", ...SIZE }));
    assert.equal(snapshot.running, true);
    const [, cwd] = await run("agent-main", "echo CWD-$((40+2))=$(pwd -P)", /CWD-42=(\S+)/);
    const expected = spawnSync("pwd", ["-P"], { cwd: workspace, encoding: "utf8" }).stdout.trim();
    assert.equal(cwd, expected);
    return { cwd: snapshot.cwd, running: snapshot.running };
  });

  await step("the shell environment drops host and dev variables", async () => {
    const [line] = await run(
      "agent-main",
      "echo ENV-$((40+2)):$TMUX:$ELECTRON_RUN_AS_NODE:$OPENBOT_DEV_INSTANCE:$PORT:$TERM:$TERM_PROGRAM:END",
      /ENV-42:[^\r\n]*:END/,
    );
    assert.equal(line, "ENV-42:::::xterm-256color:OpenBot:END");
    return { line };
  });

  await step("resize changes the shell size", async () => {
    terminals.resize("agent-main", { cols: 100, rows: 30 });
    const [, size] = await run("agent-main", "echo SIZE-$((40+2))-$(stty size | tr ' ' x)", /SIZE-42-(\d+x\d+)/);
    assert.equal(size, "30x100");
    return { size };
  });

  await step("large output arrives in bounded, ordered batches", async () => {
    const first = outputs.length;
    await run("agent-main", `head -c ${BIG_OUTPUT_BYTES} /dev/zero | tr '\\0' x; echo; echo BIG-$((40+2))`, /BIG-42/);
    const batch = outputs.slice(first).filter((entry) => entry.agentId === "agent-main");
    const largest = Math.max(...batch.map((entry) => entry.data.length));
    const ordered = batch.every((entry, index) => index === 0 || entry.seq === (batch[index - 1]?.seq ?? 0) + 1);
    const received = batch.reduce((sum, entry) => sum + (entry.data.match(/x/g)?.length ?? 0), 0);
    assert.ok(largest <= TERMINAL_OUTPUT_LIMIT, `largest event ${largest}`);
    assert.ok(ordered, "seq numbers are consecutive");
    assert.ok(received >= BIG_OUTPUT_BYTES, `received ${received} characters`);
    return { events: batch.length, largest, ordered, received };
  });

  await step("open again returns the scrollback without a new shell", async () => {
    const [, before] = await run("agent-main", "echo PID-$((40+2))-$$", /PID-42-(\d+)/);
    const snapshot = await Effect.runPromise(terminals.open({ agentId: "agent-main", ...SIZE }));
    const last = outputs.filter((entry) => entry.agentId === "agent-main").at(-1);
    assert.ok(snapshot.data.length <= TERMINAL_SCROLLBACK_LIMIT, `scrollback ${snapshot.data.length}`);
    assert.equal(snapshot.seq, last?.seq);
    assert.ok(snapshot.data.endsWith(last?.data ?? "\u0000"), "the scrollback ends with the last output");
    const [, after] = await run("agent-main", "echo PID-$((40+2))-$$", /PID-42-(\d+)/);
    assert.equal(after, before);
    return { scrollback: snapshot.data.length, seq: snapshot.seq, pid: after };
  });

  await step("an exit sends its code, and open starts a new shell", async () => {
    const [, before] = await run("agent-main", "echo PID-$((40+2))-$$", /PID-42-(\d+)/);
    terminals.write("agent-main", "exit 7\r");
    await until(() => exits.some((exit) => exit.agentId === "agent-main"), "exit event");
    assert.deepEqual(exits, [{ agentId: "agent-main", exitCode: 7 }]);
    const snapshot = await Effect.runPromise(terminals.open({ agentId: "agent-main", ...SIZE }));
    assert.equal(snapshot.running, true);
    const [, after] = await run("agent-main", "echo PID-$((40+2))-$$", /PID-42-(\d+)/);
    assert.notEqual(after, before);
    return { exitCode: 7, before, after };
  });

  await step("deleting an agent ends its shell, also when the shell ignores SIGHUP", async () => {
    await Effect.runPromise(terminals.open({ agentId: "agent-deleted", ...SIZE }));
    await run("agent-deleted", "trap '' HUP TERM; echo TRAP-$((40+2))", /TRAP-42/);
    const { ended } = await holdShell("agent-deleted", "deleted");
    const exitsBefore = exits.length;
    agents = agents.filter((agent) => agent.id !== "agent-deleted");
    const started = performance.now();
    await Effect.runPromise(terminals.agentsChanged());
    const code = await ended;
    const milliseconds = Math.round(performance.now() - started);
    assert.equal(code, 0);
    assert.equal(exits.length, exitsBefore, "a deleted agent sends no exit event");
    const reopened = await Effect.runPromiseExit(terminals.open({ agentId: "agent-deleted", ...SIZE }));
    assert.equal(reopened._tag, "Failure");
    assert.ok(String(reopened.cause).includes(sourceText("error.agent.terminalNoAgent")), "no-agent message");
    return { endedInMs: milliseconds, reopen: reopened._tag };
  });

  await step("dispose ends every shell", async () => {
    const { ended } = await holdShell("agent-main", "dispose");
    await Effect.runPromise(terminals.dispose());
    assert.equal(await ended, 0);
    return { ended: true };
  });

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await Effect.runPromise(terminals.dispose());
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exit();
