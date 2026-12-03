import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import {
  encodeVoiceServerWav,
  transcriptWithoutPromptEcho,
  voiceTranscriptionPrompt,
} from "@openbot/contracts/voice-server";
import { fetch } from "expo/fetch";
import * as Crypto from "expo-crypto";
import { File, Paths } from "expo-file-system";
import { readGroqKey } from "./voice-settings";

const GROQ_API = "https://api.groq.com/openai/v1";
const GROQ_TRANSCRIPTION_MODEL = "whisper-large-v3-turbo";
const CAPTURE_RATE = 16_000;
const CHECK_TIMEOUT_MS = 15_000;
const TRANSCRIPTION_TIMEOUT_MS = 60_000;

export type GroqFailure = "invalid-key" | "network" | "failed";

export class GroqError extends Error {
  constructor(readonly code: GroqFailure) {
    super(code);
    this.name = "GroqError";
  }
}

async function request(
  path: string,
  key: string,
  init: { method: "GET" | "POST"; body?: FormData },
  timeoutMs: number,
  signal: AbortSignal | null,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort);
  if (signal?.aborted) abort();
  try {
    let response: Response;
    try {
      response = await fetch(`${GROQ_API}/${path}`, {
        method: init.method,
        body: init.body,
        headers: { Authorization: `Bearer ${key}` },
        signal: controller.signal,
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new GroqError("network");
    }
    if (response.status === 401 || response.status === 403) throw new GroqError("invalid-key");
    if (!response.ok) throw new GroqError("failed");
    return response;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

function textOf(body: string): string {
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    throw new GroqError("failed");
  }
  if (!isDynamicRecord(value) || !isString(value.text)) throw new GroqError("failed");
  return value.text.trim();
}

export async function checkGroqKey(key: string): Promise<void> {
  await request("models", key, { method: "GET" }, CHECK_TIMEOUT_MS, null);
}

export async function transcribeWithGroq(
  pcm: Uint8Array,
  language: string | null,
  signal: AbortSignal,
): Promise<string> {
  const key = await readGroqKey();
  if (!key) throw new GroqError("invalid-key");
  const file = new File(Paths.cache, `groq-${Crypto.randomUUID()}.wav`);
  try {
    await file.write(encodeVoiceServerWav(pcm, CAPTURE_RATE));
    const form = new FormData();
    form.append("file", file, "audio.wav");
    form.append("model", GROQ_TRANSCRIPTION_MODEL);
    form.append("response_format", "json");
    if (language) form.append("language", language);
    const prompt = voiceTranscriptionPrompt(GROQ_TRANSCRIPTION_MODEL, language);
    if (prompt) form.append("prompt", prompt);
    const response = await request(
      "audio/transcriptions",
      key,
      { method: "POST", body: form },
      TRANSCRIPTION_TIMEOUT_MS,
      signal,
    );
    return transcriptWithoutPromptEcho(textOf(await response.text()), prompt);
  } finally {
    try {
      if (file.exists) file.delete();
    } catch {}
  }
}
