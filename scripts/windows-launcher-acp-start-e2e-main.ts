import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Deferred, Effect } from "effect";
import { app } from "electron";
import { AcpConnection } from "../src/backend/acp-connection";
import { startAcpAuthentication } from "../src/backend/acp-sign-in";
import type { ProcessLaunch } from "../src/backend/process-launch";
import { providerProcessIds } from "../src/backend/provider-processes";
import { forkProcessLauncherHost, ProcessLauncher, type ProcessLauncherHost } from "../src/main/process-launcher";

const reportPath = process.env.LAUNCHER_ACP_E2E_REPORT ?? "";
const hostPath = process.env.LAUNCHER_ACP_E2E_HOST ?? "";
const fakeAgent = process.env.LAUNCHER_ACP_E2E_AGENT ?? "";
const workRoot = process.env.LAUNCHER_ACP_E2E_WORK ?? "";
const STATE_DEADLINE_MS = 15_000;
const ENOUGH_DISK = 2 ** 40;

interface AgentMeta {
  pid: number;
  grandchildPid: number | null;
  temp: string | null;
  tempExists: boolean;
}

function isAgentMeta(value: unknown): value is AgentMeta {
  return typeof value === "object" && value !== null && "pid" in value && typeof value.pid === "number";
}

function waitFor(check: () => boolean, what: string): Promise<void> {
  const deadline = Date.now() + STATE_DEADLINE_MS;
  return new Promise((resolve, reject) => {
    const poll = () => {
      if (check()) return resolve();
      if (Date.now() > deadline) return reject(new Error(`Timed out waiting for ${what}.`));
      setTimeout(poll, 25);
    };
    poll();
  });
}

