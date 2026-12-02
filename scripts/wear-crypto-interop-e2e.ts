import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { createHostGrantKeyPair } from "@openbot/contracts/host-grant";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import {
  openWatchRequest,
  sealWatchReply,
  verifyWatchProof,
  watchProofMessage,
  watchSealedDigest,
  watchTicketProofMessage,
} from "@openbot/contracts/signal-protocol/watch-relay";
import type { WatchCommand } from "@openbot/contracts/watch-protocol";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "wear-crypto-interop-e2e");
const CLASSES = join(OUT, "classes");
const SOURCES = [
  join(ROOT, "apps/mobile/wear/src/main/java/run/openbot/mobile/wear/core/WatchCrypto.kt"),
  join(ROOT, "scripts/wear-crypto-interop/Main.kt"),
];
const KOTLIN_VERSION = process.env.OPENBOT_WEAR_KOTLIN_VERSION ?? "2.2.10";
const GRADLE_CACHE = join(homedir(), ".gradle", "caches", "modules-2", "files-2.1");
const COMPILER_ARTIFACTS = [
  ["org.jetbrains.kotlin", "kotlin-compiler-embeddable", KOTLIN_VERSION],
  ["org.jetbrains.kotlin", "kotlin-stdlib", KOTLIN_VERSION],
  ["org.jetbrains.kotlin", "kotlin-script-runtime", KOTLIN_VERSION],
  ["org.jetbrains.kotlin", "kotlin-reflect", null],
  ["org.jetbrains.kotlin", "kotlin-daemon-embeddable", KOTLIN_VERSION],
  ["org.jetbrains.intellij.deps", "trove4j", null],
  ["org.jetbrains.kotlinx", "kotlinx-coroutines-core-jvm", null],
  ["org.jetbrains", "annotations", null],
] as const;

interface Check {
  name: string;
  ok: boolean;
  detail?: string;
}

interface KotlinSealed {
  publicKey: string;
  restoredPublicKey: string;
  id: string;
  responseKey: string;
  sealed: string;
  digest: string;
  proofMessage: string;
  proofs: string[];
  ticketProofMessage: string;
  ticketProof: string;
}

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

function encodeArgument(value: string): string {
  return toBase64Url(new TextEncoder().encode(value));
}

function newestVersion(versions: string[]): string | undefined {
  return versions.sort((left, right) => left.localeCompare(right, undefined, { numeric: true })).at(-1);
}

function findJar(group: string, artifact: string, version: string | null): string {
  const base = join(GRADLE_CACHE, group, artifact);
  if (!existsSync(base))
    throw new Error(`Missing ${group}:${artifact} in the Gradle cache. Build the wear module once.`);
  const chosen = version ?? newestVersion(readdirSync(base).filter((name) => !name.includes("-")));
  if (!chosen || !existsSync(join(base, chosen))) throw new Error(`Missing ${group}:${artifact}:${version ?? "any"}.`);
  const name = `${artifact}-${chosen}.jar`;
  for (const hash of readdirSync(join(base, chosen))) {
    const path = join(base, chosen, hash, name);
    if (existsSync(path)) return path;
  }
  throw new Error(`Missing ${name} in the Gradle cache.`);
}

function compile(): string {
  const compilerPath = COMPILER_ARTIFACTS.map(([group, artifact, version]) => findJar(group, artifact, version)).join(
    ":",
  );
  const stdlib = findJar("org.jetbrains.kotlin", "kotlin-stdlib", KOTLIN_VERSION);
  mkdirSync(CLASSES, { recursive: true });
  const result = spawnSync(
    "java",
    [
      "-cp",
      compilerPath,
      "org.jetbrains.kotlin.cli.jvm.K2JVMCompiler",
      "-no-stdlib",
      "-no-reflect",
      "-classpath",
      stdlib,
      "-jvm-target",
      "17",
      "-d",
      CLASSES,
      ...SOURCES,
    ],
    { encoding: "utf8" },
  );
  if (result.status !== 0) throw new Error(`kotlinc failed:\n${result.stderr}`);
  return `${CLASSES}:${stdlib}`;
}

function kotlin<T>(classpath: string, mode: string, values: string[], decode: (value: unknown) => T): T {
  const result = spawnSync("java", ["-cp", classpath, "run.openbot.mobile.wear.interop.MainKt", mode, ...values], {
    encoding: "utf8",
  });
  if (result.status !== 0) throw new Error(`Kotlin ${mode} failed: ${result.stderr}`);
  return decode(JSON.parse(result.stdout));
}

function text(value: unknown): string {
  if (typeof value !== "string") throw new Error("Expected a string from Kotlin.");
  return value;
}

function texts(value: unknown): string[] {
  if (!Array.isArray(value)) throw new Error("Expected an array from Kotlin.");
  return value.map(text);
}

function decodeSealed(value: unknown): KotlinSealed {
  if (!isDynamicRecord(value)) throw new Error("Kotlin seal output is invalid.");
  return {
    publicKey: text(value.publicKey),
    restoredPublicKey: text(value.restoredPublicKey),
    id: text(value.id),
    responseKey: text(value.responseKey),
    sealed: text(value.sealed),
    digest: text(value.digest),
    proofMessage: text(value.proofMessage),
    proofs: texts(value.proofs),
    ticketProofMessage: text(value.ticketProofMessage),
    ticketProof: text(value.ticketProof),
  };
}

function decodeOpened(value: unknown): { plaintext: string; openedWithWrongId: boolean; openedTampered: boolean } {
  if (
    !isDynamicRecord(value) ||
    typeof value.openedWithWrongId !== "boolean" ||
    typeof value.openedTampered !== "boolean"
  ) {
    throw new Error("Kotlin open output is invalid.");
  }
  return {
    plaintext: text(value.plaintext),
    openedWithWrongId: value.openedWithWrongId,
    openedTampered: value.openedTampered,
  };
}

