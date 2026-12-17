import { cloudSpeechModel, SPEECH_LANGUAGES } from "@openbot/contracts/ipc";
import type { MobileTextKey, MobileTranslate } from "@openbot/i18n/mobile";
import { phoneLanguages } from "@/shared/lib/phone-languages";
import type { ModelDownload } from "./model-download";
import { isLocalRecognition, localModelOf, localRecognitionInBinary } from "./recognition-models";
import { supertonicModel } from "./supertonic-model";
import {
  ELEVENLABS_SPEECH_MODEL_IDS,
  type ElevenLabsSpeechModelId,
  type RecognitionEngine,
  useVoiceSettings,
  type VoiceEngine,
} from "./voice-settings";

export type VoiceModelKind = "listen" | "speak";
type VoiceModelPlace = "builtIn" | "phone" | "cloud" | "server";
type LanguageGrade = "A" | "A−" | "B+" | "B" | "B−" | "C";
export type GradeValue = LanguageGrade | "unknown" | null;
type VoiceModelBadge = "recommended" | "fastest" | "accurate";
type VoiceModelSetup = "elevenlabs" | "groq" | "voice-server" | "supertonic" | "phone-recognizer";
export type SpeakModelId = "supertonic" | ElevenLabsSpeechModelId | "voice-server";

export interface VoiceModel {
  id: string;
  kind: VoiceModelKind;
  name: (t: MobileTranslate) => string;
  description: MobileTextKey;
  badge: VoiceModelBadge | null;
  place: VoiceModelPlace;
  speed: 1 | 2 | 3 | 4;
  download: ModelDownload | null;
  setup?: VoiceModelSetup;
  grade: (language: string) => GradeValue;
}

const GRADE_ORDER: readonly LanguageGrade[] = ["A", "A−", "B+", "B", "B−", "C"];

const PARAKEET_V3 = [
  "bg",
  "hr",
  "cs",
  "da",
  "nl",
  "en",
  "et",
  "fi",
  "fr",
  "de",
  "el",
  "hu",
  "it",
  "lv",
  "lt",
  "mt",
  "pl",
  "pt",
  "ro",
  "sk",
  "sl",
  "es",
  "sv",
  "ru",
  "uk",
];
const QWEN3_ASR = [
  "zh",
  "en",
  "yue",
  "ar",
  "de",
  "fr",
  "es",
  "pt",
  "id",
  "it",
  "ko",
  "ru",
  "th",
  "vi",
  "ja",
  "tr",
  "hi",
  "ms",
  "nl",
  "sv",
  "da",
  "fi",
  "pl",
  "cs",
  "fil",
  "fa",
  "el",
  "hu",
  "mk",
  "ro",
];
const PHONE_RECOGNIZER = [
  "ar",
  "ca",
  "cs",
  "da",
  "de",
  "el",
  "en",
  "es",
  "fi",
  "fr",
  "he",
  "hi",
  "hr",
  "hu",
  "id",
  "it",
  "ja",
  "ko",
  "ms",
  "nb",
  "nl",
  "pl",
  "pt",
  "ro",
  "ru",
  "sk",
  "sv",
  "th",
  "tr",
  "uk",
  "vi",
  "zh",
  "yue",
];
const ELEVENLABS_V2 = [
  "en",
  "ja",
  "zh",
  "de",
  "hi",
  "fr",
  "ko",
  "pt",
  "it",
  "es",
  "id",
  "nl",
  "tr",
  "fil",
  "pl",
  "sv",
  "bg",
  "ro",
  "ar",
  "cs",
  "el",
  "fi",
  "hr",
  "ms",
  "sk",
  "da",
  "ta",
  "uk",
  "ru",
];
const ELEVENLABS_FLASH = [...ELEVENLABS_V2, "hu", "nb", "vi"];
const WIDE = [
  ...new Set([
    ...ELEVENLABS_FLASH,
    ...PARAKEET_V3,
    ...QWEN3_ASR,
    ...PHONE_RECOGNIZER,
    "af",
    "az",
    "be",
    "bn",
    "bs",
    "ca",
    "cy",
    "et",
    "eu",
    "fa",
    "ga",
    "gl",
    "gu",
    "he",
    "hy",
    "is",
    "ka",
    "kk",
    "kn",
    "lt",
    "lv",
    "ml",
    "mr",
    "ne",
    "pa",
    "sl",
    "sq",
    "sr",
    "sw",
    "te",
    "th",
    "ur",
    "uz",
  ]),
];
const MAJOR = ["en", "es", "fr", "de", "it", "pt", "pl", "nl", "ru", "uk", "ja", "ko", "zh"];

