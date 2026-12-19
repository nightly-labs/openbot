import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { AttachmentSummary } from "@openbot/contracts/ipc";
import { translateFor } from "@openbot/i18n";
import { userErrorMessage } from "@openbot/user-errors";
import {
  attachmentFilePreview,
  attachmentPreviewErrorMessage,
} from "../src/renderer/src/features/conversation/attachment-preview";

const output = resolve(import.meta.dirname, "../.openbot-build/attachment-preview-error-e2e");
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === "/ready.txt") return new Response("Available");
    return new Response(null, { status: path === "/restricted.txt" ? 403 : 404 });
  },
});
const t = translateFor("en");
const text = { t, errorMessage: (error: unknown, fallback: string) => userErrorMessage(error, fallback, "en") };
const unavailable = () => t("attachment.previewUnavailable");
const cases: string[] = [];
let passed = false;
try {
  const attachment = (name: string): AttachmentSummary => ({
    id: name,
    name,
    size: 9,
    kind: "file",
    mimeType: "text/plain",
    previewKind: "text",
    previewUrl: new URL(name, server.url).href,
  });
  for (const name of ["notes.txt", "review.txt"]) {
    await assert.rejects(attachmentFilePreview(attachment(name), unavailable), (error) => {
      assert.equal(attachmentPreviewErrorMessage(error, name, text), `“${name}” is no longer available.`);
      return true;
    });
    cases.push(`The warning names ${name} after a 404.`);
  }
  await assert.rejects(attachmentFilePreview(attachment("restricted.txt"), unavailable), (error) => {
    assert.equal(attachmentPreviewErrorMessage(error, "restricted.txt", text), "Preview is unavailable.");
    return true;
  });
  cases.push("A different HTTP failure keeps its existing explanation.");
  const preview = await attachmentFilePreview(attachment("ready.txt"), unavailable);
  assert.equal(new TextDecoder().decode(preview.bytes ?? undefined), "Available");
  cases.push("An available file still opens.");
  passed = true;
} finally {
  server.stop(true);
  mkdirSync(output, { recursive: true });
  writeFileSync(resolve(output, "report.json"), `${JSON.stringify({ passed, cases }, null, 2)}\n`);
}
