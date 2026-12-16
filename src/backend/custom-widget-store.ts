import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { CustomWidgetDesign, WidgetPictureInfo } from "@openbot/contracts/custom-widget-design";
import {
  CUSTOM_WIDGET_LIMITS,
  type CustomWidget,
  type CustomWidgetAccent,
  type CustomWidgetAction,
  type CustomWidgetBody,
  type CustomWidgetHealthSource,
  type CustomWidgetRefresh,
  type CustomWidgetRefreshFailure,
  type CustomWidgetRefreshMinutes,
  type CustomWidgetSnapshot,
  decodeCustomWidget,
} from "@openbot/contracts/custom-widgets";
import { isIdentifier } from "@openbot/contracts/ipc-bounded-values";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Semaphore } from "effect";
import { writeFileAtomically } from "./atomic-json-file";
import { StoredStateFailure, storedIO, storedSync } from "./stored-state-effects";
import { readVersionedJsonFile, type VersionedJsonFormat } from "./versioned-json-store";

export const CUSTOM_WIDGETS_FILE = "openbot-custom-widgets-v1.json";
export const CUSTOM_WIDGET_PICTURES_FOLDER = "custom-widgets";

export type CustomWidgetPictureType = WidgetPictureInfo["type"];

export interface CustomWidgetPictureFile {
  key: string;
  type: CustomWidgetPictureType;
  bytes: Uint8Array;
}

export interface StoredCustomWidgetPicture extends CustomWidgetPictureFile {
  hash: string;
}

const PICTURE_EXTENSIONS: Record<CustomWidgetPictureType, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

function pictureFileName(picture: Pick<WidgetPictureInfo, "key" | "type">): string {
  return `${picture.key}.${PICTURE_EXTENSIONS[picture.type]}`;
}

export function customWidgetPictureHash(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function designPictures(widget: Pick<CustomWidget, "body">): WidgetPictureInfo[] {
  return widget.body.layout === "design" ? (widget.body.design.pictures ?? []) : [];
}

const STORED_VERSION = 1;

export const CUSTOM_WIDGET_COMMAND_LIMIT = 2000;

export interface StoredCustomWidget extends CustomWidget {
  ownerIds: string[];
  refreshCommand?: string;
}

export type CustomWidgetRefreshInput =
  | { source: "command"; command: string; everyMinutes: CustomWidgetRefreshMinutes; on: boolean }
  | { source: "health"; health: CustomWidgetHealthSource; on: boolean };

export type CustomWidgetRefreshRecord =
  | { at: string; design: CustomWidgetDesign; basedOn: string }
  | { at: string; failure: CustomWidgetRefreshFailure };

export type CustomWidgetRefreshResult =
  | { status: "refreshed"; widget: CustomWidget }
  | { status: "failed"; failure: CustomWidgetRefreshFailure; detail: string }
  | { status: "gone" }
  | { status: "stopped" }
  | { status: "unsupported" };

export type CustomWidgetRefreshRunner = (widgetId: string) => Effect.Effect<CustomWidgetRefreshResult>;

interface StoredCustomWidgets {
  revision: number;
  widgets: StoredCustomWidget[];
}

const EMPTY: StoredCustomWidgets = { revision: 0, widgets: [] };

export type CustomWidgetRefusalReason = "limit" | "unknown-widget";

export class CustomWidgetChangeRefused extends Error {
  readonly reason: CustomWidgetRefusalReason;

  constructor(reason: CustomWidgetRefusalReason) {
    super(
      reason === "limit"
        ? sourceText("error.backend.customWidgetLimit", { limit: CUSTOM_WIDGET_LIMITS.widgets })
        : sourceText("error.backend.customWidgetGone"),
    );
    this.name = "CustomWidgetChangeRefused";
    this.reason = reason;
  }
}

function refused(reason: CustomWidgetRefusalReason): StoredStateFailure {
  return new StoredStateFailure({ cause: new CustomWidgetChangeRefused(reason) });
}

function decodeOwnerIds(value: unknown): string[] {
  if (!Array.isArray(value)) throw new Error("Invalid widget owners.");
  const ids = value.filter(isIdentifier);
  if (ids.length === 0 || ids.length !== value.length) throw new Error("Invalid widget owners.");
  return [...new Set(ids)];
}

function decodeRefreshCommand(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.trim().length === 0 || value.length > CUSTOM_WIDGET_COMMAND_LIMIT)
    throw new Error("Invalid widget refresh command.");
  return value;
}