function tiers(levels: readonly (readonly [LanguageGrade, readonly string[]])[]): (language: string) => GradeValue {
  const grades = new Map<string, LanguageGrade>();
  for (const [grade, languages] of levels)
    for (const language of languages) if (!grades.has(language)) grades.set(language, grade);
  return (language) => grades.get(language) ?? null;
}

const unknownGrade = () => "unknown" as const;

const LISTEN_MODELS: readonly VoiceModel[] = [
  {
    id: "system",
    kind: "listen",
    name: (t) => t("mobile.settings.voice.recognition.system"),
    description: "mobile.settings.voice.models.description.system",
    badge: null,
    place: "builtIn",
    speed: 4,
    download: null,
    setup: "phone-recognizer",
    grade: tiers([
      ["A−", ["en"]],
      ["B", PHONE_RECOGNIZER],
    ]),
  },
  {
    id: "parakeet",
    kind: "listen",
    name: (t) => t("mobile.settings.voice.recognition.parakeet"),
    description: "mobile.settings.voice.models.description.parakeet",
    badge: null,
    place: "phone",
    speed: 3,
    download: localModelOf("parakeet"),
    grade: tiers([
      ["A", ["en"]],
      ["A−", ["de", "es", "fr", "it", "pt", "nl"]],
      ["B+", ["pl", "ru", "uk", "cs", "sv", "da", "fi", "ro", "sk"]],
      ["B", PARAKEET_V3],
    ]),
  },
  {
    id: "parakeet-unified",
    kind: "listen",
    name: (t) => t("mobile.settings.voice.recognition.parakeetUnified"),
    description: "mobile.settings.voice.models.description.parakeetUnified",
    badge: "fastest",
    place: "phone",
    speed: 4,
    download: localModelOf("parakeet-unified"),
    grade: tiers([["A", ["en"]]]),
  },
  {
    id: "qwen3-asr",
    kind: "listen",
    name: (t) => t("mobile.settings.voice.recognition.qwen"),
    description: "mobile.settings.voice.models.description.qwen",
    badge: null,
    place: "phone",
    speed: 2,
    download: localModelOf("qwen3-asr"),
    grade: tiers([
      ["A", ["zh", "en"]],
      ["A−", ["yue", "ja", "ko"]],
      ["B+", ["de", "fr", "es", "pt", "it", "ru", "ar"]],
      ["B", QWEN3_ASR],
    ]),
  },
  {
    id: "parakeet-ultra",
    kind: "listen",
    name: (t) => t("mobile.settings.voice.recognition.parakeetUltra"),
    description: "mobile.settings.voice.models.description.parakeetUltra",
    badge: "recommended",
    place: "phone",
    speed: 3,
    download: localModelOf("parakeet-ultra"),
    grade: tiers([
      ["A", ["en", "de", "es", "fr", "it", "pt", "nl"]],
      ["A−", ["pl", "ru", "uk", "cs", "sv", "da", "fi", "ro", "sk"]],
      ["B+", PARAKEET_V3],
    ]),
  },
  {
    id: "zipformer-thai",
    kind: "listen",
    name: (t) => t("mobile.settings.voice.recognition.zipformerThai"),
    description: "mobile.settings.voice.models.description.zipformerThai",
    badge: null,
    place: "phone",
    speed: 4,
    download: localModelOf("zipformer-thai"),
    grade: tiers([["A−", ["th"]]]),
  },
  {
    id: "lomasub-open",
    kind: "listen",
    name: (t) => t("mobile.settings.voice.recognition.lomasubOpen"),
    description: "mobile.settings.voice.models.description.lomasubOpen",
    badge: null,
    place: "phone",
    speed: 3,
    download: localModelOf("lomasub-open"),
    grade: tiers([["A", ["th"]]]),
  },
  {
    id: "sense-voice",
    kind: "listen",
    name: (t) => t("mobile.settings.voice.recognition.senseVoice"),
    description: "mobile.settings.voice.models.description.senseVoice",
    badge: null,
    place: "phone",
    speed: 4,
    download: localModelOf("sense-voice"),
    grade: tiers([
      ["A", ["zh", "yue"]],
      ["A−", ["ja", "ko"]],
      ["B+", ["en"]],
    ]),
  },
  {
    id: "whisper-turbo",
    kind: "listen",
    name: (t) => t("mobile.settings.voice.recognition.whisper"),
    description: "mobile.settings.voice.models.description.whisper",
    badge: null,
    place: "phone",
    speed: 1,
    download: localModelOf("whisper-turbo"),
    grade: tiers([
      ["A", ["en", "es", "de", "fr", "it", "pt"]],
      ["A−", MAJOR],
      ["B+", WIDE],
    ]),
  },
  {
    id: "elevenlabs",
    kind: "listen",
    name: (t) => t("mobile.settings.voice.recognition.elevenLabs"),
    description: "mobile.settings.voice.models.description.scribe",
    badge: "accurate",
    place: "cloud",
    speed: 3,
    download: null,
    setup: "elevenlabs",
    grade: tiers([
      ["A", MAJOR],
      ["B+", WIDE],
    ]),
  },
  {
    id: "groq",
    kind: "listen",
    name: (t) => t("mobile.settings.voice.recognition.groq"),
    description: "mobile.settings.voice.models.description.groq",
    badge: null,
    place: "cloud",
    speed: 4,
    download: null,
    setup: "groq",
    grade: tiers([
      ["A", ["en", "es", "de", "fr", "it", "pt"]],
      ["A−", MAJOR],
      ["B+", WIDE],
    ]),
  },
  {
    id: "voice-server",
    kind: "listen",
    name: (t) => t("mobile.settings.voice.server.choice"),
    description: "mobile.settings.voice.models.description.serverListen",
    badge: null,
    place: "server",
    speed: 2,
    download: null,
    setup: "voice-server",
    grade: unknownGrade,
  },
];

