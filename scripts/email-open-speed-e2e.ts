import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { EmailThreadSummary } from "@openbot/contracts/ipc";
import { redactText, registerSecretValue } from "@openbot/logging";
import { Effect } from "effect";
import { ImapFlow } from "imapflow";
import type { EmailService } from "../src/main/email/email-operations";
import { createEmailService } from "../src/main/email/email-service";
import type { SecretStorageCipher } from "../src/main/secret-storage-cipher";

const OUT = resolve(import.meta.dirname, "../.openbot-build/email-open-speed");
const OPEN_COUNT = Number(process.env.EMAIL_SPEED_THREADS ?? 10);
const SKIPPED_THREADS = Number(process.env.EMAIL_SPEED_SKIP ?? 20);
const IMAP_QUIET_MS = 3_000;
const SYNC_WAIT_MS = 120_000;
const SYNC_QUIET_MS = 5_000;
const READ_ONLY_COMMANDS = new Set([
  "CAPABILITY",
  "LOGIN",
  "AUTHENTICATE",
  "ID",
  "ENABLE",
  "NAMESPACE",
  "LIST",
  "LSUB",
  "XLIST",
  "STATUS",
  "SELECT",
  "EXAMINE",
  "FETCH",
  "UID FETCH",
  "SEARCH",
  "UID SEARCH",
  "NOOP",
  "IDLE",
  "DONE",
  "LOGOUT",
  "COMPRESS",
  "STARTTLS",
  "CLOSE",
  "UNSELECT",
  "GETQUOTAROOT",
  "GETQUOTA",
  "ESEARCH",
]);

interface ImapCall {
  command: string;
  peek: boolean;
  ms: number;
}

const calls: ImapCall[] = [];
const refused: string[] = [];

const originalExec = Object.getOwnPropertyDescriptor(ImapFlow.prototype, "exec")?.value;
if (typeof originalExec !== "function") throw new Error("imapflow has no exec method");

interface ImapAttribute {
  type: string;
  value?: unknown;
}

interface ImapExecOptions {
  comment?: string;
}

function countedExec(this: ImapFlow, command: string, attributes?: ImapAttribute[], options?: ImapExecOptions) {
  const name = command.toUpperCase();
  const text = JSON.stringify(attributes ?? null);
  const peek = !/"BODY\[|"RFC822"/i.test(text) || /BODY\.PEEK/i.test(text);
  if (!READ_ONLY_COMMANDS.has(name)) {
    refused.push(name);
    return Promise.reject(new Error(`speed test refused a write command: ${name}`));
  }
  const call: ImapCall = { command: name, peek, ms: 0 };
  calls.push(call);
  const started = performance.now();
  const result: Promise<unknown> = originalExec.call(this, command, attributes, options);
  return result.finally(() => {
    call.ms = Math.round(performance.now() - started);
  });
}

Object.defineProperty(ImapFlow.prototype, "exec", { value: countedExec, configurable: true, writable: true });

const cipher: SecretStorageCipher = {
  canPersist: () => true,
  encrypt: (value) => Buffer.from(value, "utf8").reverse(),
  decrypt: (value) => Buffer.from(value).reverse().toString("utf8"),
};

interface OpenSample {
  index: number;
  ms: number;
  commands: Record<string, number>;
  times: string[];
  messages: number;
  digest: string;
}

