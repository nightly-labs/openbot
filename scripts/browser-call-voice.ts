import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import {
  DEFAULT_VOICE_MODEL_ID,
  decodeMeetModelSettings,
  ELEVENLABS_VOICE_MODEL_ID,
  GROQ_VOICE_MODEL_IDS,
  type MeetModelId,
  meetModelChoices,
  parseMeetModelRequest,
} from "@openbot/contracts/ipc";
import { decodeVoiceServerWav } from "@openbot/contracts/voice-server";
import { Effect, Fiber } from "effect";
import { utilityProcess } from "electron";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { createMeetModels, transcribeMeet } from "../src/main/host-voice-model";
import { VoiceApiKeyStore } from "../src/main/voice-api-key-store";
import { VoicePreferenceStore } from "../src/main/voice-preference-store";
import { createVoiceServerPreferenceStore, VoiceServerService } from "../src/main/voice-server-service";
import { VoiceTranscriptionService } from "../src/main/voice-transcription-service";

export async function checkMeetSpeech(root: string) {
  const path = join(root, "meet-test.wav");
  await promisify(execFile)(
    "say",
    ["-v", "Samantha", "-o", path, "--data-format=LEI16@16000", "--channels=1", "The meeting starts tomorrow morning."],
    { timeout: 10000 },
  );
  const audio = decodeVoiceServerWav(await readFile(path));
  assert(audio && audio.sampleRate === 16000 && audio.pcm.byteLength > 32000);
  const { pcm } = audio;
  const keyStore = (file: string) =>
    new VoiceApiKeyStore({
      path: join(root, file),
      cipher: { canPersist: () => true, encrypt: () => Buffer.from("test"), decrypt: () => "" },
    });
  const apiKeys = { elevenlabs: keyStore("scribe.json"), groq: keyStore("groq.json") };
  let fetchAttempts = 0;
  const uploads: string[] = [];
  const streams: Buffer[][] = [];
  const closed: number[] = [];
  let suspend = false;
  const opened = Promise.withResolvers<void>();
  const fetcher: typeof fetch = Object.assign(
    async (target: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
      fetchAttempts++;
      const url = new URL(target instanceof Request ? target.url : target.toString());
      assert(["api.groq.com", "configured.invalid"].includes(url.hostname));
      assert(url.pathname.endsWith("/audio/transcriptions"));
      assert.equal(init?.method, "POST");
      assert.equal(init.redirect, "manual");
      assert(init.body instanceof FormData);
      assert(!init.body.has("language"));
      assert(!init.body.has("languages[]"));
      const file = init.body.get("file");
      assert(file instanceof Blob);
      const bytes = Buffer.from(await file.arrayBuffer());
      assert.equal(bytes.readUInt32LE(24), 16000);
      assert.equal(bytes.readUInt16LE(22), 1);
      assert.equal(bytes.readUInt16LE(34), 16);
      assert(bytes.subarray(44).equals(pcm));
      const model = String(init.body.get("model"));
      uploads.push(model);
      return Response.json({ text: `Test ${model}` });
    },
    { preconnect: fetch.preconnect },
  );
  const server = new VoiceServerService({
    apiKeys: keyStore("voice-server-key.json"),
    preferences: createVoiceServerPreferenceStore(join(root, "voice-server.json")),
    fetch: fetcher,
  });
  let unclear = false;
  const voice = new VoiceTranscriptionService({
    preferences: new VoicePreferenceStore(join(root, "dictation.json")),
    resourcesRoot: resolve(".openbot-build/voice"),
    modelDirectories: {
      "parakeet-tdt-0.6b-v3": resolve(".openbot-build/voice/model"),
      "parakeet-unified-en-0.6b": join(root, "unified"),
      "bark-3.0-plus": join(root, "bark"),
      "whisper-turbo": join(root, "whisper"),
      "cohere-transcribe-03-2026": join(root, "cohere"),
      "parakeet-ultra": join(root, "ultra"),
      "qwen3-asr-0.6b": join(root, "qwen"),
      "sense-voice-small": join(root, "sense"),
      "zipformer-thai": join(root, "zipformer"),
      "lomasub-open": join(root, "lomasub"),
    },
    apiKeys,
    fetch: fetcher,
    modelFetch: async () => {
      throw new Error("Install the local test model before this check.");
    },
    spawnHost: () => {
      const worker = utilityProcess.fork(join(root, "transcribe.cjs"), [], { stdio: "ignore" });
      return {
        send: (request) => worker.postMessage(request),
        onResponse: (listener) => {
          worker.on("message", (response) => {
            if (unclear && "text" in response) listener({ id: response.id, error: "not-understood" });
            else listener(response);
          });
        },
        onExit: (listener) => {
          worker.once("exit", () => listener());
        },
        kill: () => {
          worker.kill();
        },
      };
    },
    openStreamSocket: (url, _key, events) => {
      const index = streams.length;
      const chunks: Buffer[] = [];
      streams.push(chunks);
      const endpoint = new URL(url);
      assert.equal(endpoint.hostname, "api.elevenlabs.io");
      assert.equal(endpoint.searchParams.get("language_code"), index === 0 ? "pl" : null);
      if (suspend) opened.resolve();
      else queueMicrotask(() => events.onMessage(JSON.stringify({ message_type: "session_started" })));
      return {
        send: (message) => {
          const chunk = JSON.parse(message);
          assert.equal(chunk.message_type, "input_audio_chunk");
          assert.equal(chunk.sample_rate, 16000);
          if (!chunk.commit) chunks.push(Buffer.from(chunk.audio_base_64, "base64"));
          else
            queueMicrotask(() =>
              events.onMessage(JSON.stringify({ message_type: "committed_transcript", text: `Result ${index}` })),
            );
        },
        close: () => {
          closed.push(index);
        },
      };
    },
  });
  const models = createMeetModels(
    join(root, "voice-meet-settings.json"),
    () => voice,
    () => server,
  );
  const request = (id: MeetModelId) => Effect.runPromise(transcribeMeet(voice, server, pcm, id));
  const options = () => Effect.runPromise(models.available());
  try {
    await runCauseEffect(models.load());
    assert.equal(models.defaultModel(), DEFAULT_VOICE_MODEL_ID);
    assert.deepEqual((await options()).available, [DEFAULT_VOICE_MODEL_ID]);
    assert.throws(() => parseMeetModelRequest({ modelId: "whisper-turbo" }));
    assert.throws(() => parseMeetModelRequest({ callId: null, modelId: null }));
    assert.throws(() => parseMeetModelRequest({ callId: "", modelId: "whisper-turbo" }));
    assert.throws(() => parseMeetModelRequest({ callId: null, agentId: "other" }));
    const settings = { modelId: ELEVENLABS_VOICE_MODEL_ID, language: "pl", preferredLanguages: null } as const;
    await runCauseEffect(voice.setSettings(settings));
    await assert.rejects(request(ELEVENLABS_VOICE_MODEL_ID));
    await assert.rejects(request(GROQ_VOICE_MODEL_IDS[0]));
    await runCauseEffect(voice.setApiKey("groq", crypto.randomUUID()));
    assert.deepEqual((await options()).available, [DEFAULT_VOICE_MODEL_ID, ...GROQ_VOICE_MODEL_IDS]);
    await runCauseEffect(voice.setApiKey("elevenlabs", crypto.randomUUID()));
    unclear = true;
    assert.equal(await request(models.defaultModel()), "");
    unclear = false;
    const transcript = await request(models.defaultModel());
    assert.match(transcript, /tomorrow morning/iu);
    assert.equal(uploads.length, 0);
    assert.equal(streams.length, 0);
    const dictation = await runCauseEffect(voice.startStream());
    const meetText = await request(ELEVENLABS_VOICE_MODEL_ID);
    assert.equal(meetText, "Result 1");
    assert(Buffer.concat(streams[1] ?? []).equals(pcm));
    assert.deepEqual(closed, [1]);
    await runCauseEffect(voice.appendStream({ ...dictation, pcm: pcm.slice(0, 3200) }));
    assert.equal((await runCauseEffect(voice.finishStream(dictation))).text, "Result 0");
    assert(Buffer.concat(streams[0] ?? []).equals(pcm.slice(0, 3200)));
    for (const id of GROQ_VOICE_MODEL_IDS) assert.equal(await request(id), `Test ${id.slice("groq-".length)}`);
    assert.deepEqual(uploads, ["whisper-large-v3-turbo", "whisper-large-v3"]);
    await runCauseEffect(voice.setApiKey("groq", null));
    await assert.rejects(request(GROQ_VOICE_MODEL_IDS[1]));
    assert.deepEqual((await options()).available, [DEFAULT_VOICE_MODEL_ID, ELEVENLABS_VOICE_MODEL_ID]);
    const setup = (address: string) =>
      runCauseEffect(
        server.set({
          address,
          apiKey: null,
          routes: {
            dictation: true,
            transcriptionModel: "test/voice-model",
            speech: false,
            voice: null,
            speechModel: null,
          },
        }),
      );
    await setup("https://configured.invalid/v1");
    const configured = server.meetModel();
    assert(configured);
    const initial = decodeMeetModelSettings({
      ...(await options()),
      defaultModelId: DEFAULT_VOICE_MODEL_ID,
      modelId: configured.id,
    });
    assert.equal(meetModelChoices(initial).at(-1)?.name, "voice-model");
    assert.throws(() => decodeMeetModelSettings({ ...initial, serverModelName: "voice\nmodel" }));
    assert.throws(() => decodeMeetModelSettings({ ...initial, serverModelName: null }));
    assert.throws(() => decodeMeetModelSettings({ ...initial, available: [...initial.available, configured.id] }));
    assert(!JSON.stringify(initial).includes("configured.invalid"));
    assert.equal(await request(configured.id), "Test test/voice-model");
    await setup("https://different.invalid/v1");
    await assert.rejects(request(configured.id));
    assert(!(await options()).available.includes(configured.id));
    assert.equal(uploads.length, 3);
    assert.equal(fetchAttempts, 3);
    suspend = true;
    const pending = Effect.runFork(transcribeMeet(voice, server, pcm, ELEVENLABS_VOICE_MODEL_ID));
    await opened.promise;
    await Effect.runPromise(Fiber.interrupt(pending));
    assert.deepEqual(closed, [1, 0, 2]);
    assert.deepEqual(voice.getSettings(), { ...settings, saved: true });
    return {
      localSpeech: true,
      unclearSpeechRecovered: true,
      providerTransports: "simulated",
      keysRequired: true,
      groqWav: true,
      scribePcm: true,
      concurrentDictation: true,
      cancelStream: true,
      serverChangeBlocked: true,
    };
  } finally {
    await Effect.runPromise(voice.shutdown());
  }
}
