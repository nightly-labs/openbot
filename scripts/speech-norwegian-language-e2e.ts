import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { CLOUD_SPEECH_MODELS, type SpeechLanguage } from "@openbot/contracts/ipc";
import { speechLanguageOf, writtenInNorwegian } from "@openbot/contracts/speech-language";
import { Effect, Schema } from "effect";
import { type SpeechFetch, speakInCloud } from "../src/main/voice-cloud-speech";

const decodeSentBody = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ language_code: Schema.optionalKey(Schema.String) })),
);
const OUT = resolve(import.meta.dirname, "../.openbot-build/speech-norwegian-language-e2e");
const FALLBACKS: readonly SpeechLanguage[] = ["en", "da", "sv"];

const SAMPLES: readonly { name: string; text: string; language: SpeechLanguage; norwegian: boolean }[] = [
  {
    name: "nb-files",
    text: "Jeg har sett på filene, og det er ikke noe galt med koden. Du kan prøve å kjøre testen igjen.",
    language: "da",
    norwegian: true,
  },
  {
    name: "nb-overview",
    text: "Hei! Her er en oversikt over det jeg har gjort i dag. Jeg skal fortsette med oppgaven i morgen, og jeg trenger litt mer tid etter lunsj.",
    language: "da",
    norwegian: true,
  },
  {
    name: "nb-missing-file",
    text: "Det er ikke mulig å åpne filen fordi den mangler. Vil du at jeg skal lage en ny? Si hva du vil, så kan jeg hjelpe deg.",
    language: "da",
    norwegian: true,
  },
  {
    name: "nb-question",
    text: "Takk for spørsmålet. Jeg fikk sjekket loggen, og det ser ut som noen har endret innstillingene etter oppdateringen.",
    language: "da",
    norwegian: true,
  },
  {
    name: "da-files",
    text: "Jeg har kigget på filerne, og der er ikke noget galt med koden. Du kan prøve at køre testen igen, hvis du vil.",
    language: "da",
    norwegian: false,
  },
  {
    name: "da-question",
    text: "Tak for spørgsmålet. Jeg fik tjekket loggen, og det ser ud til, at nogen har ændret indstillingerne efter opdateringen.",
    language: "da",
    norwegian: false,
  },
  {
    name: "da-help",
    text: "Hvad vil du have, at jeg gør nu? Jeg kan hjælpe dig med meget, men jeg har brug for lidt mere tid.",
    language: "da",
    norwegian: false,
  },
  {
    name: "sv-files",
    text: "Jag har tittat på filerna, och det är inget fel med koden. Du kan försöka köra testet igen om du vill.",
    language: "sv",
    norwegian: false,
  },
  {
    name: "sv-question",
    text: "Tack för frågan. Jag fick kolla loggen, och det ser ut som att någon har ändrat inställningarna efter uppdateringen.",
    language: "sv",
    norwegian: false,
  },
  {
    name: "sv-summary",
    text: "Jag har ändrat koden och kört alla tester igen. Nu fungerar det, och jag ska skicka en sammanfattning till dig.",
    language: "sv",
    norwegian: false,
  },
];

const HUNGARIAN = "Meg kell nézni a fájlt, és meg kell javítani a hibát, mielőtt újra futtatjuk a tesztet.";

interface DetectionReport {
  name: string;
  fallback: SpeechLanguage;
  language: SpeechLanguage | null;
  norwegian: boolean;
}

function detections(): DetectionReport[] {
  const reports: DetectionReport[] = [];
  for (const sample of SAMPLES) {
    for (const fallback of FALLBACKS) {
      const language = speechLanguageOf(sample.text, fallback);
      const norwegian = writtenInNorwegian(sample.text);
      reports.push({ name: sample.name, fallback, language, norwegian });
      assert.equal(language, sample.language, `${sample.name} with fallback ${fallback} read as ${language}`);
      assert.equal(norwegian, sample.norwegian, `${sample.name} Norwegian check gave ${norwegian}`);
    }
  }
  const hungarian = speechLanguageOf(HUNGARIAN, "en");
  reports.push({ name: "hu-meg", fallback: "en", language: hungarian, norwegian: writtenInNorwegian(HUNGARIAN) });
  assert.notEqual(hungarian, "da", "Hungarian text with the word meg must not be read as Danish");
  return reports;
}

async function sentLanguageCode(language: SpeechLanguage | null): Promise<string | null> {
  const model = CLOUD_SPEECH_MODELS.find((candidate) => candidate.id === "elevenlabs-flash-v2.5");
  assert.ok(model, "ElevenLabs Flash v2.5 is a cloud speech model");
  const bodies: string[] = [];
  const fetcher: SpeechFetch = async (_input, init) => {
    bodies.push(String(init?.body));
    return new Response(new Uint8Array(480), { status: 200, headers: { "content-type": "audio/pcm" } });
  };
  await Effect.runPromise(
    speakInCloud(fetcher, {
      model,
      key: "test-key",
      text: SAMPLES[0]?.text ?? "",
      language,
      elevenLabsVoice: "alice",
      xaiVoice: "eve",
    }),
  );
  assert.equal(bodies.length, 1, "one ElevenLabs request");
  return decodeSentBody(bodies[0] ?? "{}").language_code ?? null;
}

async function main(): Promise<void> {
  const detected = detections();
  const norwegianCode = await sentLanguageCode(null);
  const danishCode = await sentLanguageCode("da");
  assert.equal(norwegianCode, null, "a Norwegian reply sends no language_code to ElevenLabs");
  assert.equal(danishCode, "da", "a Danish reply still sends language_code da");
  mkdirSync(OUT, { recursive: true });
  const report = {
    passed: true,
    detections: detected,
    elevenLabsLanguageCode: { norwegian: norwegianCode, danish: danishCode },
  };
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`Norwegian speech language E2E passed. Report: ${resolve(OUT, "report.json")}\n`);
}

await main();
