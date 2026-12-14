const THOUGHT_TAGS: readonly (readonly [open: string, close: string])[] = [
  ["<think>", "</think>"],
  ["<thinking>", "</thinking>"],
];

export interface LeadingThoughtSplit {
  readonly thought: string;
  readonly answer: string;
}

const HELD: LeadingThoughtSplit = { thought: "", answer: "" };

function partialTagLength(text: string, tag: string): number {
  for (let length = Math.min(tag.length - 1, text.length); length > 0; length -= 1)
    if (text.endsWith(tag.slice(0, length))) return length;
  return 0;
}

export class LeadingThoughtSplitter {
  messageId: string | null = null;
  thoughtFrom: number | null = null;
  #state: "lead" | "inside" | "after" | "answer" = "lead";
  #held = "";
  #moved = "";
  #close = "";
  #thoughtShown = false;

  get hidden(): string {
    return this.#moved + this.#held;
  }

  get thinking(): boolean {
    return this.#state === "inside";
  }

  continues(messageId: string | null): boolean {
    return this.thinking && (messageId === null || this.messageId === null || messageId === this.messageId);
  }

  feed(text: string): LeadingThoughtSplit {
    if (this.#state === "answer") return { thought: "", answer: text };
    this.#held += text;
    if (this.#state === "lead") {
      const start = this.#held.length - this.#held.trimStart().length;
      const lead = this.#held.slice(start);
      if (!lead) return HELD;
      const tag = THOUGHT_TAGS.find(([open]) => lead.startsWith(open));
      if (!tag) {
        if (THOUGHT_TAGS.some(([open]) => open.startsWith(lead))) return HELD;
        return this.release();
      }
      const opened = start + tag[0].length;
      this.#moved = this.#held.slice(0, opened);
      this.#held = this.#held.slice(opened);
      this.#close = tag[1];
      this.#state = "inside";
    }
    let thought = "";
    if (this.#state === "inside") {
      const end = this.#held.indexOf(this.#close);
      if (end < 0) return { thought: this.#takeOpenThought(), answer: "" };
      thought = this.#takeThought(end);
      const closed = this.#held.indexOf(this.#close) + this.#close.length;
      this.#moved += this.#held.slice(0, closed);
      this.#held = this.#held.slice(closed);
      this.#state = "after";
    }
    const answer = this.#held.trimStart();
    this.#moved += this.#held.slice(0, this.#held.length - answer.length);
    this.#held = "";
    if (answer) this.#state = "answer";
    return { thought, answer };
  }

  release(): LeadingThoughtSplit {
    if (this.#state !== "inside") {
      const answer = this.#held;
      this.#held = "";
      this.#state = "answer";
      return { thought: "", answer };
    }
    const thought = this.#takeOpenThought();
    this.#moved += this.#held;
    this.#held = "";
    this.#state = "answer";
    return { thought, answer: "" };
  }

  #takeOpenThought(): string {
    return this.#takeThought(this.#held.length - partialTagLength(this.#held, this.#close));
  }

  #takeThought(end: number): string {
    const part = this.#held.slice(0, end);
    const shown = (this.#thoughtShown ? part : part.trimStart()).trimEnd();
    if (!shown) return "";
    const taken = part.trimEnd().length;
    this.#moved += this.#held.slice(0, taken);
    this.#held = this.#held.slice(taken);
    this.#thoughtShown = true;
    return shown;
  }
}

export function splitLeadingThought(text: string): LeadingThoughtSplit | null {
  const splitter = new LeadingThoughtSplitter();
  const split = splitter.feed(text);
  const rest = splitter.release();
  return splitter.hidden ? { thought: split.thought + rest.thought, answer: split.answer + rest.answer } : null;
}
