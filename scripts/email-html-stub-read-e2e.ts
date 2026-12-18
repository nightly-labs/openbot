import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { EmailMessage } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import {
  type FetchMessageObject,
  type FetchQueryObject,
  ImapFlow,
  type MailboxLockObject,
  type MessageRange,
  type MessageStructureObject,
  type SequenceString,
} from "imapflow";
import { imapSession } from "../src/main/email/email-imap";
import { readOneMessage } from "../src/main/email/email-read";

const OUT = resolve(import.meta.dirname, "../.openbot-build/email-html-stub-read-e2e");
const FOLDER = "INBOX";
const OWNER = { address: "me@home.test", aliases: [], catchAll: false };
const LARGE_MESSAGE_BYTES = 6 * 1024 * 1024;

const STUB = "To view this email online, visit https://informeddelivery.example.test/view?id=42";
const DIGEST_HTML = [
  "<html><head><style>p { color: red; }</style></head><body>",
  "<h1>You have 3 mailpieces arriving today</h1>",
  '<table><tr><td><img src="cid:scan1"></td><td>From: ACME BANK</td></tr>',
  "<tr><td>From: CITY WATER DEPARTMENT</td></tr><tr><td>From: GRANDMA ROSE</td></tr></table>",
  "<p>You also have 1 package arriving today. Track it in your dashboard.</p>",
  "</body></html>",
].join("");
const LETTER =
  "Hi Sam,\n\nThe garden plan is ready. I put the drawings here: https://files.example.test/garden\n\nSee you on Monday,\nRita";
const LETTER_HTML =
  '<div>Hi Sam,</div><div><br></div><div>The garden plan is ready. I put the drawings <a href="https://files.example.test/garden">here</a>.</div><div><br></div><div>See you on Monday,<br>Rita</div>';

interface Fixture {
  raw?: string;
  size?: number;
  from?: string;
  structure?: MessageStructureObject;
  parts?: Record<string, string>;
}

function multipart(from: string, plainPart: string, htmlBody: string | null): string {
  const lines = [
    `From: Sender <${from}>`,
    `To: ${OWNER.address}`,
    "Subject: Test",
    "Message-ID: <fixture@example.test>",
    "MIME-Version: 1.0",
    'Content-Type: multipart/alternative; boundary="B"',
    "",
    "--B",
    plainPart,
  ];
  if (htmlBody !== null) lines.push("--B", "Content-Type: text/html; charset=UTF-8", "", htmlBody);
  lines.push("--B--", "");
  return lines.join("\r\n");
}

