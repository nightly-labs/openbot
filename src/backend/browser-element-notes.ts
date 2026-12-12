import {
  BROWSER_ELEMENT_NOTE_LIMITS,
  type BrowserElementNote,
  type BrowserElementPickerLabels,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Option } from "effect";
import { type BrowserOperationError, browserCall, browserFailure } from "./browser-effects";
import {
  type BrowserElementPin,
  decodePickerEvents,
  PICKER_CONCEAL_SCRIPT,
  PICKER_NEXT_SCRIPT,
  PICKER_POLL_TIMEOUT_MS,
  PICKER_REVEAL_SCRIPT,
  PICKER_STOP_SCRIPT,
  PICKER_WORLD,
  type PickerEvent,
  pickerOpenScript,
  pickerPinsScript,
  pickerScript,
} from "./browser-element-picker";
import { type BrowserHostElementNotes, type BrowserHostTab, currentTabUrl } from "./browser-host-tab";

function pageUrl(tab: BrowserHostTab): string {
  const url = tab.engine.scrubText(currentTabUrl(tab));
  const hash = url.indexOf("#");
  return (hash === -1 ? url : url.slice(0, hash)).slice(0, BROWSER_ELEMENT_NOTE_LIMITS.url);
}

function pagePins(tab: BrowserHostTab): BrowserElementPin[] {
  const url = pageUrl(tab);
  return (tab.elementNotes?.notes ?? []).flatMap((note, index) =>
    note.url === url ? [{ id: note.id, number: index + 1, text: note.text, selector: note.selector }] : [],
  );
}

function stateOf(tab: BrowserHostTab): BrowserHostElementNotes {
  tab.elementNotes ??= { picking: false, labels: null, notes: [], generation: 0 };
  return tab.elementNotes;
}

function run(tab: BrowserHostTab, code: string): Effect.Effect<unknown, BrowserOperationError> {
  return browserCall(() => {
    if (tab.contents.isDestroyed()) return Promise.resolve(undefined);
    return tab.contents.executeJavaScriptInIsolatedWorld(PICKER_WORLD, [{ code }]);
  });
}

function refuseSecretTab(tab: BrowserHostTab): Effect.Effect<void, BrowserOperationError> {
  return tab.secret || tab.secretDocument
    ? Effect.fail(browserFailure(new Error(sourceText("error.backend.browserElementNotesUnavailable"))))
    : Effect.void;
}

const CONCEAL_TIMEOUT_MS = 1_500;
const REVEAL_TIMEOUT_MS = 5_000;

export class BrowserElementNotePicker {
  readonly #emitChanged: () => void;
  readonly #concealing = new WeakMap<BrowserHostTab, number>();

  constructor(emitChanged: () => void) {
    this.#emitChanged = emitChanged;
  }

  readonly start = Effect.fn("BrowserElementNotePicker.start")(function* (
    this: BrowserElementNotePicker,
    tab: BrowserHostTab,
    labels: BrowserElementPickerLabels,
  ): Effect.fn.Return<void, BrowserOperationError> {
    yield* refuseSecretTab(tab);
    const state = stateOf(tab);
    state.labels = labels;
    state.picking = true;
    this.#emitChanged();
    yield* this.#inject(tab);
  }).bind(this);

  readonly stop = Effect.fn("BrowserElementNotePicker.stop")(function* (
    this: BrowserElementNotePicker,
    tab: BrowserHostTab,
  ): Effect.fn.Return<void, BrowserOperationError> {
    const state = tab.elementNotes;
    if (!state?.picking) return;
    state.picking = false;
    state.generation += 1;
    this.#emitChanged();
    yield* this.#showPassivePins(tab).pipe(Effect.ignore);
  }).bind(this);

