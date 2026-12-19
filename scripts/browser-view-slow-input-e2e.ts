import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { Deferred, Effect } from "effect";
import type { BrowserScreencastFrame, BrowserViewportInput } from "../src/backend/browser-cdp";
import { BrowserViewGateway } from "../src/main/browser-view-gateway";

const OUT = resolve(import.meta.dirname, "../.openbot-build/browser-view-slow-input-e2e");
const FRAME_SPACING_MS = 2;
const FRAMES_WHILE_INPUT_WAITS = 300;
const FRAMES_WHILE_INPUT_HANGS = 5_000;
const REMEMBERED_FRAME_LIMIT = 4096;
const LAG_REASON = "The live view fell too far behind.";
const WHEEL_STEPS_EACH_WAY = 60;
const WHEEL_STEP_DELTA = 20;
const WHEEL_STEP_SPACING_MS = 16;
const SLOW_WHEEL_MS = 50;

interface ViewRun {
  framesSent: number;
  framesReceived: number;
  closed: { code: number; reason: string } | null;
  dispatched: BrowserViewportInput[];
  receivedSequences?: number[];
}

interface WheelBurstRun {
  wheelsSent: number;
  wheelsDispatched: number;
  downDeltaY: number;
  upDeltaY: number;
  mixedDirections: number;
  wheelsAfterClickSent: number;
}

interface Report {
  passed: boolean;
  wheelBurst?: WheelBurstRun;
  typing?: { keyToDrawMs: number; olderFrames: number; recoveredFrames: number[] };
  slowInputWithAcks?: ViewRun;
  noAcks?: ViewRun;
  hungInputWithAcks?: ViewRun;
  queuedClickX?: number;
}

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function runView(options: {
  ack: boolean;
  holdFirstInput: boolean;
  checkRepeats?: boolean;
  frames?: number;
}): Promise<ViewRun> {
  const release = Deferred.makeUnsafe<void>();
  const firstInput = Promise.withResolvers<void>();
  const dispatched: BrowserViewportInput[] = [];
  let emit: ((frame: BrowserScreencastFrame) => void) | null = null;
  const gateway = new BrowserViewGateway({
    authenticate: (token) => (token === "member-token" ? { id: "member" } : null),
    browser: {
      startView: (_tabId, onFrame) =>
        Effect.sync(() => {
          emit = onFrame;
          return () => Effect.void;
        }),
      dispatchViewInput: (_tabId, input) =>
        Effect.suspend(() => {
          dispatched.push(input);
          firstInput.resolve();
          return dispatched.length === 1 && options.holdFirstInput ? Deferred.await(release) : Effect.void;
        }),
      copyViewSelection: () => Effect.succeed(null),
      answerViewDialog: () => Effect.void,
    },
  });
  const view = gateway.createSession({ memberId: "member", teamSessionId: "team-session", tabId: "tab" });
  const server = createServer();
  server.on("upgrade", (request, socket, head) =>
    gateway.handleUpgrade(request, socket, head, new URL(request.url ?? "/", "http://127.0.0.1")),
  );
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  assert.ok(address !== null && typeof address === "object", "The test server listens on a port.");
  const client = new WebSocket(`ws://127.0.0.1:${address.port}${view.streamPath}?frameAck=1`, [
    "openbot-token.member-token",
  ]);
  client.binaryType = "arraybuffer";
  const run: ViewRun = { framesSent: 0, framesReceived: 0, closed: null, dispatched };
  if (options.checkRepeats) run.receivedSequences = [];
  let lastSequence = 0;
  let firstFrame: () => void = () => undefined;
  const firstFrameArrived = new Promise<void>((done) => {
    firstFrame = done;
  });
  let ending = false;
  client.addEventListener("close", (event) => {
    firstInput.resolve();
    if (!ending) run.closed = { code: event.code, reason: event.reason };
  });
  client.addEventListener("message", (event) => {
    if (!(event.data instanceof ArrayBuffer)) return;
    lastSequence = new DataView(event.data).getUint32(4);
    run.framesReceived += 1;
    if (lastSequence <= 6) run.receivedSequences?.push(lastSequence);
    firstFrame();
    if (options.ack) client.send(JSON.stringify({ type: "ack", sequence: lastSequence }));
  });
  await new Promise<void>((done) => client.addEventListener("open", () => done()));
  while (!emit) await pause(1);
  const sendFrame = (width: number, imageId = options.ack ? run.framesSent + 1 : 1) => {
    run.framesSent += 1;
    emit?.({ sequence: run.framesSent, width, height: 100, image: new Uint8Array(16).fill(imageId) });
  };

  sendFrame(100);
  await firstFrameArrived;
  client.send(JSON.stringify({ type: "key", action: "down", key: "Enter", code: "Enter", text: "\r", modifiers: 0 }));
  client.send(
    JSON.stringify({
      type: "pointer",
      action: "down",
      x: 0.5,
      y: 0.5,
      sequence: lastSequence,
      button: "left",
      clickCount: 1,
      modifiers: 0,
    }),
  );
  if (options.checkRepeats) {
    const inputDeadline = setTimeout(firstInput.resolve, 5_000);
    await firstInput.promise;
    clearTimeout(inputDeadline);
    if (dispatched.length === 0) {
      client.close();
      server.close();
      throw new Error("The first input did not reach the page.");
    }
    sendFrame(100, 1);
    sendFrame(100, 1);
    sendFrame(200, 1);
    sendFrame(200, 2);
    sendFrame(100, 1);
  }
  for (let index = 0; index < (options.frames ?? FRAMES_WHILE_INPUT_WAITS) && !run.closed; index += 1) {
    sendFrame(200);
    await pause(FRAME_SPACING_MS);
  }
  if (!options.ack) {
    const deadline = Date.now() + 180_000;
    while (!run.closed && Date.now() < deadline) {
      sendFrame(200);
      await pause(50);
    }
  }
  Deferred.doneUnsafe(release, Effect.void);
  const settled = Date.now() + 2_000;
  while (options.holdFirstInput && !run.closed && dispatched.length < 2 && Date.now() < settled) await pause(5);
  ending = true;
  client.close();
  server.close();
  return run;
}

