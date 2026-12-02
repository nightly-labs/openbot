import { readFile } from "node:fs/promises";
import { parentPort, workerData } from "node:worker_threads";
import "pdfjs-dist/legacy/build/pdf.worker.mjs";
import { getDocument, PasswordResponses } from "pdfjs-dist/legacy/build/pdf.mjs";

function asksForPassword(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.name === "PasswordException" &&
    "code" in error &&
    error.code === PasswordResponses.NEED_PASSWORD
  );
}

async function needsPassword(path: unknown): Promise<boolean> {
  if (typeof path !== "string") return false;
  const file = await readFile(path);
  const task = getDocument({
    data: new Uint8Array(file.buffer, file.byteOffset, file.byteLength),
    disableFontFace: true,
    verbosity: 0,
  });
  try {
    await task.promise;
    return false;
  } catch (error) {
    return asksForPassword(error);
  } finally {
    await task.destroy();
  }
}

needsPassword(workerData).then(
  (locked) => parentPort?.postMessage(locked),
  () => parentPort?.postMessage(null),
);
