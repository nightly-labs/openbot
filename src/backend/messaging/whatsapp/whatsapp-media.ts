import { createWriteStream } from "node:fs";
import { open } from "node:fs/promises";
import { extname } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { downloadMediaMessage, type WAMessage } from "@openbot/whatsapp/baileys";
import type { WhatsAppSession } from "./whatsapp-session";

export const WHATSAPP_VOICE_NOTE_MIME_TYPE = "audio/ogg; codecs=opus";

const VOICE_NOTE_EXTENSIONS = new Set([".ogg", ".oga", ".opus"]);
const OGG_PAGE_HEADER_BYTES = 27;
const OGG_SEGMENT_COUNT_OFFSET = 26;
const OGG_MAX_SEGMENTS = 255;
const OPUS_HEAD_BYTES = 10;
const OPUS_CHANNEL_COUNT_OFFSET = 9;

export async function isWhatsAppVoiceNoteFile(name: string, path: string): Promise<boolean> {
  if (!VOICE_NOTE_EXTENSIONS.has(extname(name).toLowerCase())) return false;
  const length = OGG_PAGE_HEADER_BYTES + OGG_MAX_SEGMENTS + OPUS_HEAD_BYTES;
  const file = await open(path, "r");
  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(length), 0, length, 0);
    const page = buffer.subarray(0, bytesRead);
    if (page.toString("latin1", 0, 4) !== "OggS") return false;
    const packet = page.subarray(OGG_PAGE_HEADER_BYTES + (page[OGG_SEGMENT_COUNT_OFFSET] ?? 0));
    return packet.toString("latin1", 0, 8) === "OpusHead" && packet[OPUS_CHANNEL_COUNT_OFFSET] === 1;
  } finally {
    await file.close();
  }
}

export async function downloadWhatsAppMedia(
  session: WhatsAppSession,
  message: WAMessage,
  destination: string,
  maxBytes: number,
  signal?: AbortSignal,
): Promise<void> {
  const socket = session.socket();
  const stream = await downloadMediaMessage(message, "stream", signal ? { options: { signal } } : {}, {
    logger: silentLogger,
    reuploadRequest: (stale) =>
      socket ? socket.updateMediaMessage(stale) : Promise.reject(new Error("not_connected")),
  });
  let total = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      total += chunk.byteLength;
      done(total > maxBytes ? new Error("file_too_large") : null, chunk);
    },
  });
  const file = createWriteStream(destination, { mode: 0o600 });
  await (signal ? pipeline(stream, limit, file, { signal }) : pipeline(stream, limit, file));
}

const silentLogger = {
  level: "silent",
  child: () => silentLogger,
  trace: () => undefined,
  debug: () => undefined,
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};
