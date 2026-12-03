import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { connect, createServer, type Server, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { ComputerUseDisplayAwake } from "../src/main/computer-use-display-awake";
import { CuaDriverActionTap } from "../src/main/cua-driver-action-tap";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build/computer-use-display-wake-e2e");
const UNLOCK_AFTER_MS = 300;
const WAKE_LIMIT_MS = 2_000;
const SECOND_AGENT_DELAY_MS = 50;

interface FakeDaemon {
  server: Server;
  received: { line: string; at: number }[];
}

function fakeDaemon(path: string): Promise<FakeDaemon> {
  const received: FakeDaemon["received"] = [];
  const server = createServer((socket) => {
    let pending = "";
    socket.on("data", (chunk) => {
      pending += chunk.toString("utf8");
      let newline = pending.indexOf("\n");
      while (newline >= 0) {
        const line = pending.slice(0, newline);
        pending = pending.slice(newline + 1);
        received.push({ line, at: Date.now() });
        const request = JSON.parse(line);
        const result = request.method === "list" ? { tools: [] } : { content: [], echo: request.name };
        socket.write(`${JSON.stringify({ ok: true, result })}\n`);
        newline = pending.indexOf("\n");
      }
    });
  });
  return new Promise((done) => server.listen(path, () => done({ server, received })));
}

class LineClient {
  readonly #socket: Socket;
  readonly answers: { line: string; at: number }[] = [];
  #pending = "";

  constructor(path: string) {
    this.#socket = connect(path);
    this.#socket.on("data", (chunk) => {
      this.#pending += chunk.toString("utf8");
      let newline = this.#pending.indexOf("\n");
      while (newline >= 0) {
        this.answers.push({ line: this.#pending.slice(0, newline), at: Date.now() });
        this.#pending = this.#pending.slice(newline + 1);
        newline = this.#pending.indexOf("\n");
      }
    });
  }

  send(requests: object[]): void {
    this.#socket.write(requests.map((request) => `${JSON.stringify(request)}\n`).join(""));
  }

  waitForAnswers(count: number): Promise<void> {
    return new Promise((done, fail) => {
      const timer = setTimeout(
        () => fail(new Error(`Waited for ${count} answers, got ${this.answers.length}`)),
        10_000,
      );
      const poll = setInterval(() => {
        if (this.answers.length < count) return;
        clearTimeout(timer);
        clearInterval(poll);
        done();
      }, 10);
    });
  }

  close(): void {
    this.#socket.destroy();
  }
}

interface CaseResult {
  name: string;
  wakes: number;
  holds: number;
  sentAt: number;
  firstForwardMs: number;
  forwarded: string[];
  answered: string[];
  laterCallForwardMs: number | null;
  secondAgentWaitedForWake: boolean | null;
}

async function runCase(
  work: string,
  name: string,
  lock: "none" | "until-wake" | "password",
  laterCall: boolean,
  secondAgent = false,
): Promise<CaseResult> {
  let locked = lock !== "none";
  let wakes = 0;
  let holds = 0;
  const displayAwake = new ComputerUseDisplayAwake({
    turnRunning: () => true,
    start: () => ++holds,
    stop: () => undefined,
    screen: {
      locked: () => locked,
      wake: () => {
        wakes += 1;
        if (lock === "until-wake")
          setTimeout(() => {
            locked = false;
          }, UNLOCK_AFTER_MS);
      },
    },
  });
  const tap = new CuaDriverActionTap();
  tap.onToolCall(() => displayAwake.noteToolCall());
  const daemon = await fakeDaemon(join(work, `${name}-driver.sock`));
  const tapPath = join(work, `${name}-tap.sock`);
  await Effect.runPromise(tap.listen({ upstream: join(work, `${name}-driver.sock`), tap: tapPath }));
  const client = new LineClient(tapPath);
  const otherClient = secondAgent ? new LineClient(tapPath) : null;
  try {
    const requests = [
      { method: "call", name: "get_window_state", args: { pid: 42, window_id: 7 } },
      { method: "list" },
      { method: "call", name: "click", args: { pid: 42, window_id: 7, x: 10, y: 10 } },
    ];
    const sentAt = Date.now();
    client.send(requests);
    const otherCall = { method: "call", name: "get_window_state", args: { pid: 43, window_id: 8 } };
    if (otherClient) setTimeout(() => otherClient.send([otherCall]), SECOND_AGENT_DELAY_MS);
    await client.waitForAnswers(requests.length);
    let secondAgentWaitedForWake: boolean | null = null;
    if (otherClient) {
      await otherClient.waitForAnswers(1);
      const firstAt = daemon.received[0]?.at ?? 0;
      const otherAt = daemon.received.find((entry) => JSON.parse(entry.line).args?.pid === 43)?.at ?? 0;
      secondAgentWaitedForWake = otherAt >= firstAt;
    }
    let laterCallForwardMs: number | null = null;
    if (laterCall) {
      const laterAt = Date.now();
      client.send([{ method: "call", name: "type_text", args: { pid: 42, window_id: 7, text: "a" } }]);
      await client.waitForAnswers(requests.length + 1);
      laterCallForwardMs = (daemon.received.at(-1)?.at ?? laterAt) - laterAt;
    }
    return {
      name,
      wakes,
      holds,
      sentAt,
      firstForwardMs: (daemon.received[0]?.at ?? sentAt) - sentAt,
      forwarded: daemon.received.map((entry) => JSON.parse(entry.line).name ?? JSON.parse(entry.line).method),
      answered: client.answers.map((entry) => JSON.parse(entry.line).result.echo ?? "list"),
      laterCallForwardMs,
      secondAgentWaitedForWake,
    };
  } finally {
    client.close();
    otherClient?.close();
    displayAwake.release();
    await Effect.runPromise(tap.close());
    daemon.server.close();
  }
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const work = await mkdtemp(join(tmpdir(), "openbot-display-wake-"));
  const order = ["get_window_state", "list", "click"];
  const report: { cases: CaseResult[]; passed: boolean } = { cases: [], passed: false };
  try {
    const unlocked = await runCase(work, "unlocked", "none", false);
    report.cases.push(unlocked);
    assert.equal(unlocked.wakes, 0, "An unlocked Mac gets no wake.");
    assert.ok(unlocked.firstForwardMs < 100, `An unlocked call is not held: ${unlocked.firstForwardMs} ms`);
    assert.deepEqual(unlocked.forwarded, order);

    const wakes = await runCase(work, "wakes", "until-wake", true, true);
    report.cases.push(wakes);
    assert.equal(wakes.wakes, 1, "The first locked call wakes the display once.");
    assert.equal(wakes.holds, 1, "One display hold for all calls.");
    assert.ok(
      wakes.firstForwardMs >= UNLOCK_AFTER_MS - 20 && wakes.firstForwardMs < WAKE_LIMIT_MS,
      `The call waits until the session unlocks: ${wakes.firstForwardMs} ms`,
    );
    assert.deepEqual(wakes.forwarded.slice(0, 3), order, "Held lines keep their order.");
    assert.deepEqual(wakes.answered.slice(0, 3), ["get_window_state", "list", "click"], "Answers match their calls.");
    assert.ok((wakes.laterCallForwardMs ?? 0) < 100, "A later call during the hold is not held.");
    assert.equal(wakes.secondAgentWaitedForWake, true, "A second agent's call during the wake also waits for it.");

    const password = await runCase(work, "password", "password", true);
    report.cases.push(password);
    assert.equal(password.wakes, 1, "A Mac that stays locked gets one wake.");
    assert.ok(
      password.firstForwardMs >= WAKE_LIMIT_MS - 50 && password.firstForwardMs < WAKE_LIMIT_MS + 1_000,
      `A Mac that stays locked waits at most about 2 s: ${password.firstForwardMs} ms`,
    );
    assert.deepEqual(password.forwarded.slice(0, 3), order, "The driver still gets the calls and answers them.");
    assert.ok((password.laterCallForwardMs ?? 0) < 100, "A later call does not wait again.");
    report.passed = true;
  } finally {
    writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
    await rm(work, { recursive: true, force: true });
  }
  process.stdout.write(`Computer Use display wake e2e passed. Report: ${join(OUT, "report.json")}\n`);
}

await main();
