// @vitest-environment node

import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import {
  decodeVoiceSpeechRequest,
  decodeVoiceSpeechResponse,
  VOICE_SPEECH_CAPABILITY,
  VOICE_SPEECH_CODECS,
  VOICE_SPEECH_ROUTES,
} from "@openbot/contracts/team-protocol/voice-speech-v1";
import { decodeVoiceServerWav } from "@openbot/contracts/voice-server";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { describe, expect, it } from "vitest";
import { VoiceOperationError } from "../voice-model-service";
import { HttpError } from "./http-error";
import type { TeamApiRequestContext } from "./request-context";
import { routeVoiceSpeech } from "./route-voice-speech";

const codec = VOICE_SPEECH_CODECS.get(VOICE_SPEECH_ROUTES.speak);

describe("voice speech request codec", () => {
  it("accepts text with a known language and voice", () => {
    expect(codec?.request({ text: "Olá mundo", language: "pt", voice: "F1" })).toEqual({
      text: "Olá mundo",
      language: "pt",
      voice: "F1",
    });
    expect(decodeVoiceSpeechRequest({ text: "Hello", language: null })).toEqual({ text: "Hello", language: null });
  });

  it("rejects empty, whitespace-only and over-limit text (UTF-16 length)", () => {
    expect(() => codec?.request({ text: "", language: "en" })).toThrow();
    expect(() => codec?.request({ text: "   ", language: "en" })).toThrow();
    expect(() => codec?.request({ text: "a".repeat(1001), language: "en" })).toThrow();
    // JS .length counts UTF-16 units: 501 emoji = 1002 units.
    expect(() => decodeVoiceSpeechRequest({ text: "😀".repeat(501), language: "en" })).toThrow();
    expect(decodeVoiceSpeechRequest({ text: "😀".repeat(500), language: "en" }).text).toHaveLength(1000);
  });

  it("rejects unknown language and voice", () => {
    expect(() => codec?.request({ text: "hi", language: "xx" })).toThrow();
    expect(() => codec?.request({ text: "hi" })).toThrow();
    expect(() => codec?.request({ text: "hi", language: "en", voice: "X9" })).toThrow();
    expect(() => decodeVoiceSpeechRequest({ text: "hi", language: "en", voice: "f1" })).toThrow();
  });

  it("rejects invalid responses and accepts a base64 audio string", () => {
    expect(() => decodeVoiceSpeechResponse({ audio: "" })).toThrow();
    expect(() => decodeVoiceSpeechResponse({})).toThrow();
    expect(decodeVoiceSpeechResponse({ audio: "UklGRg==" })).toEqual({ audio: "UklGRg==" });
  });
});

function context(body: unknown, capabilities: Iterable<string>): TeamApiRequestContext & { sent: () => unknown } {
  const request = new IncomingMessage(new Socket());
  request.url = VOICE_SPEECH_ROUTES.speak;
  request.method = "POST";
  request.headers = {};
  request.push(Buffer.from(JSON.stringify(body)));
  request.push(null);
  let sent: unknown;
  const json = (_status: number, value: object | null): "handled" => {
    sent = value;
    return "handled";
  };
  const full: TeamApiRequestContext = {
    request,
    response: new ServerResponse(request),
    method: "POST",
    url: new URL(VOICE_SPEECH_ROUTES.speak, "http://openbot"),
    protocol: 10,
    capabilities: new Set(capabilities),
    member: {
      id: "member-1",
      username: "member",
      email: null,
      name: null,
      role: "member",
      createdAt: "2026-01-01T00:00:00.000Z",
      disabled: false,
    },
    token: "token",
    sessionId: "session",
    sessionExpiresAt: "2026-01-01T00:00:00.000Z",
    fromChrome: false,
    sentMessage: () => undefined,
    agentLevel: () => "chat",
    json,
    empty: () => "handled",
  };
  return { ...full, sent: () => sent };
}

const pcm = new Uint8Array([0, 0, 128, 63, 0, 0, 0, 64]);

describe("routeVoiceSpeech", () => {
  it("is unmatched outside the speak route", async () => {
    const elsewhere = { ...context({ text: "hi", language: "en" }, [VOICE_SPEECH_CAPABILITY]) };
    elsewhere.url = new URL("/v1/voice/transcribe", "http://openbot");
    await expect(routeVoiceSpeech(elsewhere, { speak: () => Effect.succeed({ pcm, sampleRate: 8000 }) })).resolves.toBe(
      "unmatched",
    );
  });

  it("refuses with a named 400 when speech is not available", async () => {
    await expect(
      routeVoiceSpeech(context({ text: "hi", language: "en" }, []), {
        speak: () => Effect.succeed({ pcm, sampleRate: 8000 }),
      }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      routeVoiceSpeech(context({ text: "hi", language: "en" }, [VOICE_SPEECH_CAPABILITY]), undefined),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("speaks and answers base64 WAV audio", async () => {
    const seen: unknown[] = [];
    const ctx = context({ text: "Olá", language: "pt", voice: "M2" }, [VOICE_SPEECH_CAPABILITY]);
    const outcome = await routeVoiceSpeech(ctx, {
      speak: (input) => {
        seen.push(input);
        return Effect.succeed({ pcm, sampleRate: 8000 });
      },
    });
    expect(outcome).toBe("handled");
    expect(seen).toEqual([{ text: "Olá", language: "pt", voice: "M2" }]);
    const { audio } = decodeVoiceSpeechResponse(ctx.sent());
    expect(decodeVoiceServerWav(Buffer.from(audio, "base64"))).toEqual({ pcm, sampleRate: 8000 });
  });

  it("maps fixed speech-service refusals to 409", async () => {
    const refusal = Effect.fail(
      new VoiceOperationError({ cause: new Error(sourceText("error.voice.speech.modelRequired")) }),
    );
    await expect(
      routeVoiceSpeech(context({ text: "hi", language: "en" }, [VOICE_SPEECH_CAPABILITY]), {
        speak: () => refusal,
      }),
    ).rejects.toBeInstanceOf(HttpError);
    await expect(
      routeVoiceSpeech(context({ text: "hi", language: "en" }, [VOICE_SPEECH_CAPABILITY]), {
        speak: () => refusal,
      }),
    ).rejects.toMatchObject({ status: 409 });
  });
});
