import {
  CLOUD_SPEECH_MODELS,
  ELEVENLABS_VOICE_MODEL_ID,
  KOKORO_SPEECH_MODEL_ID,
  LOCAL_SPEECH_MODELS,
  SPEECH_LANGUAGES,
  SPEECH_MODEL_ID,
  type SpeechModelId,
  VOICE_KEY_PROVIDER_NAMES,
  VOICE_MODELS,
  type VoiceKeyProvider,
  type VoiceModelId,
  type VoiceModelInfo,
  WHISPER_LANGUAGES,
  type WhisperLanguage,
} from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";

export type LanguageGrade = "A" | "A−" | "B+" | "B" | "B−" | "C";
export type GradeValue = LanguageGrade | null;
export type ModelSpeed = 1 | 2 | 3 | 4;
export type ModelBadge = "recommended" | "fastest" | "accurate";
export type ModelPlace = "local" | VoiceKeyProvider;
export type ModelKind = "listen" | "speak";

export interface CatalogModel<Id extends string = string> {
  id: Id;
  kind: ModelKind;
  name: string;
  place: ModelPlace;
  bytes: number | null;
  description: AppTextKey;
  badge: ModelBadge | null;
  isNew: boolean;
  speed: ModelSpeed;
  grade: (language: WhisperLanguage) => GradeValue;
}

const GRADE_ORDER: readonly LanguageGrade[] = ["A", "A−", "B+", "B", "B−", "C"];

