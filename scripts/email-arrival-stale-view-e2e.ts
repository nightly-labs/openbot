import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createServer, type Server, type TLSSocket } from "node:tls";
import { Effect } from "effect";
import type { StoredEmailAccount } from "../src/main/email/email-account-store";
import { ImapPool, type MailAccess } from "../src/main/email/email-imap";
import { readArrivalMessage, readOneMessage } from "../src/main/email/email-read";
import { EmailThrottle } from "../src/main/email/email-throttle";
import { type EmailArrival, EmailWatcher } from "../src/main/email/email-watcher";

const OUT = resolve(import.meta.dirname, "../.openbot-build/email-arrival-stale-view-e2e");
const ADDRESS = "support@northwind.test";
const WAIT_MS = 30_000;

interface StoredMessage {
  uid: number;
  raw: string;
  subject: string;
  messageId: string;
  date: Date;
}

interface Session {
  socket: TLSSocket;
  known: number;
  selected: boolean;
  idleTag: string | null;
}

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

function selfSignedCertificate(directory: string): { key: Buffer; cert: Buffer } {
  const keyPath = join(directory, "key.pem");
  const certPath = join(directory, "cert.pem");
  execFileSync(
    "openssl",
    ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", keyPath, "-out", certPath, "-days", "1"].concat([
      "-subj",
      "/CN=127.0.0.1",
    ]),
    { stdio: "ignore" },
  );
  return { key: readFileSync(keyPath), cert: readFileSync(certPath) };
}

const quoted = (value: string) => `"${value.replace(/["\\]/g, "\\$&")}"`;
const literal = (value: string) => `{${Buffer.byteLength(value)}}\r\n${value}`;

class StaleViewMailbox {
  readonly messages: StoredMessage[] = [];
  readonly sessions = new Set<Session>();
  readonly commands: string[] = [];
  #nextUid = 1;

  deliver(subject: string): StoredMessage {
    const uid = this.#nextUid++;
    const messageId = `<arrival-${uid}@fieldnotes.test>`;
    const date = new Date();
    const raw = [
      "From: Jonas Weber <jonas@fieldnotes.test>",
      `To: ${ADDRESS}`,
      `Subject: ${subject}`,
      `Message-ID: ${messageId}`,
      `Date: ${date.toUTCString()}`,
      "Content-Type: text/plain; charset=utf-8",
      "",
      `Hello, this is ${subject}.`,
      "",
    ].join("\r\n");
    const message = { uid, raw, subject, messageId, date };
    this.messages.push(message);
    for (const session of this.sessions) if (session.idleTag) this.#announce(session);
    return message;
  }