const plainPart = (text: string) => ["Content-Type: text/plain; charset=UTF-8", "", text].join("\r\n");
const headersInBody = (text: string) =>
  ["", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: 7bit", "", text].join("\r\n");

class FixtureImap extends ImapFlow {
  readonly fixtures = new Map<number, Fixture>();

  constructor() {
    super({ host: "127.0.0.1", port: 993, auth: { user: "e2e", pass: "e2e" }, logger: false });
    this.mailbox = { path: FOLDER, delimiter: "/", flags: new Set(), uidValidity: 1n, uidNext: 100, exists: 0 };
  }

  #meta(uid: number): FetchMessageObject {
    const fixture = this.fixtures.get(uid);
    if (!fixture) throw new Error(`no fixture ${uid}`);
    const source = fixture.raw === undefined ? undefined : Buffer.from(fixture.raw);
    return {
      seq: uid,
      uid,
      size: fixture.size ?? source?.length ?? 0,
      flags: new Set(["\\Seen"]),
      envelope: {
        date: new Date("2026-12-16T08:00:00Z"),
        subject: "Test",
        messageId: `<fixture-${uid}@example.test>`,
        from: [{ name: "Sender", address: fixture.from ?? "sender@example.test" }],
        to: [{ address: OWNER.address }],
      },
      internalDate: new Date("2026-12-16T08:00:00Z"),
      ...(fixture.structure ? { bodyStructure: fixture.structure } : {}),
      ...(source ? { source } : {}),
    };
  }

  override async fetchAll(range: MessageRange, _query: FetchQueryObject): Promise<FetchMessageObject[]> {
    if (!Array.isArray(range)) throw new Error("the fixture server takes UID lists only");
    return range.map((uid) => this.#meta(uid));
  }

  override async fetchOne(seq: SequenceString, query: FetchQueryObject): Promise<FetchMessageObject | false> {
    const uid = Number(seq);
    const key = query.bodyParts?.[0];
    const partKey = typeof key === "string" ? key : key?.key;
    const text = partKey ? this.fixtures.get(uid)?.parts?.[partKey] : undefined;
    return text === undefined ? false : { seq: uid, uid, bodyParts: new Map([[partKey ?? "", Buffer.from(text)]]) };
  }

  override async getMailboxLock(path: string | string[]): Promise<MailboxLockObject> {
    return { path: String(path), release: () => undefined };
  }
}

const client = new FixtureImap();
const session = imapSession(client, { auth: "password", microsoft: false });
let nextUid = 1;

async function read(fixture: Fixture): Promise<EmailMessage> {
  const uid = nextUid++;
  client.fixtures.set(uid, fixture);
  const message = await Effect.runPromise(readOneMessage(session, { folderPath: FOLDER, uid }, OWNER));
  assert.ok(message, "the message was read");
  return message;
}

interface Step {
  name: string;
  passed: boolean;
  text?: string;
  error?: string;
}

const steps: Step[] = [];
async function step(name: string, run: () => Promise<string>): Promise<void> {
  try {
    steps.push({ name, passed: true, text: await run() });
  } catch (error) {
    steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
  }
}

function assertDigest(text: string): void {
  assert.match(text, /3 mailpieces/u);
  assert.match(text, /ACME BANK/u);
  assert.match(text, /GRANDMA ROSE/u);
  assert.doesNotMatch(text, /view this email online/iu);
  assert.doesNotMatch(text, /Content-Type/iu);
  assert.doesNotMatch(text, /color: red/u);
}

await step("a view-online stub with a link gives the text of the HTML part", async () => {
  const message = await read({ raw: multipart("usps@example.test", plainPart(STUB), DIGEST_HTML) });
  assertDigest(message.text);
  assert.match(message.text, /https:\/\/informeddelivery\.example\.test\/view\?id=42$/u);
  assert.ok(message.html?.includes("ACME BANK"), "the Email page still gets the HTML");
  return message.text;
});

await step("a short verification email keeps its link when the HTML text is used", async () => {
  const link = "https://accounts.example.test/verify?token=abc123";
  const html = [
    "<html><body><h1>Welcome to Example Accounts</h1>",
    "<p>Thank you for signing up. Press the button below to confirm that this address is yours.</p>",
    `<p><a href="${link}">Confirm my address</a></p>`,
    "<p>If you did not sign up, you can ignore this email. The link stops working after 24 hours.</p>",
    "<p>Example Accounts, 1 Main Street, Springfield. You get this email because someone used this address.</p>",
    "</body></html>",
  ].join("");
  const message = await read({
    raw: multipart("accounts@example.test", plainPart(`Confirm your address: ${link}.`), html),
  });
  assert.match(message.text, /Confirm my address/u);
  assert.ok(message.text.endsWith(`\n\n${link}`), "the link of the plain text stays");
  return message.text;
});

await step("a body that starts with a JSON request header keeps it", async () => {
  const body = 'Content-Type: application/json\r\n\r\n{"name": "garden"}';
  const message = await read({ raw: multipart("dev@example.test", plainPart(body), null) });
  assert.equal(message.text, 'Content-Type: application/json\n\n{"name": "garden"}');
  return message.text;
});

await step("MIME header lines in the stub text do not hide the HTML part", async () => {
  const message = await read({ raw: multipart("usps@example.test", headersInBody(STUB), DIGEST_HTML) });
  assertDigest(message.text);
  return message.text;
});

await step("MIME header lines at the start of a text-only part are removed", async () => {
  const message = await read({
    raw: multipart("usps@example.test", headersInBody("Your package is on its way."), null),
  });
  assert.equal(message.text, "Your package is on its way.");
  return message.text;
});

await step("a normal letter keeps its plain text and its link address", async () => {
  const message = await read({ raw: multipart("rita@example.test", plainPart(LETTER), LETTER_HTML) });
  assert.equal(message.text, LETTER);
  return message.text;
});

await step("a short note with the same HTML text keeps its plain text", async () => {
  const note = "Thanks, see you at 3.";
  const message = await read({ raw: multipart("rita@example.test", plainPart(note), `<div>${note}</div>`) });
  assert.equal(message.text, note);
  return message.text;
});

await step("an HTML-only mail still gives the text of the HTML", async () => {
  const raw = [
    "From: Sender <shop@example.test>",
    `To: ${OWNER.address}`,
    "Subject: Order",
    "MIME-Version: 1.0",
    "Content-Type: text/html; charset=UTF-8",
    "",
    "<p>Your order <b>1234</b> has shipped.</p>",
    "",
  ].join("\r\n");
  const message = await read({ raw });
  assert.equal(message.text, "Your order 1234 has shipped.");
  return message.text;
});

await step("mail that the mailbox sent keeps its plain text", async () => {
  const message = await read({
    raw: multipart(OWNER.address, plainPart("See below."), DIGEST_HTML),
    from: OWNER.address,
  });
  assert.equal(message.outgoing, true);
  assert.equal(message.text, "See below.");
  return message.text;
});

await step("a large message that is read part by part also gives the HTML text", async () => {
  const message = await read({
    size: LARGE_MESSAGE_BYTES,
    structure: {
      type: "multipart/alternative",
      childNodes: [
        { part: "1", type: "text/plain", encoding: "7bit", parameters: { charset: "utf-8" }, size: STUB.length },
        { part: "2", type: "text/html", encoding: "7bit", parameters: { charset: "utf-8" }, size: DIGEST_HTML.length },
      ],
    },
    parts: { "1": STUB, "2": DIGEST_HTML },
  });
  assertDigest(message.text);
  return message.text;
});

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ ranAt: new Date().toISOString(), steps }, null, 2)}\n`);
for (const item of steps)
  process.stdout.write(`${item.passed ? "PASS" : "FAIL"} ${item.name}${item.error ? `: ${item.error}` : ""}\n`);
process.stdout.write(`report: ${join(OUT, "report.json")}\n`);
process.exit(steps.every((item) => item.passed) ? 0 : 1);
