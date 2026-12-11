import {
  isSidebarPin,
  SIDEBAR_PIN_LIMIT,
  SIGNED_OUT_CHANNEL_MEMBER_ID,
  type SidebarPin,
  type SidebarPinsSnapshot,
  sidebarPinKey,
} from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { Effect, Result, Semaphore } from "effect";
import { isMissingFileError } from "../backend/file-errors";
import { type PreferenceFileFailure, readPreferenceFile, writePreferenceFile } from "./preference-file";

export const OWNER_PIN_KEY = "owner";

export function sidebarPinKeyForPerson(personId: string, ownerMemberId: string | null): string {
  return personId === SIGNED_OUT_CHANNEL_MEMBER_ID || personId === ownerMemberId ? OWNER_PIN_KEY : personId;
}

interface MemberPins {
  items: readonly SidebarPin[];
  folderItems: readonly SidebarPin[];
  updatedAt: string;
}

type PinLists = Pick<MemberPins, "items" | "folderItems">;

export class SidebarPinStore {
  readonly #path: string;
  #members: Readonly<Record<string, MemberPins>> = {};
  #writes = Semaphore.makeUnsafe(1);
  readonly #listeners = new Set<(key: string) => void>();

  constructor(path: string) {
    this.#path = path;
  }

  load(): Effect.Effect<void, PreferenceFileFailure> {
    return Effect.gen({ self: this }, function* () {
      const loaded = yield* Effect.result(readPreferenceFile(this.#path, decodeFile));
      if (Result.isSuccess(loaded)) {
        if (loaded.success) this.#members = loaded.success;
      } else if (!isMissingFileError(loaded.failure.cause) && !(loaded.failure.cause instanceof SyntaxError))
        return yield* loaded.failure;
    });
  }

  subscribe(listener: (key: string) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  snapshot(key: string, hidden: ReadonlySet<string> = new Set()): SidebarPinsSnapshot {
    const member = this.#members[key];
    return {
      items: visiblePins(member?.items ?? [], hidden),
      folderItems: visiblePins(member?.folderItems ?? [], hidden),
      updatedAt: member?.updatedAt ?? null,
    };
  }

  readonly set = Effect.fn("SidebarPins.set")(function* (
    this: SidebarPinStore,
    key: string,
    items: readonly SidebarPin[],
    hidden: ReadonlySet<string> = new Set(),
    folderItems?: readonly SidebarPin[],
  ) {
    yield* this.#update(key, (current) => mergedLists(current, items, folderItems, hidden));
    return this.snapshot(key, hidden);
  });

  readonly seed = Effect.fn("SidebarPins.seed")(function* (
    this: SidebarPinStore,
    key: string,
    items: readonly SidebarPin[],
    hidden: ReadonlySet<string> = new Set(),
    folderItems?: readonly SidebarPin[],
  ) {
    yield* this.#update(key, (current) => (current ? null : mergedLists(undefined, items, folderItems, hidden)));
    return this.snapshot(key, hidden);
  });

  readonly unpin = Effect.fn("SidebarPins.unpin")(function* (this: SidebarPinStore, key: string, pin: SidebarPin) {
    const unpinned = sidebarPinKey(pin);
    yield* this.#update(key, (current) =>
      current?.items.some((item) => sidebarPinKey(item) === unpinned)
        ? { items: current.items.filter((item) => sidebarPinKey(item) !== unpinned), folderItems: current.folderItems }
        : null,
    );
  });

  readonly removeMember = Effect.fn("SidebarPins.removeMember")(function* (this: SidebarPinStore, key: string) {
    yield* this.#writes.withPermit(
      Effect.uninterruptible(
        Effect.suspend(() => {
          if (!this.#members[key]) return Effect.void;
          const { [key]: _removed, ...rest } = this.#members;
          return this.#save(rest);
        }),
      ),
    );
  });

  #update(
    key: string,
    change: (current: MemberPins | undefined) => PinLists | null,
  ): Effect.Effect<void, PreferenceFileFailure> {
    return this.#writes
      .withPermit(
        Effect.uninterruptible(
          Effect.suspend(() => {
            const current = this.#members[key];
            const next = change(current);
            if (
              !next ||
              (current && samePins(current.items, next.items) && samePins(current.folderItems, next.folderItems))
            )
              return Effect.succeed(false);
            const updatedAt = new Date().toISOString();
            return this.#save({ ...this.#members, [key]: { ...next, updatedAt } }).pipe(Effect.as(true));
          }),
        ),
      )
      .pipe(
        Effect.tap((changed) =>
          Effect.sync(() => {
            if (changed) for (const listener of this.#listeners) listener(key);
          }),
        ),
        Effect.asVoid,
      );
  }

  #save(members: Readonly<Record<string, MemberPins>>): Effect.Effect<void, PreferenceFileFailure> {
    return writePreferenceFile(this.#path, { version: 1, members }).pipe(
      Effect.tap(() =>
        Effect.sync(() => {
          this.#members = members;
        }),
      ),
    );
  }
}

function visiblePins(pins: readonly SidebarPin[], hidden: ReadonlySet<string>): SidebarPin[] {
  return pins
    .filter((pin) => !(pin.kind === "agent" && hidden.has(pin.id)))
    .map((pin) => ({ kind: pin.kind, id: pin.id }));
}

function mergedLists(
  current: MemberPins | undefined,
  items: readonly SidebarPin[],
  folderItems: readonly SidebarPin[] | undefined,
  hidden: ReadonlySet<string>,
): PinLists {
  return {
    items: merged(current?.items, items, hidden),
    folderItems:
      folderItems === undefined ? [...(current?.folderItems ?? [])] : merged(current?.folderItems, folderItems, hidden),
  };
}

function merged(
  current: readonly SidebarPin[] | undefined,
  items: readonly SidebarPin[],
  hidden: ReadonlySet<string>,
): SidebarPin[] {
  const kept = (current ?? []).filter((pin) => pin.kind === "agent" && hidden.has(pin.id));
  const seen = new Set<string>();
  const result: SidebarPin[] = [];
  for (const pin of [...items, ...kept]) {
    const key = sidebarPinKey(pin);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ kind: pin.kind, id: pin.id });
  }
  return result.slice(0, SIDEBAR_PIN_LIMIT);
}

function samePins(left: readonly SidebarPin[], right: readonly SidebarPin[]): boolean {
  return (
    left.length === right.length &&
    left.every((pin, index) => {
      const other = right[index];
      return other !== undefined && sidebarPinKey(pin) === sidebarPinKey(other);
    })
  );
}

function decodeFile(parsed: unknown): Record<string, MemberPins> | null {
  if (!isDynamicRecord(parsed) || parsed.version !== 1 || !isDynamicRecord(parsed.members)) return null;
  return Object.fromEntries(
    Object.entries(parsed.members).flatMap(([key, value]): [string, MemberPins][] => {
      if (!isDynamicRecord(value) || !Array.isArray(value.items) || !isString(value.updatedAt)) return [];
      const folderItems = Array.isArray(value.folderItems) ? value.folderItems.filter(isSidebarPin) : [];
      return [
        [
          key,
          {
            items: merged(undefined, value.items.filter(isSidebarPin), new Set()),
            folderItems: merged(undefined, folderItems, new Set()),
            updatedAt: value.updatedAt,
          },
        ],
      ];
    }),
  );
}
