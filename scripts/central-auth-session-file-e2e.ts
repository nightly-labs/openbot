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
let meRequests = 0;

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
    meRequests += 1;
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
    /** Modelled as configured from the environment unless a case says otherwise. */
    accountServerConfigured?: boolean;
  } = {},
) {
  return new CentralAuthManager({
    apiUrl: `http://127.0.0.1:${address && typeof address === "object" ? address.port : 0}`,
    storagePath,
    encrypt: options.encrypt ?? ((value) => Buffer.from(value)),
    decrypt: options.decrypt ?? ((value) => value.toString()),
    ...(options.confirmSessionAtStart === undefined ? {} : { confirmSessionAtStart: options.confirmSessionAtStart }),
    accountServerConfigured: options.accountServerConfigured ?? true,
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
  assert.equal(
    profileFile.apiUrl,
    `http://127.0.0.1:${address && typeof address === "object" ? address.port : 0}`,
    "the start must store the account server that issued the session",
  );

  const otherServerFile = Buffer.from(
    JSON.stringify({ version: 2, sessionToken: SESSION_TOKEN, apiUrl: "https://elsewhere.example" }),
  ).toString("base64");
  await writeFile(storagePath, otherServerFile);
  const meRequestsBefore = meRequests;
  const moved = manager();
  results.otherServerStart = (await runCauseEffect(moved.initialize())).status;
  await runCauseEffect(moved.dispose());
  assert.equal(results.otherServerStart, "signed_out", "a session from another account server must not sign in");
  assert.equal(meRequests, meRequestsBefore, "the token must not go to another account server");
  assert.equal(
    await readFile(storagePath, "utf8"),
    otherServerFile,
    "the session file of another account server must stay on disk",
  );
  // A file written before servers were recorded: only an explicitly configured
  // server may take its token, otherwise the file is kept and nothing is sent.
  const legacyFile = Buffer.from(JSON.stringify({ version: 2, sessionToken: SESSION_TOKEN })).toString("base64");
  await writeFile(storagePath, legacyFile);
  const meRequestsBeforeLegacy = meRequests;
  const legacyDefault = manager({ accountServerConfigured: false });
  results.legacyWithoutConfig = (await runCauseEffect(legacyDefault.initialize())).status;
  await runCauseEffect(legacyDefault.dispose());
  assert.equal(
    results.legacyWithoutConfig,
    "signed_out",
    "a file with no recorded server must not sign in against the default server",
  );
  assert.equal(meRequests, meRequestsBeforeLegacy, "the legacy token must not reach the default server");
  assert.equal(await readFile(storagePath, "utf8"), legacyFile, "the legacy session file must be kept");

  const legacyConfigured = manager();
  results.legacyWithConfig = (await runCauseEffect(legacyConfigured.initialize())).status;
  await runCauseEffect(legacyConfigured.dispose());
  assert.equal(results.legacyWithConfig, "signed_in", "an explicitly configured server still accepts its old file");

  // Paths are part of the server identity: the same host on another path is
  // another server, while a trailing slash is not.
  const port = address && typeof address === "object" ? address.port : 0;
  const pathFile = Buffer.from(
    JSON.stringify({ version: 2, sessionToken: SESSION_TOKEN, apiUrl: `http://127.0.0.1:${port}/openbot` }),
  ).toString("base64");
  await writeFile(storagePath, pathFile);
  const meRequestsBeforePath = meRequests;
  const otherPath = manager();
  results.otherPathStart = (await runCauseEffect(otherPath.initialize())).status;
  await runCauseEffect(otherPath.dispose());
  assert.equal(results.otherPathStart, "signed_out", "another path on the same host is another account server");
  assert.equal(meRequests, meRequestsBeforePath, "the token must not go to another path");
  assert.equal(await readFile(storagePath, "utf8"), pathFile, "the other path's session file must be kept");

  const slashFile = Buffer.from(
    JSON.stringify({ version: 2, sessionToken: SESSION_TOKEN, apiUrl: `http://127.0.0.1:${port}/` }),
  ).toString("base64");
  await writeFile(storagePath, slashFile);
  const trailingSlash = manager();
  results.trailingSlashStart = (await runCauseEffect(trailingSlash.initialize())).status;
  await runCauseEffect(trailingSlash.dispose());
  assert.equal(results.trailingSlashStart, "signed_in", "a trailing slash is the same server");

  // After refusing to send another server's token, signing in on THIS server
  // replaces the file — the kept session of the other server does not survive a
  // deliberate sign-in here, which is the documented cost of the migration.
  await writeFile(storagePath, otherServerFile);
  const overwrite = manager();
  results.overwriteStart = (await runCauseEffect(overwrite.initialize())).status;
  results.overwriteSignIn = (await runCauseEffect(overwrite.verifyEmailCode("challenge-1", "123456"))).status;
  await runCauseEffect(overwrite.dispose());
  const overwritten = JSON.parse(Buffer.from(await readFile(storagePath, "utf8"), "base64").toString());
  assert.equal(results.overwriteStart, "signed_out");
  assert.equal(results.overwriteSignIn, "signed_in");
  assert.equal(overwritten.sessionToken, NEW_SESSION_TOKEN, "the new sign-in owns the file");
  assert.equal(
    overwritten.apiUrl,
    `http://127.0.0.1:${port}`,
    "the file now records this server, not the one that was kept",
  );

  // A sign-in that cannot be written must not delete the file kept for the other
  // server: the session was never the owner of that file.
  await writeFile(storagePath, otherServerFile);
  const keptWriteFailure = manager({
    encrypt: () => {
      throw new Error("Error while encrypting the text provided to safeStorage.encryptString.");
    },
  });
  results.keptWriteFailureStart = (await runCauseEffect(keptWriteFailure.initialize())).status;
  results.keptWriteFailureSignIn = (
    await runCauseEffect(keptWriteFailure.verifyEmailCode("challenge-1", "123456"))
  ).status;
  await runCauseEffect(keptWriteFailure.dispose());
  assert.equal(results.keptWriteFailureStart, "signed_out");
  assert.equal(results.keptWriteFailureSignIn, "signed_in");
  assert.equal(
    await readFile(storagePath, "utf8"),
    otherServerFile,
    "a failed write must keep the other server's session file",
  );

  await writeFile(storagePath, storedWithProfile);

  let failWrites = false;
  const failing = manager({
    encrypt: () => {
      if (failWrites) throw new Error("Error while encrypting the text provided to safeStorage.encryptString.");
      return Buffer.from(JSON.stringify({ version: 2, sessionToken: SESSION_TOKEN }));
    },
  });
  results.beforeWriteFailure = (await runCauseEffect(failing.initialize())).status;
  failWrites = true;
  const registered = await runCauseEffect(
    failing.registerRemoteHost({ hostId: HOST_ID, name: "Host", ownerMembershipId: "m-1" }),
  );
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