function decodeStoredWidget(value: unknown): StoredCustomWidget {
  if (!isDynamicRecord(value)) throw new Error("Invalid widget.");
  const { ownerIds, refreshCommand, ...widget } = value;
  const command = decodeRefreshCommand(refreshCommand);
  const decoded = decodeCustomWidget(widget);
  if (decoded.refresh?.source === "command" && command === undefined) delete decoded.refresh;
  return {
    ...decoded,
    ownerIds: decodeOwnerIds(ownerIds),
    ...(command === undefined || decoded.refresh?.source !== "command" ? {} : { refreshCommand: command }),
  };
}

function refreshOf(
  input: CustomWidgetRefreshInput,
  previous: CustomWidgetRefresh | undefined,
): Pick<StoredCustomWidget, "refresh" | "refreshCommand"> {
  if (input.source === "health")
    return { refresh: { source: "health", on: input.on, health: structuredClone(input.health) } };
  const kept = previous?.source === "command" ? previous : undefined;
  return {
    refresh: {
      source: "command",
      on: input.on,
      everyMinutes: input.everyMinutes,
      ...(kept?.refreshedAt === undefined ? {} : { refreshedAt: kept.refreshedAt }),
    },
    refreshCommand: input.command,
  };
}

function withRefresh(
  widget: StoredCustomWidget,
  input: CustomWidgetRefreshInput | null | undefined,
): StoredCustomWidget {
  if (input === undefined) return widget;
  const { refresh: _refresh, refreshCommand: _command, ...rest } = widget;
  return input === null ? rest : { ...rest, ...refreshOf(input, widget.refresh) };
}

function decodeStored(file: DynamicRecord): StoredCustomWidgets {
  const { revision, widgets } = file;
  if (typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 0)
    throw new Error("Invalid widgets revision.");
  if (!Array.isArray(widgets)) throw new Error("Invalid widgets.");
  const seen = new Set<string>();
  return {
    revision,
    widgets: widgets.map(decodeStoredWidget).filter((widget) => {
      if (seen.has(widget.id)) return false;
      seen.add(widget.id);
      return true;
    }),
  };
}

const CUSTOM_WIDGETS_FORMAT: VersionedJsonFormat<StoredCustomWidgets> = {
  current: STORED_VERSION,
  releases: { 1: decodeStored },
};

export interface CustomWidgetCreate {
  agentId: string;
  threadId?: string;
  ownerIds: readonly string[];
  name: string;
  accent: CustomWidgetAccent;
  body: CustomWidgetBody;
  pictures?: readonly CustomWidgetPictureFile[];
  refresh?: CustomWidgetRefreshInput;
}

export interface CustomWidgetUpdate {
  name?: string;
  accent?: CustomWidgetAccent;
  body?: CustomWidgetBody;
  pictures?: readonly CustomWidgetPictureFile[];
  refresh?: CustomWidgetRefreshInput | null;
}

function publicCustomWidget({
  ownerIds: _ownerIds,
  refreshCommand: _refreshCommand,
  ...widget
}: StoredCustomWidget): CustomWidget {
  return structuredClone(widget);
}

export class CustomWidgetStore {
  readonly #path: string;
  readonly #pictureRoot: string;
  #writePath: string;
  #state: StoredCustomWidgets = structuredClone(EMPTY);
  readonly #operationQueue = Semaphore.makeUnsafe(1);
  readonly #listeners = new Set<() => void>();
  readonly #newId: () => string;
  readonly #now: () => string;
  #refreshRunner: CustomWidgetRefreshRunner | null = null;

  constructor(path: string, options: { newId?: () => string; now?: () => string } = {}) {
    this.#path = path;
    this.#pictureRoot = join(dirname(path), CUSTOM_WIDGET_PICTURES_FOLDER);
    this.#writePath = path;
    this.#newId = options.newId ?? (() => `widget-${crypto.randomUUID()}`);
    this.#now = options.now ?? (() => new Date().toISOString());
  }