const ELEVENLABS_SPEAK: Record<
  ElevenLabsSpeechModelId,
  Pick<VoiceModel, "description" | "badge" | "speed" | "grade">
> = {
  "elevenlabs-flash-v2.5": {
    description: "mobile.settings.voice.models.description.flash",
    badge: "fastest",
    speed: 4,
    grade: tiers([
      ["A−", ["en"]],
      ["B+", ELEVENLABS_FLASH],
    ]),
  },
  "elevenlabs-multilingual-v2": {
    description: "mobile.settings.voice.models.description.multilingual",
    badge: null,
    speed: 2,
    grade: tiers([
      ["A", ["en"]],
      ["A−", ELEVENLABS_V2],
    ]),
  },
  "elevenlabs-v4-turbo": {
    description: "mobile.settings.voice.models.description.v4Turbo",
    badge: null,
    speed: 3,
    grade: tiers([
      ["A", ["en"]],
      ["A−", MAJOR],
      ["B+", WIDE],
    ]),
  },
  "elevenlabs-v4": {
    description: "mobile.settings.voice.models.description.v4",
    badge: "accurate",
    speed: 2,
    grade: tiers([
      ["A", MAJOR],
      ["A−", WIDE],
    ]),
  },
  "elevenlabs-v3": {
    description: "mobile.settings.voice.models.description.v3",
    badge: null,
    speed: 1,
    grade: tiers([
      ["A", MAJOR],
      ["A−", WIDE],
    ]),
  },
};

