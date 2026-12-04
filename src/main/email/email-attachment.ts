import type { Readable } from "node:stream";
import type { EmailAttachmentInput } from "@openbot/contracts/ipc";
import { EMAIL_LIMITS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { emailError } from "./email-errors";
import type { ImapSession } from "./email-imap";
import type { EmailFile } from "./email-operations";

const BASE64_GROWTH = 1.4;
const FALLBACK_TYPE = "application/octet-stream";

class FileTooLarge extends Error {}

async function readCapped(content: Readable, limit: number): Promise<Uint8Array> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of content) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.byteLength;
    if (total > limit) {
      content.destroy();
      throw new FileTooLarge();
    }
    chunks.push(buffer);
  }
  return new Uint8Array(Buffer.concat(chunks, total));
}

export const downloadAttachment = Effect.fn("EmailAttachment.download")(function* (
  session: ImapSession,
  input: EmailAttachmentInput,
) {
  return yield* session.withMailbox(input.ref.folderPath, () =>
    Effect.gen(function* () {
      const download = yield* session.call((client) =>
        client.download(String(input.ref.uid), input.part, { uid: true, decodeText: false }),
      );
      if (!download.content) return yield* emailError("missing");
      const content = download.content;
      if ((download.meta.expectedSize ?? 0) > EMAIL_LIMITS.fileBytes * BASE64_GROWTH) {
        content.destroy();
        return yield* emailError("too-large");
      }
      const bytes = yield* Effect.tryPromise({
        try: () => readCapped(content, EMAIL_LIMITS.fileBytes),
        catch: (cause) => (cause instanceof FileTooLarge ? emailError("too-large") : emailError("server")),
      }).pipe(Effect.onInterrupt(() => Effect.sync(() => content.destroy())));
      if (bytes.byteLength === 0 && !download.meta.filename) return yield* emailError("missing");
      return {
        name: download.meta.filename || `attachment-${input.part}`,
        type: download.meta.contentType || FALLBACK_TYPE,
        bytes,
      } satisfies EmailFile;
    }),
  );
});