async function openInputView(onInput: (input: BrowserViewportInput) => Promise<void>) {
  const started = Promise.withResolvers<(frame: BrowserScreencastFrame) => void>();
  const gateway = new BrowserViewGateway({
    authenticate: (token) => (token === "member-token" ? { id: "member" } : null),
    browser: {
      startView: (_tabId, onFrame) =>
        Effect.sync(() => {
          started.resolve(onFrame);
          return () => Effect.void;
        }),
      dispatchViewInput: (_tabId, input) => Effect.promise(() => onInput(input)),
      copyViewSelection: () => Effect.succeed(null),
      answerViewDialog: () => Effect.void,
    },
  });
  const view = gateway.createSession({ memberId: "member", teamSessionId: "team-session", tabId: "tab" });
  const server = createServer();
  server.on("upgrade", (request, socket, head) =>
    gateway.handleUpgrade(request, socket, head, new URL(request.url ?? "/", "http://127.0.0.1")),
  );
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  assert.ok(address !== null && typeof address === "object", "The test server listens on a port.");
  const client = new WebSocket(`ws://127.0.0.1:${address.port}${view.streamPath}?frameAck=1`, [
    "openbot-token.member-token",
  ]);
  client.binaryType = "arraybuffer";
  await new Promise<void>((done) => client.addEventListener("open", () => done()));
  const emit = await started.promise;
  return { client, emit, server };
}

