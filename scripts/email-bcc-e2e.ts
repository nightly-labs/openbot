import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createServer, type Server, type TLSSocket } from "node:tls";
import { isEmailDraftInput, isEmailSendInput } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import PostalMime from "postal-mime";
import type { StoredEmailAccount } from "../src/main/email/email-account-store";
import { type ComposeInput, composeMessage, noTemplatePictures, SmtpPool } from "../src/main/email/email-send";

const OUT = resolve(import.meta.dirname, "../.openbot-build/email-bcc-e2e");
const FROM = "anna@northwind.test";
const TO = "jonas@fieldnotes.test";
const CC = "lea@buildingsmall.test";
const BCC = ["accounting@northwind.test", "archive@northwind.test"];

interface Delivery {
  mailFrom: string;
  recipients: string[];
  data: string;
}

interface Step {
  name: string;
  passed: boolean;
  error?: string;
}

function selfSignedCertificate(directory: string): { key: Buffer; cert: Buffer } {
  const keyPath = join(directory, "key.pem");
  const certPath = join(directory, "cert.pem");
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-keyout",
      keyPath,
      "-out",
      certPath,
      "-days",
      "1",
      "-subj",
      "/CN=127.0.0.1",
    ],
    { stdio: "ignore" },
  );
  return { key: readFileSync(keyPath), cert: readFileSync(certPath) };
}

function angleAddress(line: string): string {
  return line.slice(line.indexOf("<") + 1, line.lastIndexOf(">"));
}

function startSmtpSink(credentials: { key: Buffer; cert: Buffer }, deliveries: Delivery[]): Promise<Server> {
  const server = createServer(credentials, (socket: TLSSocket) => {
    let buffer = "";
    let inData = false;
    let current: Delivery = { mailFrom: "", recipients: [], data: "" };
    const reply = (line: string) => socket.write(`${line}\r\n`);
    reply("220 127.0.0.1 ESMTP sink");
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      for (;;) {
        if (inData) {
          const end = buffer.indexOf("\r\n.\r\n");
          if (end < 0) return;
          current.data = buffer.slice(0, end + 2).replace(/^\.\./gm, ".");
          buffer = buffer.slice(end + 5);
          inData = false;
          deliveries.push(current);
          current = { mailFrom: "", recipients: [], data: "" };
          reply("250 2.0.0 queued");
          continue;
        }
        const lineEnd = buffer.indexOf("\r\n");
        if (lineEnd < 0) return;
        const line = buffer.slice(0, lineEnd);
        buffer = buffer.slice(lineEnd + 2);
        const verb = line.slice(0, 4).toUpperCase();
        if (verb === "EHLO") reply("250-127.0.0.1\r\n250-AUTH PLAIN LOGIN\r\n250-8BITMIME\r\n250 SMTPUTF8");
        else if (verb === "HELO") reply("250 127.0.0.1");
        else if (verb === "AUTH") reply("235 2.7.0 accepted");
        else if (verb === "MAIL") {
          current = { mailFrom: angleAddress(line), recipients: [], data: "" };
          reply("250 2.1.0 ok");
        } else if (verb === "RCPT") {
          current.recipients.push(angleAddress(line));
          reply("250 2.1.5 ok");
        } else if (verb === "DATA") {
          inData = true;
          reply("354 end with <CRLF>.<CRLF>");
        } else if (verb === "RSET") {
          current = { mailFrom: "", recipients: [], data: "" };
          reply("250 2.0.0 ok");
        } else if (verb === "QUIT") {
          reply("221 2.0.0 bye");
          socket.end();
          return;
        } else reply("250 ok");
      }
    });
    socket.on("error", () => undefined);
  });
  return new Promise((ready) => server.listen(0, "127.0.0.1", () => ready(server)));
}

function account(port: number): StoredEmailAccount {
  const server = { host: "127.0.0.1", port, security: "tls" as const };
  return {
    id: "bcc-e2e",
    address: FROM,
    name: "Anna Kowalska",
    hue: 210,
    username: FROM,
    imap: server,
    smtp: server,
    providerId: null,
    savesSent: true,
    aliases: [],
    aliasesFound: true,
    catchAll: false,
  };
}

function headerBlock(raw: string): string {
  return raw.slice(0, raw.indexOf("\r\n\r\n"));
}

const steps: Step[] = [];
async function step(name: string, run: () => Promise<void> | void): Promise<void> {
  try {
    await run();
    steps.push({ name, passed: true });
  } catch (error) {
    steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
  }
}

const scratch = await mkdtemp(join(tmpdir(), "openbot-email-bcc-"));
const deliveries: Delivery[] = [];
const sink = await startSmtpSink(selfSignedCertificate(scratch), deliveries);
const sinkAddress = sink.address();
if (!sinkAddress || typeof sinkAddress === "string") throw new Error("the SMTP sink has no TCP port");
const port = sinkAddress.port;
const stored = account(port);
const access = { account: stored, password: "sink-password" };
const pool = new SmtpPool();

