import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Schema, Semaphore } from "effect";
import { writeJsonFileAtomically } from "../atomic-json-file";
import { readVersionedJsonFile, type VersionedJsonFormat } from "../versioned-json-store";

const logger = createOpenBotLogger("memory-review");

export const ASKED_SKILL_QUESTION_LIMIT = 20;

const StoredSkillQuestions = Schema.Struct({
  version: Schema.Literal(1),
  agents: Schema.Array(Schema.Struct({ agentId: Schema.String, questions: Schema.Array(Schema.String) })),
});
type StoredSkillQuestions = typeof StoredSkillQuestions.Type;
const SKILL_QUESTIONS_FORMAT: VersionedJsonFormat<StoredSkillQuestions> = {
  current: 1,
  releases: { 1: Schema.decodeUnknownSync(StoredSkillQuestions) },
};

export class MemoryReviewSkillQuestions {
  readonly #path: string;
  #writePath: string;
  readonly #questions = new Map<string, readonly string[]>();
  readonly #writes = Semaphore.makeUnsafe(1);
  #loaded = false;

  constructor(path: string) {
    this.#path = path;
    this.#writePath = path;
  }

  #load(): Effect.Effect<void> {
    return this.#loaded ? Effect.void : this.#writes.withPermit(Effect.uninterruptible(this.#read()));
  }

  readonly #read = Effect.fn("MemoryReviewSkillQuestions.read")(function* (this: MemoryReviewSkillQuestions) {
    if (this.#loaded) return;
    this.#loaded = true;
    const loaded = yield* readVersionedJsonFile(this.#path, SKILL_QUESTIONS_FORMAT);
    this.#writePath = loaded.writePath;
    if (loaded.state === "damaged")
      logger.warn("The asked skill questions are damaged. The reviews see only the questions in the chat.");
    else if (loaded.state === "unreadable") logger.warn("Could not read the asked skill questions.");
    else if (loaded.state === "kept")
      logger.warn("A newer version wrote the asked skill questions file. It stays unchanged.");
    for (const agent of loaded.value?.agents ?? []) this.#questions.set(agent.agentId, agent.questions);
  }).bind(this);

  list(agentId: string): Effect.Effect<readonly string[]> {
    return this.#load().pipe(Effect.map(() => this.#questions.get(agentId) ?? []));
  }

  add(agentId: string, questions: readonly string[]): Effect.Effect<void> {
    if (questions.length === 0) return Effect.void;
    return this.#load().pipe(
      Effect.andThen(
        Effect.suspend(() => {
          const kept = (this.#questions.get(agentId) ?? []).filter((question) => !questions.includes(question));
          this.#questions.set(agentId, [...kept, ...questions].slice(-ASKED_SKILL_QUESTION_LIMIT));
          return this.#write();
        }),
      ),
    );
  }

  forgetAgent(agentId: string): Effect.Effect<void> {
    return this.#load().pipe(
      Effect.andThen(Effect.suspend(() => (this.#questions.delete(agentId) ? this.#write() : Effect.void))),
    );
  }

  #write(): Effect.Effect<void> {
    return this.#writes
      .withPermit(
        Effect.uninterruptible(
          Effect.suspend(() => {
            const stored: StoredSkillQuestions = {
              version: 1,
              agents: [...this.#questions].map(([agentId, questions]) => ({ agentId, questions })),
            };
            return writeJsonFileAtomically(this.#writePath, stored, { createDirectory: true });
          }),
        ),
      )
      .pipe(
        Effect.catch((failure) =>
          Effect.sync(() => logger.warn("Could not save the asked skill questions.", { error: failure.cause })),
        ),
      );
  }
}
