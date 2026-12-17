import { type AgentEvent, PROMPT_SUGGESTION_MAX_LENGTH } from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";
import { Cause, Deferred, Effect } from "effect";
import type { AgentClient } from "../agent-client";
import { isRecord } from "../protocol";

const logger = createOpenBotLogger("prompt-suggestions");

const MAX_OPEN_OFFERS = 256;
const CODEX_SAMPLE_TIMEOUT_MS = 60_000;
const PROMPT_SUGGESTION_SAMPLE_PROMPT =
  "Predict the next message the user will send in this conversation. Reply with only that message, written as the user would type it, in under 20 words. Do not use tools. If there is no clear next step, reply with nothing.";

interface PromptSuggestionOffer {
  agentId: string;
  publicThreadId: string;
  turnId: string;
}

interface PromptSuggestionsOptions {
  enabled(): boolean;
  emit(event: AgentEvent): void;
  mask(text: string): string;
}

function remember<T>(entries: Map<string, T>, key: string, value: T): void {
  entries.delete(key);
  entries.set(key, value);
  while (entries.size > MAX_OPEN_OFFERS) {
    const oldest = entries.keys().next().value;
    if (oldest === undefined) return;
    entries.delete(oldest);
  }
}

function decodeSampleText(value: unknown): string | null {
  return isRecord(value) && typeof value.text === "string" ? value.text : null;
}

const HAS_WORD_CHARACTER = /[\p{L}\p{N}]/u;

function codexSample(client: AgentClient, threadId: string, turnId: string) {
  return client.request(
    "thread/sample",
    { threadId, expectedTurnId: turnId, prompt: PROMPT_SUGGESTION_SAMPLE_PROMPT, effort: "low" },
    decodeSampleText,
    CODEX_SAMPLE_TIMEOUT_MS,
  );
}

export class PromptSuggestions {
  readonly #options: PromptSuggestionsOptions;
  readonly #offers = new Map<string, PromptSuggestionOffer>();
  readonly #early = new Map<string, { turnId: string; text: string }>();
  readonly #sampling = new Map<string, { turnId: string; stop: Deferred.Deferred<void> }>();

  constructor(options: PromptSuggestionsOptions) {
    this.#options = options;
  }

  enabled(): boolean {
    return this.#options.enabled();
  }

  withdraw(threadId: string, turnId?: string): void {
    this.#dropOffer(threadId, turnId);
    this.#stopSampling(threadId, turnId);
  }

  #stopSampling(threadId: string, turnId?: string): void {
    const sampling = this.#sampling.get(threadId);
    if (!sampling || (turnId !== undefined && sampling.turnId !== turnId)) return;
    this.#sampling.delete(threadId);
    Deferred.doneUnsafe(sampling.stop, Effect.void);
  }

  #dropOffer(threadId: string, turnId?: string): void {
    if (turnId === undefined || this.#offers.get(threadId)?.turnId === turnId) this.#offers.delete(threadId);
    if (turnId === undefined || this.#early.get(threadId)?.turnId === turnId) this.#early.delete(threadId);
  }

  offer(threadId: string, offer: PromptSuggestionOffer): boolean {
    this.#offers.delete(threadId);
    const early = this.#early.get(threadId);
    this.#early.delete(threadId);
    if (!this.#options.enabled()) return false;
    remember(this.#offers, threadId, offer);
    if (early?.turnId === offer.turnId) this.received(threadId, early.turnId, early.text);
    return true;
  }

  received(threadId: string, turnId: string, text: string): void {
    const offer = this.#offers.get(threadId);
    if (!offer) {
      remember(this.#early, threadId, { turnId, text });
      return;
    }
    if (offer.turnId !== turnId) return;
    this.#offers.delete(threadId);
    if (!this.#options.enabled()) return;
    const suggestion = this.#options.mask(text).trim();
    if (!HAS_WORD_CHARACTER.test(suggestion) || suggestion.length > PROMPT_SUGGESTION_MAX_LENGTH) return;
    this.#options.emit({
      type: "prompt-suggestion",
      agentId: offer.agentId,
      threadId: offer.publicThreadId,
      turnId,
      text: suggestion,
    });
  }

  samples(client: AgentClient): boolean {
    return client.samplePromptSuggestion !== undefined || client.provider === "codex";
  }

  sample(client: AgentClient, threadId: string, turnId: string): Effect.Effect<void> {
    return Effect.suspend(() => {
      this.#stopSampling(threadId);
      const stop = Deferred.makeUnsafe<void>();
      this.#sampling.set(threadId, { turnId, stop });
      const request = client.samplePromptSuggestion
        ? client.samplePromptSuggestion(threadId, turnId, PROMPT_SUGGESTION_SAMPLE_PROMPT)
        : codexSample(client, threadId, turnId);
      return request.pipe(
        Effect.flatMap((text) =>
          Effect.sync(() => {
            if (text === null) this.#dropOffer(threadId, turnId);
            else this.received(threadId, turnId, text);
          }),
        ),
        Effect.catchCause((cause) =>
          Effect.sync(() => {
            this.#dropOffer(threadId, turnId);
            logger.debug("The provider gave no suggested next prompt.", {
              provider: client.provider,
              error: Cause.squash(cause),
            });
          }),
        ),
        Effect.raceFirst(Deferred.await(stop)),
        Effect.ensuring(
          Effect.sync(() => {
            if (this.#sampling.get(threadId)?.stop === stop) this.#sampling.delete(threadId);
          }),
        ),
      );
    });
  }
}
