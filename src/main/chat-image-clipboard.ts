import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Cause, Effect } from "effect";
import { ClipboardItem, clipboard, nativeImage, type Session } from "electron";
import { PNG_SIGNATURE } from "./agent-image-fit";

const ATTACHMENT_PROTOCOLS = new Set(["openbot-attachment:", "openbot-remote-attachment:"]);
const SCALED_COPY_PARAMETERS = ["preview", "size"];
const COPY_DEADLINE_MS = 10_000;
const MAX_BYTES = 32 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;
const logger = createOpenBotLogger("chat-image-clipboard");

function fullAttachmentUrl(source: string): string | null {
  const url = URL.parse(source);
  if (!url || !ATTACHMENT_PROTOCOLS.has(url.protocol)) return null;
  for (const parameter of SCALED_COPY_PARAMETERS) url.searchParams.delete(parameter);
  return url.toString();
}

async function readAttachment(session: Session, url: string): Promise<Buffer | null> {
  const signal = AbortSignal.timeout(COPY_DEADLINE_MS);
  const response = await session.fetch(url, { signal });
  if (!response.ok || Number(response.headers.get("Content-Length")) > MAX_BYTES) {
    await response.body?.cancel();
    return null;
  }
  const file = Buffer.from(await response.arrayBuffer());
  return file.length <= MAX_BYTES ? file : null;
}

function isCopyablePng(file: Buffer): boolean {
  if (file.length < 24 || !file.subarray(0, 8).equals(PNG_SIGNATURE)) return false;
  const pixels = file.readUInt32BE(16) * file.readUInt32BE(20);
  return pixels > 0 && pixels <= MAX_PIXELS && !nativeImage.createFromBuffer(file).isEmpty();
}

export const copyAttachmentImage = Effect.fn("ChatImageClipboard.copyAttachmentImage")(
  function* (session: Session, source: string) {
    const url = fullAttachmentUrl(source);
    if (!url) return false;
    const file = yield* Effect.tryPromise(() => readAttachment(session, url));
    if (!file || !isCopyablePng(file)) {
      logger.warn("A chat image could not be copied as a picture.", { reason: file ? "unsupported" : "unavailable" });
      return false;
    }
    yield* Effect.tryPromise(() =>
      clipboard.write([new ClipboardItem({ "image/png": new Blob([new Uint8Array(file)], { type: "image/png" }) })]),
    );
    return true;
  },
  Effect.catchCause((cause) =>
    Effect.sync(() => {
      logger.warn("A chat image could not be copied as a picture.", { cause: toLogValue(Cause.squash(cause)) });
      return false;
    }),
  ),
);