async function runTyping() {
  const frameBytes = 390_000;
  const bytesPerMs = 3900;
  let sequence = 0;
  let echo = 0;
  let burst = 0;
  const { client, emit, server } = await openInputView(async (input) => {
    if (input.type !== "key") return;
    if (input.action === "char") {
      clearInterval(animation);
      echo = sendFrame();
    } else if (input.action === "up") {
      burst = sequence;
      for (let i = 0; i < 4; i++) sendFrame();
    }
  });
  const sendFrame = () => {
    sequence++;
    emit({ sequence, width: 1280, height: 800, image: new Uint8Array(frameBytes).fill(sequence) });
    return sequence;
  };
  const animation = setInterval(sendFrame, 33);
  const done = Promise.withResolvers<void>();
  const deadline = setTimeout(() => done.reject(new Error("The live view stopped during typing.")), 10_000);
  let link = Promise.resolve();
  let draws = 0;
  let pressed = 0;
  let keyToDrawMs = 0;
  let olderFrames = 0;
  let fastDraws = 0;
  const recoveredFrames: number[] = [];
  const key = (action: "char" | "up") =>
    client.send(
      JSON.stringify({ type: "key", action, key: "a", code: "KeyA", text: action === "char" ? "a" : "", modifiers: 0 }),
    );
  client.addEventListener("message", (event) => {
    if (!(event.data instanceof ArrayBuffer)) return;
    const frame = new DataView(event.data);
    const drawn = frame.getUint32(4);
    link = link
      .then(async () => {
        if (!keyToDrawMs) await pause(frame.byteLength / bytesPerMs);
        client.send(JSON.stringify({ type: "ack", sequence: drawn }));
        if (burst) {
          recoveredFrames.push(drawn - burst);
          if (drawn === burst + 4) done.resolve();
        } else if (keyToDrawMs) {
          if (++fastDraws === 10) key("up");
          else sendFrame();
        } else if (drawn === echo) {
          keyToDrawMs = performance.now() - pressed;
          sendFrame();
        } else if (++draws === 8) {
          pressed = performance.now();
          key("char");
        } else if (pressed) olderFrames++;
      })
      .catch(done.reject);
  });
  try {
    await done.promise;
    return { keyToDrawMs, olderFrames, recoveredFrames };
  } finally {
    clearTimeout(deadline);
    clearInterval(animation);
    client.close();
    server.close();
  }
}

async function runWheelBurst(): Promise<WheelBurstRun> {
  const dispatched: { input: BrowserViewportInput; startedAt: number }[] = [];
  const clicked = Promise.withResolvers<void>();
  const { client, emit, server } = await openInputView(async (input) => {
    dispatched.push({ input, startedAt: performance.now() });
    if (input.type === "pointer" && input.action === "down") clicked.resolve();
    if (input.type === "pointer" && input.action === "wheel") await pause(SLOW_WHEEL_MS);
  });
  const firstFrame = Promise.withResolvers<number>();
  client.addEventListener("message", (event) => {
    if (!(event.data instanceof ArrayBuffer)) return;
    const sequence = new DataView(event.data).getUint32(4);
    client.send(JSON.stringify({ type: "ack", sequence }));
    firstFrame.resolve(sequence);
  });
  emit({ sequence: 1, width: 1000, height: 1000, image: new Uint8Array(16).fill(1) });
  const sequence = await firstFrame.promise;
  const pointer = (action: "wheel" | "down", deltaY: number) =>
    JSON.stringify({
      type: "pointer",
      action,
      x: 0.5,
      y: 0.5,
      sequence,
      button: "left",
      clickCount: 1,
      deltaX: 0,
      deltaY,
      modifiers: 0,
    });
  for (const direction of [1, -1]) {
    for (let step = 0; step < WHEEL_STEPS_EACH_WAY; step += 1) {
      client.send(pointer("wheel", direction * WHEEL_STEP_DELTA));
      await pause(WHEEL_STEP_SPACING_MS);
    }
  }
  const clickSentAt = performance.now();
  client.send(pointer("down", 0));
  await clicked.promise;
  client.close();
  server.close();
  const wheels = dispatched.flatMap(({ input, startedAt }) =>
    input.type === "pointer" && input.action === "wheel" ? [{ deltaY: input.deltaY, startedAt }] : [],
  );
  return {
    wheelsSent: WHEEL_STEPS_EACH_WAY * 2,
    wheelsDispatched: wheels.length,
    downDeltaY: wheels.filter((wheel) => wheel.deltaY > 0).reduce((sum, wheel) => sum + wheel.deltaY, 0),
    upDeltaY: wheels.filter((wheel) => wheel.deltaY < 0).reduce((sum, wheel) => sum + wheel.deltaY, 0),
    mixedDirections: wheels.filter((wheel) => wheel.deltaY === 0).length,
    wheelsAfterClickSent: wheels.filter((wheel) => wheel.startedAt > clickSentAt).length,
  };
}

