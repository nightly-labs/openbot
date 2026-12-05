const SETTLED_DISTANCE = 1024;
const LONGEST_TAIL = 8192;
const LONGEST_PEM_BLOCK = 20_000;
const PEM_START = "-----BEGIN ";
const PEM_END = "-----END ";
const PEM_DASHES = "-----";
const SPACE = /\s/u;

export interface ReplyOwner {
  agentId: string;
  threadId: string;
  turnId: string;
}

export interface FinishedReply extends ReplyOwner {
  messageId: string;
  text: string;
}

interface MaskedStream extends ReplyOwner {
  raw: string;
  settledRaw: number;
  settledText: string;
}

export class ReplyMask {
  readonly #mask: (text: string) => string;
  readonly #holdBack: () => number;
  readonly #streams = new Map<string, MaskedStream>();

  constructor(mask: (text: string) => string, holdBack: () => number) {
    this.#mask = mask;
    this.#holdBack = holdBack;
  }

  append(owner: ReplyOwner, messageId: string, shown: string, delta: string): string {
    const stream = this.#streams.get(messageId) ?? { ...owner, raw: shown, settledRaw: 0, settledText: "" };
    this.#streams.set(messageId, stream);
    stream.raw += delta;
    this.#settle(stream);
    const tail = this.#mask(stream.raw.slice(stream.settledRaw));
    return stream.settledText + tail.slice(0, lastSpaceEnd(tail, 0, tail.length - this.#holdBack()));
  }

  complete(messageId: string, text: string): string {
    this.#streams.delete(messageId);
    return this.#mask(text);
  }

  finish(messageId: string): FinishedReply | undefined {
    const stream = this.#streams.get(messageId);
    if (!stream) return undefined;
    this.#streams.delete(messageId);
    return {
      agentId: stream.agentId,
      threadId: stream.threadId,
      turnId: stream.turnId,
      messageId,
      text: stream.settledText + this.#mask(stream.raw.slice(stream.settledRaw)),
    };
  }

  finishTurn(turnId: string): FinishedReply[] {
    const finished: FinishedReply[] = [];
    for (const [messageId, stream] of this.#streams) {
      if (stream.turnId !== turnId) continue;
      const reply = this.finish(messageId);
      if (reply) finished.push(reply);
    }
    return finished;
  }

  clear(): void {
    this.#streams.clear();
  }

  #settle(stream: MaskedStream): void {
    const boundary = settledBoundary(stream.raw, stream.settledRaw);
    if (boundary <= stream.settledRaw) return;
    const settled = this.#mask(stream.raw.slice(stream.settledRaw, boundary));
    const forced = stream.raw.length - stream.settledRaw > LONGEST_PEM_BLOCK;
    if (!forced && !this.#keepsMatches(stream, boundary, settled)) return;
    stream.settledText += settled;
    stream.settledRaw = boundary;
  }

  #keepsMatches(stream: MaskedStream, boundary: number, settled: string): boolean {
    return settled + this.#mask(stream.raw.slice(boundary)) === this.#mask(stream.raw.slice(stream.settledRaw));
  }
}

function settledBoundary(raw: string, settled: number): number {
  const distant = raw.length - SETTLED_DISTANCE;
  const limit = settleLimit(raw, settled, distant);
  const boundary = lastSpaceEnd(raw, settled, limit);
  if (boundary > settled || limit < distant || raw.length - settled <= LONGEST_TAIL) return boundary;
  return distant;
}

function lastSpaceEnd(raw: string, settled: number, limit: number): number {
  for (let index = limit; index > settled; index -= 1) if (SPACE.test(raw.charAt(index - 1))) return index;
  return settled;
}

function settleLimit(raw: string, settled: number, distant: number): number {
  let start = raw.indexOf(PEM_START, settled);
  while (start !== -1 && start < distant) {
    const endLine = raw.indexOf(PEM_END, start);
    const close = endLine === -1 ? -1 : raw.indexOf(PEM_DASHES, endLine + PEM_END.length);
    if (close === -1) return raw.length - start > LONGEST_PEM_BLOCK ? distant : start;
    const end = close + PEM_DASHES.length;
    if (end > distant) return start;
    start = raw.indexOf(PEM_START, end);
  }
  return distant;
}
