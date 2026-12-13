import { isBoolean, isDynamicRecord, isNumber, isOneOf, isString } from "./runtime-values";

export const DECISION_PROVIDER_IDS = ["opencode-go"] as const;
export type DecisionProviderId = (typeof DECISION_PROVIDER_IDS)[number];

export const DECISION_QUESTION_TYPES = ["noul", "choice", "score"] as const;
export type DecisionQuestionType = (typeof DECISION_QUESTION_TYPES)[number];

export const DECISION_FALLBACKS = ["fail", "text"] as const;
export type DecisionFallback = (typeof DECISION_FALLBACKS)[number];

export const DECISION_MODEL_LIMITS = {
  questions: 10,
  instructions: 2_000,
  state: 200_000,
  criteria: 255,
  scoreLevels: 10,
  threshold: 1,
  timeoutMs: 60_000,
} as const;

export interface DecisionModelOption {
  provider: DecisionProviderId;
  id: string;
  name: string;
  questionTypes: readonly DecisionQuestionType[];
  media: readonly ("image" | "audio" | "video" | "pdf")[];
  inputPerMillion: number;
  privacy: string;
}

export const DECISION_MODELS: readonly DecisionModelOption[] = [
  {
    provider: "opencode-go",
    id: "jev-1.14",
    name: "Jev 1.14",
    questionTypes: ["noul", "choice", "score"],
    media: [],
    inputPerMillion: 0.042,
    privacy: "OpenCode Go, US/EU",
  },
  {
    provider: "opencode-go",
    id: "jev-1.13-free",
    name: "Jev 1.13 Free",
    questionTypes: ["noul", "choice", "score"],
    media: [],
    inputPerMillion: 0,
    privacy: "OpenCode Go, free for a limited time",
  },
  {
    provider: "opencode-go",
    id: "gemini-decision-1",
    name: "Gemini Decision 1",
    questionTypes: ["noul", "choice", "score"],
    media: ["image", "audio", "video", "pdf"],
    inputPerMillion: 0.1,
    privacy: "OpenCode Go, US/EU",
  },
  {
    provider: "opencode-go",
    id: "gpt-6-luna-decision",
    name: "GPT 6 Luna Decision",
    questionTypes: ["noul", "choice", "score"],
    media: ["image"],
    inputPerMillion: 0.1,
    privacy: "OpenCode Go, US/EU",
  },
];

export interface DecisionNoulQuestion {
  type: "noul";
  instructions: string;
  criteria?: Record<string, string>;
}

export interface DecisionChoiceQuestion {
  type: "choice";
  instructions: string;
  criteria: Record<string, string>;
}

export interface DecisionScoreQuestion {
  type: "score";
  instructions: string;
  criteria: readonly string[];
}

export type DecisionQuestion = DecisionNoulQuestion | DecisionChoiceQuestion | DecisionScoreQuestion;

export interface DecisionRequest {
  provider?: DecisionProviderId | undefined;
  model?: string | undefined;
  state: string;
  questions: Record<string, DecisionQuestion>;
}

export interface DecisionAnswer {
  noul?: number;
  choice?: string;
  score?: number;
  legend?: Record<string, string>;
  probabilities?: Record<string, number>;
  confidence?: number;
}

export interface DecisionResponse {
  model: string;
  answers: Record<string, DecisionAnswer>;
}

export interface HostDecisionSettings {
  version: 1;
  enabled: boolean;
  provider: DecisionProviderId;
  model: string;
  threshold: number;
  timeoutMs: number;
  fallback: DecisionFallback;
}

export const EMPTY_HOST_DECISION_SETTINGS: HostDecisionSettings = {
  version: 1,
  enabled: false,
  provider: "opencode-go",
  model: "jev-1.14",
  threshold: 0.5,
  timeoutMs: 20_000,
  fallback: "fail",
};

export function isDecisionProviderId(value: unknown): value is DecisionProviderId {
  return isOneOf(DECISION_PROVIDER_IDS, value);
}