async function send(input: ComposeInput, reply: { inReplyTo: string; references: string[] } | null) {
  const message = await Effect.runPromise(composeMessage(stored, input, reply, [], noTemplatePictures));
  const before = deliveries.length;
  await Effect.runPromise(pool.send(access, message));
  assert.equal(deliveries.length, before + 1, "the SMTP sink got one message");
  const delivery = deliveries.at(-1);
  assert.ok(delivery);
  return { message, delivery };
}

await step("IPC send and draft inputs accept bcc and old inputs stay valid", () => {
  const base = { accountId: "bcc-e2e", from: FROM, to: [TO], cc: [], subject: "Hi", text: "Hello", replyTo: null };
  assert.equal(isEmailSendInput(base), true);
  assert.equal(isEmailSendInput({ ...base, bcc: BCC }), true);
  assert.equal(isEmailSendInput({ ...base, bcc: ["not an address"] }), false);
  assert.equal(isEmailDraftInput({ ...base, replaces: null }), true);
  assert.equal(isEmailDraftInput({ ...base, replaces: null, bcc: BCC }), true);
});

await step("a new email without bcc keeps one copy and the old recipients", async () => {
  const { message, delivery } = await send(
    { from: FROM, to: [TO], cc: [CC], subject: "No Bcc", text: "Plain message." },
    null,
  );
  assert.equal(message.ownCopy, message.raw);
  assert.deepEqual(delivery.recipients, [TO, CC]);
  assert.doesNotMatch(headerBlock(delivery.data), /^Bcc:/im);
});

await step("a new email with bcc reaches bcc recipients without a Bcc header", async () => {
  const { message, delivery } = await send(
    { from: FROM, to: [TO], cc: [CC], bcc: BCC, subject: "Q1 campaign", text: "See the media kit." },
    null,
  );
  assert.equal(delivery.mailFrom, FROM);
  assert.deepEqual(delivery.recipients, [TO, CC, ...BCC]);
  const delivered = headerBlock(delivery.data);
  assert.match(delivered, /^To: jonas@fieldnotes\.test$/im);
  assert.match(delivered, /^Cc: lea@buildingsmall\.test$/im);
  assert.doesNotMatch(delivered, /^Bcc:/im);
  for (const address of BCC) assert.equal(delivery.data.includes(address), false, `${address} leaks`);
  const own = await PostalMime.parse(message.ownCopy);
  assert.deepEqual(
    (own.bcc ?? []).map((person) => person.address),
    BCC,
  );
  const received = await PostalMime.parse(delivery.data);
  assert.equal(received.bcc, undefined);
  assert.equal(received.messageId, own.messageId);
});

await step("a reply with bcc keeps the thread headers and hides bcc", async () => {
  const reply = { inReplyTo: "<q1@fieldnotes.test>", references: ["<q1@fieldnotes.test>"] };
  const { message, delivery } = await send(
    { from: FROM, to: [TO], cc: [], bcc: [BCC[0] ?? ""], subject: "Re: Q1 campaign", text: "Yes, Tuesday works." },
    reply,
  );
  assert.deepEqual(delivery.recipients, [TO, BCC[0]]);
  const received = await PostalMime.parse(delivery.data);
  assert.equal(received.inReplyTo, reply.inReplyTo);
  assert.equal(received.bcc, undefined);
  assert.equal(delivery.data.includes(BCC[0] ?? ""), false);
  const own = await PostalMime.parse(message.ownCopy);
  assert.deepEqual(
    (own.bcc ?? []).map((person) => person.address),
    [BCC[0]],
  );
  assert.equal(own.inReplyTo, reply.inReplyTo);
});

await step("an address in two recipient lists gets one RCPT TO", async () => {
  const { delivery } = await send(
    { from: FROM, to: [TO], cc: [CC], bcc: [CC.toUpperCase(), BCC[0] ?? ""], subject: "Twice", text: "Once." },
    null,
  );
  assert.deepEqual(delivery.recipients, [TO, CC, BCC[0]]);
});

await Effect.runPromise(pool.closeAll());
await new Promise((done) => sink.close(() => done(undefined)));
await rm(scratch, { recursive: true, force: true });

mkdirSync(OUT, { recursive: true });
const report = {
  ranAt: new Date().toISOString(),
  smtp: { host: "127.0.0.1", security: "tls" },
  deliveries: deliveries.map((delivery) => ({
    mailFrom: delivery.mailFrom,
    recipients: delivery.recipients,
    hasBccHeader: /^Bcc:/im.test(headerBlock(delivery.data)),
  })),
  steps,
};
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
for (const item of steps)
  process.stdout.write(`${item.passed ? "PASS" : "FAIL"} ${item.name}${item.error ? `: ${item.error}` : ""}\n`);
process.stdout.write(`report: ${join(OUT, "report.json")}\n`);
process.exit(steps.every((item) => item.passed) ? 0 : 1);
