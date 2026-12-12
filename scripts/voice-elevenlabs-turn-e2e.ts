import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  AUTOMATIC_VOICE_LANGUAGE,
  ELEVENLABS_VOICE_MODEL_ID,
  type LocalVoiceModelId,
  VOICE_KEY_PROVIDER_NAMES,
  type VoiceLanguage,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { VoiceApiKeyStore } from "../src/main/voice-api-key-store";
import { VoicePreferenceStore } from "../src/main/voice-preference-store";
import { VoiceTranscriptionService } from "../src/main/voice-transcription-service";

const logger = createOpenBotLogger("voice-elevenlabs-turn-e2e");
const OUTPUT = resolve(".openbot-build/voice-elevenlabs-turn-e2e");
const TEST_KEY = "xi-test-key-25969";
const TURN_SECONDS = 76;
const TURN_TEXT =
  "First sentence of a long turn. Second part after a pause. Third part after another pause. Last words of the turn.";
const PROVIDER = VOICE_KEY_PROVIDER_NAMES.elevenlabs;

interface SentRequest {
  url: string;
  method: string;
  apiKey: string | null;
  modelId: string | null;
  languageCode: string | null;
  fileBytes: number;
}

interface CannedAnswer {
  status: number;
  body: unknown;
}

const sent: SentRequest[] = [];
let answer: CannedAnswer = { status: 200, body: { text: TURN_TEXT } };

async function answerRequest(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const form = init?.body instanceof FormData ? init.body : new FormData();
  const file = form.get("file");
  sent.push({
    url: String(input),
    method: init?.method ?? "GET",
    apiKey: new Headers(init?.headers).get("xi-api-key"),
    modelId: stringField(form, "model_id"),
    languageCode: stringField(form, "language_code"),
    fileBytes: file instanceof Blob ? file.size : 0,
  });
  return Response.json(answer.body, { status: answer.status });
}

const fakeFetch = Object.assign(answerRequest, { preconnect: fetch.preconnect });

function stringField(form: FormData, name: string): string | null {
  const value = form.get(name);
  return typeof value === "string" ? value : null;
}

function turnWav(): Uint8Array {
  return new Uint8Array(44 + TURN_SECONDS * 32_000);
}

function failureMessage(error: unknown): string {
  return error instanceof Error && error.cause instanceof Error ? error.cause.message : String(error);
}

