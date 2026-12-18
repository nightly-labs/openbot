import assert from "node:assert/strict";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import { basename, dirname, resolve } from "node:path";
import { Effect } from "effect";
import { writeWorkspaceFile } from "../src/backend/agent/email-tool";
import { type GmailAttachmentsResult, saveGmailAttachments } from "../src/backend/gmail-attachments";
import type { GmailAccountToken, GmailApi } from "../src/backend/gmail-drafts";
import { saveGmailAttachmentsToolSchema } from "../src/backend/openbot-tools";

const OUT = resolve(import.meta.dirname, "../.openbot-build/gmail-attachments-e2e");
const WORKSPACE = resolve(OUT, "workspace");
const FIRST: GmailAccountToken = { name: "gmail", token: "ya29.e2e-attach-first-5a1c" };
const SECOND: GmailAccountToken = { name: "gmail work", token: "ya29.e2e-attach-second-8d2e" };
const THREAD = "t-e2e-thread";
const LATER_MESSAGE = "m-e2e-later";
const PLAIN_THREAD = "t-e2e-plain";
const HUGE_THREAD = "t-e2e-huge";
const BROKEN_THREAD = "t-e2e-broken";
const PDF = Buffer.from("%PDF-1.4 e2e invoice bytes");
const CSV = "name,total\nAnn,12\n";
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff]);

const b64 = (value: string | Buffer) => Buffer.from(value).toString("base64url");

const attachments = new Map<string, Buffer>([
  [`m-e2e-first/a-pdf`, PDF],
  [`${LATER_MESSAGE}/a-png`, PNG],
]);

const firstMessage = {
  id: "m-e2e-first",
  payload: {
    mimeType: "multipart/mixed",
    parts: [
      { mimeType: "text/plain", body: { data: b64("See the invoice.") } },
      { mimeType: "application/pdf", filename: "invoice.pdf", body: { attachmentId: "a-pdf", size: PDF.length } },
      { mimeType: "text/csv", filename: "totals.csv", body: { data: b64(CSV), size: CSV.length } },
    ],
  },
};
const laterMessage = {
  id: LATER_MESSAGE,
  payload: {
    mimeType: "multipart/mixed",
    parts: [
      {
        mimeType: "multipart/alternative",
        parts: [{ mimeType: "text/plain", body: { data: b64("Updated totals and a photo.") } }],
      },
      { mimeType: "text/csv", filename: "totals.csv", body: { data: b64(CSV), size: CSV.length } },
      { mimeType: "image/png", filename: "../../photo.png", body: { attachmentId: "a-png", size: PNG.length } },
    ],
  },
};

const threads = new Map<string, unknown[]>([
  [THREAD, [firstMessage, laterMessage]],
  [PLAIN_THREAD, [{ id: "m-e2e-plain", payload: { mimeType: "text/plain", body: { data: b64("No files.") } } }]],
  [
    HUGE_THREAD,
    [
      {
        id: "m-e2e-huge",
        payload: {
          mimeType: "multipart/mixed",
          parts: [
            { mimeType: "video/mp4", filename: "huge.mp4", body: { attachmentId: "a-huge", size: 60 * 1024 * 1024 } },
          ],
        },
      },
    ],
  ],
]);

const requests: string[] = [];

function reply(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

const gmail = createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  const token = (request.headers.authorization ?? "").replace(/^Bearer /u, "");
  requests.push(`${token === FIRST.token ? "first" : "second"} ${request.method} ${url.pathname}`);
  if (token !== FIRST.token && token !== SECOND.token)
    return reply(response, 401, { error: { message: "Request had invalid authentication credentials." } });
  const path = url.pathname.replace("/gmail/v1/users/me", "").split("/").map(decodeURIComponent);
  if (path[1] === "threads" && path[2] === BROKEN_THREAD && token === SECOND.token)
    return reply(response, 500, { error: { message: "Backend Error" } });
  if (token !== SECOND.token) return reply(response, 404, { error: { message: "Requested entity was not found." } });
  if (path[1] === "threads" && path.length === 3) {
    const messages = threads.get(path[2] ?? "");
    return messages
      ? reply(response, 200, { id: path[2], messages })
      : reply(response, 404, { error: { message: "Requested entity was not found." } });
  }
  if (path[1] === "messages" && path.length === 3 && path[2] === LATER_MESSAGE)
    return reply(response, 200, laterMessage);
  if (path[1] === "messages" && path[3] === "attachments") {
    const bytes = attachments.get(`${path[2]}/${path[4]}`);
    if (bytes) return reply(response, 200, { size: bytes.length, data: b64(bytes) });
  }
  return reply(response, 404, { error: { message: "Requested entity was not found." } });
});
await new Promise<void>((done) => gmail.listen(0, "127.0.0.1", done));
const address = gmail.address();
assert.ok(address && typeof address === "object", "the Gmail stand-in has no port");
const api: GmailApi = { apiUrl: `http://127.0.0.1:${address.port}/gmail/v1/users/me` };

const steps: { name: string; detail?: unknown }[] = [];
async function step(name: string, run: () => unknown) {
  const detail = await run();
  steps.push({ name, ...(detail === undefined ? {} : { detail }) });
}