const report: Report = { passed: false };
try {
  report.typing = await runTyping();
  assert.ok(report.typing.olderFrames <= 1, "The typed letter waits for at most one older frame on a slow link.");
  assert.deepEqual(report.typing.recoveredFrames, [1, 2, 3, 4], "Fast delivery resumes after the link recovers.");
  report.slowInputWithAcks = await runView({ ack: true, holdFirstInput: true, checkRepeats: true });
  assert.deepEqual(
    report.slowInputWithAcks.receivedSequences,
    [1, 4, 5, 6],
    "The host skips repeats of a drawn frame and sends a new size or new image.",
  );
  assert.equal(report.slowInputWithAcks.closed, null, "A viewer that acknowledges each frame keeps its view open.");
  assert.ok(
    report.slowInputWithAcks.framesReceived > 200,
    "Frames continue to reach the viewer while a key waits for the page.",
  );
  const click = report.slowInputWithAcks.dispatched[1];
  assert.ok(click?.type === "pointer", "The click that waited behind the key reaches the page.");
  report.queuedClickX = click.x;
  assert.equal(click.x, 50, "The click uses the size of the frame that it was made on.");

  report.noAcks = await runView({ ack: false, holdFirstInput: false });
  assert.equal(report.noAcks.closed?.reason, LAG_REASON, "A viewer that stops acknowledging frames is closed.");

  report.hungInputWithAcks = await runView({ ack: true, holdFirstInput: true, frames: FRAMES_WHILE_INPUT_HANGS });
  assert.equal(
    report.hungInputWithAcks.closed?.reason,
    LAG_REASON,
    "A view whose input never reaches the page closes when its frame list is full.",
  );
  assert.equal(
    report.hungInputWithAcks.framesReceived,
    REMEMBERED_FRAME_LIMIT + 1,
    "The viewer receives the frame that exceeds the limit and no later frames.",
  );

  report.wheelBurst = await runWheelBurst();
  const total = WHEEL_STEPS_EACH_WAY * WHEEL_STEP_DELTA;
  assert.equal(report.wheelBurst.downDeltaY, total, "Combined wheel steps keep the full scroll down.");
  assert.equal(report.wheelBurst.upDeltaY, -total, "A reversed scroll stays separate and keeps its full distance.");
  assert.equal(report.wheelBurst.mixedDirections, 0, "Wheel steps in opposite directions are never combined.");
  assert.ok(
    report.wheelBurst.wheelsDispatched < report.wheelBurst.wheelsSent,
    "Wheel steps that wait behind a slow page are combined.",
  );
  assert.ok(
    report.wheelBurst.wheelsAfterClickSent <= 1,
    "A click waits behind at most one combined wheel step, not the whole scroll.",
  );

  report.passed = true;
} finally {
  await mkdir(OUT, { recursive: true });
  await writeFile(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}
process.stdout.write(`browser-view-slow-input-e2e passed: ${resolve(OUT, "report.json")}\n`);
