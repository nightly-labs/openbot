import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { CLOUD_SPEECH_MODELS, type CloudSpeechModelInfo, VOICE_KEY_PROVIDER_NAMES } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { type SpeechFetch, speakInCloud } from "../src/main/voice-cloud-speech";

const OUTPUT = resolve(".openbot-build/speech-cloud-errors-e2e");

function speechModel(id: string): CloudSpeechModelInfo {
  const model = CLOUD_SPEECH_MODELS.find((candidate) => candidate.id === id);
  if (!model) throw new Error(`Cloud speech model ${id} is missing.`);
  return model;
}

const XAI_MODEL = speechModel("xai-tts");
const ELEVENLABS_MODEL = speechModel("elevenlabs-flash-v2.5");

async function errorText(model: (typeof CLOUD_SPEECH_MODELS)[number], status: number, body: string): Promise<string> {
  const fetcher: SpeechFetch = async () =>
    new Response(body, {
      status,
      statusText: status === 403 ? "Forbidden" : "Unauthorized",
      headers: { "content-type": "application/json" },
    });
  const error = await Effect.runPromise(
    Effect.flip(
      speakInCloud(fetcher, {
        model,
        key: "test-key",
        text: "Read this aloud.",
        language: "en",
        elevenLabsVoice: "alice",
        xaiVoice: "eve",
      }),
    ),
  );
  assert.ok(error.cause instanceof Error, "speech errors contain a readable cause");
  return error.cause.message;
}

async function main(): Promise<void> {
  const keyRejected = await errorText(
    XAI_MODEL,
    401,
    JSON.stringify({ detail: { message: "Incorrect API key provided." } }),
  );
  assert.equal(keyRejected, sourceText("error.voice.cloud.keyRejected", { provider: VOICE_KEY_PROVIDER_NAMES.xai }));

  const permissionReason = "This key does not have permission to use speech.";
  const permissionDenied = await errorText(XAI_MODEL, 403, JSON.stringify({ detail: { message: permissionReason } }));
  assert.equal(
    permissionDenied,
    sourceText("error.voice.speech.providerRefused", {
      provider: VOICE_KEY_PROVIDER_NAMES.xai,
      reason: permissionReason,
    }),
  );

  const permissionDeniedWithoutReason = await errorText(XAI_MODEL, 403, "");
  assert.equal(
    permissionDeniedWithoutReason,
    sourceText("error.voice.speech.providerRefused", {
      provider: VOICE_KEY_PROVIDER_NAMES.xai,
      reason: "Forbidden",
    }),
  );

  const elevenLabsForbidden = await errorText(ELEVENLABS_MODEL, 403, "");
  assert.equal(
    elevenLabsForbidden,
    sourceText("error.voice.cloud.keyRejected", { provider: VOICE_KEY_PROVIDER_NAMES.elevenlabs }),
  );

  mkdirSync(OUTPUT, { recursive: true });
  writeFileSync(
    resolve(OUTPUT, "report.json"),
    `${JSON.stringify(
      {
        passed: true,
        xai401: keyRejected,
        xai403WithReason: permissionDenied,
        xai403WithoutReason: permissionDeniedWithoutReason,
        elevenLabs403: elevenLabsForbidden,
      },
      null,
      2,
    )}\n`,
  );
  process.stdout.write(`Cloud speech error E2E passed. Report: ${resolve(OUTPUT, "report.json")}\n`);
}

await main();
