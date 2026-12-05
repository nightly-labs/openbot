import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { chmod, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-own-folder-e2e");
const SCENARIO_FLAG = "--scenario=";
const TOKEN = '{"id_token_email":"person@example.com"}';
const OTHER_TOKEN = '{"id_token_email":"other@example.com"}';

const SCENARIOS = ["copy", "fresh", "account", "abandoned", "failed"] as const;

type Scenario = (typeof SCENARIOS)[number];

const scenarioName = process.argv.find((arg) => arg.startsWith(SCENARIO_FLAG))?.slice(SCENARIO_FLAG.length);
const scenario = SCENARIOS.find((name) => name === scenarioName);

if (scenario) await runScenario(scenario);
else await runAll();

async function runAll(): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-own-folder-"));
  const report: { passed: boolean; scenarios: Scenario[] } = { passed: false, scenarios: [] };
  try {
    const unreadableFiles = process.platform !== "win32" && process.getuid?.() !== 0;
    const scenarios = SCENARIOS.filter((name) => name !== "failed" || unreadableFiles);
    for (const name of scenarios) {
      const home = join(root, name);
      await mkdir(home, { recursive: true });
      const { GEMINI_HOME: _ignored, ...env } = process.env;
      execFileSync(process.execPath, [import.meta.filename, `${SCENARIO_FLAG}${name}`], {
        env: { ...env, HOME: home, USERPROFILE: home },
        stdio: "inherit",
      });
      report.scenarios.push(name);
    }
    report.passed = true;
  } finally {
    await mkdir(OUT, { recursive: true });
    await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
    await rm(root, { recursive: true, force: true });
  }
  process.stdout.write(`PASS ${join(OUT, "report.json")}\n`);
}