  initialize() {
    return Effect.gen({ self: this }, function* () {
      yield* storedIO(() => mkdir(dirname(this.#path), { recursive: true, mode: 0o700 }));
      const loaded = yield* readVersionedJsonFile(this.#path, CUSTOM_WIDGETS_FORMAT);
      this.#writePath = loaded.writePath;
      this.#state = loaded.value ?? structuredClone(EMPTY);
      if (loaded.state === "loaded") yield* this.#removeLoosePictureFolders();
    });
  }

  onChanged(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  all(): StoredCustomWidget[] {
    return structuredClone(this.#state.widgets);
  }

  bindRefresher(runner: CustomWidgetRefreshRunner): void {
    this.#refreshRunner = runner;
  }

  refreshNow(widgetId: string): Effect.Effect<CustomWidgetRefreshResult> {
    return this.#refreshRunner ? this.#refreshRunner(widgetId) : Effect.succeed({ status: "unsupported" });
  }

  find(widgetId: string): StoredCustomWidget | undefined {
    const widget = this.#state.widgets.find((candidate) => candidate.id === widgetId);
    return widget ? structuredClone(widget) : undefined;
  }

  snapshot(shown: (widget: StoredCustomWidget) => boolean): CustomWidgetSnapshot {
    return { revision: this.#state.revision, widgets: this.#state.widgets.filter(shown).map(publicCustomWidget) };
  }

  create(input: CustomWidgetCreate): Effect.Effect<CustomWidget, StoredStateFailure> {
    return this.#enqueue(
      Effect.gen({ self: this }, function* () {
        const owned = this.#state.widgets.filter((widget) =>
          widget.ownerIds.some((ownerId) => input.ownerIds.includes(ownerId)),
        );
        if (owned.length >= CUSTOM_WIDGET_LIMITS.widgets) return yield* Effect.fail(refused("limit"));
        const now = this.#now();
        const widget: StoredCustomWidget = withRefresh(
          {
            id: this.#newId(),
            agentId: input.agentId,
            ...(input.threadId === undefined ? {} : { threadId: input.threadId }),
            name: input.name,
            accent: input.accent,
            body: structuredClone(input.body),
            createdAt: now,
            updatedAt: now,
            ownerIds: [...new Set(input.ownerIds)],
          },
          input.refresh,
        );
        yield* this.#writePictures(widget.id, input.pictures ?? []);
        yield* this.#commit({ revision: this.#state.revision + 1, widgets: [...this.#state.widgets, widget] }).pipe(
          Effect.onError(() => this.#removePictureFolder(widget.id)),
        );
        yield* this.#prunePictures(widget);
        return publicCustomWidget(widget);
      }),
    );
  }

  update(widgetId: string, update: CustomWidgetUpdate): Effect.Effect<CustomWidget, StoredStateFailure> {
    return this.#enqueue(
      Effect.gen({ self: this }, function* () {
        const current = this.#state.widgets.find((widget) => widget.id === widgetId);
        if (!current) return yield* Effect.fail(refused("unknown-widget"));
        const next: StoredCustomWidget = withRefresh(
          {
            ...current,
            ...(update.name === undefined ? {} : { name: update.name }),
            ...(update.accent === undefined ? {} : { accent: update.accent }),
            ...(update.body === undefined ? {} : { body: structuredClone(update.body) }),
            updatedAt: this.#now(),
          },
          update.refresh,
        );
        yield* this.#writePictures(widgetId, update.pictures ?? []);
        yield* this.#commit({
          revision: this.#state.revision + 1,
          widgets: this.#state.widgets.map((widget) => (widget.id === widgetId ? next : widget)),
        });
        yield* this.#prunePictures(next);
        return publicCustomWidget(next);
      }),
    );
  }

  apply(action: CustomWidgetAction): Effect.Effect<void, StoredStateFailure> {
    switch (action.type) {
      case "rename":
        return this.update(action.widgetId, { name: action.name }).pipe(Effect.asVoid);
      case "remove":
        return this.remove(action.widgetId);
      case "autoRefresh":
        return this.#change(action.widgetId, (widget) => {
          if (!widget.refresh) return widget;
          if (widget.refresh.source === "health") return { ...widget, refresh: { ...widget.refresh, on: action.on } };
          return {
            ...widget,
            refresh: {
              ...widget.refresh,
              on: action.on,
              ...(action.everyMinutes === undefined ? {} : { everyMinutes: action.everyMinutes }),
            },
          };
        });
      case "refresh":
        return this.refreshNow(action.widgetId).pipe(
          Effect.flatMap((result) => (result.status === "gone" ? Effect.fail(refused("unknown-widget")) : Effect.void)),
        );
    }
  }

