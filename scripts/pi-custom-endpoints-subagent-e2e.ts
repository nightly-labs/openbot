import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { CustomProviderConfig } from "../src/backend/opencode-config";
import { createPiCustomEndpointExtension } from "../src/backend/pi-custom-endpoints";

const OUT = resolve(import.meta.dirname, "../.openbot-build/pi-custom-endpoints-subagent");
const KEY = "sk-e2e-subagent-key";
const SECRET_VARIABLE = "OPENBOT_PI_CUSTOM_ENDPOINTS";
const FILE_VARIABLE = "OPENBOT_PI_CUSTOM_ENDPOINTS_FILE";
const USER_EXTENSION = "/home/user/.pi/agent/extensions/own-tool.ts";
const BYTE_ORDER_MARK = String.fromCharCode(0xfeff);

const CHILD_RUNNER = `const registered = [];
const pi = { registerProvider: (id, config) => registered.push({ id, apiKey: config.apiKey, models: config.models.map((model) => model.id) }) };
const extension = await import(process.argv[2]);
extension.default(pi);
process.stdout.write(JSON.stringify({ registered, secretLeft: process.env.${SECRET_VARIABLE} !== undefined }));
`;

interface ChildResult {
  registered: { id: string; apiKey: string; models: string[] }[];
  secretLeft: boolean;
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

interface Report {
  passed: boolean;
  error?: string;
  settingsAfterAdd?: object;
  settingsAfterRemove?: object;
  main?: { ids: string[]; secretLeft: boolean };
  asyncChild?: { ids: string[]; models: string[] | undefined };
  terminalChild?: number;
}

const report: Report = { passed: false };

function runChild(runner: string, extension: string, environment: NodeJS.ProcessEnv): Promise<ChildResult> {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [runner, extension], { env: environment, stdio: ["ignore", "pipe", "pipe"] });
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

async function settings(agentDirectory: string) {
  return JSON.parse((await readFile(join(agentDirectory, "settings.json"), "utf8")).replace(BYTE_ORDER_MARK, ""));
}

const root = await mkdtemp(join(tmpdir(), "openbot-pi-subagent-e2e-"));
try {
  const agentDirectory = join(root, "agent");
  const stateDirectory = join(root, "state");
  const runner = join(root, "child-runner.mjs");
  await mkdir(agentDirectory, { recursive: true });
  await writeFile(runner, CHILD_RUNNER);
  await writeFile(
    join(agentDirectory, "settings.json"),
    `${BYTE_ORDER_MARK}${JSON.stringify({
      theme: "dark",
      packages: ["npm:pi-subagents"],
      subagents: { defaultModel: "hades/deepseek-flash", defaultSubagentOnlyExtensions: [USER_EXTENSION] },
    })}`,
  );

  const extension = await runCauseEffect(createPiCustomEndpointExtension([endpoint], agentDirectory, stateDirectory));
  assert.ok(extension, "An endpoint with models must give an extension.");
  const payload = new Map(Object.entries(extension.environment)).get(FILE_VARIABLE);
  assert.ok(payload, "The extension must name its saved payload file.");
  assert.ok(extension.environment[SECRET_VARIABLE], "The main Pi process must still get the payload variable.");
  assert.ok(!(await readFile(extension.path, "utf8")).includes(KEY), "The extension file must not hold the key.");
  assert.equal((await stat(payload)).mode & 0o777, 0o600, "Only the user may read the saved payload.");
  assert.ok(extension.secrets.includes(KEY), "The key must stay registered for redaction.");

  const listed = await settings(agentDirectory);
  report.settingsAfterAdd = listed;
  assert.deepEqual(listed.subagents.defaultSubagentOnlyExtensions, [USER_EXTENSION, extension.path]);
  assert.equal(listed.subagents.defaultModel, "hades/deepseek-flash", "Other subagent settings must stay.");
  assert.equal(listed.theme, "dark", "Other Pi settings must stay.");
  assert.equal(listed.subagents.defaultExtensions, undefined, "OpenBot must not turn off ambient extensions.");

  const main = await runChild(
    runner,
    extension.path,
    environmentWithout([FILE_VARIABLE], { [SECRET_VARIABLE]: extension.environment[SECRET_VARIABLE] }),
  );
  report.main = { ids: main.registered.map((item) => item.id), secretLeft: main.secretLeft };
  assert.deepEqual(
    main.registered.map((item) => item.id),
    ["hades"],
    "The main Pi process must register the endpoint.",
  );
  assert.equal(main.secretLeft, false, "The extension must delete the payload variable.");

  const asyncChild = await runChild(
    runner,
    extension.path,
    environmentWithout([SECRET_VARIABLE], { [FILE_VARIABLE]: payload }),
  );
  report.asyncChild = { ids: asyncChild.registered.map((item) => item.id), models: asyncChild.registered[0]?.models };
  assert.deepEqual(
    asyncChild.registered.map((item) => item.id),
    ["hades"],
    "An async child must register the endpoint.",
  );
  assert.equal(asyncChild.registered[0]?.apiKey, KEY, "An async child must get the saved key.");
  assert.deepEqual(asyncChild.registered[0]?.models, ["deepseek-flash"]);

  const terminalChild = await runChild(
    runner,
    extension.path,
    environmentWithout([SECRET_VARIABLE, FILE_VARIABLE], {}),
  );
  report.terminalChild = terminalChild.registered.length;
  assert.equal(terminalChild.registered.length, 0, "Outside OpenBot the extension must do nothing.");

  const again = await runCauseEffect(createPiCustomEndpointExtension([endpoint], agentDirectory, stateDirectory));
  assert.equal(again?.path, extension.path, "The extension path must stay the same.");
  assert.deepEqual((await settings(agentDirectory)).subagents.defaultSubagentOnlyExtensions, [
    USER_EXTENSION,
    extension.path,
  ]);
  await again?.close().pipe(runCauseEffect);
  assert.ok((await stat(payload)).isFile(), "Closing a thread must keep the payload for running async children.");

  const brokenDirectory = join(root, "broken-agent");
  const brokenState = join(root, "broken-state");
  await mkdir(brokenDirectory, { recursive: true });
  await writeFile(join(brokenDirectory, "settings.json"), "{ not json");
  const despiteBroken = await runCauseEffect(createPiCustomEndpointExtension([endpoint], brokenDirectory, brokenState));
  assert.ok(despiteBroken, "Invalid Pi settings must not stop the agent.");
  assert.equal(
    await readFile(join(brokenDirectory, "settings.json"), "utf8"),
    "{ not json",
    "Invalid settings must stay.",
  );

  const lockedDirectory = join(root, "locked-agent");
  const lockedState = join(root, "locked-state");
  await mkdir(join(lockedDirectory, "settings.json.lock"), { recursive: true });
  await writeFile(join(lockedDirectory, "settings.json"), "{}");
  const despiteLock = await runCauseEffect(createPiCustomEndpointExtension([endpoint], lockedDirectory, lockedState));
  assert.ok(despiteLock, "A held Pi settings lock must not stop the agent.");
  assert.equal(await readFile(join(lockedDirectory, "settings.json"), "utf8"), "{}", "A locked file must not change.");

  const staleDirectory = join(root, "stale-agent");
  const staleLock = join(staleDirectory, "settings.json.lock");
  await mkdir(staleLock, { recursive: true });
  await writeFile(join(staleDirectory, "settings.json"), "{}");
  const minuteAgo = new Date(Date.now() - 60_000);
  await utimes(staleLock, minuteAgo, minuteAgo);
  const despiteStale = await runCauseEffect(
    createPiCustomEndpointExtension([endpoint], staleDirectory, join(root, "stale-state")),
  );
  assert.deepEqual(
    (await settings(staleDirectory)).subagents.defaultSubagentOnlyExtensions,
    [despiteStale?.path],
    "A lock that a crashed process left must not block the setting.",
  );

  const blockedState = join(root, "blocked-state");
  await mkdir(blockedState, { recursive: true });
  await writeFile(join(blockedState, "pi-custom-endpoints"), "not a folder");
  const fallback = await runCauseEffect(
    createPiCustomEndpointExtension([endpoint], join(root, "blocked-agent"), blockedState),
  );
  assert.ok(fallback, "A state folder that cannot hold the saved copy must not stop the agent.");
  assert.equal(
    new Map(Object.entries(fallback.environment)).get(FILE_VARIABLE),
    undefined,
    "The fallback extension must not name a saved payload.",
  );
  await fallback.close().pipe(runCauseEffect);

  const removed = await runCauseEffect(createPiCustomEndpointExtension([], agentDirectory, stateDirectory));
  assert.equal(removed, null);
  const cleaned = await settings(agentDirectory);
  report.settingsAfterRemove = cleaned;
  assert.deepEqual(cleaned.subagents.defaultSubagentOnlyExtensions, [USER_EXTENSION], "Only the OpenBot path goes.");
  assert.equal(cleaned.subagents.defaultModel, "hades/deepseek-flash");
  assert.equal(cleaned.theme, "dark");
  assert.deepEqual(await readdir(stateDirectory), [], "The saved payload and extension must go.");

  const freshDirectory = join(root, "fresh-agent");
  const freshState = join(root, "fresh-state");
  const fresh = await runCauseEffect(createPiCustomEndpointExtension([endpoint], freshDirectory, freshState));
  assert.deepEqual((await settings(freshDirectory)).subagents.defaultSubagentOnlyExtensions, [fresh?.path]);
  await runCauseEffect(createPiCustomEndpointExtension([], freshDirectory, freshState));
  assert.deepEqual(await settings(freshDirectory), {}, "A settings file that OpenBot made must go back to empty.");

  const withoutState = await runCauseEffect(createPiCustomEndpointExtension([endpoint], agentDirectory));
  assert.ok(withoutState, "A client with no state folder must still get an extension.");
  assert.equal(
    new Map(Object.entries(withoutState.environment)).get(FILE_VARIABLE),
    undefined,
    "A temporary extension must not save the key.",
  );
  await withoutState.close().pipe(runCauseEffect);

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}
