import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { type FileHandle, mkdir, open, readFile, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { Effect, Option, Schema, Struct } from "effect";

const SNAPSHOT_MAXIMUM_AGE_MILLISECONDS = 10 * 60_000;
const SNAPSHOT_FUTURE_SKEW_MILLISECONDS = 30_000;
const SNAPSHOT_SIGNATURE_CONTEXT = "openbot-signal-state-v1.";
const SNAPSHOT_FILE = "signal-state.json";
const SNAPSHOT_BYTES_LIMIT = 64 * 1024 * 1024;

const Expiring = Schema.Tuple([Schema.String, Schema.Number]);
export const TrustedResumeToken = Schema.Tuple([
  Schema.String,
  Schema.Struct({
    expiresAt: Schema.Number,
    hostId: Schema.String,
    sessionId: Schema.String,
    authEpoch: Schema.Number,
  }),
]);

export const SignalRefusals = Schema.Struct({
  usedTicketIds: Schema.Array(Expiring),
  revokedEpochs: Schema.Array(Expiring),
  revokedSessions: Schema.Array(Expiring),
  revokedMemberships: Schema.optional(Schema.Array(Expiring)),
  endedHostSessions: Schema.Array(Schema.Tuple([Schema.String, Schema.Array(Expiring)])),
  slackRouteFloors: Schema.Array(Expiring),
  telegramRouteFloors: Schema.Array(Expiring),
  discordRouteFloors: Schema.Array(Expiring),
  webhookRouteFloors: Schema.Array(Expiring),
});
export type SignalRefusals = typeof SignalRefusals.Type;
export type TrustedResumeTokenEntry = typeof TrustedResumeToken.Type;

const SignalStatePayload = Schema.Struct({
  version: Schema.Literal(1),
  signalId: Schema.String,
  writtenAt: Schema.Number,
  lastAuthEventAt: Schema.NullOr(Schema.Number),
  ticketCutoff: Schema.Number,
  routeCutoff: Schema.Number,
  trusted: Schema.Array(TrustedResumeToken),
  refusals: SignalRefusals,
});
export type SignalStatePayload = typeof SignalStatePayload.Type;

const UnknownList = Schema.Array(Schema.Unknown);
const RefusalLists = Schema.Struct({
  usedTicketIds: UnknownList,
  revokedEpochs: UnknownList,
  revokedSessions: UnknownList,
  revokedMemberships: Schema.optional(UnknownList),
  endedHostSessions: UnknownList,
  slackRouteFloors: UnknownList,
  telegramRouteFloors: UnknownList,
  discordRouteFloors: UnknownList,
  webhookRouteFloors: UnknownList,
} satisfies { readonly [Key in keyof typeof SignalRefusals.fields]: Schema.Top });
type RefusalLists = typeof RefusalLists.Type;
const SnapshotHead = SignalStatePayload.mapFields(Struct.omit(["trusted", "refusals"]));
export type SnapshotHead = typeof SnapshotHead.Type;
const SnapshotLists = Schema.Struct({ trusted: UnknownList, refusals: RefusalLists });
export interface SnapshotPart {
  readonly trusted: readonly TrustedResumeTokenEntry[];
  readonly refusals: SignalRefusals;
}

const SealedSnapshot = Schema.Struct({ payload: Schema.String, signature: Schema.String });
const parseJson = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Unknown));
const decodeHead = Schema.decodeUnknownOption(SnapshotHead);
const decodeLists = Schema.decodeUnknownOption(SnapshotLists);
const decodeRefusalLists = Schema.decodeUnknownOption(RefusalLists);
const decodeTrusted = Schema.decodeUnknownOption(SignalStatePayload.fields.trusted);
const decodeRefusals = Schema.decodeUnknownOption(SignalRefusals);
const decodeSealed = Schema.decodeUnknownOption(Schema.fromJsonString(SealedSnapshot));

export type SnapshotRefusal = "format" | "signature" | "signal" | "old" | "future";

