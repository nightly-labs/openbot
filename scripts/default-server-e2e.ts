import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rename, symlink, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { LOCAL_SERVER_ID } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { routeToServer, setLocalServerAvailable } from "../src/main/ipc/route-to-server";
import { DefaultServer } from "../src/main/local-servers/default-server";
import { LOCAL_SERVERS_FILE } from "../src/main/local-servers/local-server-registry";
import { LocalServers } from "../src/main/local-servers/local-servers";
import { MessagingCredentialStore } from "../src/main/messaging-credential-store";
import { RemoteServerManager } from "../src/main/remote-server-manager";
import { RemoteServerStore } from "../src/main/remote-server-store";
import { RemoteWorkflowError } from "../src/main/remote-service-effects";
import { fingerprint, TEAM_STORE_FILE, TeamStore } from "../src/main/team-store";

const out = resolve(import.meta.dirname, "../.openbot-build/default-server-e2e");
await mkdir(out, { recursive: true });
if (process.argv[2] === "verify") {
  const directory = process.argv[3];
  assert.ok(directory && /^run-[a-zA-Z0-9]+$/u.test(directory));
  const profile = join(out, directory, "profile");
  const restoredDb = new OpenBotDatabase(profile);
  const restoredAgents = new AgentStore(profile, join(out, directory, "home"), restoredDb);
  await runCauseEffect(restoredAgents.initialize());
  assert.equal(restoredAgents.list()[0]?.id, process.argv[4]);
  restoredDb.close();
  process.exit(0);
}
const root = await mkdtemp(join(out, "run-"));
const home = join(root, "home");
const userData = join(root, "profile");
const trash = join(root, "trash");
await mkdir(trash);
const database = new OpenBotDatabase(userData);
const agents = new AgentStore(userData, home, database);
await runCauseEffect(agents.initialize());
const agent = await runCauseEffect(
  agents.createAgent({ name: "Example", description: "", avatarSeed: "example", avatarHue: null }),
);
const workspaceFile = join(agent.workspacePath, "note.txt");
await writeFile(workspaceFile, "agent file");
const shared = join(agents.sharedRoot, "keep.txt");
await writeFile(shared, "shared");
const childData = join(userData, "local-servers", "child");
await mkdir(childData, { recursive: true });
await writeFile(join(childData, "openbot.db"), "child");
const link = join(agent.workspacePath, "external");
await symlink(childData, link, "junction");
const replaced = join(userData, "mailbox.json");
await writeFile(replaced, "old");
const databasePath = join(userData, "openbot.db");
const credentialsFile = "openbot-messaging-credentials-v1.json";
const history = join(userData, "provider-handoffs", "conversation.txt");
await mkdir(join(userData, "provider-handoffs"));
await writeFile(history, "conversation");
let now = Date.now();
let failDatabaseTrash = true;
let failures = 0;
const moved = new Map<string, string>();
function desktop() {
  return new DefaultServer({
    home,
    now: () => now,
    userData,
    serverFiles: [credentialsFile],
    trash: async (path) => {
      if (basename(path) === "openbot.db" && failDatabaseTrash) throw new Error("Trash unavailable");
      const target = join(trash, String(moved.size));
      await rename(path, target);
      moved.set(path, target);
    },
    warn: () => {
      failures++;
    },
  });
}
const file = join(userData, "servers.json");
const cipher = { encrypt: (value: string) => Buffer.from(value), decrypt: (value: Buffer) => value.toString() };
const credentials = new MessagingCredentialStore(join(userData, credentialsFile), cipher);
await runCauseEffect(credentials.load());
await runCauseEffect(credentials.set("chat", { token: "fixture" }));
const account = { createTeamAuthTicket: () => Effect.die("Unexpected ticket"), getEmail: () => "test@example.invalid" };
function manager(state: DefaultServer) {
  return new RemoteServerManager(file, cipher, account, { defaultServerDeleted: state.deleted });
}
const before = desktop();
await runCauseEffect(before.load());
const original = manager(before);
await runCauseEffect(original.initialize());
assert.equal(original.list().find((server) => server.active)?.id, LOCAL_SERVER_ID);
const owner = { id: "owner", name: null, email: "owner@example.invalid", avatarUrl: null };
const other = { ...owner, id: "other", email: "other@example.invalid" };
const team = new TeamStore(join(userData, TEAM_STORE_FILE));
await runCauseEffect(team.initialize());
await runCauseEffect(team.activateAccount(owner));
const published = await runCauseEffect(team.configureWithAccount("Desktop", owner));
let restarts = 0;
let permitted = false;
let user = owner;
const actions = { team, user: () => user, agents: () => [agent], busy: () => !permitted };
function localService(state: DefaultServer) {
  return new LocalServers({
    defaultServer: {
      state,
      owner: actions,
      restartApp: () => {
        restarts++;
      },
    },
    registryPath: join(userData, LOCAL_SERVERS_FILE),
    userDataRoot: join(userData, "local-servers"),
    agentRoot: join(home, "OpenBot", "Servers"),
    runtimeRoot: join(userData, "provider-runtimes"),
    cipher,
    remoteServers: original,
    command: { executable: process.execPath, args: [] },
    trash: async () => assert.fail("Unexpected child removal"),
    account: {
      accountId: () => user.id,
      accountPending: () => false,
      register: () => Effect.void,
      registerRetryAfterMs: () => null,
      credential: () => null,
      listMembers: () => Effect.succeed([]),
      remove: () => Effect.void,
      apiOrigin: "https://example.invalid",
      requestAuthorized: () => Effect.die("Unexpected request"),
      downloadAuthorized: () => Effect.die("Unexpected download"),
    },
    log: { info: () => undefined, warn: () => undefined },
    platform: process.platform,
    telemetryOff: () => false,
  });
}
const local = localService(before);
await runCauseEffect(local.load());
setLocalServerAvailable(() => !local.defaultServerDeleted);
const routes = { local: () => "desktop", remote: (id: string) => id };
assert.equal(await routeToServer(LOCAL_SERVER_ID, routes), "desktop");
await assert.rejects(runCauseEffect(local.delete(LOCAL_SERVER_ID)), /agents/u);
await runCauseEffect(team.activateAccount(other));
assert.throws(() => team.assertDefaultServerOwner(other));
await runCauseEffect(team.activateAccount(owner));
permitted = true;
await assert.rejects(runCauseEffect(local.delete(LOCAL_SERVER_ID, "device")));
assert.equal(before.deleted, false);
let deletionChecks = 0;
await assert.rejects(
  runCauseEffect(before.request({ ...actions, busy: () => ++deletionChecks === 2 }, () => false)),
  /agents/u,
);
await Promise.all([
  runCauseEffect(team.setEnabledOnLaunch(published.serverId, true)),
  runCauseEffect(local.delete(LOCAL_SERVER_ID)),
]);
await assert.rejects(runCauseEffect(team.syncRemoteDirectory(published.serverId, [])), /no longer the active/u);
await assert.rejects(runCauseEffect(local.delete(LOCAL_SERVER_ID)));
assert.equal(restarts, 1);
await assert.rejects(routeToServer(LOCAL_SERVER_ID, routes));
assert.equal(await routeToServer("joined", routes), "joined");
assert.equal(moved.size, 0);
await runCauseEffect(local.stop());
await runCauseEffect(original.stop());
database.close();
await rename(replaced, join(root, "previous-mailbox"));
await writeFile(replaced, "new");
const first = desktop();
await runCauseEffect(first.load());
assert.equal(first.deleted, true);
assert.equal(first.cleanupPending, false);
assert.equal(failures, 0);
assert.equal(moved.size, 0);
assert.ok(!existsSync(databasePath));
assert.ok(!existsSync(join(userData, TEAM_STORE_FILE)));
assert.ok(!existsSync(history));
assert.ok(!existsSync(join(userData, credentialsFile)));
assert.equal(await readFile(replaced, "utf8"), "new");
assert.ok(!existsSync(workspaceFile));
assert.equal(await readFile(shared, "utf8"), "shared");
assert.equal(await readFile(join(childData, "openbot.db"), "utf8"), "child");
await runCauseEffect(first.removeFromAccount("other", () => assert.fail("Wrong account")));
await assert.rejects(
  runCauseEffect(
    first.removeFromAccount("owner", () => Effect.fail(new RemoteWorkflowError({ cause: new Error("Offline") }))),
  ),
);
const second = desktop();
await runCauseEffect(second.load());
assert.equal(second.removedHostId, published.serverId);
await runCauseEffect(
  second.removeFromAccount("owner", (id) => {
    assert.equal(id, published.serverId);
    return Effect.void;
  }),
);
assert.equal(moved.size, 0);
assert.ok(!existsSync(databasePath));
const third = desktop();
await runCauseEffect(third.load());
assert.equal(third.removedHostId, null);
assert.equal(third.deleted, true);
assert.equal(third.cleanupPending, false);
const empty = manager(third);
await runCauseEffect(empty.initialize());
assert.deepEqual(empty.list(), []);
await assert.rejects(runCauseEffect(empty.select(LOCAL_SERVER_ID)));
await runCauseEffect(empty.stop());
const store = new RemoteServerStore({ path: file, cipher, defaultServerDeleted: true });
await runCauseEffect(store.load());
for (const id of ["joined", "member", "changed", "child"]) {
  await runCauseEffect(
    store.attachLocal({
      id,
      name: id,
      apiUrl: "http://127.0.0.1:0",
      username: "test",
      encryptedToken: "",
      publicKey: id === "changed" ? "new-key" : id,
      fingerprint: fingerprint(id),
      remoteDesktopAvailable: false,
      role: id === "member" ? "member" : "owner",
    }),
  );
}
const after = manager(third);
await runCauseEffect(after.initialize());
assert.equal(after.list().find((server) => server.active)?.id, "joined");
assert.equal(after.mobileConnectHost(), null);
await runCauseEffect(after.remove("joined"));
after.setRegisteredThisComputerServers(["member", "changed"]);
assert.equal(after.activeServerId, "member");
assert.equal(after.mobileConnectHost(), null);
await runCauseEffect(after.remove("member"));
assert.equal(after.activeServerId, "changed");
assert.equal(after.mobileConnectHost(), null);
await runCauseEffect(after.remove("changed"));
assert.equal(after.list().find((server) => server.active)?.id, "child");
assert.equal(after.mobileConnectHost(), null);
after.setRegisteredThisComputerServers(["child"]);
assert.deepEqual(after.mobileConnectHost(), { hostId: "child", fingerprint: fingerprint("child") });
assert.equal(after.list()[0]?.mobileConnectAvailable, true);
after.setRegisteredThisComputerServers([]);
assert.equal(after.mobileConnectHost(), null);
await runCauseEffect(after.detachLocalServer("child", true));
assert.deepEqual(after.list(), []);
await runCauseEffect(after.stop());
const recovered = localService(third);
user = other;
assert.equal(recovered.recoveryAvailable(), false);
await assert.rejects(runCauseEffect(recovered.recoverDefault("restore")));
await assert.rejects(runCauseEffect(recovered.recoverDefault("discard")));
user = owner;
assert.equal(recovered.recoveryAvailable(), true);
permitted = false;
await assert.rejects(runCauseEffect(recovered.recoverDefault("restore")), /agents/u);
permitted = true;
const replacement = new OpenBotDatabase(userData);
await runCauseEffect(replacement.initialize());
replacement.close();
const replacementBytes = await readFile(databasePath);
await assert.rejects(runCauseEffect(recovered.recoverDefault("restore")), /restore/u);
now += 31 * 86400000;
const conflict = desktop();
await runCauseEffect(conflict.load());
assert.ok(conflict.recoveryAvailable(owner.id));
assert.equal(moved.size, 0);
assert.deepEqual(await readFile(databasePath), replacementBytes);
assert.ok(!existsSync(workspaceFile));
for (const suffix of ["", "-wal", "-shm"]) {
  const path = databasePath + suffix;
  if (existsSync(path)) await rename(path, join(root, `replacement${suffix}`));
}
const cleared = desktop();
await runCauseEffect(cleared.load());
assert.ok(cleared.recoveryAvailable(owner.id));
let checks = 0;
const interrupted = { ...actions, busy: () => ++checks === 3 };
await assert.rejects(runCauseEffect(cleared.recover(interrupted, () => false, "restore")), /agents/u);
assert.ok(existsSync(workspaceFile));
const resume = desktop();
await runCauseEffect(resume.load());
assert.ok(resume.recoveryAvailable(owner.id));
const retryRestore = localService(resume);
await runCauseEffect(retryRestore.recoverDefault("restore"));
assert.equal(restarts, 2);
assert.equal(retryRestore.recoveryAvailable(), false);
await runCauseEffect(retryRestore.stop());
await runCauseEffect(recovered.stop());
const restored = desktop();
await runCauseEffect(restored.load());
assert.equal(restored.deleted, false);
assert.ok(restored.shouldRegister(owner.id, published.serverId));
assert.ok(!restored.shouldRegister(other.id, published.serverId));
await runCauseEffect(restored.registered(published.serverId));
assert.equal(await readFile(workspaceFile, "utf8"), "agent file");
assert.equal(await readFile(shared, "utf8"), "shared");
const restoredCredentials = new MessagingCredentialStore(join(userData, credentialsFile), cipher);
await runCauseEffect(restoredCredentials.load());
assert.equal(restoredCredentials.status("chat"), "saved");
assert.equal(await readFile(history, "utf8"), "conversation");
const verification = spawnSync(process.execPath, [import.meta.filename, "verify", basename(root), agent.id], {
  encoding: "utf8",
});
assert.equal(verification.status, 0, verification.stderr);
const restoredTeam = new TeamStore(join(userData, TEAM_STORE_FILE));
await runCauseEffect(restoredTeam.initialize());
await runCauseEffect(restoredTeam.activateAccount(owner));
assert.equal(restoredTeam.getIdentity()?.serverId, published.serverId);
assert.equal(restoredTeam.getIdentity()?.enabledOnLaunch, true);
await runCauseEffect(restored.request({ ...actions, team: restoredTeam }, () => false));
const retained = desktop();
await runCauseEffect(retained.load());
now += 29 * 86400000;
const day29 = desktop();
await runCauseEffect(day29.load());
assert.ok(day29.recoveryAvailable(owner.id));
now += 86400000;
const expired = desktop();
await runCauseEffect(expired.load());
assert.equal(expired.recoveryAvailable(owner.id), false);
assert.equal(expired.cleanupPending, true);
assert.equal(failures, 1);
failDatabaseTrash = false;
const retried = desktop();
await runCauseEffect(retried.load());
assert.equal(retried.cleanupPending, false);
assert.equal(retried.recoveryAvailable(owner.id), false);
for (const name of ["openbot.db", credentialsFile, "provider-handoffs"])
  assert.ok([...moved.keys()].some((path) => basename(path) === name));
