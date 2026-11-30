import { randomUUID } from "node:crypto";
import { mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Effect } from "effect";
import { causeHelpers } from "../backend/effect-boundary";
import { WEBHOOK_DATA_PREVIEW_CHARS, type WebhookEventFile } from "../backend/webhook-trigger";
import { HostEventsFailure } from "./host-events-api";

export const WEBHOOK_EVENT_FILES_DIRECTORY = "webhook-events";
const EVENT_FILE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const EVENT_FILE_SUFFIX = ".json";

export interface HostWebhookEventFiles {
  save(data: string): Effect.Effect<WebhookEventFile, HostEventsFailure>;
  discard(path: string): Effect.Effect<void>;
}

const { io } = causeHelpers(HostEventsFailure);

async function removeOldEventFiles(root: string, oldest: number): Promise<void> {
  const entries = await readdir(root, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(EVENT_FILE_SUFFIX)) continue;
    const path = join(root, entry.name);
    const info = await stat(path).catch(() => null);
    if (info && info.mtimeMs < oldest) await rm(path, { force: true }).catch(() => undefined);
  }
}

export function webhookEventFiles(root: string, now: () => number = Date.now): HostWebhookEventFiles {
  return {
    save: Effect.fn("WebhookEventFiles.save")(function* (data: string) {
      yield* io(() => removeOldEventFiles(root, now() - EVENT_FILE_MAX_AGE_MS)).pipe(Effect.ignore);
      const path = join(root, `${randomUUID()}${EVENT_FILE_SUFFIX}`);
      yield* io(async () => {
        await mkdir(root, { recursive: true, mode: 0o700 });
        await writeFile(path, data, { mode: 0o600, flag: "wx" });
      });
      return { path, bytes: Buffer.byteLength(data), preview: data.slice(0, WEBHOOK_DATA_PREVIEW_CHARS) };
    }),
    discard: (path) => io(() => rm(path, { force: true })).pipe(Effect.ignore),
  };
}
