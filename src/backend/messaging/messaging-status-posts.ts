import { readFileSync } from "node:fs";
import { isMessagingStatusTexts, type MessagingStatusTexts } from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Schema, Semaphore } from "effect";
import { writeJsonFileAtomically } from "../atomic-json-file";

const logger = createOpenBotLogger("messaging-status-posts");

const Target = Schema.Struct({ platformChannelId: Schema.String, replyThreadId: Schema.NullOr(Schema.String) });

const PendingFinal = Schema.Struct({
  answer: Schema.Boolean,
  text: Schema.String,
  reaction: Schema.NullOr(Schema.Literals(["done", "stopped", "failed"])),
  status: Schema.optional(Schema.Literals(["failed", "noAnswer", "stopped", "delegated"])),
  replacesAnswer: Schema.optional(Schema.Boolean),
  clearsReceived: Schema.optional(Schema.Boolean),
  whatsappFailure: Schema.optional(
    Schema.Struct({
      at: Schema.Finite,
      destination: Schema.Literals(["self", "chat", "quiet"]),
      reason: Schema.String,
    }),
  ),
});
export type PendingFinal = typeof PendingFinal.Type;

const StatusPost = Schema.Struct({
  connectionId: Schema.String,
  target: Target,
  messageId: Schema.NullOr(Schema.String),
  stopToken: Schema.NullOr(Schema.String),
  final: Schema.optional(PendingFinal),
  mergedMessageIds: Schema.optional(Schema.Array(Schema.String)),
});
export type StatusPost = typeof StatusPost.Type;

const StopButton = Schema.Struct({ linkId: Schema.String, authorId: Schema.String, connectionId: Schema.String });
export type StopButton = typeof StopButton.Type;

const StatusPostsFile = Schema.Struct({
  version: Schema.Literal(1),
  texts: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
  posts: Schema.Record(Schema.String, StatusPost),
  stops: Schema.Record(Schema.String, StopButton),
  receivedReactions: Schema.optional(Schema.Record(Schema.String, Schema.String)),
});
const decodeStatusPostsFile = Schema.decodeUnknownSync(StatusPostsFile);

export class MessagingStatusPosts {
  #texts = new Map<string, MessagingStatusTexts>();
  readonly posts = new Map<string, StatusPost>();
  readonly stops = new Map<string, StopButton>();
  readonly receivedReactions = new Map<string, string>();
  readonly restored = new Set<string>();
  readonly #path: string | null;
  readonly #writes = Semaphore.makeUnsafe(1);

  constructor(path: string | null) {
    this.#path = path;
  }

  load(connectionIds: ReadonlySet<string>): void {
    const path = this.#path;
    if (!path) return;
    let file: typeof StatusPostsFile.Type;
    try {
      file = decodeStatusPostsFile(JSON.parse(readFileSync(path, "utf8")));
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "ENOENT"))
        logger.warn("The status posts of messaging conversations could not be read.");
      return;
    }
    for (const [id, texts] of Object.entries(file.texts ?? {}))
      if (connectionIds.has(id) && isMessagingStatusTexts(texts)) this.#texts.set(id, texts);
    for (const [key, post] of Object.entries(file.posts)) {
      if (!connectionIds.has(post.connectionId)) continue;
      this.posts.set(key, post);
      this.restored.add(key);
    }
    for (const [token, stop] of Object.entries(file.stops))
      if (connectionIds.has(stop.connectionId)) this.stops.set(token, stop);
    for (const [key, connectionId] of Object.entries(file.receivedReactions ?? {}))
      if (connectionIds.has(connectionId)) this.receivedReactions.set(key, connectionId);
  }

  texts(connectionId: string) {
    return this.#texts.get(connectionId);
  }

  #write(texts: ReadonlyMap<string, MessagingStatusTexts>) {
    if (!this.#path) return Effect.void;
    return writeJsonFileAtomically(
      this.#path,
      {
        version: 1,
        posts: Object.fromEntries(this.posts),
        stops: Object.fromEntries(this.stops),
        receivedReactions: Object.fromEntries(this.receivedReactions),
        texts: Object.fromEntries(texts),
      },
      { createDirectory: true },
    );
  }

  readonly setTexts = Effect.fn("MessagingStatusPosts.setTexts")(function* (
    this: MessagingStatusPosts,
    id: string,
    update: (saved: MessagingStatusTexts | undefined) => MessagingStatusTexts,
  ) {
    yield* this.#writes.withPermit(
      Effect.gen({ self: this }, function* () {
        const next = new Map(this.#texts);
        const texts = update(next.get(id));
        if (Object.values(texts).some(Boolean)) next.set(id, texts);
        else next.delete(id);
        yield* this.#write(next);
        this.#texts = next;
      }).pipe(Effect.uninterruptible),
    );
  });

  readonly save = Effect.fn("MessagingStatusPosts.save")(function* (this: MessagingStatusPosts) {
    yield* this.#writes.withPermit(Effect.suspend(() => this.#write(this.#texts))).pipe(
      Effect.catch((failure) =>
        Effect.sync(() =>
          logger.warn("The status posts of messaging conversations could not be saved.", {
            operation: failure.operation,
          }),
        ),
      ),
    );
  });
}