  #announce(session: Session): void {
    if (!session.selected || session.known === this.messages.length) return;
    session.known = this.messages.length;
    session.socket.write(`* ${session.known} EXISTS\r\n`);
  }

  #visible(session: Session): StoredMessage[] {
    return this.messages.slice(0, session.known);
  }

  #fetchItems(message: StoredMessage, items: string): string {
    const parts: string[] = [`UID ${message.uid}`];
    const upper = items.toUpperCase();
    const body = message.raw.slice(message.raw.indexOf("\r\n\r\n") + 4);
    if (upper.includes("FLAGS")) parts.push("FLAGS ()");
    if (upper.includes("INTERNALDATE")) parts.push(`INTERNALDATE ${quoted(message.date.toUTCString())}`);
    if (upper.includes("RFC822.SIZE")) parts.push(`RFC822.SIZE ${Buffer.byteLength(message.raw)}`);
    if (upper.includes("ENVELOPE")) {
      const from = `((${quoted("Jonas Weber")} NIL "jonas" "fieldnotes.test"))`;
      const to = `((NIL NIL "support" "northwind.test"))`;
      parts.push(
        `ENVELOPE (${quoted(message.date.toUTCString())} ${quoted(message.subject)} ${from} ${from} ${from} ${to} NIL NIL NIL ${quoted(message.messageId)})`,
      );
    }
    if (upper.includes("BODYSTRUCTURE")) {
      const lines = body.split("\r\n").length;
      parts.push(
        `BODYSTRUCTURE ("TEXT" "PLAIN" ("CHARSET" "utf-8") NIL NIL "7BIT" ${Buffer.byteLength(body)} ${lines})`,
      );
    }
    const headerFields = /BODY\.PEEK\[HEADER\.FIELDS \(([^)]*)\)\]/i.exec(items);
    if (headerFields) parts.push(`BODY[HEADER.FIELDS (${headerFields[1]})] ${literal("\r\n")}`);
    const partial = /BODY\.PEEK\[\]<(\d+)\.(\d+)>/i.exec(items);
    if (partial) {
      const start = Number(partial[1]);
      parts.push(`BODY[]<${start}> ${literal(message.raw.slice(start, start + Number(partial[2])))}`);
    } else if (/BODY\.PEEK\[\](?!<)/i.test(items)) parts.push(`BODY[] ${literal(message.raw)}`);
    return parts.join(" ");
  }

  #uidSet(set: string, session: Session): StoredMessage[] {
    const visible = this.#visible(session);
    const highest = visible.at(-1)?.uid ?? 0;
    const wanted = (uid: number) =>
      set.split(",").some((range) => {
        const [first = "", last = first] = range.split(":");
        const low = first === "*" ? highest : Number(first);
        const high = last === "*" ? highest : Number(last);
        return uid >= Math.min(low, high) && uid <= Math.max(low, high);
      });
    return visible.filter((message) => wanted(message.uid));
  }

  #command(session: Session, line: string): void {
    const reply = (text: string) => session.socket.write(`${text}\r\n`);
    if (session.idleTag) {
      if (line.trim().toUpperCase() === "DONE") {
        reply(`${session.idleTag} OK IDLE terminated`);
        session.idleTag = null;
      }
      return;
    }
    const [tag = "*", verb = "", ...rest] = line.split(" ");
    const command = verb.toUpperCase() === "UID" ? `UID ${(rest[0] ?? "").toUpperCase()}` : verb.toUpperCase();
    this.commands.push(command);
    const syncAfter = () => this.#announce(session);
    switch (command) {
      case "CAPABILITY":
        reply("* CAPABILITY IMAP4rev1 IDLE UIDPLUS");
        reply(`${tag} OK done`);
        return;
      case "LOGIN":
        reply(`${tag} OK [CAPABILITY IMAP4rev1 IDLE UIDPLUS] logged in`);
        return;
      case "SELECT":
      case "EXAMINE":
        session.selected = true;
        session.known = this.messages.length;
        reply("* FLAGS (\\Answered \\Flagged \\Deleted \\Seen \\Draft)");
        reply(`* ${session.known} EXISTS`);
        reply("* OK [UIDVALIDITY 7] UIDs valid");
        reply(`* OK [UIDNEXT ${this.#nextUid}] next`);
        reply(`${tag} OK [READ-WRITE] selected`);
        return;
      case "NOOP":
        syncAfter();
        reply(`${tag} OK done`);
        return;
      case "IDLE":
        session.idleTag = tag;
        reply("+ idling");
        syncAfter();
        return;
      case "UID SEARCH": {
        const criteria = rest.slice(1).join(" ");
        const range = /UID (\S+)/i.exec(criteria)?.[1];
        const messageId = /HEADER MESSAGE-ID "?([^"\s]+)"?/i.exec(criteria)?.[1];
        const found = range
          ? this.#uidSet(range, session)
          : this.#visible(session).filter((message) => !messageId || message.messageId === messageId);
        reply(`* SEARCH${found.map((message) => ` ${message.uid}`).join("")}`);
        syncAfter();
        reply(`${tag} OK done`);
        return;
      }
      case "UID FETCH": {
        const set = rest[1] ?? "";
        const items = rest.slice(2).join(" ");
        for (const message of this.#uidSet(set, session))
          reply(`* ${this.messages.indexOf(message) + 1} FETCH (${this.#fetchItems(message, items)})`);
        syncAfter();
        reply(`${tag} OK done`);
        return;
      }
      case "LIST":
        reply('* LIST (\\HasNoChildren) "/" "INBOX"');
        reply(`${tag} OK done`);
        return;
      case "LOGOUT":
        reply("* BYE bye");
        reply(`${tag} OK done`);
        session.socket.end();
        return;
      default:
        reply(`${tag} OK done`);
    }
  }

  start(credentials: { key: Buffer; cert: Buffer }): Promise<Server> {
    const server = createServer(credentials, (socket: TLSSocket) => {
      const session: Session = { socket, known: 0, selected: false, idleTag: null };
      this.sessions.add(session);
      let buffer = "";
      socket.write("* OK [CAPABILITY IMAP4rev1 IDLE UIDPLUS] fake stale-view server ready\r\n");
      socket.on("data", (chunk) => {
        buffer += chunk.toString("utf8");
        for (let end = buffer.indexOf("\r\n"); end >= 0; end = buffer.indexOf("\r\n")) {
          const line = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          this.#command(session, line);
        }
      });
      socket.on("close", () => this.sessions.delete(session));
      socket.on("error", () => undefined);
    });
    return new Promise((ready) => server.listen(0, "127.0.0.1", () => ready(server)));
  }
}