  readonly remove = Effect.fn("BrowserElementNotePicker.remove")(function* (
    this: BrowserElementNotePicker,
    tab: BrowserHostTab,
    noteId: string,
  ): Effect.fn.Return<void, BrowserOperationError> {
    const state = tab.elementNotes;
    if (!state?.notes.some((note) => note.id === noteId)) return;
    state.notes = state.notes.filter((note) => note.id !== noteId);
    this.#emitChanged();
    yield* (state.picking ? run(tab, pickerPinsScript(pagePins(tab))) : this.#showPassivePins(tab)).pipe(Effect.ignore);
  }).bind(this);

  readonly open = Effect.fn("BrowserElementNotePicker.open")(function* (
    this: BrowserElementNotePicker,
    tab: BrowserHostTab,
    noteId: string,
  ): Effect.fn.Return<void, BrowserOperationError> {
    yield* refuseSecretTab(tab);
    const state = tab.elementNotes;
    const note = state?.notes.find((entry) => entry.id === noteId);
    if (!state || !note || note.url !== pageUrl(tab)) return;
    if (!state.picking) {
      if (!state.labels) return;
      state.picking = true;
      this.#emitChanged();
      yield* this.#inject(tab);
    }
    yield* run(tab, pickerOpenScript(noteId)).pipe(Effect.ignore);
  }).bind(this);

  readonly take = Effect.fn("BrowserElementNotePicker.take")(function* (
    this: BrowserElementNotePicker,
    tab: BrowserHostTab,
  ): Effect.fn.Return<BrowserElementNote[], BrowserOperationError> {
    const state = tab.elementNotes;
    if (!state) return [];
    const notes = state.notes;
    state.notes = [];
    state.picking = false;
    state.generation += 1;
    this.#emitChanged();
    yield* run(tab, PICKER_STOP_SCRIPT).pipe(Effect.ignore);
    return notes;
  }).bind(this);

  withoutPassivePins<A, E, R>(tab: BrowserHostTab, effect: Effect.Effect<A, E, R>): Effect.Effect<A, E, R> {
    return Effect.suspend(() =>
      tab.elementNotes?.picking !== false || pagePins(tab).length === 0 ? effect : this.#concealedDuring(tab, effect),
    );
  }

  #concealedDuring<A, E, R>(tab: BrowserHostTab, effect: Effect.Effect<A, E, R>): Effect.Effect<A, E, R> {
    return Effect.acquireUseRelease(
      Effect.sync(() => this.#concealing.set(tab, (this.#concealing.get(tab) ?? 0) + 1)).pipe(
        Effect.andThen(run(tab, PICKER_CONCEAL_SCRIPT).pipe(Effect.timeoutOption(CONCEAL_TIMEOUT_MS), Effect.ignore)),
      ),
      () => effect,
      () => {
        const count = (this.#concealing.get(tab) ?? 1) - 1;
        if (count > 0) {
          this.#concealing.set(tab, count);
          return Effect.void;
        }
        this.#concealing.delete(tab);
        return this.#reveal(tab).pipe(
          Effect.timeoutOption(REVEAL_TIMEOUT_MS),
          Effect.ignore,
          Effect.forkIn(tab.scope, { startImmediately: true }),
          Effect.asVoid,
        );
      },
    );
  }