const PARAKEET_LANGUAGES: readonly WhisperLanguage[] = [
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
const QWEN_LANGUAGES: readonly WhisperLanguage[] = [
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
  "fa",
  "el",
  "hu",
  "mk",
  "ro",
];
const ELEVENLABS_V2_LANGUAGES: readonly WhisperLanguage[] = [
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
const ELEVENLABS_FLASH_LANGUAGES: readonly WhisperLanguage[] = [...ELEVENLABS_V2_LANGUAGES, "hu", "no", "vi"];
const COHERE_LANGUAGES: readonly WhisperLanguage[] = [
  "ar",
  "de",
  "el",
  "en",
  "es",
  "fr",
  "it",
  "ja",
  "ko",
  "nl",
  "pl",
  "pt",
  "vi",
  "zh",
];
const MAJOR_LANGUAGES: readonly WhisperLanguage[] = [
  "en",
  "es",
  "fr",
  "de",
  "it",
  "pt",
  "pl",
  "nl",
  "ru",
  "uk",
  "ja",
  "ko",
  "zh",
];
const WESTERN_LANGUAGES: readonly WhisperLanguage[] = ["en", "es", "de", "fr", "it", "pt"];
const WIDE_LANGUAGES: readonly WhisperLanguage[] = WHISPER_LANGUAGES;

function tiers(levels: readonly (readonly [LanguageGrade, readonly WhisperLanguage[]])[]) {
  const grades = new Map<WhisperLanguage, LanguageGrade>();
  for (const [grade, languages] of levels)
    for (const language of languages) if (!grades.has(language)) grades.set(language, grade);
  return (language: WhisperLanguage): GradeValue => grades.get(language) ?? null;
}

interface ListenTraits {
  description: AppTextKey;
  badge: ModelBadge | null;
  isNew: boolean;
  speed: ModelSpeed;
  grade: (language: WhisperLanguage) => GradeValue;
}

const LISTEN_TRAITS: Record<VoiceModelId, ListenTraits> = {
  "parakeet-ultra": {
    description: "settings.voice.model.parakeetUltra.description",
    badge: "recommended",
    isNew: true,
    speed: 3,
    grade: tiers([
      ["A", ["en", "de", "es", "fr", "it", "pt", "nl"]],
      ["A−", ["pl", "ru", "uk", "cs", "sv", "da", "fi", "ro", "sk"]],
      ["B+", PARAKEET_LANGUAGES],
    ]),
  },
  "parakeet-tdt-0.6b-v3": {
    description: "settings.voice.model.parakeet.description",
    badge: null,
    isNew: false,
    speed: 3,
    grade: tiers([
      ["A", ["en"]],
      ["A−", ["de", "es", "fr", "it", "pt", "nl"]],
      ["B+", ["pl", "ru", "uk", "cs", "sv", "da", "fi", "ro", "sk"]],
      ["B", PARAKEET_LANGUAGES],
    ]),
  },
  "parakeet-unified-en-0.6b": {
    description: "settings.voice.model.parakeetUnified.description",
    badge: "fastest",
    isNew: false,
    speed: 4,
    grade: tiers([["A", ["en"]]]),
  },
  "qwen3-asr-0.6b": {
    description: "settings.voice.model.qwen.description",
    badge: null,
    isNew: true,
    speed: 2,
    grade: tiers([
      ["A", ["zh", "en"]],
      ["A−", ["yue", "ja", "ko"]],
      ["B+", ["de", "fr", "es", "pt", "it", "ru", "ar"]],
      ["B", QWEN_LANGUAGES],
    ]),
  },
  "sense-voice-small": {
    description: "settings.voice.model.senseVoice.description",
    badge: null,
    isNew: true,
    speed: 4,
    grade: tiers([
      ["A", ["zh", "yue"]],
      ["A−", ["ja", "ko"]],
      ["B+", ["en"]],
    ]),
  },
  "zipformer-thai": {
    description: "settings.voice.model.zipformerThai.description",
    badge: null,
    isNew: true,
    speed: 4,
    grade: tiers([["A−", ["th"]]]),
  },
  "lomasub-open": {
    description: "settings.voice.model.lomasubOpen.description",
    badge: null,
    isNew: true,
    speed: 3,
    grade: tiers([["A", ["th"]]]),
  },
  "whisper-turbo": {
    description: "settings.voice.model.whisper.description",
    badge: null,
    isNew: false,
    speed: 1,
    grade: tiers([
      ["A", WESTERN_LANGUAGES],
      ["A−", MAJOR_LANGUAGES],
      ["B+", WIDE_LANGUAGES],
    ]),
  },
  "cohere-transcribe-03-2026": {
    description: "settings.voice.model.cohere.description",
    badge: null,
    isNew: false,
    speed: 1,
    grade: tiers([
      ["A", WESTERN_LANGUAGES],
      ["A−", COHERE_LANGUAGES],
    ]),
  },
  "bark-3.0-plus": {
    description: "settings.voice.model.bark.description",
    badge: null,
    isNew: false,
    speed: 4,
    grade: tiers([["B", ["en"]]]),
  },
  [ELEVENLABS_VOICE_MODEL_ID]: {
    description: "settings.voice.model.elevenlabs.description",
    badge: "accurate",
    isNew: false,
    speed: 3,
    grade: tiers([
      ["A", MAJOR_LANGUAGES],
      ["B+", WIDE_LANGUAGES],
    ]),
  },
  "groq-whisper-large-v3-turbo": {
    description: "settings.voice.model.groqTurbo.description",
    badge: null,
    isNew: false,
    speed: 4,
    grade: tiers([
      ["A", WESTERN_LANGUAGES],
      ["A−", MAJOR_LANGUAGES],
      ["B+", WIDE_LANGUAGES],
    ]),
  },
  "groq-whisper-large-v3": {
    description: "settings.voice.model.groqLarge.description",
    badge: null,
    isNew: false,
    speed: 3,
    grade: tiers([
      ["A", MAJOR_LANGUAGES],
      ["A−", WIDE_LANGUAGES],
    ]),
  },
};

const SPEAK_TRAITS: Record<SpeechModelId, ListenTraits> = {
  [SPEECH_MODEL_ID]: {
    description: "settings.voice.speech.model.description",
    badge: "recommended",
    isNew: false,
    speed: 3,
    grade: tiers([
      ["A−", ["en"]],
      ["B+", ["es", "fr", "de", "it", "pt", "ko", "ja"]],
      ["B", SPEECH_LANGUAGES],
    ]),
  },
  [KOKORO_SPEECH_MODEL_ID]: {
    description: "settings.voice.speech.model.kokoro.description",
    badge: null,
    isNew: true,
    speed: 2,
    grade: tiers([
      ["A−", ["zh"]],
      ["B", ["en"]],
    ]),
  },
  "elevenlabs-flash-v2.5": {
    description: "settings.voice.speech.model.flash.description",
    badge: "fastest",
    isNew: false,
    speed: 4,
    grade: tiers([
      ["A−", ["en"]],
      ["B+", ELEVENLABS_FLASH_LANGUAGES],
    ]),
  },
  "elevenlabs-multilingual-v2": {
    description: "settings.voice.speech.model.multilingual.description",
    badge: null,
    isNew: false,
    speed: 2,
    grade: tiers([
      ["A", ["en"]],
      ["A−", ELEVENLABS_V2_LANGUAGES],
    ]),
  },
  "elevenlabs-v4-turbo": {
    description: "settings.voice.speech.model.v4Turbo.description",
    badge: null,
    isNew: false,
    speed: 3,
    grade: tiers([
      ["A", ["en"]],
      ["A−", MAJOR_LANGUAGES],
      ["B+", WIDE_LANGUAGES],
    ]),
  },
  "elevenlabs-v4": {
    description: "settings.voice.speech.model.v4.description",
    badge: "accurate",
    isNew: false,
    speed: 2,
    grade: tiers([
      ["A", MAJOR_LANGUAGES],
      ["A−", WIDE_LANGUAGES],
    ]),
  },
  "elevenlabs-v3": {
    description: "settings.voice.speech.model.v3.description",
    badge: null,
    isNew: false,
    speed: 1,
    grade: tiers([
      ["A", MAJOR_LANGUAGES],
      ["A−", WIDE_LANGUAGES],
    ]),
  },
  "xai-tts": {
    description: "settings.voice.speech.model.xai.description",
    badge: null,
    isNew: false,
    speed: 3,
    grade: tiers([
      ["A−", ["en"]],
      ["B+", MAJOR_LANGUAGES],
    ]),
  },
};

const LISTEN_MODELS = new Map(
  VOICE_MODELS.map((model): [VoiceModelId, CatalogModel<VoiceModelId>] => [
    model.id,
    {
      id: model.id,
      kind: "listen",
      name: model.name,
      place: model.kind === "cloud" ? model.provider : "local",
      bytes: model.kind === "local" ? model.bytes : null,
      ...LISTEN_TRAITS[model.id],
    },
  ]),
);

export function listenModel(model: VoiceModelInfo): CatalogModel<VoiceModelId> {
  const entry = LISTEN_MODELS.get(model.id);
  if (!entry) throw new Error(`Unknown voice model: ${model.id}`);
  return entry;
}

export const SPEAK_MODELS: readonly CatalogModel<SpeechModelId>[] = [
  ...LOCAL_SPEECH_MODELS.map(
    (model): CatalogModel<SpeechModelId> => ({
      id: model.id,
      kind: "speak",
      name: model.name,
      place: "local",
      bytes: model.bytes,
      ...SPEAK_TRAITS[model.id],
    }),
  ),
  ...CLOUD_SPEECH_MODELS.map(
    (model): CatalogModel<SpeechModelId> => ({
      id: model.id,
      kind: "speak",
      name: model.name,
      place: model.provider,
      bytes: null,
      ...SPEAK_TRAITS[model.id],
    }),
  ),
];

export function modelFullName(model: Pick<CatalogModel, "name" | "place">): string {
  if (model.place === "local") return model.name;
  const provider = VOICE_KEY_PROVIDER_NAMES[model.place];
  return model.name.startsWith(`${provider} `) ? model.name : `${provider} ${model.name}`;
}

export function weakestGrade(model: CatalogModel, languages: readonly WhisperLanguage[]): GradeValue {
  let weakest: LanguageGrade | null = null;
  for (const language of languages) {
    const grade = model.grade(language);
    if (grade === null) return null;
    if (weakest === null || GRADE_ORDER.indexOf(grade) > GRADE_ORDER.indexOf(weakest)) weakest = grade;
  }
  return weakest;
}

export function suitsLanguages(model: CatalogModel, languages: readonly WhisperLanguage[]): boolean {
  return languages.every((language) => {
    const grade = model.grade(language);
    return grade !== null && GRADE_ORDER.indexOf(grade) <= GRADE_ORDER.indexOf("B");
  });
}

function languageScore(model: CatalogModel, languages: readonly WhisperLanguage[]): number {
  const total = languages.reduce((sum, language) => {
    const grade = model.grade(language);
    return sum + (grade === null ? 0 : GRADE_ORDER.length - GRADE_ORDER.indexOf(grade));
  }, 0);
  return total * 10 + model.speed;
}

export function byLanguageFit<Model extends CatalogModel>(
  models: readonly Model[],
  languages: readonly WhisperLanguage[],
): Model[] {
  return [...models].sort((left, right) => languageScore(right, languages) - languageScore(left, languages));
}

const LANGUAGE_ALIASES: Readonly<Record<string, WhisperLanguage>> = { nb: "no", nn: "no", iw: "he", jv: "jw" };
const DEFAULT_LANGUAGE_COUNT = 3;

export function defaultPreferredLanguages(locales: readonly string[]): WhisperLanguage[] {
  const languages: WhisperLanguage[] = [];
  for (const locale of locales) {
    const code = locale.toLowerCase().split(/[-_]/u)[0] ?? "";
    const language = LANGUAGE_ALIASES[code] ?? WHISPER_LANGUAGES.find((candidate) => candidate === code);
    if (language && !languages.includes(language)) languages.push(language);
    if (languages.length === DEFAULT_LANGUAGE_COUNT) break;
  }
  return languages.length > 0 ? languages : ["en"];
}

export const VOICE_LANGUAGE_NAME = {
  af: "language.name.af",
  am: "language.name.am",
  ar: "language.name.ar",
  az: "language.name.az",
  be: "language.name.be",
  bg: "language.name.bg",
  bn: "language.name.bn",
  bs: "language.name.bs",
  ca: "language.name.ca",
  cs: "language.name.cs",
  cy: "language.name.cy",
  da: "language.name.da",
  de: "language.name.de",
  el: "language.name.el",
  en: "language.name.en",
  es: "language.name.es",
  et: "language.name.et",
  eu: "language.name.eu",
  fa: "language.name.fa",
  fi: "language.name.fi",
  fr: "language.name.fr",
  gl: "language.name.gl",
  gu: "language.name.gu",
  he: "language.name.he",
  hi: "language.name.hi",
  hr: "language.name.hr",
  hu: "language.name.hu",
  hy: "language.name.hy",
  id: "language.name.id",
  is: "language.name.is",
  it: "language.name.it",
  ja: "language.name.ja",
  jw: "language.name.jv",
  ka: "language.name.ka",
  kk: "language.name.kk",
  km: "language.name.km",
  kn: "language.name.kn",
  ko: "language.name.ko",
  lo: "language.name.lo",
  lt: "language.name.lt",
  lv: "language.name.lv",
  mk: "language.name.mk",
  ml: "language.name.ml",
  mn: "language.name.mn",
  mr: "language.name.mr",
  ms: "language.name.ms",
  mt: "language.name.mt",
  my: "language.name.my",
  ne: "language.name.ne",
  nl: "language.name.nl",
  no: "language.name.no",
  pa: "language.name.pa",
  pl: "language.name.pl",
  pt: "language.name.pt",
  ro: "language.name.ro",
  ru: "language.name.ru",
  si: "language.name.si",
  sk: "language.name.sk",
  sl: "language.name.sl",
  sq: "language.name.sq",
  sr: "language.name.sr",
  su: "language.name.su",
  sv: "language.name.sv",
  sw: "language.name.sw",
  ta: "language.name.ta",
  te: "language.name.te",
  th: "language.name.th",
  tr: "language.name.tr",
  uk: "language.name.uk",
  ur: "language.name.ur",
  uz: "language.name.uz",
  vi: "language.name.vi",
  yue: "language.name.yue",
  zh: "language.name.zh",
} as const satisfies Record<WhisperLanguage, AppTextKey>;
