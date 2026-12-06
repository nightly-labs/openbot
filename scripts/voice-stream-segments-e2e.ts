import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger } from "@openbot/logging";
import { WebSocketServer } from "ws";
import { openScribeSocket, ScribeRealtimeSession } from "../src/main/voice-cloud-stream";

const OUTPUT = resolve(".openbot-build/voice-stream-segments-e2e");
const RECORDING_BYTES = 32_000 * 4;
const CHUNK_BYTES = 16_000;
const logger = createOpenBotLogger("voice-stream-segments-e2e");

type ScribeReply =
  | { message_type: "committed_transcript" | "partial_transcript"; text: string }
  | { message_type: "commit_throttled" | "quota_exceeded" };
type Reply = { afterMs: number; message: ScribeReply };

const committed = (afterMs: number, text: string): Reply => ({
  afterMs,
  message: { message_type: "committed_transcript", text },
});

const SCRIPTS: Record<string, Reply[]> = {
  segments: [
    committed(50, "First sentence."),
    { afterMs: 300, message: { message_type: "partial_transcript", text: "Second" } },
    committed(600, "Second sentence."),
    committed(1_200, "Third sentence."),
  ],
  "empty first": [committed(50, ""), committed(500, "Hello there.")],
  throttled: [
    committed(50, "One."),
    { afterMs: 100, message: { message_type: "commit_throttled" } },
    committed(700, "Two."),
  ],
  "error after text": [committed(50, "One."), { afterMs: 300, message: { message_type: "quota_exceeded" } }],
};

interface CaseResult {
  name: string;
  script: string;
  allSegments: boolean;
  expected: string;
  text: string | null;
  error: string | null;
  finishMs: number;
  passed: boolean;
}

async function main(): Promise<void> {
  const server = new WebSocketServer({ host: "127.0.0.1", port: 0 });
  await new Promise<void>((done) => server.once("listening", () => done()));
  server.on("connection", (socket, request) => {
    const script = SCRIPTS[new URL(request.url ?? "/", "ws://localhost").searchParams.get("script") ?? ""] ?? [];
    socket.send(JSON.stringify({ message_type: "session_started", session_id: "fake" }));
    socket.on("message", (data) => {
      const chunk = JSON.parse(String(data));
      if (!isDynamicRecord(chunk) || chunk.commit !== true) return;
      for (const reply of script)
        setTimeout(() => {
          if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(reply.message));
        }, reply.afterMs);
    });
  });
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("The fake ElevenLabs server has no port.");
  const { port } = address;

  async function run(name: string, script: string, allSegments: boolean, expected: string): Promise<CaseResult> {
    const session = new ScribeRealtimeSession({
      url: `ws://127.0.0.1:${port}/v1/speech-to-text/realtime?script=${encodeURIComponent(script)}`,
      apiKey: "fake-key",
      open: openScribeSocket,
      onText: () => {},
    });
    await session.ready;
    const recording = new Uint8Array(RECORDING_BYTES);
    for (let offset = 0; offset < recording.byteLength; offset += CHUNK_BYTES)
      session.append(recording.subarray(offset, offset + CHUNK_BYTES));
    const startedAt = performance.now();
    let text: string | null = null;
    let error: string | null = null;
    try {
      text = await session.finish({ allSegments });
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
    }
    const finishMs = Math.round(performance.now() - startedAt);
    return { name, script, allSegments, expected, text, error, finishMs, passed: text === expected };
  }

  const cases = [
    await run("push to talk keeps every segment", "segments", true, "First sentence. Second sentence. Third sentence."),
    await run("push to talk skips an empty first segment", "empty first", true, "Hello there."),
    await run("push to talk waits past a throttled commit", "throttled", true, "One. Two."),
    await run("push to talk keeps text received before an error", "error after text", true, "One."),
    await run("composer dictation still ends at the first commit", "segments", false, "First sentence."),
  ];
  server.close();

  const report = { cases, passed: cases.every((item) => item.passed) };
  await mkdir(OUTPUT, { recursive: true });
  const reportPath = join(OUTPUT, "report.json");
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  for (const item of cases)
    logger.info(`${item.passed ? "PASS" : "FAIL"} ${item.name}`, {
      text: item.text,
      error: item.error,
      finishMs: item.finishMs,
    });
  logger.info("Voice stream segments report written.", { reportPath });
  if (!report.passed) process.exit(1);
}

await main();
