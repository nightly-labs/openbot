import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { teeLogLines } from "@openbot/logging";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { CentralAuthManager } from "../src/main/central-auth-manager";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "central-auth-session-file-e2e");
const SESSION_TOKEN = "s".repeat(48);
const NEW_SESSION_TOKEN = "n".repeat(48);
const HOST_ID = "00000000-0000-4000-8000-000000000001";

let meHold: { seen: () => void; release: Promise<void> } | null = null;
let meRevoked = false;

function holdMe() {
  let seen = () => {};
  let open = () => {};
  const asked = new Promise<void>((done) => {
    seen = done;
  });
  const release = new Promise<void>((done) => {
    open = done;
  });
  meHold = { seen, release };
  return {
    asked,
    open: () => {
      meHold = null;
      open();
    },
  };
}

const server = createServer((request, response) => {
  const answer = (status: number, body: unknown) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(body));
  };
  if (request.url === "/health/live") return answer(200, { status: "ok" });
  if (request.url === "/v1/auth/email/verify") {
    return answer(200, {
      sessionToken: NEW_SESSION_TOKEN,
      user: { id: "user-2", email: "b@example.com", name: null, avatarUrl: null },
    });
  }
  if (request.headers.authorization !== `Bearer ${SESSION_TOKEN}`) return answer(401, { error: "unauthorized" });
  if (request.url === "/v1/me") {
    const me = () =>
      meRevoked
        ? answer(401, { error: "unauthorized" })
        : answer(200, { id: "user-1", email: "a@example.com", name: null, avatarUrl: null });
    if (!meHold) return me();
    meHold.seen();
    void meHold.release.then(me);
    return;
  }
  if (request.url === "/v2/remote/hosts/register") {
    return answer(200, {
      hostId: HOST_ID,
      name: "Host",
      membershipId: "m-1",
      authEpoch: 2,
      machineToken: "m".repeat(40),
    });
  }
  answer(404, { error: "not_found" });
});
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
const address = server.address();
assert.ok(address && typeof address === "object");
const root = await mkdtemp(join(tmpdir(), "openbot-central-auth-file-"));
const storagePath = join(root, "session.bin");
const stored = Buffer.from(JSON.stringify({ version: 2, sessionToken: SESSION_TOKEN })).toString("base64");
const logLines: string[] = [];
const stopLog = teeLogLines(["central-auth"], (line) => logLines.push(line));

function manager(
  options: {
    decrypt?: () => string;
    encrypt?: () => Buffer;
    confirmSessionAtStart?: boolean;
    keyringChanged?: (encrypted: Buffer) => boolean;
  } = {},
) {
  return new CentralAuthManager({
    apiUrl: `http://127.0.0.1:${address && typeof address === "object" ? address.port : 0}`,
    storagePath,
    encrypt: options.encrypt ?? ((value) => Buffer.from(value)),
    decrypt: options.decrypt ?? ((value) => value.toString()),
    ...(options.keyringChanged ? { keyringChanged: options.keyringChanged } : {}),
    ...(options.confirmSessionAtStart === undefined ? {} : { confirmSessionAtStart: options.confirmSessionAtStart }),
  });
}

