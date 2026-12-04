import { redactionStateVersion } from "@openbot/logging";

export function redactionKey(values: readonly string[]): string {
  return [String(redactionStateVersion()), ...values].join("\u0000");
}

export class KeptSafeItems<Item extends object, Safe> {
  readonly #kept = new WeakMap<Item, { key: string; safe: Safe }>();

  keep(item: Item, key: string, safe: Safe): void {
    this.#kept.set(item, { key, safe });
  }

  take(item: Item, key: string): Safe | undefined {
    const kept = this.#kept.get(item);
    this.#kept.delete(item);
    return kept?.key === key ? kept.safe : undefined;
  }
}
