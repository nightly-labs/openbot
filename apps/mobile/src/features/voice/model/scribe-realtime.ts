import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { joinSegments } from "@/features/chat/model/voice-dictation";

const SCRIBE_REALTIME_URL = "wss://api.elevenlabs.io/v1/speech-to-text/realtime";
const SAMPLE_RATE = 16_000;
const OPEN_TIMEOUT_MS = 15_000;
const FINAL_SEGMENT_TIMEOUT_MS = 10_000;
const QUIET_FINISH_MS = 1_500;
const MAXIMUM_WAITING_CHUNKS = 100;

export type ScribeFailure = "network" | "invalid-key" | "quota" | "rate-limited" | "terms" | "failed";

function failureOf(category: string): ScribeFailure {
  if (category === "auth_error") return "invalid-key";
  if (category === "quota_exceeded") return "quota";
  if (category === "rate_limited" || category === "resource_exhausted" || category === "queue_overflow")
    return "rate-limited";
  if (category === "unaccepted_terms") return "terms";
  if (category === "closed" || category === "open-timeout") return "network";
  return "failed";
}

export class ScribeRealtimeSession {
  readonly #socket: WebSocket;
  readonly #onText: (text: string) => void;
  readonly #onFailure: (failure: ScribeFailure) => void;
  #phase: "opening" | "streaming" | "finishing" | "ended" = "opening";
  #committed: string[] = [];
  #partial = "";
  #waiting: string[] = [];
  #settleFinish: (() => void) | null = null;
  #finishOnStart = false;
  #timer: ReturnType<typeof setTimeout> | null = null;

  constructor(options: {
    token: string;
    language: string | null;
    onText: (text: string) => void;
    onFailure: (failure: ScribeFailure) => void;
  }) {
    this.#onText = options.onText;
    this.#onFailure = options.onFailure;
    const url = new URL(SCRIBE_REALTIME_URL);
    url.searchParams.set("model_id", "scribe_v2_realtime");
    url.searchParams.set("audio_format", "pcm_16000");
    url.searchParams.set("commit_strategy", "vad");
    if (options.language) url.searchParams.set("language_code", options.language);
    url.searchParams.set("token", options.token);
    this.#socket = new WebSocket(url.toString());
    this.#socket.onmessage = (event) => {
      if (typeof event.data === "string") this.#receive(event.data);
    };
    this.#socket.onerror = () => undefined;
    this.#socket.onclose = () => {
      if (this.#phase === "finishing") this.#endFinish();
      else this.#fail("closed");
    };
    this.#timer = setTimeout(() => this.#fail("open-timeout"), OPEN_TIMEOUT_MS);
  }

  get text(): string {
    return joinSegments([...this.#committed, this.#partial]);
  }

  append(pcm: string): void {
    if (this.#phase === "opening") {
      this.#waiting.push(pcm);
      if (this.#waiting.length > MAXIMUM_WAITING_CHUNKS) this.#waiting.shift();
    } else if (this.#phase === "streaming") this.#send(pcm, false);
  }

  finish(): Promise<void> {
    if (this.#phase === "ended") return Promise.resolve();
    const done = new Promise<void>((resolve) => {
      this.#settleFinish = resolve;
    });
    if (this.#phase !== "opening") this.#beginFinish();
    else if (this.#waiting.length > 0) this.#finishOnStart = true;
    else this.cancel();
    return done;
  }

  #beginFinish(): void {
    this.#phase = "finishing";
    this.#send("", true);
    this.#armFinishTimer();
  }

  cancel(): void {
    if (this.#phase === "ended") return;
    this.#phase = "ended";
    this.#clearTimer();
    const settle = this.#settleFinish;
    this.#settleFinish = null;
    settle?.();
    this.#socket.close();
  }

  #send(audio: string, commit: boolean): void {
    this.#socket.send(
      JSON.stringify({ message_type: "input_audio_chunk", audio_base_64: audio, commit, sample_rate: SAMPLE_RATE }),
    );
  }

  #receive(raw: string): void {
    let message: unknown;
    try {
      message = JSON.parse(raw);
    } catch {
      this.#fail("invalid-message");
      return;
    }
    if (!isDynamicRecord(message) || typeof message.message_type !== "string") {
      this.#fail("invalid-message");
      return;
    }
    const type = message.message_type;
    const text = typeof message.text === "string" ? message.text : null;
    if (type === "session_started") {
      if (this.#phase !== "opening") return;
      this.#phase = "streaming";
      this.#clearTimer();
      for (const pcm of this.#waiting.splice(0)) this.#send(pcm, false);
      if (this.#finishOnStart) this.#beginFinish();
      return;
    }
    if (type === "partial_transcript" && text !== null) {
      this.#partial = text;
      this.#textChanged();
      if (this.#phase === "finishing") this.#armFinishTimer();
      return;
    }
    if (type === "committed_transcript" && text !== null) {
      this.#committed.push(text);
      this.#partial = "";
      this.#textChanged();
      if (this.#phase === "finishing") this.#endFinish();
      return;
    }
    if (type === "warning" || type.startsWith("committed_transcript_") || type === "edited_transcript") return;
    if (this.#phase === "finishing" && (type === "commit_throttled" || type === "insufficient_audio_activity")) {
      this.#endFinish();
      return;
    }
    this.#fail(type);
  }

  #textChanged(): void {
    if (this.#phase === "streaming" || this.#phase === "finishing") this.#onText(this.text);
  }

  #armFinishTimer(): void {
    this.#clearTimer();
    this.#timer = setTimeout(() => this.#endFinish(), this.#partial ? FINAL_SEGMENT_TIMEOUT_MS : QUIET_FINISH_MS);
  }

  #endFinish(): void {
    if (this.#phase !== "finishing") return;
    if (this.#partial) {
      this.#committed.push(this.#partial);
      this.#partial = "";
      this.#onText(this.text);
    }
    this.cancel();
  }

  #fail(category: string): void {
    if (this.#phase === "ended") return;
    this.cancel();
    this.#onFailure(failureOf(category));
  }

  #clearTimer(): void {
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
  }
}
