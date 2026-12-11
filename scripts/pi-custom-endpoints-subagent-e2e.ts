import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { CustomProviderConfig } from "../src/backend/opencode-config";
import { createPiCustomEndpointExtension } from "../src/backend/pi-custom-endpoints";

const OUT = resolve(import.meta.dirname, "../.openbot-build/pi-custom-endpoints-subagent");
const KEY = "sk-e2e-subagent-key";
const SECRET_VARIABLE = "OPENBOT_PI_CUSTOM_ENDPOINTS";
const REGISTRY_KEY = "pi-subagents.required-child-extensions.v1";

const CHILD_RUNNER = `const [extensionPath, mode] = process.argv.slice(2);
const registryKey = Symbol.for("${REGISTRY_KEY}");
if (mode === "foreign-registry") globalThis[registryKey] = { version: 2, sessions: {} };
if (mode === "taken-session") globalThis[registryKey] = { version: 1, bySession: new Map([["parent-session", Object.freeze([])]]) };
const registered = [];
const handlers = {};
const pi = {
  registerProvider: (id, config) => registered.push({ id, apiKey: config.apiKey, models: config.models.map((model) => model.id) }),
  on: (event, handler) => { handlers[event] = handler; },
};
const extension = await import(extensionPath);
extension.default(pi);
const ctx = { sessionManager: { getSessionId: () => "parent-session" } };
handlers.session_start?.({ reason: "startup" }, ctx);
const registry = globalThis[registryKey];
const snapshot = registry?.bySession instanceof Map ? registry.bySession.get("parent-session") : undefined;
const frozen = snapshot === undefined ? null : Object.isFrozen(snapshot) && snapshot.every((entry) => Object.isFrozen(entry));
handlers.session_shutdown?.({ reason: "quit" }, ctx);
const afterShutdown = registry?.bySession instanceof Map ? registry.bySession.has("parent-session") : false;
process.stdout.write(JSON.stringify({
  registered,
  secretLeft: process.env.${SECRET_VARIABLE} !== undefined,
  snapshot: snapshot ? [...snapshot] : null,
  frozen,
  afterShutdown,
}));
`;

interface ChildResult {
  registered: { id: string; apiKey: string; models: string[] }[];
  secretLeft: boolean;
  snapshot: { id: string; path: string }[] | null;
  frozen: boolean | null;
  afterShutdown: boolean;
}

interface Report {
  passed: boolean;
  error?: string;
  asyncChild?: ChildResult;
  mainProcess?: ChildResult;
  leftovers?: string[];
}

const endpoint: CustomProviderConfig = {
  id: "hades",
  name: "Hades",
  baseUrl: "http://127.0.0.1:9/v1",
  apiKey: KEY,
  headers: [],
  models: [{ id: "deepseek-flash", name: "DeepSeek Flash", reasoningEfforts: ["high"] }],
  harness: "pi",
};

const report: Report = { passed: false };

function runChild(runner: string, extension: string, mode: string, environment: NodeJS.ProcessEnv) {
  return new Promise<ChildResult>((done, fail) => {
    const child = spawn(process.execPath, [runner, extension, mode], {
      env: environment,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    let errors = "";
    child.stdout.on("data", (chunk: Buffer) => {
      output += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      errors += chunk.toString();
    });
    child.on("error", fail);
    child.on("close", (code) =>
      code === 0 ? done(JSON.parse(output)) : fail(new Error(`The child exited with ${code}: ${errors}`)),
    );
  });
}

function environmentWithout(names: readonly string[], extra: Record<string, string>): NodeJS.ProcessEnv {
  return {
    ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !names.includes(name))),
    ...extra,
  };
}

function exitedProcessId(): Promise<number> {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, ["-e", ""], { stdio: "ignore" });
    child.on("error", fail);
    child.on("close", () => (child.pid ? done(child.pid) : fail(new Error("The probe child has no pid."))));
  });
}