async function runScenario(name: Scenario): Promise<void> {
  assert.equal(homedir(), process.env.HOME, "The scenario runs in its own home folder.");
  assert.ok(homedir().startsWith(tmpdir()), "The scenario never touches the real home folder.");
  assert.equal(process.env.GEMINI_HOME, undefined, "The scenario uses the default Gemini account.");
  const { antigravityStatePaths } = await import("../src/backend/process-confinement");
  const { requireProviderDriver } = await import("../src/backend/provider-drivers");
  const driver = requireProviderDriver("antigravity");
  const signIn = driver.signIn;
  assert.ok("kind" in signIn && signIn.kind === "acp-authenticate", "Gemini signs in with an ACP authenticate call.");
  const signInArgv = (env: NodeJS.ProcessEnv) => (typeof signIn.argv === "function" ? signIn.argv(env) : signIn.argv);
  const appDataFlag = (argv: readonly string[]) =>
    argv.find((arg) => arg.startsWith("--app-data-dir="))?.slice("--app-data-dir=".length);
  const geminiHome = join(homedir(), ".gemini");
  const own = join(geminiHome, "openbot-acp");
  const fakeCli = join(homedir(), "antigravity");
  await writeFile(fakeCli, "#!/bin/sh\necho 1.5.24\n", { mode: 0o755 });
  const startArgv = async () => {
    await Effect.runPromise(driver.resolveCli({ bundledExecutable: fakeCli }));
    return signInArgv({ ...process.env });
  };

  if (name === "copy") {
    const shared = await sharedFolder(geminiHome);
    if (process.platform !== "win32") execFileSync("mkfifo", [join(shared, "conversations", "agent.pipe")]);
    const argvFolder = appDataFlag(await startArgv());
    assert.ok(driver.signOut, "Gemini has a sign-out command.");
    const result = {
      argvFolder,
      signOutFolder: appDataFlag(driver.signOut.argv),
      token: readFileSync(join(own, "antigravity-oauth-token"), "utf8"),
      settings: existsSync(join(own, "settings.json")),
      authState: existsSync(join(own, "cache", "acp-auth-state.json")),
      database: existsSync(join(own, "conversations", "session-1.db")),
      wal: existsSync(join(own, "conversations", "session-1.db-wal")),
      brain: existsSync(join(own, "brain", "session-1", "task.md")),
      log: existsSync(join(own, "log")),
      crashes: existsSync(join(own, "crashes")),
      pipe: existsSync(join(own, "conversations", "agent.pipe")),
      staging: (await readdir(geminiHome)).filter((entry) => entry.startsWith("openbot-acp.copying")),
      sharedKept: existsSync(join(shared, "antigravity-oauth-token")) && existsSync(join(shared, "log", "cli.log")),
      sandboxWritable: antigravityStatePaths(process.env).writable.includes(own),
      sandboxProtected: antigravityStatePaths(process.env).protected.includes(join(own, "settings.json")),
      tokenAfterOtherSignIn: "",
    };
    assert.equal(result.argvFolder, "openbot-acp", "The default account starts in OpenBot's own folder.");
    assert.equal(result.signOutFolder, "openbot-acp", "Sign-out runs in OpenBot's own folder.");
    assert.equal(result.token, TOKEN, "The Gemini sign-in is copied.");
    assert.ok(result.settings && result.authState, "The sign-in method is copied.");
    assert.ok(result.database && result.wal && result.brain, "The saved Gemini sessions are copied.");
    assert.ok(!result.log && !result.crashes, "Logs and crash reports are not copied.");
    assert.ok(!result.pipe, "A pipe or socket in the shared folder is not copied.");
    assert.deepEqual(result.staging, [], "No partial copy is left.");
    assert.ok(result.sharedKept, "The shared folder stays as it was.");
    assert.ok(result.sandboxWritable && result.sandboxProtected, "The sandbox uses OpenBot's own folder.");
    await writeFile(join(shared, "antigravity-oauth-token"), OTHER_TOKEN);
    await startArgv();
    result.tokenAfterOtherSignIn = readFileSync(join(own, "antigravity-oauth-token"), "utf8");
    assert.equal(
      result.tokenAfterOtherSignIn,
      TOKEN,
      "A later sign-in of another tool does not reach OpenBot's folder.",
    );
    await saveResult(name, result);
    return;
  }

  if (name === "abandoned") {
    await sharedFolder(geminiHome);
    const abandoned = join(geminiHome, "openbot-acp.copying-999999999");
    await mkdir(join(abandoned, "conversations"), { recursive: true });
    const argvFolder = appDataFlag(await startArgv());
    const result = {
      argvFolder,
      token: readFileSync(join(own, "antigravity-oauth-token"), "utf8"),
      leftovers: (await readdir(geminiHome)).filter((entry) => entry.startsWith("openbot-acp.copying")),
    };
    assert.equal(result.argvFolder, "openbot-acp", "A copy that a stopped process left does not block the copy.");
    assert.equal(result.token, TOKEN, "The Gemini sign-in is copied after an abandoned copy.");
    assert.deepEqual(result.leftovers, [], "The copy of a stopped process is removed.");
    await saveResult(name, result);
    return;
  }

  if (name === "fresh") {
    const result = { argvFolder: appDataFlag(await startArgv()), own: existsSync(own) };
    assert.equal(result.argvFolder, "openbot-acp", "A new install starts in OpenBot's own folder.");
    assert.ok(result.own, "A new install makes OpenBot's own folder.");
    await saveResult(name, result);
    return;
  }

  if (name === "account") {
    const accountHome = join(homedir(), "account");
    await mkdir(join(accountHome, "antigravity-acp"), { recursive: true });
    const env = { ...process.env, GEMINI_HOME: accountHome };
    const result = {
      argvFolder: appDataFlag(signInArgv(env)),
      own: existsSync(join(accountHome, "openbot-acp")),
      defaultOwn: existsSync(own),
      sandboxShared: antigravityStatePaths(env).writable.includes(join(accountHome, "antigravity-acp")),
    };
    assert.equal(result.argvFolder, "antigravity-acp", "An added account keeps its folder.");
    assert.ok(!result.own && !result.defaultOwn, "An added account copies nothing.");
    assert.ok(result.sandboxShared, "The sandbox of an added account is not changed.");
    await saveResult(name, result);
    return;
  }

  const shared = await sharedFolder(geminiHome);
  const unreadable = join(shared, "conversations", "locked.db");
  await writeFile(unreadable, "locked");
  await chmod(unreadable, 0o000);
  const result = {
    argvFolder: appDataFlag(await startArgv()),
    own: existsSync(own),
    leftovers: (await readdir(geminiHome)).filter((entry) => entry.startsWith("openbot-acp")),
    sharedKept: readFileSync(join(shared, "antigravity-oauth-token"), "utf8") === TOKEN,
    sandboxAfterOtherCopy: "",
  };
  await mkdir(own, { recursive: true });
  result.sandboxAfterOtherCopy = antigravityStatePaths(process.env).writable.includes(shared)
    ? "antigravity-acp"
    : "openbot-acp";
  assert.equal(result.argvFolder, "antigravity-acp", "A failed copy keeps the shared folder.");
  assert.ok(!result.own && result.leftovers.length === 0, "A failed copy leaves no partial folder.");
  assert.ok(result.sharedKept, "A failed copy does not change the shared folder.");
  assert.equal(
    result.sandboxAfterOtherCopy,
    "antigravity-acp",
    "The run keeps its folder when another process makes OpenBot's folder later.",
  );
  await saveResult(name, result);
}

async function saveResult<Result>(name: Scenario, result: Result): Promise<void> {
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, `${name}.json`), `${JSON.stringify(result, null, 2)}\n`);
}

async function sharedFolder(geminiHome: string): Promise<string> {
  const shared = join(geminiHome, "antigravity-acp");
  for (const folder of ["cache", "conversations", join("brain", "session-1"), "log", "crashes"])
    await mkdir(join(shared, folder), { recursive: true });
  await writeFile(join(shared, "antigravity-oauth-token"), TOKEN);
  await writeFile(join(shared, "settings.json"), '{"auth":{"type":"oauth-personal"}}');
  await writeFile(join(shared, "cache", "acp-auth-state.json"), '{"methodId":"oauth-personal"}');
  await writeFile(join(shared, "conversations", "session-1.db"), "database");
  await writeFile(join(shared, "conversations", "session-1.db-wal"), "wal");
  await writeFile(join(shared, "brain", "session-1", "task.md"), "plan");
  await writeFile(join(shared, "log", "cli.log"), "log");
  await writeFile(join(shared, "crashes", "crash.txt"), "crash");
  return shared;
}