function processAlive(pid: number | null): boolean {
  if (pid === null) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function folderEntries(path: string): string[] {
  return existsSync(path) ? readdirSync(path) : [];
}

function connectionFor(name: string, mode: string, launchProcess: ProcessLaunch | undefined, executable: string) {
  const root = join(workRoot, name);
  mkdirSync(root, { recursive: true });
  const diagnostics: string[] = [];
  const exits: string[] = [];
  const connection = new AcpConnection({
    provider: "acp",
    cli: { executable, version: "", source: "system" },
    argv: [fakeAgent, mode],
    env: { ELECTRON_RUN_AS_NODE: "1" },
    privateTemp: { root, availableDiskBytes: () => ENOUGH_DISK },
    launchProcess,
    label: () => "Fake ACP agent",
    redact: (text) => text,
    diagnostic: (message) => diagnostics.push(message),
    exit: (error) => exits.push(error.message),
    client: () => ({
      requestPermission: async () => ({ outcome: { outcome: "cancelled" } }),
      sessionUpdate: async () => undefined,
    }),
  });
  return { connection, root, diagnostics, exits };
}

async function roundTrip(name: string, mode: string, launchProcess: ProcessLaunch | undefined) {
  const { connection, root, diagnostics, exits } = connectionFor(name, mode, launchProcess, process.execPath);
  const startBlockingStart = performance.now();
  connection.start();
  const startBlockingMs = Number((performance.now() - startBlockingStart).toFixed(3));
  const initialized = await connection.requireConnection().initialize({ protocolVersion: 1, clientCapabilities: {} });
  const meta = initialized._meta;
  if (!isAgentMeta(meta)) throw new Error(`${name}: the fake agent sent no process details.`);
  const registeredProvider = providerProcessIds().get(meta.pid) ?? null;
  await waitFor(() => diagnostics.includes("fake agent ready"), `${name} stderr`);
  const ended = connection.ended;
  await Effect.runPromise(connection.stop(Effect.void));
  const ending = ended ? await Effect.runPromise(Deferred.await(ended)) : null;
  await waitFor(() => !processAlive(meta.pid), `${name} agent exit`);
  if (process.platform === "win32") await waitFor(() => !processAlive(meta.grandchildPid), `${name} child exit`);
  await waitFor(() => folderEntries(root).length === 0, `${name} temp cleanup`);
  return {
    protocolVersion: initialized.protocolVersion,
    agentPid: meta.pid,
    registeredProvider,
    unregisteredAfterExit: !providerProcessIds().has(meta.pid),
    tempInsideRoot: meta.temp?.startsWith(root) === true,
    tempExistedWhileRunning: meta.tempExists,
    stderrReceived: diagnostics.includes("fake agent ready"),
    ending: ending?.ending ?? null,
    agentAliveAfterStop: processAlive(meta.pid),
    grandchildPid: meta.grandchildPid,
    grandchildAliveAfterStop: processAlive(meta.grandchildPid),
    tempEntriesAfterStop: folderEntries(root).length,
    exitReports: exits,
    startBlockingMs,
  };
}

async function stopBeforeSpawn(launchProcess: ProcessLaunch) {
  const { connection, root, exits } = connectionFor("stop-before-spawn", "plain", launchProcess, process.execPath);
  connection.start();
  const ended = connection.ended;
  await Effect.runPromise(connection.stop(Effect.void));
  const ending = ended ? await Effect.runPromise(Deferred.await(ended)) : null;
  await waitFor(() => folderEntries(root).length === 0, "stop-before-spawn temp cleanup");
  return { ending: ending?.ending ?? null, tempEntriesAfterStop: folderEntries(root).length, exitReports: exits };
}

async function missingProgram(launchProcess: ProcessLaunch) {
  const executable = join(workRoot, "missing-program");
  const { connection, root, exits } = connectionFor("missing-program", "plain", launchProcess, executable);
  connection.start();
  const ended = connection.ended;
  const ending = ended ? await Effect.runPromise(Deferred.await(ended)) : null;
  await waitFor(() => folderEntries(root).length === 0, "missing-program temp cleanup");
  return { ending: ending?.ending ?? null, tempEntriesAfterError: folderEntries(root).length, exitReports: exits };
}

async function signIn(launchProcess: ProcessLaunch) {
  const root = join(workRoot, "sign-in");
  mkdirSync(root, { recursive: true });
  const exit = await Effect.runPromiseExit(
    Effect.scoped(
      Effect.gen(function* () {
        const login = yield* startAcpAuthentication({
          executable: process.execPath,
          argv: [fakeAgent, "plain"],
          env: { ELECTRON_RUN_AS_NODE: "1" },
          methodId: "fake-login",
          timeoutMs: STATE_DEADLINE_MS,
          privateTemp: { root, provider: "Fake ACP agent", availableDiskBytes: () => ENOUGH_DISK },
          launchProcess,
        });
        yield* login.done;
        return login.child.pid ?? null;
      }),
    ),
  );
  const pid = exit._tag === "Success" ? exit.value : null;
  if (pid !== null) await waitFor(() => !processAlive(pid), "sign-in agent exit");
  await waitFor(() => folderEntries(root).length === 0, "sign-in temp cleanup");
  return {
    signedIn: exit._tag === "Success",
    failure: exit._tag === "Failure" ? String(exit.cause) : null,
    agentPid: pid,
    agentAliveAfterEnd: processAlive(pid),
    tempEntriesAfterEnd: folderEntries(root).length,
  };
}

async function run() {
  const hosts: ProcessLauncherHost[] = [];
  const launcher = new ProcessLauncher(() => {
    const host = forkProcessLauncherHost(hostPath);
    hosts.push(host);
    return host;
  });
  const unspawnedLauncher = new ProcessLauncher(() => forkProcessLauncherHost(hostPath));
  const treeMode = process.platform === "win32" ? "tree" : "plain";
  const launched = await roundTrip("launcher", treeMode, launcher.launch);
  const direct = await roundTrip("direct", treeMode, undefined);
  const beforeSpawn = await stopBeforeSpawn(unspawnedLauncher.launch);
  const missing = await missingProgram(launcher.launch);
  const signedIn = await signIn(launcher.launch);
  launcher.dispose();
  unspawnedLauncher.dispose();
  writeFileSync(
    reportPath,
    JSON.stringify(
      {
        platform: process.platform,
        arch: process.arch,
        electron: process.versions.electron,
        hostStarts: hosts.length,
        launcher: launched,
        direct,
        stopBeforeSpawn: beforeSpawn,
        missingProgram: missing,
        signIn: signedIn,
      },
      null,
      2,
    ),
  );
}

if (process.platform === "darwin") app.dock?.hide();
app
  .whenReady()
  .then(run)
  .then(
    () => app.exit(0),
    (error: unknown) => {
      writeFileSync(reportPath, JSON.stringify({ failure: String(error instanceof Error ? error.stack : error) }));
      app.exit(1);
    },
  );