const root = await mkdtemp(join(tmpdir(), "openbot-pi-subagent-e2e-"));
try {
  const stateDirectory = join(root, "state");
  const runner = join(root, "child-runner.mjs");
  await writeFile(runner, CHILD_RUNNER);
  const asyncEnvironment = environmentWithout([SECRET_VARIABLE], {});

  const deadOwner = await exitedProcessId();
  const leftover = join(stateDirectory, `openbot-pi-endpoints-${deadOwner}-old123`);
  const liveFolder = join(stateDirectory, `openbot-pi-endpoints-${process.pid}-live12`);
  await mkdir(leftover, { recursive: true });
  await mkdir(liveFolder, { recursive: true });
  await writeFile(join(leftover, "endpoints.json"), `[{"apiKey":"${KEY}"}]`);

  const extension = await runCauseEffect(createPiCustomEndpointExtension([endpoint], stateDirectory));
  assert.ok(extension, "An endpoint with models must give an extension.");
  report.leftovers = await readdir(stateDirectory);
  assert.ok(!report.leftovers.includes(`openbot-pi-endpoints-${deadOwner}-old123`), "A dead process's copy must go.");
  assert.ok(
    report.leftovers.includes(`openbot-pi-endpoints-${process.pid}-live12`),
    "A live process's copy must stay.",
  );

  assert.deepEqual(Object.keys(extension.environment), [SECRET_VARIABLE], "No path variable may reach tool processes.");
  assert.ok(!(await readFile(extension.path, "utf8")).includes(KEY), "The extension file must not hold the key.");
  const payload = join(extension.path, "..", "endpoints.json");
  assert.equal((await stat(payload)).mode & 0o777, 0o600, "Only the user may read the saved payload.");
  assert.ok(extension.secrets.includes(KEY), "The key must stay registered for redaction.");

  const extensionRealPath = await realpath(extension.path);
  const asyncChild = await runChild(runner, extension.path, "fresh", asyncEnvironment);
  report.asyncChild = asyncChild;
  assert.deepEqual(
    asyncChild.registered.map((item) => item.id),
    ["hades"],
    "An async child must register the endpoint.",
  );
  assert.equal(asyncChild.registered[0]?.apiKey, KEY, "An async child must get the saved key.");
  assert.deepEqual(asyncChild.snapshot, [{ id: "openbot-custom-endpoints", path: extensionRealPath }]);
  assert.equal(asyncChild.frozen, true, "The registry snapshot must be frozen as pi-subagents expects.");
  assert.equal(asyncChild.afterShutdown, false, "A session shutdown must remove the registration.");

  const mainProcess = await runChild(runner, extension.path, "fresh", {
    ...asyncEnvironment,
    [SECRET_VARIABLE]: extension.environment[SECRET_VARIABLE],
  });
  report.mainProcess = mainProcess;
  assert.deepEqual(
    mainProcess.registered.map((item) => item.id),
    ["hades"],
  );
  assert.equal(mainProcess.secretLeft, false, "The extension must delete the payload variable.");

  const foreign = await runChild(runner, extension.path, "foreign-registry", asyncEnvironment);
  assert.deepEqual(
    foreign.registered.map((item) => item.id),
    ["hades"],
    "An unknown registry must not stop Pi.",
  );
  assert.equal(foreign.snapshot, null, "OpenBot must not write into a registry version it does not know.");

  const taken = await runChild(runner, extension.path, "taken-session", asyncEnvironment);
  assert.deepEqual(taken.snapshot, [], "OpenBot must not replace a registration of another host.");
  assert.equal(taken.afterShutdown, true, "OpenBot must not remove a registration of another host.");

  const parallel = await Promise.all(
    Array.from({ length: 6 }, () => runCauseEffect(createPiCustomEndpointExtension([endpoint], stateDirectory))),
  );
  const folders = new Set(parallel.map((item) => item?.path));
  assert.equal(folders.size, 6, "Parallel agent starts must not share a payload folder.");
  await Promise.all(parallel.map((item) => item?.close().pipe(runCauseEffect)));

  await extension.close().pipe(runCauseEffect);
  const afterClose = await runChild(runner, extension.path, "fresh", asyncEnvironment).catch(() => null);
  assert.ok(afterClose === null || afterClose.registered.length === 0, "A closed thread must leave no key behind.");
  assert.deepEqual(
    (await readdir(stateDirectory)).filter((name) => name !== `openbot-pi-endpoints-${process.pid}-live12`),
    [],
    "Closing every thread must remove every saved payload.",
  );

  assert.equal(await runCauseEffect(createPiCustomEndpointExtension([], stateDirectory)), null);

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}