async function main(): Promise<void> {
  await mkdir(OUTPUT, { recursive: true });
  const temporary = await mkdtemp(join(tmpdir(), "openbot-elevenlabs-turn-"));
  const directory = (modelId: LocalVoiceModelId) => join(temporary, "models", modelId);
  const modelDirectories: Record<LocalVoiceModelId, string> = {
    "parakeet-tdt-0.6b-v3": directory("parakeet-tdt-0.6b-v3"),
    "parakeet-unified-en-0.6b": directory("parakeet-unified-en-0.6b"),
    "bark-3.0-plus": directory("bark-3.0-plus"),
    "whisper-turbo": directory("whisper-turbo"),
    "cohere-transcribe-03-2026": directory("cohere-transcribe-03-2026"),
    "parakeet-ultra": directory("parakeet-ultra"),
    "qwen3-asr-0.6b": directory("qwen3-asr-0.6b"),
    "sense-voice-small": directory("sense-voice-small"),
    "zipformer-thai": directory("zipformer-thai"),
  };
  const keyStore = (name: string) =>
    new VoiceApiKeyStore({
      path: join(temporary, name),
      cipher: {
        canPersist: () => true,
        encrypt: (key) => Buffer.from(key),
        decrypt: (sealed) => sealed.toString("utf8"),
      },
    });
  const voice = new VoiceTranscriptionService({
    resourcesRoot: join(temporary, "resources"),
    modelDirectories,
    preferences: new VoicePreferenceStore(join(temporary, "voice-preference.json")),
    apiKeys: { elevenlabs: keyStore("voice-api-key.json"), groq: keyStore("groq-api-key.json") },
    spawnHost: () => {
      throw new Error("The ElevenLabs path must not start the local transcription host.");
    },
    openStreamSocket: () => {
      throw new Error("A finished turn must not open the realtime stream.");
    },
    fetch: fakeFetch,
  });
  const checks: Array<{ name: string; ok: boolean; detail: unknown }> = [];
  const check = (name: string, ok: boolean, detail: unknown) => checks.push({ name, ok, detail });
  const useLanguage = (language: VoiceLanguage) =>
    Effect.runPromise(voice.setSettings({ modelId: ELEVENLABS_VOICE_MODEL_ID, language, preferredLanguages: null }));
  const refusal = async (canned: CannedAnswer) => {
    answer = canned;
    return failureMessage(await Effect.runPromise(Effect.flip(voice.transcribe(turnWav()))));
  };
  try {
    await useLanguage(AUTOMATIC_VOICE_LANGUAGE);
    const noKey = failureMessage(await Effect.runPromise(Effect.flip(voice.transcribe(turnWav()))));
    check(
      "no key asks for the key and sends nothing",
      noKey === sourceText("error.voice.cloud.keyRequired", { provider: PROVIDER }) && sent.length === 0,
      { noKey, requests: sent.length },
    );

    await Effect.runPromise(voice.setApiKey("elevenlabs", TEST_KEY));
    answer = { status: 200, body: { text: ` ${TURN_TEXT} ` } };
    const full = await Effect.runPromise(voice.transcribe(turnWav()));
    const request = sent.at(-1);
    check("a long turn keeps every segment", full.text === TURN_TEXT, full);
    check(
      "the turn goes to the batch endpoint in one request",
      sent.length === 1 &&
        request?.url === "https://api.elevenlabs.io/v1/speech-to-text" &&
        request.method === "POST" &&
        request.apiKey === TEST_KEY &&
        request.modelId === "scribe_v2" &&
        request.languageCode === null &&
        request.fileBytes === turnWav().byteLength,
      request,
    );

    await useLanguage("jw");
    answer = { status: 200, body: { text: TURN_TEXT } };
    await Effect.runPromise(voice.transcribe(turnWav()));
    check("Javanese uses the ElevenLabs language code", sent.at(-1)?.languageCode === "jv", sent.at(-1));

    const rejected = await refusal({ status: 401, body: { detail: { status: "invalid_api_key" } } });
    check(
      "a refused key says to check the key",
      rejected === sourceText("error.voice.cloud.keyRejected", { provider: PROVIDER }),
      rejected,
    );
    const quota = await refusal({ status: 401, body: { detail: { status: "quota_exceeded" } } });
    check(
      "a used quota says so",
      quota === sourceText("error.voice.cloud.quotaExceeded", { provider: PROVIDER }),
      quota,
    );
    const busy = await refusal({ status: 429, body: { detail: { status: "too_many_concurrent_requests" } } });
    check(
      "a rate limit says to try again",
      busy === sourceText("error.voice.cloud.rateLimited", { provider: PROVIDER }),
      busy,
    );
    const broken = await refusal({ status: 200, body: { words: [] } });
    check(
      "an answer with no text fails in plain words",
      broken === sourceText("error.voice.transcriptionFailed"),
      broken,
    );
  } finally {
    await Effect.runPromise(voice.shutdown());
    await rm(temporary, { recursive: true, force: true });
  }
  const ok = checks.every((item) => item.ok);
  const report = join(OUTPUT, "report.json");
  await writeFile(report, `${JSON.stringify({ ok, at: new Date().toISOString(), checks }, null, 2)}\n`);
  for (const item of checks) logger.info(`${item.ok ? "PASS" : "FAIL"} ${item.name}`);
  logger.info(`Report: ${report}`);
  if (!ok) process.exitCode = 1;
}

await main();
