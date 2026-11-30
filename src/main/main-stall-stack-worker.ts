import { appendFileSync, mkdirSync, renameSync, statSync } from "node:fs";
import { Session } from "node:inspector/promises";
import { dirname } from "node:path";
import { workerData } from "node:worker_threads";
import { Schema } from "effect";
import { profileFrameLabel } from "./main-loop-profile";

const CHECK_INTERVAL_MS = 250;
const PAUSE_TIMEOUT_MS = 2_000;
const MAX_FRAMES = 40;
const BYTES_PER_MB = 1024 * 1024;

const CaptureSettings = Schema.Struct({
  beat: Schema.instanceOf(Int32Array),
  path: Schema.String,
  appRoot: Schema.String,
  maxBytes: Schema.Finite,
  stallMs: Schema.Finite,
  stalledRssBytes: Schema.Finite,
  runawayRssBytes: Schema.Finite,
  samples: Schema.Finite,
  sampleGapMs: Schema.Finite,
  episodeGapMs: Schema.Finite,
  maxEpisodes: Schema.Finite,
});

const decodeHeapUsage = Schema.decodeUnknownSync(Schema.Struct({ usedSize: Schema.Finite, totalSize: Schema.Finite }));

type Trigger = "stall" | "memory";

interface PausedFrame {
  functionName: string;
  url: string;
  location: { scriptId: string; lineNumber: number };
}

type StackSample =
  | { afterMs: number; heapUsedMb: number; heapTotalMb: number; frames: string[] }
  | { afterMs: number; paused: false };

type StackRecord =
  | { at: string; trigger: Trigger; stalledMs: number; rssMb: number; rssAfterMb: number; samples: StackSample[] }
  | { at: string; trigger: Trigger; failed: string };

const settings = Schema.decodeUnknownSync(CaptureSettings)(workerData);

function megabytes(bytes: number): number {
  return Math.round(bytes / BYTES_PER_MB);
}

function frameText(frame: PausedFrame, scriptUrls: ReadonlyMap<string, string>): string {
  return profileFrameLabel(
    {
      functionName: frame.functionName,
      url: frame.url || scriptUrls.get(frame.location.scriptId) || "",
      lineNumber: frame.location.lineNumber,
    },
    settings.appRoot,
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function appendRecord(record: StackRecord): void {
  mkdirSync(dirname(settings.path), { recursive: true });
  const size = (() => {
    try {
      return statSync(settings.path).size;
    } catch {
      return 0;
    }
  })();
  if (size >= settings.maxBytes) renameSync(settings.path, `${settings.path}.1`);
  appendFileSync(settings.path, `${JSON.stringify(record)}\n`);
}

function waitForPause(session: Session): Promise<PausedFrame[] | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      session.off("Debugger.paused", paused);
      resolve(null);
    }, PAUSE_TIMEOUT_MS);
    function paused(message: { params: { callFrames: PausedFrame[] } }): void {
      clearTimeout(timer);
      resolve(message.params.callFrames);
    }
    session.once("Debugger.paused", paused);
  });
}

async function sampleStack(
  session: Session,
  scriptUrls: ReadonlyMap<string, string>,
  startedAt: number,
): Promise<StackSample> {
  const pause = waitForPause(session);
  await session.post("Debugger.pause");
  const frames = await pause;
  if (frames === null) return { afterMs: Date.now() - startedAt, paused: false };
  try {
    const heap = decodeHeapUsage(await session.post("Runtime.getHeapUsage"));
    return {
      afterMs: Date.now() - startedAt,
      heapUsedMb: megabytes(heap.usedSize),
      heapTotalMb: megabytes(heap.totalSize),
      frames: frames.slice(0, MAX_FRAMES).map((frame) => frameText(frame, scriptUrls)),
    };
  } finally {
    await session.post("Debugger.resume");
  }
}

async function captureEpisode(trigger: Trigger, stalledMs: number, rssBytes: number): Promise<void> {
  const startedAt = Date.now();
  const session = new Session();
  session.connectToMainThread();
  const samples: StackSample[] = [];
  const scriptUrls = new Map<string, string>();
  session.on("Debugger.scriptParsed", (message: { params: { scriptId: string; url: string } }) => {
    if (message.params.url) scriptUrls.set(message.params.scriptId, message.params.url);
  });
  try {
    await session.post("Debugger.enable");
    for (let index = 0; index < settings.samples; index += 1) {
      if (index > 0) await delay(settings.sampleGapMs);
      samples.push(await sampleStack(session, scriptUrls, startedAt));
    }
  } finally {
    await session.post("Debugger.disable").catch(() => undefined);
    session.disconnect();
  }
  appendRecord({
    at: new Date(startedAt).toISOString(),
    trigger,
    stalledMs,
    rssMb: megabytes(rssBytes),
    rssAfterMb: megabytes(process.memoryUsage.rss()),
    samples,
  });
}

let lastBeat = Atomics.load(settings.beat, 0);
let lastBeatChangeAt = Date.now();
let lastEpisodeAt = Number.NEGATIVE_INFINITY;
let episodes = 0;
let capturing = false;

function triggerFor(stalledMs: number, rssBytes: number): Trigger | null {
  if (stalledMs >= settings.stallMs && rssBytes >= settings.stalledRssBytes) return "stall";
  if (rssBytes >= settings.runawayRssBytes) return "memory";
  return null;
}

setInterval(() => {
  const now = Date.now();
  const beat = Atomics.load(settings.beat, 0);
  if (beat !== lastBeat) {
    lastBeat = beat;
    lastBeatChangeAt = now;
  }
  if (capturing || episodes >= settings.maxEpisodes || now - lastEpisodeAt < settings.episodeGapMs) return;
  const stalledMs = now - lastBeatChangeAt;
  const rssBytes = process.memoryUsage.rss();
  const trigger = triggerFor(stalledMs, rssBytes);
  if (trigger === null) return;
  capturing = true;
  episodes += 1;
  lastEpisodeAt = now;
  captureEpisode(trigger, stalledMs, rssBytes)
    .catch((cause: unknown) =>
      appendRecord({
        at: new Date(now).toISOString(),
        trigger,
        failed: cause instanceof Error ? cause.name : "unknown",
      }),
    )
    .catch(() => undefined)
    .finally(() => {
      capturing = false;
    });
}, CHECK_INTERVAL_MS);
