import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Effect } from "effect";
import { app, clipboard, nativeImage, protocol, session } from "electron";
import { copyAttachmentImage } from "../src/main/chat-image-clipboard";

const argument = (name: string) => {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
};
const outDir = argument("out-dir");
const runId = argument("run-id");

const attachmentPrivileges = { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true };
protocol.registerSchemesAsPrivileged([
  { scheme: "openbot-attachment", privileges: attachmentPrivileges },
  { scheme: "openbot-remote-attachment", privileges: attachmentPrivileges },
]);

const WIDTH = 4;
const HEIGHT = 2;
const ROTATED_EXIF = Buffer.from(
  "ffe10022457869660000" + "4d4d002a00000008" + "0001" + "011200030000000100060000" + "00000000",
  "hex",
);

function picture(): Electron.NativeImage {
  const pixels = Buffer.alloc(WIDTH * HEIGHT * 4);
  for (let index = 0; index < WIDTH * HEIGHT; index++) {
    const left = index % WIDTH < WIDTH / 2;
    pixels.set(left ? [0, 0, 255, 255] : [255, 0, 0, 255], index * 4);
  }
  return nativeImage.createFromBitmap(pixels, { width: WIDTH, height: HEIGHT });
}

function oversizedPng(png: Buffer): Buffer {
  const header = Buffer.from(png);
  header.writeUInt32BE(10_000, 16);
  header.writeUInt32BE(10_000, 20);
  return header;
}

interface CopyResult {
  source: string;
  copied: boolean;
  requested: string[];
  clipboardTypes: string[];
  clipboardSize: { width: number; height: number } | null;
}

function failureReason(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function clipboardState(): Promise<Pick<CopyResult, "clipboardTypes" | "clipboardSize">> {
  const items = await clipboard.read();
  const clipboardTypes = items.flatMap((item) => item.types);
  const png = items.find((item) => item.types.includes("image/png"));
  if (!png) return { clipboardTypes, clipboardSize: null };
  const blob = await png.getType("image/png");
  const image = nativeImage.createFromBuffer(Buffer.from(await blob.arrayBuffer()));
  return { clipboardTypes, clipboardSize: image.isEmpty() ? null : image.getSize() };
}

async function main() {
  app.on("window-all-closed", () => undefined);
  await app.whenReady();
  await mkdir(outDir, { recursive: true });
  const image = picture();
  const png = image.toPNG();
  const plainJpeg = image.toJPEG(95);
  const files: Record<string, { bytes: Buffer; type: string }> = {
    png: { bytes: png, type: "image/png" },
    "rotated-jpeg": {
      bytes: Buffer.concat([plainJpeg.subarray(0, 2), ROTATED_EXIF, plainJpeg.subarray(2)]),
      type: "image/jpeg",
    },
    huge: { bytes: oversizedPng(png), type: "image/png" },
    webp: { bytes: Buffer.from("RIFF\u0000\u0000\u0000\u0000WEBPVP8 ", "latin1"), type: "image/webp" },
  };
  const requested: string[] = [];
  const serve = (request: Request) => {
    requested.push(request.url);
    const name = new URL(request.url).pathname.split("/").filter(Boolean).at(-1) ?? "";
    const file = files[name];
    return file
      ? new Response(new Uint8Array(file.bytes), { headers: { "Content-Type": file.type } })
      : new Response("Not found", { status: 404 });
  };
  session.defaultSession.protocol.handle("openbot-attachment", serve);
  session.defaultSession.protocol.handle("openbot-remote-attachment", serve);

  const results: CopyResult[] = [];
  for (const source of [
    "openbot-attachment://file/png?preview=1",
    "openbot-remote-attachment://server-1/rotated-jpeg?preview=1&size=640",
    "openbot-attachment://file/webp",
    "openbot-attachment://file/huge",
    "openbot-attachment://file/missing",
    "https://example.com/picture.png",
  ]) {
    await clipboard.writeText(runId);
    requested.length = 0;
    const copied = await Effect.runPromise(copyAttachmentImage(session.defaultSession, source));
    results.push({ source, copied, requested: [...requested], ...(await clipboardState()) });
  }

  const [local, remote, webp, huge, missing, web] = results;
  assert.ok(local && remote && webp && huge && missing && web);
  assert.equal(local.copied, true, "A local chat picture is copied.");
  assert.deepEqual(local.requested, ["openbot-attachment://file/png"], "The full local picture is read, not its copy.");
  assert.deepEqual(local.clipboardTypes, ["image/png"], "Only the picture goes on the clipboard.");
  assert.deepEqual(local.clipboardSize, { width: WIDTH, height: HEIGHT });
  assert.equal(remote.copied, true, "A picture from a joined server is copied.");
  assert.deepEqual(remote.requested, ["openbot-remote-attachment://server-1/rotated-jpeg"]);
  assert.deepEqual(remote.clipboardTypes, ["image/png"], "Only the picture goes on the clipboard.");
  assert.deepEqual(remote.clipboardSize, { width: HEIGHT, height: WIDTH }, "A turned photo is copied upright.");
  for (const skipped of [webp, huge, missing, web]) {
    assert.equal(skipped.copied, false, `${skipped.source} is left to the Chromium copy.`);
    assert.ok(skipped.clipboardTypes.includes("text/plain"), "A skipped picture does not change the clipboard.");
  }
  assert.deepEqual(web.requested, [], "A picture from the web is not read again.");
  await writeFile(join(outDir, "report.json"), `${JSON.stringify({ status: "passed", runId, results }, null, 2)}\n`);
}

main().then(
  () => app.exit(0),
  async (error: unknown) => {
    await writeFile(
      join(outDir, "report.json"),
      `${JSON.stringify({ status: "failed", runId, reason: failureReason(error) }, null, 2)}\n`,
    ).catch(() => undefined);
    app.exit(1);
  },
);