function save(id: string, accounts: GmailAccountToken[] = [FIRST, SECOND]): Promise<GmailAttachmentsResult> {
  const args = saveGmailAttachmentsToolSchema.parse({ id });
  return Effect.runPromise(
    saveGmailAttachments(accounts, args.id, (file) => writeWorkspaceFile(() => WORKSPACE, file), api),
  );
}

await rm(OUT, { recursive: true, force: true });
await mkdir(WORKSPACE, { recursive: true });

let failure: unknown = null;
try {
  await step("a thread id saves each attachment once, from the account that has it", async () => {
    const result = await save(THREAD);
    assert.equal(result.kind, "done");
    if (result.kind !== "done") return;
    assert.deepEqual(result.notSaved, []);
    assert.deepEqual(result.saved.map((path) => basename(path)).sort(), ["_.._photo.png", "invoice.pdf", "totals.csv"]);
    for (const path of result.saved) assert.equal(dirname(path), resolve(WORKSPACE, "email-files"));
    const byName = new Map(result.saved.map((path) => [basename(path), path]));
    assert.deepEqual(await readFile(byName.get("invoice.pdf") ?? ""), PDF);
    assert.deepEqual(await readFile(byName.get("_.._photo.png") ?? ""), PNG);
    assert.equal(await readFile(byName.get("totals.csv") ?? "", "utf8"), CSV);
    assert.ok(requests.includes(`first GET /gmail/v1/users/me/threads/${THREAD}`), "the first account was not asked");
    return result.saved.map((path) => basename(path));
  });

  await step("a message id that is not a thread id saves the files of that message", async () => {
    const result = await save(LATER_MESSAGE);
    assert.equal(result.kind, "done");
    if (result.kind !== "done") return;
    assert.deepEqual(result.saved.map((path) => basename(path)).sort(), ["_.._photo-2.png", "totals-2.csv"]);
    return result.saved.map((path) => basename(path));
  });

  await step("a thread keeps distinct revisions with the same name and size", async () => {
    const revisions = ["Ann,12", "Ann,13"];
    threads.set(
      "t-revisions",
      revisions.map((text, index) => ({
        id: `m-revision-${index}`,
        payload: { filename: "report.csv", body: { data: b64(text), size: text.length } },
      })),
    );
    const result = await save("t-revisions");
    assert.equal(result.kind, "done");
    if (result.kind !== "done") return;
    assert.deepEqual(result.notSaved, []);
    assert.deepEqual(
      result.saved.map((path) => basename(path)),
      ["report.csv", "report-2.csv"],
    );
    assert.equal(await readFile(result.saved[0] ?? "", "utf8"), "Ann,13");
    assert.equal(await readFile(result.saved[1] ?? "", "utf8"), "Ann,12");
  });

  await step("repeated attachments count toward the request and download limits", async () => {
    const repeated = Array.from({ length: 12 }, (_, index) => {
      const id = `m-repeat-${index}`;
      attachments.set(`${id}/signature`, PNG);
      return { id, payload: { filename: "signature.png", body: { attachmentId: "signature", size: PNG.length } } };
    });
    threads.set("t-repeated", repeated);
    const result = await save("t-repeated");
    assert.equal(result.kind, "done");
    if (result.kind !== "done") return;
    assert.equal(result.saved.length, 1);
    assert.deepEqual(result.notSaved, ["signature.png", "signature.png"]);
    assert.equal(requests.filter((line) => line.endsWith("/attachments/signature")).length, 10);

    threads.set("t-bytes", [
      {
        id: "m-large",
        payload: { filename: "large.zip", body: { attachmentId: "a-large", size: 50 * 1024 * 1024 - PNG.length } },
      },
      ...repeated.slice(0, 2),
    ]);
    const limited = await save("t-bytes");
    assert.equal(limited.kind, "done");
    if (limited.kind !== "done") return;
    assert.equal(limited.saved.length, 1);
    assert.deepEqual(limited.notSaved, ["large.zip"]);
    assert.ok(!requests.some((line) => line.endsWith("/attachments/a-large")));
  });

  await step("an email without attachments says so", async () => {
    assert.deepEqual(await save(PLAIN_THREAD), { kind: "none" });
  });

  await step("a file over the size limit is not downloaded", async () => {
    const result = await save(HUGE_THREAD);
    assert.deepEqual(result, { kind: "done", saved: [], notSaved: ["huge.mp4"] });
    assert.ok(!requests.some((line) => line.includes("a-huge")), "the large file was downloaded");
  });

  await step("an unknown id is found in no account", async () => {
    assert.deepEqual(await save("t-missing"), { kind: "not-found" });
  });

  await step("a Gmail server error is a failure, not a missing email", async () => {
    assert.deepEqual(await save(BROKEN_THREAD), { kind: "failed" });
  });

  await step("a refused token is skipped like a missing email", async () => {
    assert.deepEqual(await save(THREAD, [{ name: "revoked", token: "ya29.e2e-revoked-0000" }]), {
      kind: "not-found",
    });
  });

  await step("an id with a path is refused before any request", () => {
    assert.equal(saveGmailAttachmentsToolSchema.safeParse({ id: "../drafts/send" }).success, false);
  });
} catch (error) {
  failure = error;
} finally {
  gmail.close();
}

const report = { passed: failure === null, steps, requests };
await writeFile(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`gmail-attachments-e2e: ${steps.length} steps, ${report.passed ? "passed" : "failed"}\n`);
if (failure) throw failure;