  recordRefresh(widgetId: string, record: CustomWidgetRefreshRecord): Effect.Effect<CustomWidget, StoredStateFailure> {
    return this.#change(widgetId, (widget) => {
      if (widget.refresh?.source !== "command") return widget;
      if ("failure" in record)
        return { ...widget, refresh: { ...widget.refresh, failure: record.failure, failedAt: record.at } };
      if (widget.updatedAt !== record.basedOn) return widget;
      const { failure: _failure, failedAt: _failedAt, ...refresh } = widget.refresh;
      return {
        ...widget,
        body: { layout: "design", design: structuredClone(record.design) },
        refresh: { ...refresh, refreshedAt: record.at },
        updatedAt: record.at,
      };
    });
  }

  #change(
    widgetId: string,
    change: (widget: StoredCustomWidget) => StoredCustomWidget,
  ): Effect.Effect<CustomWidget, StoredStateFailure> {
    return this.#enqueue(
      Effect.gen({ self: this }, function* () {
        const current = this.#state.widgets.find((widget) => widget.id === widgetId);
        if (!current) return yield* Effect.fail(refused("unknown-widget"));
        const next = change(current);
        if (next !== current)
          yield* this.#commit({
            revision: this.#state.revision + 1,
            widgets: this.#state.widgets.map((widget) => (widget.id === widgetId ? next : widget)),
          });
        return publicCustomWidget(next);
      }),
    );
  }

  remove(widgetId: string): Effect.Effect<void, StoredStateFailure> {
    return this.#enqueue(
      Effect.gen({ self: this }, function* () {
        const widgets = this.#state.widgets.filter((widget) => widget.id !== widgetId);
        if (widgets.length === this.#state.widgets.length) return yield* Effect.fail(refused("unknown-widget"));
        yield* this.#commit({ revision: this.#state.revision + 1, widgets });
        yield* this.#removePictureFolder(widgetId);
      }),
    );
  }

  removeAgent(agentId: string): Effect.Effect<void, StoredStateFailure> {
    return this.#enqueue(
      Effect.gen({ self: this }, function* () {
        const removed = this.#state.widgets.filter((widget) => widget.agentId === agentId);
        if (removed.length === 0) return;
        yield* this.#commit({
          revision: this.#state.revision + 1,
          widgets: this.#state.widgets.filter((widget) => widget.agentId !== agentId),
        });
        for (const widget of removed) yield* this.#removePictureFolder(widget.id);
      }),
    );
  }

  reconcileAgents(agentIds: Pick<ReadonlySet<string>, "has">): Effect.Effect<void, StoredStateFailure> {
    return Effect.gen({ self: this }, function* () {
      const gone = new Set(
        this.#state.widgets.filter((widget) => !agentIds.has(widget.agentId)).map((widget) => widget.agentId),
      );
      for (const agentId of gone) yield* this.removeAgent(agentId);
    });
  }

  readPicture(widgetId: string, key: string): Effect.Effect<StoredCustomWidgetPicture | null, StoredStateFailure> {
    return Effect.gen({ self: this }, function* () {
      const widget = this.#state.widgets.find((candidate) => candidate.id === widgetId);
      const info = widget ? designPictures(widget).find((picture) => picture.key === key) : undefined;
      if (!info) return null;
      const path = join(this.#pictureRoot, widgetId, pictureFileName(info));
      const bytes = yield* storedIO(() => readFile(path).catch(() => null));
      if (!bytes || customWidgetPictureHash(bytes) !== info.hash) return null;
      return { key: info.key, type: info.type, hash: info.hash, bytes: new Uint8Array(bytes) };
    });
  }

  #writePictures(widgetId: string, pictures: readonly CustomWidgetPictureFile[]) {
    return Effect.forEach(
      pictures,
      (picture) =>
        writeFileAtomically(join(this.#pictureRoot, widgetId, pictureFileName(picture)), picture.bytes, {
          createDirectory: true,
        }).pipe(Effect.mapError(({ cause }) => new StoredStateFailure({ cause }))),
      { discard: true },
    );
  }

  #prunePictures(widget: Pick<CustomWidget, "id" | "body">) {
    const kept = new Set(designPictures(widget).map(pictureFileName));
    const folder = join(this.#pictureRoot, widget.id);
    if (kept.size === 0) return this.#removePictureFolder(widget.id);
    return storedIO(async () => {
      const names = await readdir(folder).catch(() => []);
      await Promise.allSettled(
        names.filter((name) => !kept.has(name)).map((name) => rm(join(folder, name), { force: true })),
      );
    }).pipe(Effect.ignore);
  }

  #removePictureFolder(widgetId: string) {
    return storedIO(() => rm(join(this.#pictureRoot, widgetId), { recursive: true, force: true })).pipe(Effect.ignore);
  }

  #removeLoosePictureFolders() {
    const known = new Set(this.#state.widgets.map((widget) => widget.id));
    return storedIO(async () => {
      const names = await readdir(this.#pictureRoot).catch(() => []);
      await Promise.allSettled(
        names
          .filter((name) => !known.has(name))
          .map((name) => rm(join(this.#pictureRoot, name), { recursive: true, force: true })),
      );
    }).pipe(Effect.ignore);
  }

  #enqueue<T, E>(operation: Effect.Effect<T, E>): Effect.Effect<T, E> {
    return this.#operationQueue.withPermit(operation.pipe(Effect.uninterruptible));
  }

  #commit = Effect.fn("CustomWidgets.commit")(function* (this: CustomWidgetStore, next: StoredCustomWidgets) {
    yield* writeFileAtomically(this.#writePath, `${JSON.stringify({ version: STORED_VERSION, ...next })}\n`).pipe(
      Effect.mapError(({ cause }) => new StoredStateFailure({ cause })),
    );
    this.#state = next;
    yield* storedSync(() => this.#notify());
  });

  #notify(): void {
    for (const listener of this.#listeners) {
      try {
        listener();
      } catch {}
    }
  }
}