interface Phase {
  name: string;
  samples: OpenSample[];
  totalMs: number;
  medianMs: number;
  maxMs: number;
  commandTotal: number;
  commands: Record<string, number>;
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set.`);
  return value;
}

function countCommands(list: readonly ImapCall[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const call of list) counts[call.command] = (counts[call.command] ?? 0) + 1;
  return counts;
}

function commandTimes(list: readonly ImapCall[]): string[] {
  return list.map((call) => `${call.command} ${call.ms}`);
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted.length === 0 ? 0 : (sorted[Math.floor(sorted.length / 2)] ?? 0);
}

let lastSyncAt = 0;

async function waitForSync(): Promise<boolean> {
  const deadline = Date.now() + SYNC_WAIT_MS;
  while (Date.now() < deadline) {
    if (lastSyncAt > 0 && Date.now() - lastSyncAt > SYNC_QUIET_MS) return true;
    await new Promise((resolveWait) => setTimeout(resolveWait, 250));
  }
  return false;
}

async function waitForQuietImap(): Promise<boolean> {
  const deadline = Date.now() + SYNC_WAIT_MS;
  let seen = calls.length;
  let since = Date.now();
  while (Date.now() < deadline) {
    if (calls.length !== seen) {
      seen = calls.length;
      since = Date.now();
    } else if (Date.now() - since > IMAP_QUIET_MS) return true;
    await new Promise((resolveWait) => setTimeout(resolveWait, 250));
  }
  return false;
}

function makeService(directory: string): EmailService {
  return createEmailService({
    directory,
    cipher,
    onChanged: () => {},
    onTemplatesChanged: () => {},
    onSyncChanged: () => {
      lastSyncAt = Date.now();
    },
    generateText: () => Effect.succeed(""),
    drafts: { read: () => Effect.succeed(null), discard: () => Effect.void },
  });
}

async function openAll(
  name: string,
  service: EmailService,
  accountId: string,
  threads: readonly EmailThreadSummary[],
): Promise<Phase> {
  const samples: OpenSample[] = [];
  const phaseStart = calls.length;
  for (const [index, thread] of threads.entries()) {
    const before = calls.length;
    const started = performance.now();
    const result = await Effect.runPromise(service.thread({ accountId, refs: thread.refs, drafts: true }));
    const ms = Math.round(performance.now() - started);
    samples.push({
      index,
      ms,
      commands: countCommands(calls.slice(before)),
      times: commandTimes(calls.slice(before)),
      messages: result.messages.length,
      digest: createHash("sha256").update(JSON.stringify(result.messages)).digest("hex").slice(0, 16),
    });
  }
  const times = samples.map((sample) => sample.ms);
  const phaseCalls = calls.slice(phaseStart);
  return {
    name,
    samples,
    totalMs: times.reduce((sum, ms) => sum + ms, 0),
    medianMs: median(times),
    maxMs: Math.max(0, ...times),
    commandTotal: phaseCalls.length,
    commands: countCommands(phaseCalls),
  };
}

async function signIn(service: EmailService, address: string, password: string): Promise<string> {
  await Effect.runPromise(service.setSettings({ enabled: true }));
  const detected = await Effect.runPromise(service.detect({ address }));
  if (!detected.imap || !detected.smtp) throw new Error("the mail servers were not detected");
  const result = await Effect.runPromise(
    service.addAccount({
      address,
      name: "Speed test",
      username: process.env.EMAIL_SMOKE_USERNAME || address,
      password,
      imap: detected.imap,
      smtp: detected.smtp,
    }),
  );
  if (!result.ok) throw new Error(`add failed: ${result.error}`);
  return result.account.id;
}

async function inboxThreads(service: EmailService, accountId: string): Promise<EmailThreadSummary[]> {
  const overview = await Effect.runPromise(service.overview());
  const inbox = overview.folders.find((folder) => folder.accountId === accountId && folder.role === "inbox");
  const page = await Effect.runPromise(service.list({ accountId, folderPath: inbox?.path ?? "INBOX" }));
  return page.threads.slice(SKIPPED_THREADS, SKIPPED_THREADS + OPEN_COUNT);
}

async function threadFileSaved(directory: string): Promise<boolean> {
  const files = await readdir(directory).catch((): string[] => []);
  return files.includes("email-threads.bin");
}

function sameContent(left: Phase | undefined, right: Phase | undefined): boolean {
  if (!left || !right) return false;
  const digests = new Set(left.samples.map((sample) => sample.digest));
  return right.samples.every((sample) => digests.has(sample.digest));
}

async function main(): Promise<void> {
  const address = required("EMAIL_SMOKE_ADDRESS");
  const password = required("EMAIL_SMOKE_PASSWORD");
  registerSecretValue(password, { allowShort: true });
  registerSecretValue(address, { allowShort: true });
  const directory = await mkdtemp(join(tmpdir(), "openbot-email-speed-"));
  const phases: Phase[] = [];
  let error: string | null = null;
  let threadCount = 0;
  const synced: boolean[] = [];
  let threadsSaved = false;
  try {
    const first = makeService(directory);
    first.start();
    const accountId = await signIn(first, address, password);
    synced.push(await waitForSync());
    const threads = await inboxThreads(first, accountId);
    threadCount = threads.length;
    synced.push(await waitForQuietImap());
    phases.push(await openAll("cold", first, accountId, threads));
    phases.push(await openAll("warm", first, accountId, threads));
    await first.dispose();
    threadsSaved = await threadFileSaved(directory);
    const second = makeService(directory);
    second.start();
    synced.push(await waitForSync());
    const again = await inboxThreads(second, accountId);
    synced.push(await waitForQuietImap());
    const byKey = new Map(again.map((thread) => [thread.id, thread]));
    const same = threads.flatMap((thread) => {
      const found = byKey.get(thread.id);
      return found ? [found] : [];
    });
    phases.push(await openAll("after-restart", second, accountId, same));
    await second.dispose();
  } catch (cause) {
    error = redactText(cause instanceof Error ? cause.message : String(cause));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
  const unpeeked = calls.filter((call) => !call.peek).length;
  const report = {
    at: new Date().toISOString(),
    threads: threadCount,
    synced,
    readOnly: refused.length === 0 && unpeeked === 0,
    refused,
    unpeeked,
    threadsSaved,
    sameAfterRestart: sameContent(phases[0], phases[2]),
    error,
    phases: phases.map(({ samples, ...summary }) => ({ ...summary, samples })),
  };
  await mkdir(OUT, { recursive: true });
  const reportPath = join(OUT, `report-${Date.now()}.json`);
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  for (const phase of phases)
    process.stdout.write(
      `${phase.name.padEnd(14)} total ${phase.totalMs} ms, median ${phase.medianMs} ms, max ${phase.maxMs} ms, IMAP commands ${phase.commandTotal} ${JSON.stringify(phase.commands)}\n`,
    );
  process.stdout.write(
    `read only: ${report.readOnly}, thread file saved: ${threadsSaved}, same after restart: ${report.sameAfterRestart}${error ? `, error: ${error}` : ""}\n`,
  );
  process.stdout.write(`${reportPath}\n`);
  if (error || !report.readOnly) process.exitCode = 1;
}

await main();
