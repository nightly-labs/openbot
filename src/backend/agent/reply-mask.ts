const SETTLED_DISTANCE = 1024;

const SPACE = /\s/u;

interface MaskedStream {
  turnId: string;
  raw: string;
  settledRaw: number;
  settledText: string;
}

export class ReplyMask {
  readonly #mask: (text: string) => string;
  readonly #streams = new Map<string, MaskedStream>();

  constructor(mask: (text: string) => string) {
    this.#mask = mask;
  }

  append(turnId: string, messageId: string, shown: string, delta: string): string {
    const stream = this.#streams.get(messageId) ?? { turnId, raw: shown, settledRaw: 0, settledText: "" };
    this.#streams.set(messageId, stream);
    stream.raw += delta;
    const boundary = settledBoundary(stream.raw, stream.settledRaw);
    if (boundary > stream.settledRaw) {
      stream.settledText += this.#mask(stream.raw.slice(stream.settledRaw, boundary));
      stream.settledRaw = boundary;
    }
    return stream.settledText + this.#mask(stream.raw.slice(stream.settledRaw));
  }

  complete(messageId: string, text: string, completed: boolean): string {
    if (completed) this.#streams.delete(messageId);
    return this.#mask(text);
  }

  dropTurn(turnId: string): void {
    for (const [messageId, stream] of this.#streams) if (stream.turnId === turnId) this.#streams.delete(messageId);
  }

  clear(): void {
    this.#streams.clear();
  }
}

function settledBoundary(raw: string, settled: number): number {
  for (let index = raw.length - SETTLED_DISTANCE; index > settled; index -= 1)
    if (SPACE.test(raw.charAt(index - 1))) return index;
  return settled;
}