class SnapshotFileError extends Schema.TaggedError<SnapshotFileError>()("SnapshotFileError", {
  message: Schema.String,
}) {}

function sign(payload: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(SNAPSHOT_SIGNATURE_CONTEXT).update(payload).digest();
}

const TURN_MILLISECONDS = 8;
const CHUNK_CHARACTERS = 64 * 1024;
const LIST_SLICE_LENGTH = 1_000;

const nextTurn = () => new Promise<void>((resolve) => setImmediate(resolve));

const escapedJsonText = (text: string) => JSON.stringify(text).slice(1, -1);

function* jsonPieces(value: unknown): Generator<string> {
  if (Array.isArray(value)) {
    yield "[";
    for (let index = 0; index < value.length; index += 1)
      yield `${index === 0 ? "" : ","}${JSON.stringify(value[index]) ?? "null"}`;
    yield "]";
    return;
  }
  if (value === null || typeof value !== "object") {
    yield JSON.stringify(value);
    return;
  }
  let first = true;
  for (const [key, entry] of Object.entries(value)) {
    if (entry === undefined) continue;
    yield `${first ? "{" : ","}${JSON.stringify(key)}:`;
    first = false;
    yield* jsonPieces(entry);
  }
  yield first ? "{}" : "}";
}

export async function eachInTurns<T>(items: Iterable<T>, work: (item: T) => void): Promise<void> {
  await nextTurn();
  let turnStarted = performance.now();
  for (const item of items) {
    work(item);
    if (performance.now() - turnStarted < TURN_MILLISECONDS) continue;
    await nextTurn();
    turnStarted = performance.now();
  }
}

export async function sealSnapshotInTurns(payload: SignalStatePayload, secret: string): Promise<readonly string[]> {
  const signature = createHmac("sha256", secret).update(SNAPSHOT_SIGNATURE_CONTEXT);
  const sealed = ['{"payload":"'];
  let chunk: string[] = [];
  let chunkCharacters = 0;
  const flush = () => {
    const text = chunk.join("");
    chunk = [];
    chunkCharacters = 0;
    signature.update(text);
    sealed.push(escapedJsonText(text));
  };
  await eachInTurns(jsonPieces(payload), (piece) => {
    chunk.push(piece);
    chunkCharacters += piece.length;
    if (chunkCharacters >= CHUNK_CHARACTERS) flush();
  });
  flush();
  sealed.push(`","signature":${JSON.stringify(signature.digest("base64url"))}}`);
  return sealed;
}

export function jsonStringStream(
  prefix: string,
  pieces: readonly string[],
  suffix: string,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let next = -1;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (next === -1) controller.enqueue(encoder.encode(`${prefix}"`));
      else if (next < pieces.length) controller.enqueue(encoder.encode(escapedJsonText(pieces[next] ?? "")));
      else {
        controller.enqueue(encoder.encode(`"${suffix}`));
        controller.close();
      }
      next += 1;
    },
  });
}

const sliceEnd = (start: number) => start + LIST_SLICE_LENGTH;

const sliceRefusalLists = (lists: RefusalLists, start: number) =>
  Object.fromEntries(Object.entries(lists).map(([key, list]) => [key, list?.slice(start, sliceEnd(start))]));

const refusalListsLength = (lists: RefusalLists) =>
  Math.max(0, ...Object.values(lists).map((list) => list?.length ?? 0));

async function decodeInSlices<T>(
  length: number,
  decodeSlice: (start: number) => Option.Option<T>,
): Promise<T[] | null> {
  const starts = Array.from(
    { length: Math.max(1, Math.ceil(length / LIST_SLICE_LENGTH)) },
    (_, index) => index * LIST_SLICE_LENGTH,
  );
  const parts: T[] = [];
  let refused = false;
  await eachInTurns(starts, (start) => {
    if (refused) return;
    const part = decodeSlice(start);
    if (Option.isNone(part)) refused = true;
    else parts.push(part.value);
  });
  return refused ? null : parts;
}