export function isDecisionQuestionType(value: unknown): value is DecisionQuestionType {
  return isOneOf(DECISION_QUESTION_TYPES, value);
}

export function isDecisionFallback(value: unknown): value is DecisionFallback {
  return isOneOf(DECISION_FALLBACKS, value);
}

export function isHostDecisionSettings(value: unknown): value is HostDecisionSettings {
  return (
    isDynamicRecord(value) &&
    value.version === 1 &&
    isBoolean(value.enabled) &&
    isDecisionProviderId(value.provider) &&
    isString(value.model) &&
    isNumber(value.threshold) &&
    value.threshold >= 0 &&
    value.threshold <= 1 &&
    isNumber(value.timeoutMs) &&
    value.timeoutMs > 0 &&
    value.timeoutMs <= DECISION_MODEL_LIMITS.timeoutMs &&
    isDecisionFallback(value.fallback)
  );
}

export function decodeHostDecisionSettings(value: unknown): HostDecisionSettings {
  if (!isHostDecisionSettings(value)) throw new Error("Invalid decision model setting.");
  return {
    version: 1,
    enabled: value.enabled,
    provider: value.provider,
    model: value.model,
    threshold: value.threshold,
    timeoutMs: value.timeoutMs,
    fallback: value.fallback,
  };
}

export function isDecisionModelOption(value: unknown): value is DecisionModelOption {
  return (
    isDynamicRecord(value) &&
    isDecisionProviderId(value.provider) &&
    isString(value.id) &&
    isString(value.name) &&
    Array.isArray(value.questionTypes) &&
    value.questionTypes.every(isDecisionQuestionType) &&
    Array.isArray(value.media) &&
    value.media.every((media) => isOneOf(["image", "audio", "video", "pdf"] as const, media)) &&
    isNumber(value.inputPerMillion) &&
    isString(value.privacy)
  );
}

export function isDecisionResponse(value: unknown): value is DecisionResponse {
  return (
    isDynamicRecord(value) &&
    isString(value.model) &&
    isDynamicRecord(value.answers) &&
    Object.values(value.answers).every(
      (answer) =>
        isDynamicRecord(answer) &&
        (answer.noul === undefined || (isNumber(answer.noul) && answer.noul >= 0 && answer.noul <= 1)) &&
        (answer.choice === undefined || isString(answer.choice)) &&
        (answer.score === undefined || isNumber(answer.score)),
    )
  );
}

export function isDecisionRequest(value: unknown): value is DecisionRequest {
  return (
    isDynamicRecord(value) &&
    isString(value.state) &&
    value.state.length <= DECISION_MODEL_LIMITS.state &&
    isDynamicRecord(value.questions) &&
    Object.keys(value.questions).length > 0 &&
    Object.keys(value.questions).length <= DECISION_MODEL_LIMITS.questions &&
    Object.values(value.questions).every(isDecisionQuestion)
  );
}

function isStringRecord(value: unknown, max: number): boolean {
  return (
    isDynamicRecord(value) &&
    Object.keys(value).length >= 2 &&
    Object.keys(value).length <= max &&
    Object.values(value).every(isString)
  );
}

function isDecisionQuestion(value: unknown): value is DecisionQuestion {
  if (
    !isDynamicRecord(value) ||
    !isDecisionQuestionType(value.type) ||
    !isString(value.instructions) ||
    value.instructions.length === 0 ||
    value.instructions.length > DECISION_MODEL_LIMITS.instructions
  )
    return false;
  if (value.type === "noul")
    return value.criteria === undefined || isStringRecord(value.criteria, DECISION_MODEL_LIMITS.criteria);
  if (value.type === "choice") return isStringRecord(value.criteria, DECISION_MODEL_LIMITS.criteria);
  return (
    Array.isArray(value.criteria) &&
    value.criteria.length >= 2 &&
    value.criteria.length <= DECISION_MODEL_LIMITS.scoreLevels &&
    value.criteria.every(isString)
  );
}