  secretChanged(tab: BrowserHostTab): void {
    if (tab.elementNotes?.picking === false) Effect.runFork(this.#showPassivePins(tab).pipe(Effect.ignore));
  }

  pageLoaded(tab: BrowserHostTab): void {
    const state = tab.elementNotes;
    if (!state) return;
    if (!state.picking) {
      if (state.notes.length) Effect.runFork(this.#showPassivePins(tab).pipe(Effect.ignore));
      return;
    }
    if (tab.secret || tab.secretDocument) {
      Effect.runFork(this.stop(tab).pipe(Effect.ignore));
      return;
    }
    Effect.runFork(this.#inject(tab).pipe(Effect.ignore));
  }

  pageChanged(tab: BrowserHostTab): void {
    const state = tab.elementNotes;
    if (!state?.notes.length) return;
    Effect.runFork(
      (state.picking ? run(tab, pickerPinsScript(pagePins(tab))) : this.#showPassivePins(tab)).pipe(Effect.ignore),
    );
  }

  #showPassivePins(tab: BrowserHostTab): Effect.Effect<unknown, BrowserOperationError> {
    const labels = tab.elementNotes?.labels;
    const pins = pagePins(tab);
    if (!labels || pins.length === 0 || tab.secret || tab.secretDocument) return run(tab, PICKER_STOP_SCRIPT);
    if (this.#concealing.has(tab)) return Effect.void;
    return run(tab, pickerScript(labels, pins, false));
  }

  #reveal(tab: BrowserHostTab): Effect.Effect<unknown, BrowserOperationError> {
    const unlessConcealed = (next: () => Effect.Effect<unknown, BrowserOperationError>) =>
      Effect.suspend(() => (this.#concealing.has(tab) ? Effect.void : next()));
    return unlessConcealed(() => (tab.elementNotes?.picking === false ? this.#showPassivePins(tab) : Effect.void)).pipe(
      Effect.andThen(unlessConcealed(() => run(tab, PICKER_REVEAL_SCRIPT))),
    );
  }

  #inject(tab: BrowserHostTab): Effect.Effect<void, BrowserOperationError> {
    const state = stateOf(tab);
    const labels = state.labels;
    if (!labels) return Effect.void;
    state.generation += 1;
    const generation = state.generation;
    return run(tab, pickerScript(labels, pagePins(tab), true)).pipe(
      Effect.andThen(
        this.#poll(tab, generation).pipe(Effect.ignore, Effect.forkIn(tab.scope, { startImmediately: true })),
      ),
      Effect.asVoid,
    );
  }

  #poll(tab: BrowserHostTab, generation: number): Effect.Effect<void, BrowserOperationError> {
    const current = () => tab.elementNotes?.generation === generation && tab.elementNotes.picking;
    const loop: Effect.Effect<void, BrowserOperationError> = Effect.suspend(() => {
      if (!current()) return Effect.void;
      return run(tab, PICKER_NEXT_SCRIPT).pipe(
        Effect.timeoutOption(PICKER_POLL_TIMEOUT_MS),
        Effect.flatMap((result) => {
          if (Option.isNone(result)) return loop;
          const events = decodePickerEvents(result.value);
          if (!events || !current()) return Effect.void;
          if (events.length) this.#apply(tab, events);
          return loop;
        }),
      );
    });
    return loop;
  }

  #apply(tab: BrowserHostTab, events: readonly PickerEvent[]): void {
    const state = stateOf(tab);
    let notes = state.notes;
    let stopped = false;
    for (const event of events) {
      if (event.kind === "stop") stopped = true;
      else if (event.kind === "remove") notes = notes.filter((note) => note.id !== event.id);
      else {
        const note: BrowserElementNote = {
          ...event.note,
          text: tab.engine.scrubText(event.note.text),
          label: tab.engine.scrubText(event.note.label),
          html: tab.engine.scrubText(event.note.html),
          elementText: tab.engine.scrubText(event.note.elementText),
          selector: tab.engine.scrubText(event.note.selector),
          source: tab.engine.scrubText(event.note.source),
          url: pageUrl(tab),
        };
        const index = notes.findIndex((entry) => entry.id === note.id);
        if (index !== -1) notes = notes.map((entry) => (entry.id === note.id ? note : entry));
        else if (notes.length < BROWSER_ELEMENT_NOTE_LIMITS.notes) notes = [...notes, note];
      }
    }
    state.notes = notes;
    if (stopped) {
      state.picking = false;
      state.generation += 1;
    }
    this.#emitChanged();
    if (stopped) Effect.runFork(this.#showPassivePins(tab).pipe(Effect.ignore));
    else Effect.runFork(run(tab, pickerPinsScript(pagePins(tab))).pipe(Effect.ignore));
  }
}