function decodeStrings(value: unknown): string[] {
  if (!isDynamicRecord(value)) throw new Error("Kotlin stringify output is invalid.");
  return texts(value.strings);
}

function decodeOkm(value: unknown): string {
  if (!isDynamicRecord(value)) throw new Error("Kotlin hkdf output is invalid.");
  return text(value.okm);
}

async function webHkdf(
  secret: Uint8Array<ArrayBuffer>,
  salt: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  length: number,
): Promise<string> {
  const key = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8);
  return toBase64Url(new Uint8Array(bits));
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const classpath = compile();

  const checks: Check[] = [];
  const check = (name: string, ok: boolean, detail?: string) =>
    checks.push({ name, ok, ...(detail ? { detail } : {}) });

  const host = await createHostGrantKeyPair();
  const hostId = "host:Ab_9-é/x";
  const ticketId = "jti-0123456789abcdef";
  const watchSessionId = 'ws_/"quoted"\\ü';
  const ts = Date.now();
  const command: WatchCommand = {
    type: "send",
    serverId: "server-1",
    agentId: "agent/1",
    text: 'Hello "watch" / ü 😀 \n\t\u0001  ',
    messageId: "0b9f4c2e-1d3a-4c5b-8e7f-a1b2c3d4e5f6",
  };

  const sealedOut = kotlin(
    classpath,
    "seal",
    [host.publicKey, hostId, ticketId, watchSessionId, JSON.stringify(command), String(ts)].map(encodeArgument),
    decodeSealed,
  );
  const { sealed, publicKey } = sealedOut;
  check("public key is 65-byte raw P-256 base64url", /^B[A-Za-z0-9_-]{86}$/u.test(publicKey));
  check("raw public key restores to the same public key", sealedOut.restoredPublicKey === publicKey);

  const opened = await openWatchRequest(host.privateKey, hostId, ticketId, sealed);
  check("TS opens a Kotlin-sealed request", true);
  check("request id matches", opened.id === sealedOut.id);
  check("request ts matches", opened.ts === ts);
  check("response key matches", opened.responseKey === sealedOut.responseKey);
  check("command matches", JSON.stringify(opened.command) === JSON.stringify(command));

  const wrongNonce = await openWatchRequest(host.privateKey, hostId, "other-jti", sealed).then(
    () => true,
    () => false,
  );
  check("wrong jti does not open the request", !wrongNonce);

  const digest = await watchSealedDigest(sealed);
  check("sealed digest matches", digest === sealedOut.digest);
  const proofMessage = watchProofMessage(hostId, ticketId, digest, ts);
  check("proof message bytes match JSON.stringify", proofMessage === sealedOut.proofMessage, proofMessage);
  const verified = await Promise.all(sealedOut.proofs.map((proof) => verifyWatchProof(publicKey, proofMessage, proof)));
  check(
    `TS verifies ${sealedOut.proofs.length} Kotlin request proofs (DER to P1363)`,
    verified.every(Boolean),
    `${verified.filter(Boolean).length}/${verified.length}`,
  );
  const ticketProofMessage = watchTicketProofMessage(watchSessionId, hostId, ts);
  check(
    "ticket proof message bytes match JSON.stringify",
    ticketProofMessage === sealedOut.ticketProofMessage,
    ticketProofMessage,
  );
  check(
    "TS verifies the Kotlin ticket proof",
    await verifyWatchProof(publicKey, ticketProofMessage, sealedOut.ticketProof),
  );
  check(
    "TS refuses the proof for another message",
    !(await verifyWatchProof(publicKey, `${proofMessage} `, sealedOut.proofs[0] ?? "")),
  );

  const reply = JSON.stringify({ ok: true, snapshot: '{"state":"ready","text":"ü 😀 / \\"x\\""}' });
  const sealedReply = await sealWatchReply(opened.responseKey, opened.id, reply);
  const openedOut = kotlin(
    classpath,
    "open",
    [opened.responseKey, opened.id, sealedReply].map(encodeArgument),
    decodeOpened,
  );
  check("Kotlin opens a TS-sealed reply", openedOut.plaintext === reply);
  check("Kotlin refuses the reply for another request id", openedOut.openedWithWrongId === false);
  check("Kotlin refuses a changed reply", openedOut.openedTampered === false);

  const samples = ["plain", "a/b", 'q"uote', "back\\slash", "\u0000\u0001\u001f\u007f", "\b\f\n\r\t", "ü 😀    ", "  "];
  const strings = kotlin(classpath, "stringify", samples.map(encodeArgument), decodeStrings);
  check(
    "Kotlin JSON strings equal JSON.stringify",
    samples.every((sample, index) => strings[index] === JSON.stringify(sample)),
  );

  const secret = crypto.getRandomValues(new Uint8Array(32));
  const salt = crypto.getRandomValues(new Uint8Array(65));
  const info = new TextEncoder().encode("openbot-watch-request-v1");
  const okm = kotlin(
    classpath,
    "hkdf",
    [toBase64Url(secret), toBase64Url(salt), toBase64Url(info), encodeArgument("80")],
    decodeOkm,
  );
  check("Kotlin HKDF-SHA256 equals WebCrypto HKDF", okm === (await webHkdf(secret, salt, info, 80)));

  const passed = checks.every((item) => item.ok);
  const report = { generatedAt: new Date().toISOString(), kotlin: KOTLIN_VERSION, passed, checks };
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  for (const item of checks) process.stdout.write(`${item.ok ? "PASS" : "FAIL"} ${item.name}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
  if (!passed) process.exit(1);
}

await main();