function account(port: number): StoredEmailAccount {
  const server = { host: "127.0.0.1", port, security: "tls" as const };
  return {
    id: "arrival-stale-view-e2e",
    address: ADDRESS,
    name: "Northwind Support",
    hue: 210,
    username: ADDRESS,
    imap: server,
    smtp: server,
    providerId: null,
    savesSent: false,
    aliases: [],
    aliasesFound: true,
    catchAll: false,
  };
}

const steps: Step[] = [];
async function step(name: string, run: () => Promise<unknown>): Promise<void> {
  try {
    const detail = await run();
    steps.push({ name, passed: true, ...(detail === undefined ? {} : { detail }) });
  } catch (error) {
    steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
  }
}

function waitFor<T>(read: () => T | undefined, label: string): Promise<T> {
  return new Promise((done, fail) => {
    const deadline = Date.now() + WAIT_MS;
    const check = () => {
      const value = read();
      if (value !== undefined) return done(value);
      if (Date.now() > deadline) return fail(new Error(`Timed out waiting for ${label}`));
      setTimeout(check, 50);
    };
    check();
  });
}

mkdirSync(OUT, { recursive: true });
const directory = await mkdtemp(join(tmpdir(), "openbot-arrival-stale-view-"));
const mailbox = new StaleViewMailbox();
const server = await mailbox.start(selfSignedCertificate(directory));
const address = server.address();
assert.ok(address !== null && typeof address === "object");
const port = address.port;
const access: MailAccess = { account: account(port), password: "fake-password" };
const owner = { address: ADDRESS, aliases: [], catchAll: false };
const throttle = new EmailThrottle();
const pool = new ImapPool(throttle);
const arrivals: EmailArrival[] = [];
const reads = new Map<string, string | null>();
let watcherReady = false;
const watcher = new EmailWatcher({
  rules: () => [],
  domainRules: () => [],
  onMail: () => {},
  wantsArrivals: () => true,
  onArrived: (found) => {
    for (const arrival of found) {
      arrivals.push(arrival);
      Effect.runPromise(pool.use(access, (session) => readArrivalMessage(session, arrival, owner))).then(
        (mail) => reads.set(arrival.subject, mail?.text ?? null),
        (error) => reads.set(arrival.subject, `failed: ${String(error)}`),
      );
    }
  },
  onState: (_accountId, error) => {
    if (error === null) watcherReady = true;
  },
  throttle,
});

try {
  mailbox.deliver("an older email");
  await step("the Email page leaves INBOX open on a pooled connection", async () => {
    const exists = await Effect.runPromise(
      pool.use(access, (session) => session.withMailbox("INBOX", (opened) => Effect.succeed(opened.exists))),
    );
    assert.equal(exists, 1);
    return { exists };
  });

  await step("the fake server hides a new UID from a stale session (control)", async () => {
    const hidden = mailbox.deliver("a control email");
    const read = await Effect.runPromise(
      pool.use(access, (session) => readOneMessage(session, { folderPath: "INBOX", uid: hidden.uid }, owner)),
    );
    assert.equal(read, null);
    return { uid: hidden.uid, read };
  });

  await Effect.runPromise(watcher.restart([access]));
  await waitFor(() => (watcherReady ? true : undefined), "the watcher connection");
  await new Promise((done) => setTimeout(done, 500));

  for (const [index, subject] of ["first order question", "second order question"].entries()) {
    await step(`new email ${index + 1} reaches the workflow read on a stale pooled connection`, async () => {
      const delivered = mailbox.deliver(subject);
      const arrival = await waitFor(() => arrivals.find((found) => found.subject === subject), `${subject} arrival`);
      assert.equal(arrival.uid, delivered.uid);
      const text = await waitFor(() => (reads.has(subject) ? reads.get(subject) : undefined), `${subject} read`);
      assert.ok(text?.includes(subject), `the read returned ${JSON.stringify(text)}`);
      return { uid: delivered.uid, text };
    });
  }

  await step("a moved email is found by its Message-ID on a stale pooled connection", async () => {
    const delivered = mailbox.deliver("third order question");
    const mail = await Effect.runPromise(
      pool.use(access, (session) =>
        readArrivalMessage(session, { folderPath: "INBOX", uid: null, messageId: delivered.messageId }, owner),
      ),
    );
    assert.equal(mail?.ref.uid, delivered.uid);
    assert.ok(mail?.text.includes("third order question"));
    return { uid: mail?.ref.uid };
  });
} finally {
  await Effect.runPromise(watcher.stop());
  await Effect.runPromise(pool.closeAll());
  server.close();
  await rm(directory, { recursive: true, force: true });
}

const passed = steps.length > 0 && steps.every((entry) => entry.passed);
const report = { passed, steps, imapCommands: [...new Set(mailbox.commands)].sort() };
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!passed) process.exit(1);
