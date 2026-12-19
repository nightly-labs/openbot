import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { connect, createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { CuaDriverActionTap } from "../src/main/cua-driver-action-tap";
import { CuaDriverDaemonClient } from "../src/main/cua-driver-daemon-client";
import { CuaDriverRuntime } from "../src/main/cua-driver-runtime";

const stalled = "a timed-out ScreenCaptureKit worker is still blocked after 2197900 ms";
const timedOut = "ScreenCaptureKit capture timed out after 5000 ms";
const title = "✅ cua-driver 0.73.7 on macos — ok\n  ⏭ screen_capture_capability: not probed";

function driver(path: string, generation: string) {
  let release: (() => void) | null = null;
  let control = "";
  const server = createServer((socket) => {
    const lines = createInterface({ input: socket });
    lines.on("line", (line) => {
      const request = JSON.parse(line);
      if (!isDynamicRecord(request)) throw new Error("Missing driver request");
      const args = isDynamicRecord(request.args) ? request.args : {};
      const respond = (result: unknown) => socket.write(`${JSON.stringify({ ok: true, result })}\n`);
      const reply = (structuredContent: unknown, text = "read") =>
        respond({ structuredContent, content: [{ type: "text", text }] });
      if (request.method === "session_begin") {
        control = String(request.session_id);
        respond({ session_begin: true });
      } else if (request.name === "health_report") {
        reply(
          {
            schema_version: "1",
            overall: "ok",
            checks: [
              { name: "tcc_screen_recording", status: "pass" },
              { name: "screen_capture_capability", status: "skip" },
            ],
          },
          title,
        );
      } else if (request.name === "get_desktop_state" && args.fault) {
        respond({ isError: true, content: [{ type: "text", text: `Desktop screenshot failed: ${args.fault}` }] });
      } else if (request.name === "get_window_state" && args.fault) {
        reply({
          window_id: 42,
          pid: 1,
          tree_markdown: "AXWindow",
          screenshot_error: { code: "px_capture_unavailable", reason: args.fault },
        });
      } else if (request.name === "run_steps") {
        reply({ observation: { state: { screenshot_error: { code: "px_capture_unavailable", reason: stalled } } } });
      } else if (request.name === "type_text") {
        process.stdout.write("typed\n");
        release = () => reply({ generation });
      } else if (request.name === "release") {
        release?.();
        release = null;
        reply({ generation });
      } else {
        reply({ generation, control, window_id: 42, screenshot_width: 800 }, stalled);
      }
    });
  });
  server.listen(path);
}

async function exercise(platform: "darwin" | "linux") {
  const directory = await mkdtemp(join(tmpdir(), "ob-sck-"));
  const tap = new CuaDriverActionTap();
  const typed = Promise.withResolvers<void>();
  const deferred = Promise.withResolvers<void>();
  const restarting = Promise.withResolvers<void>();
  const diagnostics: string[] = [];
  let active = true;
  let starts = 0;
  let refreshes = 0;
  let writes = 0;
  const runtime = new CuaDriverRuntime({
    platform,
    supported: true,
    executable: process.execPath,
    hostBundleId: "test.openbot",
    endpoint: { kind: "unix-socket", directory },
    stateDirectory: join(directory, "state"),
    actionTap: tap,
    computerInUse: () => {
      if (active) deferred.resolve();
      return active;
    },
    readPermissions: async () => [
      { id: "screen-recording", granted: true },
      { id: "accessibility", granted: true },
    ],
    onDiagnostic: (message) => {
      diagnostics.push(message);
      if (message.includes("restarting the idle")) restarting.resolve();
    },
    spawnProcess: (command, args, options) => {
      const child = spawn(command, [import.meta.path, "--driver", String(args[2]), String(++starts)], options);
      child.stdout?.on("data", (chunk: Buffer) => {
        if (chunk.toString().includes("typed")) {
          writes++;
          typed.resolve();
        }
      });
      return child;
    },
  });
  const reader = new CuaDriverDaemonClient(() => runtime.tapAddress(), "read", {
    timeoutMs: 15000,
    maxResponseBytes: 2 ** 20,
  });
  const writer = new CuaDriverDaemonClient(() => runtime.tapAddress(), "write", {
    timeoutMs: 15000,
    maxResponseBytes: 2 ** 20,
  });
  async function call(tool: string, fault?: string) {
    const answer = await Effect.runPromise(reader.call(tool, fault ? { fault } : {}));
    assert(answer.ok && isDynamicRecord(answer.result));
    return answer.result;
  }
  async function health(expected: string) {
    const result = await call("health_report");
    const report = result.structuredContent;
    assert(isDynamicRecord(report));
    assert.equal(report.overall, expected);
    assert(Array.isArray(report.checks));
    assert.equal(report.checks[0].status, "pass");
    assert.equal(report.checks[1].status, expected === "ok" ? "skip" : "fail");
    assert(Array.isArray(result.content));
    assert(result.content[0].text.includes(`— ${expected}`));
  }
  try {
    await Effect.runPromise(runtime.warmUp());
    assert.equal(runtime.lastState.status, "ready");
    runtime.onMcpServerChanged(() => refreshes++);
    const address = runtime.computerUseAddress("local");
    assert(address);
    const control = connect(address);
    const acknowledged = once(control, "data");
    control.write('{"method":"session_begin","session_id":"local-control"}\n');
    await acknowledged;
    await call("get_window_state", "window unavailable");
    await health("ok");
    await call("run_steps");
    await health(platform === "darwin" ? "degraded" : "ok");
    await call("get_window_state");
    await health("ok");
    await call("get_desktop_state", timedOut);
    await health(platform === "darwin" ? "degraded" : "ok");
    await call("get_desktop_state");
    await health("ok");
    runtime.agentTurnStarted("local", "task");
    const response = await call("get_window_state", stalled);
    assert(isDynamicRecord(response.structuredContent));
    assert.equal(response.structuredContent.tree_markdown, "AXWindow");
    assert.deepEqual(response.structuredContent.screenshot_error, { code: "px_capture_unavailable", reason: stalled });
    if (platform === "linux") {
      await health("ok");
      return { platform, starts, refreshes };
    }
    await health("degraded");
    assert.equal(tap.idle(), false);
    const typing = Effect.runPromise(writer.call("type_text", {}));
    await typed.promise;
    runtime.agentTurnEnded("local", "task");
    assert.equal(tap.idle(), false);
    await deferred.promise;
    assert.equal(starts, 1);
    await call("release");
    assert((await typing).ok);
    await call("get_desktop_state", stalled);
    active = false;
    await restarting.promise;
    assert(tap.paused);
    const newcomer = new CuaDriverDaemonClient(() => runtime.tapAddress(), "new", {
      timeoutMs: 15000,
      maxResponseBytes: 2 ** 20,
    });
    const arriving = Effect.runPromise(newcomer.call("list_windows", {}));
    const fresh = await call("get_window_state");
    const concurrent = await arriving;
    assert(concurrent.ok && isDynamicRecord(concurrent.result) && isDynamicRecord(concurrent.result.structuredContent));
    assert.equal(concurrent.result.structuredContent.generation, "2");
    await Effect.runPromise(newcomer.close());
    assert(isDynamicRecord(fresh.structuredContent));
    assert.equal(fresh.structuredContent.generation, "2");
    assert.equal(fresh.structuredContent.control, "local-control");
    assert(!control.destroyed);
    assert.equal(runtime.computerUseAddress("local"), address);
    assert.equal(runtime.lastState.status, "ready");
    assert.equal(refreshes, 0);
    await call("get_desktop_state", stalled);
    await call("get_window_state");
    await health("degraded");
    await call("get_desktop_state");
    await health("ok");
    assert.equal(starts, 2);
    assert.equal(writes, 1);
    assert.equal(diagnostics.filter((message) => message.includes("restarting the idle")).length, 1);
    return { platform, starts, refreshes, writes, controlPreserved: !control.destroyed };
  } finally {
    await Effect.runPromise(reader.close());
    await Effect.runPromise(writer.close());
    await Effect.runPromise(runtime.stop());
    await rm(directory, { force: true, recursive: true });
  }
}

if (process.argv[2] === "--driver") {
  driver(String(process.argv[3]), String(process.argv[4]));
} else {
  const deadline = setTimeout(() => {
    throw new Error("Capture recovery did not complete");
  }, 30000);
  try {
    const report = [await exercise("darwin"), await exercise("linux")];
    const out = resolve(import.meta.dirname, "../.openbot-build/computer-use-capture-recovery");
    await mkdir(out, { recursive: true });
    await writeFile(join(out, "report.json"), JSON.stringify(report, null, 2));
    process.stdout.write(`${JSON.stringify(report)}\n`);
  } finally {
    clearTimeout(deadline);
  }
}
