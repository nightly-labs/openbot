import { mkdir, realpath, stat } from "node:fs/promises";
import { dirname, isAbsolute, normalize } from "node:path";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { WorkspaceRootPreference, WorkspaceRootPreferenceChange } from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { PreferenceFileFailure, PreferenceStore } from "./preference-file";

interface StoredWorkspaceRoot {
  root: string;
}

function validRoot(value: unknown): value is string {
  return (
    isString(value) &&
    value.length > 0 &&
    value.length <= INPUT_LIMITS.path &&
    isAbsolute(value) &&
    dirname(normalize(value)) !== normalize(value)
  );
}

async function prepareRoot(input: string): Promise<string> {
  const root = normalize(input);
  if (!validRoot(root)) throw new Error(sourceText("error.app.workspaceRootInvalid"));
  await mkdir(root, { recursive: true, mode: 0o700 });
  if (!(await stat(root)).isDirectory()) throw new Error(sourceText("error.backend.workspacePathNotDirectory"));
  const resolved = await realpath(root);
  if (!validRoot(resolved)) throw new Error(sourceText("error.app.workspaceRootInvalid"));
  return normalize(resolved);
}

export class WorkspaceRootPreferenceStore {
  readonly #defaultRoot: string;
  readonly #store: PreferenceStore<StoredWorkspaceRoot>;
  #activeRoot: string;
  #available = true;

  constructor(path: string, defaultRoot: string) {
    this.#defaultRoot = defaultRoot;
    this.#activeRoot = defaultRoot;
    this.#store = new PreferenceStore({
      path,
      defaultValue: { root: defaultRoot },
      decode: (parsed) =>
        isDynamicRecord(parsed) && parsed.version === 1 && validRoot(parsed.root) ? { root: parsed.root } : null,
    });
  }

  load(): Effect.Effect<void, PreferenceFileFailure> {
    return this.#store.load();
  }

  get savedRoot(): string {
    return this.#store.get().root;
  }

  activate(root: string, available: boolean): void {
    this.#activeRoot = root;
    this.#available = available;
  }

  get preference(): WorkspaceRootPreference {
    return {
      root: this.savedRoot,
      activeRoot: this.#activeRoot,
      defaultRoot: this.#defaultRoot,
      available: this.#available,
    };
  }

  readonly set = Effect.fn("WorkspaceRootPreference.set")(function* (
    this: WorkspaceRootPreferenceStore,
    change: WorkspaceRootPreferenceChange,
  ) {
    if (!this.#available)
      return yield* new PreferenceFileFailure({ cause: new Error(sourceText("error.app.workspaceRootUnavailable")) });
    const root = yield* Effect.tryPromise({
      try: () => prepareRoot(change.root),
      catch: (cause) => new PreferenceFileFailure({ cause }),
    });
    yield* this.#store.set({ root });
    return this.preference;
  });
}