const SPEAK_MODELS: readonly VoiceModel[] = [
  {
    id: "supertonic",
    kind: "speak",
    name: (t) => t("mobile.settings.voice.engine.supertonic"),
    description: "mobile.settings.voice.models.description.supertonic",
    badge: "recommended",
    place: "phone",
    speed: 3,
    download: supertonicModel,
    setup: "supertonic",
    grade: tiers([
      ["A−", ["en"]],
      ["B+", ["es", "fr", "de", "it", "pt", "ko", "ja"]],
      ["B", SPEECH_LANGUAGES],
    ]),
  },
  ...ELEVENLABS_SPEECH_MODEL_IDS.map(
    (id): VoiceModel => ({
      id,
      kind: "speak",
      name: () => cloudSpeechModel(id)?.name ?? id,
      place: "cloud",
      download: null,
      setup: "elevenlabs",
      ...ELEVENLABS_SPEAK[id],
    }),
  ),
  {
    id: "voice-server",
    kind: "speak",
    name: (t) => t("mobile.settings.voice.server.choice"),
    description: "mobile.settings.voice.models.description.serverSpeak",
    badge: null,
    place: "server",
    speed: 2,
    download: null,
    setup: "voice-server",
    grade: unknownGrade,
  },
];

export function voiceModels(kind: VoiceModelKind): readonly VoiceModel[] {
  if (kind === "speak") return SPEAK_MODELS;
  return LISTEN_MODELS.filter((model) => !isLocalRecognition(model.id) || localRecognitionInBinary(model.id));
}

export function voiceModel(kind: VoiceModelKind, id: string): VoiceModel | null {
  return (kind === "speak" ? SPEAK_MODELS : LISTEN_MODELS).find((model) => model.id === id) ?? null;
}

export function chosenModelId(
  kind: VoiceModelKind,
  settings: { recognition: RecognitionEngine; engine: VoiceEngine; elevenLabsModel: ElevenLabsSpeechModelId },
): string {
  if (kind === "listen") return settings.recognition;
  return settings.engine === "elevenlabs" ? settings.elevenLabsModel : settings.engine;
}

export function isSpeakModelId(id: string): id is SpeakModelId {
  return id === "supertonic" || id === "voice-server" || ELEVENLABS_SPEECH_MODEL_IDS.some((model) => model === id);
}

export function weakestGrade(model: VoiceModel, languages: readonly string[]): GradeValue {
  let weakest: LanguageGrade | null = null;
  for (const language of languages) {
    const grade = model.grade(language);
    if (grade === null || grade === "unknown") return grade;
    if (weakest === null || GRADE_ORDER.indexOf(grade) > GRADE_ORDER.indexOf(weakest)) weakest = grade;
  }
  return weakest;
}

export function suitsLanguages(model: VoiceModel, languages: readonly string[]): boolean {
  return languages.every((language) => {
    const grade = model.grade(language);
    return grade !== null && grade !== "unknown" && GRADE_ORDER.indexOf(grade) <= GRADE_ORDER.indexOf("B");
  });
}

export function languageScore(model: VoiceModel, languages: readonly string[]): number {
  const total = languages.reduce((sum, language) => {
    const grade = model.grade(language);
    return sum + (grade === null || grade === "unknown" ? 0 : GRADE_ORDER.length - GRADE_ORDER.indexOf(grade));
  }, 0);
  return total * 10 + model.speed;
}

export const PREFERENCE_LANGUAGES: readonly string[] = [...new Set([...WIDE, ...SPEECH_LANGUAGES])];

function phoneDefaultLanguages(): string[] {
  const codes = phoneLanguages()
    .map((tag) => tag.split(/[-_]/)[0]?.toLowerCase() ?? "")
    .filter((code) => PREFERENCE_LANGUAGES.includes(code));
  const unique = [...new Set(codes)].slice(0, 3);
  return unique.length > 0 ? unique : ["en"];
}

let phoneDefault: string[] | null = null;

export function usePreferredLanguages(): string[] {
  const saved = useVoiceSettings((state) => state.preferredLanguages);
  if (saved) return saved;
  phoneDefault ??= phoneDefaultLanguages();
  return phoneDefault;
}