const decodeRefusalSlices = (lists: RefusalLists) =>
  decodeInSlices(refusalListsLength(lists), (start) => decodeRefusals(sliceRefusalLists(lists, start)));

export async function decodeRefusalsInTurns(text: string): Promise<SignalRefusals[] | null> {
  const lists = Option.flatMap(parseJson(text), decodeRefusalLists);
  return Option.isSome(lists) ? decodeRefusalSlices(lists.value) : null;
}

const decodeSnapshotParts = (lists: typeof SnapshotLists.Type) =>
  decodeInSlices(Math.max(lists.trusted.length, refusalListsLength(lists.refusals)), (start) =>
    Option.all({
      trusted: decodeTrusted(lists.trusted.slice(start, sliceEnd(start))),
      refusals: decodeRefusals(sliceRefusalLists(lists.refusals, start)),
    }),
  );

export type OpenedSnapshot =
  | { ok: true; head: SnapshotHead; parts: readonly SnapshotPart[] }
  | { ok: false; reason: SnapshotRefusal };

export async function openSnapshotInTurns(
  sealed: string,
  secret: string,
  signalId: string,
  now: number,
): Promise<OpenedSnapshot> {
  const envelope = decodeSealed(sealed);
  if (envelope._tag === "None") return { ok: false, reason: "format" };
  await nextTurn();
  const expected = sign(envelope.value.payload, secret);
  const actual = Buffer.from(envelope.value.signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
    return { ok: false, reason: "signature" };
  await nextTurn();
  const parsed = parseJson(envelope.value.payload);
  const head = Option.flatMap(parsed, decodeHead);
  const lists = Option.flatMap(parsed, decodeLists);
  if (Option.isNone(head) || Option.isNone(lists)) return { ok: false, reason: "format" };
  const parts = await decodeSnapshotParts(lists.value);
  if (!parts) return { ok: false, reason: "format" };
  if (head.value.signalId !== signalId) return { ok: false, reason: "signal" };
  if (head.value.writtenAt > now + SNAPSHOT_FUTURE_SKEW_MILLISECONDS) return { ok: false, reason: "future" };
  if (now - head.value.writtenAt > SNAPSHOT_MAXIMUM_AGE_MILLISECONDS) return { ok: false, reason: "old" };
  return { ok: true, head: head.value, parts };
}

async function writeAll(file: FileHandle, bytes: Buffer): Promise<void> {
  let rest = bytes;
  while (rest.length > 0) {
    const { bytesWritten } = await file.write(rest);
    rest = rest.subarray(bytesWritten);
  }
}

export const writeSnapshotFile = Effect.fn("SignalState.write")(function* (
  directory: string,
  sealed: readonly string[],
) {
  const temporary = join(directory, `${SNAPSHOT_FILE}.${randomBytes(8).toString("hex")}.tmp`);
  yield* Effect.tryPromise({
    try: async () => {
      await mkdir(directory, { recursive: true, mode: 0o700 });
      try {
        const file = await open(temporary, "w", 0o600);
        try {
          for (const piece of sealed) await writeAll(file, Buffer.from(piece));
        } finally {
          await file.close();
        }
        await rename(temporary, join(directory, SNAPSHOT_FILE));
      } catch (error) {
        await rm(temporary, { force: true });
        throw error;
      }
    },
    catch: () => new SnapshotFileError({ message: "The Signal state could not be written." }),
  });
});

export const readSnapshotFile = Effect.fn("SignalState.read")(function* (directory: string) {
  return yield* Effect.tryPromise({
    try: async () => {
      const bytes = await readFile(join(directory, SNAPSHOT_FILE));
      return bytes.byteLength > SNAPSHOT_BYTES_LIMIT ? null : bytes.toString("utf8");
    },
    catch: () => new SnapshotFileError({ message: "The Signal state could not be read." }),
  }).pipe(Effect.catch(() => Effect.succeed(null)));
});
