import { appendFileSync, mkdirSync, renameSync, statSync } from "node:fs";
import { Session } from "node:inspector/promises";
import { dirname } from "node:path";
import { workerData } from "node:worker_threads";
import { Schema } from "effect";
import { profileFrameLabel } from "./main-loop-profile";

const CHECK_INTERVAL_MS = 250;
const PAUSE_TIMEOUT_MS = 2_000;
const STEP_TIMEOUT_MS = 2_000;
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

type CaptureStep = "connect" | "enable" | "heap" | "resume" | "disable";

class CaptureStepFailed extends Error {
  readonly step: CaptureStep;

  constructor(step: CaptureStep) {
    super(`The ${step} step of the stack capture failed.`);
    this.step = step;
  }
}

interface PausedFrame {
  functionName: string;
  url: string;
  location: { scriptId: string; lineNumber: number };
}

type StackSample =
  | { afterMs: number; heapUsedMb: number | null; heapTotalMb: number | null; frames: string[] }
  | { afterMs: number; paused: false };

interface StackRecord {
  at: string;
  trigger: Trigger;
  stalledMs: number;
  rssMb: number;
  rssAfterMb: number;
  samples: StackSample[];
  failed?: CaptureStep | "unknown";
}

type NextPause = () => Promise<PausedFrame[] | null>;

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

function withDeadline<T>(step: CaptureStep, promise: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new CaptureStepFailed(step)), STEP_TIMEOUT_MS);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        reject(new CaptureStepFailed(step));
      },
    );
  });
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

function resumeUnclaimedPauses(session: Session): NextPause {
  let claim: ((frames: PausedFrame[]) => void) | null = null;
  session.on("Debugger.paused", (message: { params: { callFrames: PausedFrame[] } }) => {
    const waiting = claim;
    claim = null;
    if (waiting) waiting(message.params.callFrames);
    else session.post("Debugger.resume").catch(() => undefined);
  });
  return () =>
    new Promise((resolve) => {
      const timer = setTimeout(() => {
        claim = null;
        resolve(null);
      }, PAUSE_TIMEOUT_MS);
      claim = (frames) => {
        clearTimeout(timer);
        resolve(frames);
      };
    });
}

async function readHeap(session: Session): Promise<{ usedMb: number; totalMb: number } | null> {
  try {
    const heap = decodeHeapUsage(await withDeadline("heap", session.post("Runtime.getHeapUsage")));
    return { usedMb: megabytes(heap.usedSize), totalMb: megabytes(heap.totalSize) };
  } catch {
    return null;
  }
}

async function sampleStack(
  session: Session,
  nextPause: NextPause,
  scriptUrls: ReadonlyMap<string, string>,
  startedAt: number,
): Promise<StackSample> {
  const paused = nextPause();
  session.post("Debugger.pause").catch(() => undefined);
  const frames = await paused;
  if (frames === null) return { afterMs: Date.now() - startedAt, paused: false };
  try {
    const heap = await readHeap(session);
    return {
      afterMs: Date.now() - startedAt,
      heapUsedMb: heap?.usedMb ?? null,
      heapTotalMb: heap?.totalMb ?? null,
      frames: frames.slice(0, MAX_FRAMES).map((frame) => frameText(frame, scriptUrls)),
    };
  } finally {
    await withDeadline("resume", session.post("Debugger.resume"));
  }
}

async function collectSamples(samples: StackSample[], startedAt: number): Promise<void> {
  const session = new Session();
  const scriptUrls = new Map<string, string>();
  session.on("Debugger.scriptParsed", (message: { params: { scriptId: string; url: string } }) => {
    if (message.params.url) scriptUrls.set(message.params.scriptId, message.params.url);
  });
  const nextPause = resumeUnclaimedPauses(session);
  try {
    try {
      session.connectToMainThread();
    } catch {
      throw new CaptureStepFailed("connect");
    }
    await withDeadline("enable", session.post("Debugger.enable"));
    for (let index = 0; index < settings.samples; index += 1) {
      if (index > 0) await delay(settings.sampleGapMs);
      samples.push(await sampleStack(session, nextPause, scriptUrls, startedAt));
    }
  } finally {
    await withDeadline("disable", session.post("Debugger.disable")).catch(() => undefined);
    session.disconnect();
  }
}

async function captureEpisode(trigger: Trigger, stalledMs: number, rssBytes: number): Promise<void> {
  const startedAt = Date.now();
  const samples: StackSample[] = [];
  const failed = await collectSamples(samples, startedAt).then(
    () => null,
    (cause: unknown) => (cause instanceof CaptureStepFailed ? cause.step : "unknown"),
  );
  appendRecord({
    at: new Date(startedAt).toISOString(),
    trigger,
    stalledMs,
    rssMb: megabytes(rssBytes),
    rssAfterMb: megabytes(process.memoryUsage.rss()),
    samples,
    ...(failed === null ? {} : { failed }),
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
    .catch(() => undefined)
    .finally(() => {
      capturing = false;
    });
}, CHECK_INTERVAL_MS);
