import {
  DECISION_MODEL_LIMITS,
  type DecisionAnswer,
  type DecisionRequest,
  type DecisionResponse,
  isDecisionQuestionType,
} from "@openbot/contracts/ipc";
import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Result, Schema } from "effect";

const DEFAULT_BASE_URL = "https://opencode.ai/inference/go/systemone/v1/systemone";

export class DecisionFailure extends Schema.TaggedError<DecisionFailure>()("DecisionFailure", {
  cause: Schema.Defect(),
}) {}

export interface DecisionCredential {
  readonly token: string;
  readonly workspace?: string;
}

export type DecisionFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export interface DecisionServiceOptions {
  credentials: () => Effect.Effect<readonly DecisionCredential[], unknown>;
  baseUrl?: string;
  fetch?: DecisionFetch;
}

class DecisionAuthError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export class DecisionService {
  readonly #credentials: () => Effect.Effect<readonly DecisionCredential[], unknown>;
  readonly #baseUrl: string;
  readonly #fetch: DecisionFetch;

  constructor(options: DecisionServiceOptions) {
    this.#credentials = options.credentials;
    this.#baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.#fetch = options.fetch ?? fetch;
  }

  ask(request: DecisionRequest, timeoutMs = 20_000): Effect.Effect<DecisionResponse, DecisionFailure> {
    return Effect.gen({ self: this }, function* () {
      const credentials = yield* this.#credentials().pipe(Effect.mapError((cause) => new DecisionFailure({ cause })));
      if (credentials.length === 0) {
        return yield* new DecisionFailure({ cause: new Error(sourceText("error.decision.noKey")) });
      }
      let authFailure: DecisionAuthError | null = null;
      for (const credential of credentials) {
        const result = yield* Effect.tryPromise({
          try: () => this.#request(request, credential, timeoutMs),
          catch: (cause) => new DecisionFailure({ cause }),
        }).pipe(Effect.result);
        if (Result.isSuccess(result)) return result.success;
        const cause = result.failure.cause;
        if (cause instanceof DecisionAuthError) {
          authFailure = cause;
          continue;
        }
        return yield* Effect.fail(result.failure);
      }
      return yield* new DecisionFailure({
        cause: authFailure ?? new Error(sourceText("error.decision.unauthorized")),
      });
    });
  }

  async #request(
    request: DecisionRequest,
    credential: DecisionCredential,
    timeoutMs: number,
  ): Promise<DecisionResponse> {
    const response = await this.#fetch(this.#baseUrl, {
      method: "POST",
      headers: {
        authorization: `Bearer ${credential.token}`,
        ...(credential.workspace ? { "x-opencode-org-id": credential.workspace } : {}),
        "content-type": "application/json",
        accept: "application/json",
        "user-agent": "OpenBot",
      },
      body: JSON.stringify({
        model: request.model ?? undefined,
        state: request.state,
        questions: request.questions,
      }),
      signal: AbortSignal.timeout(Math.min(timeoutMs, DECISION_MODEL_LIMITS.timeoutMs)),
    });
    if (response.status === 401) throw new DecisionAuthError(401, sourceText("error.decision.unauthorized"));
    if (response.status === 403) throw new DecisionAuthError(403, sourceText("error.decision.forbidden"));
    if (response.status === 429) throw new Error(sourceText("error.decision.rateLimited"));
    if (!response.ok) throw new Error(sourceText("error.decision.failed"));
    const value = await response.json().catch(() => null);
    return decodeDecisionResponse(value);
  }
}

function decodeDecisionResponse(value: unknown): DecisionResponse {
  if (!isDynamicRecord(value) || !isString(value.model) || !isDynamicRecord(value.answers))
    throw new Error(sourceText("error.decision.invalidResponse"));
  const answers: Record<string, DecisionAnswer> = {};
  for (const [name, raw] of Object.entries(value.answers)) {
    const answer = decodeAnswer(raw);
    if (!answer) throw new Error(sourceText("error.decision.invalidResponse"));
    answers[name] = answer;
  }
  return { model: value.model, answers };
}

function decodeAnswer(value: unknown): DecisionAnswer | null {
  if (!isDynamicRecord(value)) return null;
  const answer: DecisionAnswer = {};
  if (value.noul !== undefined) {
    if (!isNumber(value.noul) || value.noul < 0 || value.noul > 1) return null;
    answer.noul = value.noul;
  }
  if (value.choice !== undefined) {
    if (!isString(value.choice)) return null;
    answer.choice = value.choice;
  }
  if (value.score !== undefined) {
    if (!isNumber(value.score) || value.score < 0) return null;
    answer.score = value.score;
  }
  if (value.confidence !== undefined) {
    if (!isNumber(value.confidence) || value.confidence < 0 || value.confidence > 1) return null;
    answer.confidence = value.confidence;
  }
  if (value.probabilities !== undefined) {
    if (!isDynamicRecord(value.probabilities)) return null;
    const probabilities: Record<string, number> = {};
    for (const [name, probability] of Object.entries(value.probabilities)) {
      if (!isNumber(probability) || probability < 0 || probability > 1) return null;
      probabilities[name] = probability;
    }
    answer.probabilities = probabilities;
  }
  if (value.legend !== undefined) {
    if (!isDynamicRecord(value.legend)) return null;
    const legend: Record<string, string> = {};
    for (const [index, label] of Object.entries(value.legend)) {
      if (!isString(label)) return null;
      legend[index] = label;
    }
    answer.legend = legend;
  }
  return Object.keys(answer).length > 0 ? answer : null;
}

export function isDecisionQuestion(value: unknown): boolean {
  return isDynamicRecord(value) && isDecisionQuestionType(value.type) && isString(value.instructions);
}