const results: Record<string, string> = {};
let passed = false;
let error: string | undefined;
try {
  await writeFile(storagePath, stored);

  const locked = manager({
    decrypt: () => {
      throw new Error("Error while decrypting the ciphertext provided to safeStorage.decryptString.");
    },
  });
  results.decryptFailure = (await runCauseEffect(locked.initialize())).status;
  await runCauseEffect(locked.dispose());
  assert.equal(results.decryptFailure, "signed_out");
  assert.equal(await readFile(storagePath, "utf8"), stored, "a failed decrypt must keep the session file");

  const unlocked = manager();
  results.nextStart = (await runCauseEffect(unlocked.initialize())).status;
  assert.equal(results.nextStart, "signed_in");
  await runCauseEffect(unlocked.dispose());
  const storedWithProfile = await readFile(storagePath, "utf8");
  const profileFile = JSON.parse(Buffer.from(storedWithProfile, "base64").toString());
  assert.equal(profileFile.sessionToken, SESSION_TOKEN);
  assert.equal(profileFile.user.email, "a@example.com", "the start must store the profile");

  let canRead = false;
  const recovering = manager({
    decrypt: () => {
      if (!canRead) throw new Error("Cannot open the saved session.");
      return Buffer.from(storedWithProfile, "base64").toString();
    },
    keyringChanged: (encrypted) => encrypted.toString("base64") === storedWithProfile,
  });
  assert.deepEqual(await runCauseEffect(recovering.initialize()), { status: "signed_out", reason: "keyring_changed" });
  assert.equal(recovering.hasUnreadableKeyringSession(), true);
  assert.equal(await readFile(storagePath, "utf8"), storedWithProfile);
  canRead = true;
  results.keyringRetry = (await runCauseEffect(recovering.retry())).status;
  assert.equal(results.keyringRetry, "signed_in");
  assert.equal(recovering.hasUnreadableKeyringSession(), false);
  await runCauseEffect(recovering.dispose());

  let failWrites = false;
  const failing = manager({
    encrypt: () => {
      if (failWrites) throw new Error("Error while encrypting the text provided to safeStorage.encryptString.");
      return Buffer.from(JSON.stringify({ version: 2, sessionToken: SESSION_TOKEN }));
    },
  });
  results.beforeWriteFailure = (await runCauseEffect(failing.initialize())).status;
  failWrites = true;
  let credentialChanges = 0;
  failing.on("hostCredentialChanged", () => {
    credentialChanges += 1;
  });
  const registered = await runCauseEffect(
    failing.registerRemoteHost({ hostId: HOST_ID, name: "Host", ownerMembershipId: "m-1" }),
  );
  assert.equal(credentialChanges, 1);
  failing.useHostCredential(HOST_ID, "m".repeat(40));
  assert.equal(credentialChanges, 1);
  failing.useHostCredential(HOST_ID, "r".repeat(40));
  assert.equal(credentialChanges, 2);
  failing.useHostCredential(HOST_ID, null);
  failing.useHostCredential(HOST_ID, null);
  assert.equal(credentialChanges, 3);
  assert.equal(failing.hostSiteCredential(HOST_ID), null);
  results.credentialChanges = String(credentialChanges);
  await runCauseEffect(failing.dispose());
  assert.equal(registered.authEpoch, 2);
  assert.equal(await readFile(storagePath, "utf8"), storedWithProfile, "a failed write must keep the session file");

  const restarted = manager();
  results.afterWriteFailure = (await runCauseEffect(restarted.initialize())).status;
  await runCauseEffect(restarted.dispose());
  assert.equal(results.afterWriteFailure, "signed_in");

  const slowService = holdMe();
  const offline = manager();
  const offlineState = await runCauseEffect(offline.initialize());
  results.startWithoutService = offlineState.status;
  assert.equal(offlineState.status, "signed_in", "the stored profile must sign the start in");
  assert.equal(offlineState.status === "signed_in" ? offlineState.user.email : null, "a@example.com");
  await slowService.asked;
  slowService.open();
  await runCauseEffect(offline.dispose());
  assert.equal(offline.getState().status, "signed_in");

  const hostedService = holdMe();
  const hosted = manager({ confirmSessionAtStart: true });
  const hostedStart = runCauseEffect(hosted.initialize());
  await hostedService.asked;
  results.hostedBeforeAnswer = hosted.getState().status;
  assert.equal(results.hostedBeforeAnswer, "loading");
  hostedService.open();
  results.hostedAfterAnswer = (await hostedStart).status;
  await runCauseEffect(hosted.dispose());
  assert.equal(results.hostedAfterAnswer, "signed_in");

  meRevoked = true;
  const revoked = manager();
  const signedOut = new Promise<void>((done) => {
    revoked.on("changed", (state) => {
      if (state.status === "signed_out") done();
    });
  });
  results.revokedStart = (await runCauseEffect(revoked.initialize())).status;
  assert.equal(results.revokedStart, "signed_in");
  await signedOut;
  await runCauseEffect(revoked.dispose());
  await assert.rejects(readFile(storagePath), { code: "ENOENT" }, "a refused session must not stay on disk");
  meRevoked = false;
  await writeFile(storagePath, storedWithProfile);

  const switching = manager({
    encrypt: () => {
      throw new Error("Error while encrypting the text provided to safeStorage.encryptString.");
    },
  });
  results.beforeSignIn = (await runCauseEffect(switching.initialize())).status;
  results.signIn = (await runCauseEffect(switching.verifyEmailCode("challenge-1", "123456"))).status;
  await runCauseEffect(switching.dispose());
  assert.equal(results.signIn, "signed_in");
  await assert.rejects(readFile(storagePath), { code: "ENOENT" }, "the previous session must not stay on disk");
  const afterSignIn = manager();
  results.afterFailedSignInWrite = (await runCauseEffect(afterSignIn.initialize())).status;
  await runCauseEffect(afterSignIn.dispose());
  assert.equal(results.afterFailedSignInWrite, "signed_out");

  assert.ok(
    logLines.some((line) => line.includes('"decrypt"')),
    "the decrypt failure must be logged",
  );
  assert.ok(
    logLines.some((line) => line.includes('"encrypt"')),
    "the write failure must be logged",
  );
  assert.ok(
    !logLines.some((line) => line.includes(SESSION_TOKEN) || line.includes(NEW_SESSION_TOKEN)),
    "the log must not hold a session token",
  );
  passed = true;
} catch (cause) {
  error = cause instanceof Error ? cause.message : String(cause);
} finally {
  stopLog();
  server.close();
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, results, logLines, error }, null, 2)}\n`);
  process.stdout.write(
    `${passed ? "PASS" : "FAIL"}${error ? `: ${error}` : ""}: report in ${join(OUT, "report.json")}\n`,
  );
  if (!passed) process.exitCode = 1;
}