assert.equal(await readFile(join(childData, "openbot.db"), "utf8"), "child");
assert.equal(await readFile(shared, "utf8"), "shared");
const standalone = join(root, "standalone");
await mkdir(standalone);
const standaloneDb = join(standalone, "openbot.db");
await writeFile(standaloneDb, "standalone");
const offlineTeam = new TeamStore(join(standalone, TEAM_STORE_FILE));
await runCauseEffect(offlineTeam.initialize());
const standaloneActions = { ...actions, team: offlineTeam, agents: () => [] };
let trashUnavailable = true;
let expiryWarnings = 0;
const fresh = () =>
  new DefaultServer({
    home,
    userData: standalone,
    now: () => now,
    serverFiles: [],
    trash: async (path) => {
      if (trashUnavailable) throw new Error("Trash unavailable");
      await rename(path, join(trash, "discarded"));
    },
    warn: () => {
      expiryWarnings++;
    },
  });
const blockedArchive = fresh();
await runCauseEffect(blockedArchive.request(standaloneActions, () => false));
const marker = JSON.parse(await readFile(join(standalone, "openbot-default-server-deleted-v1.json"), "utf8"));
const obstruction = join(standalone, `.openbot-recovery-${marker.recovery.id}`);
await writeFile(obstruction, "occupied");
const partial = fresh();
await runCauseEffect(partial.load());
assert.ok(partial.cleanupPending);
assert.ok(partial.recoveryAvailable(owner.id));
await assert.rejects(runCauseEffect(partial.recover(standaloneActions, () => false, "restore")));
await rename(obstruction, join(standalone, "moved-obstruction"));
now += 31 * 86400000;
const unblocked = fresh();
await runCauseEffect(unblocked.load());
assert.ok(unblocked.recoveryAvailable(owner.id));
await runCauseEffect(unblocked.recover(standaloneActions, () => false, "restore"));
assert.equal(await readFile(standaloneDb, "utf8"), "standalone");
assert.equal(expiryWarnings, 1);
expiryWarnings = 0;
const reopenedTeam = new TeamStore(join(standalone, TEAM_STORE_FILE));
await runCauseEffect(reopenedTeam.initialize());
const added = fresh();
await runCauseEffect(added.request({ ...standaloneActions, team: reopenedTeam }, () => false));
const archived = fresh();
await runCauseEffect(archived.load());
await writeFile(standaloneDb, "second database");
now += 30 * 86400000;
const removed = fresh();
await runCauseEffect(removed.load());
assert.equal(expiryWarnings, 1);
assert.equal(removed.cleanupPending, false);
assert.ok(removed.recoveryAvailable(owner.id));
await assert.rejects(runCauseEffect(removed.recover(standaloneActions, () => false, "discard")), /try again/u);
assert.equal(removed.recoveryAvailable(owner.id), false);
assert.equal(removed.cleanupPending, true);
trashUnavailable = false;
const discarded = fresh();
await runCauseEffect(discarded.load());
assert.equal(await readFile(join(trash, "discarded"), "utf8"), "standalone");
assert.equal(await readFile(standaloneDb, "utf8"), "second database");
assert.equal(expiryWarnings, 1);
assert.equal(discarded.deleted, true);
assert.equal(discarded.recoveryAvailable(owner.id), false);
await assert.rejects(runCauseEffect(discarded.recover(standaloneActions, () => false, "restore")));
await writeFile(
  join(out, "report.json"),
  JSON.stringify(
    {
      passed: true,
      restoredAgent: true,
      lateDirectorySyncBlocked: true,
      restoredMessagingCredentials: true,
      restoredProviderHistory: true,
      interruptedRestore: true,
      restoreConflictSurvivedExpiry: true,
      incompleteArchiveSurvivedExpiry: true,
      replacementKeptAfterDiscard: true,
      manualDiscard: true,
      retentionDays: 30,
      restarts,
      moved: moved.size,
      retried: failures,
      remainingServers: after.list().length,
    },
    null,
    2,
  ),
);
