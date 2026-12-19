import { spawn } from "node:child_process";
import { access, chmod, constants, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { type AgentSummary, DEFAULT_AGENT_DEFAULTS } from "@openbot/contracts/ipc";
import { developerInstructions } from "../src/backend/agent/developer-instructions";
import {
  agentWriteAreas,
  checkAgentFolders,
  codexSandboxConfig,
  providerWorkspace,
  workspaceWritableRoots,
} from "../src/backend/agent/workspace-sandbox";
import { resolveCodexCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";

type Expectation = { name: string; expected: boolean; actual: boolean };
type SandboxRun = { roots: readonly string[]; exitCode: number | null; output: string; written: boolean };
type RunResult =
  | { ok: boolean; skipped: string }
  | {
      ok: boolean;
      cliVersion: string;
      systemFolder: string | null;
      roots: readonly string[];
      runtimeWorkspaceRoots: readonly string[];
      before: SandboxRun;
      after: SandboxRun;
    }
  | { ok: false; error: string };

const outputIndex = process.argv.indexOf("--output");
const outputRoot = resolve(
  (outputIndex >= 0 ? process.argv[outputIndex + 1] : undefined) ?? ".openbot-build/codex-unwritable-folder",
);
await mkdir(outputRoot, { recursive: true });
const expectations: Expectation[] = [];

if (process.platform !== "linux") {
  await writeReport({ ok: true, skipped: "The Codex bubblewrap sandbox runs only on Linux." });
  process.exit(0);
}
if (process.getuid?.() === 0) {
  await writeReport({
    ok: true,
    skipped: "A folder mode does not stop root, so the test needs a user that is not root.",
  });
  process.exit(0);
}

const runRoot = await mkdtemp(join(outputRoot, "run-"));
const workspace = join(runRoot, "workspace");
const shared = join(runRoot, "Shared");
const writableFolder = join(runRoot, "writable");
const lockedFolder = join(runRoot, "locked");
for (const folder of [workspace, shared, writableFolder, lockedFolder]) await mkdir(folder, { recursive: true });
await chmod(lockedFolder, 0o555);
const systemFolder = await firstUnwritableSystemFolder();
const addedFolders = [writableFolder, lockedFolder, ...(systemFolder ? [systemFolder] : [])];

const agent: AgentSummary = {
  id: "codex-unwritable-folder-e2e",
  name: "Tester",
  title: "",
  description: "",
  notifications: false,
  model: "gpt-6.3-astra",
  reasoningEffort: "medium",
  threadId: null,
  preview: "",
  updatedAt: null,
  avatarSeed: "tester",
  avatarHue: null,
  avatarUrl: null,
  access: "workspace",
  provider: "codex",
  workspacePath: workspace,
  additionalFolders: addedFolders,
};

try {
  const cli = await runCauseEffect(resolveCodexCli());
  const codexHome = join(runRoot, "codex-home");
  await mkdir(codexHome, { recursive: true });
  await runCauseEffect(checkAgentFolders(agent));
  const writeAreas = agentWriteAreas([agent], shared);
  const config = await runCauseEffect(codexSandboxConfig(agent, shared, writeAreas));
  const roots = config.sandbox_workspace_write?.writable_roots ?? [];
  const { runtimeWorkspaceRoots } = await runCauseEffect(providerWorkspace(agent, "codex", shared, writeAreas));
  const unfiltered = workspaceWritableRoots(agent, shared);
  const instructions = () => developerInstructions(agent, shared, [], runRoot, DEFAULT_AGENT_DEFAULTS);
  const mixed = instructions();

  const before = await runSandbox(cli.executable, codexHome, unfiltered, "before.txt");
  await chmod(lockedFolder, 0o755);
  await runCauseEffect(checkAgentFolders(agent));
  const unlocked = instructions();
  await rm(join(runRoot, "locked"), { recursive: true, force: true });
  await mkdir(lockedFolder);
  await chmod(lockedFolder, 0o555);
  await runCauseEffect(checkAgentFolders(agent));
  const after = await runSandbox(cli.executable, codexHome, roots, "after.txt");

  expectations.push(
    {
      name: "only the writable folder is listed for edits",
      expected: true,
      actual: mixed.includes(`folders to work in: ${writableFolder}. You can change files`),
    },
    {
      name: "the locked folder stays visible as read-only",
      expected: true,
      actual:
        mixed.includes(`Do not request approval for these folders.\n${lockedFolder}`) &&
        !mixed.includes("the folders the user gave you,"),
    },
    {
      name: "the instructions follow restored write access",
      expected: true,
      actual: unlocked.includes(`folders to work in: ${writableFolder}, ${lockedFolder}. You can change files`),
    },
    { name: "roots keep the workspace", expected: true, actual: roots.includes(workspace) },
    { name: "roots keep the shared folder", expected: true, actual: roots.includes(shared) },
    { name: "roots keep the writable added folder", expected: true, actual: roots.includes(writableFolder) },
    { name: "roots leave out the locked added folder", expected: false, actual: roots.includes(lockedFolder) },
    {
      name: "roots leave out the system folder",
      expected: false,
      actual: systemFolder !== null && roots.includes(systemFolder),
    },
    {
      name: "workspace roots leave out the locked added folder",
      expected: false,
      actual: runtimeWorkspaceRoots.includes(lockedFolder),
    },
    {
      name: "workspace roots leave out the system folder",
      expected: false,
      actual: systemFolder !== null && runtimeWorkspaceRoots.includes(systemFolder),
    },
    {
      name: "workspace roots keep the writable added folder",
      expected: true,
      actual: runtimeWorkspaceRoots.includes(writableFolder),
    },
    { name: "unfiltered roots stop the command", expected: false, actual: before.exitCode === 0 },
    { name: "filtered roots run the command", expected: true, actual: after.exitCode === 0 && after.written },
    {
      name: "filtered roots make nothing in the locked folder",
      expected: false,
      actual: await exists(join(lockedFolder, ".git")),
    },
  );
  const ok = expectations.every((expectation) => expectation.expected === expectation.actual);
  await writeReport({ ok, cliVersion: cli.version, systemFolder, roots, runtimeWorkspaceRoots, before, after });
  if (!ok) process.exitCode = 1;
} catch (error) {
  await writeReport({ ok: false, error: error instanceof Error ? error.message : String(error) });
  process.exitCode = 1;
} finally {
  await chmod(lockedFolder, 0o755).catch(() => undefined);
  await rm(runRoot, { recursive: true, force: true });
}

async function runSandbox(
  executable: string,
  codexHome: string,
  roots: readonly string[],
  fileName: string,
): Promise<SandboxRun> {
  const path = join(workspace, fileName);
  const run = await runProcess(
    executable,
    [
      "sandbox",
      "-c",
      'sandbox_mode="workspace-write"',
      "-c",
      `sandbox_workspace_write.writable_roots=${JSON.stringify(roots)}`,
      "--",
      "sh",
      "-c",
      'printf ok > "$1"',
      "sh",
      path,
    ],
    { cwd: workspace, env: { ...process.env, CODEX_HOME: codexHome } },
  );
  const written = await readFile(path, "utf8").then(
    (text) => text === "ok",
    () => false,
  );
  return { roots, exitCode: run.exitCode, output: run.output.trim(), written };
}

async function firstUnwritableSystemFolder(): Promise<string | null> {
  for (const folder of ["/usr/share/doc", "/usr/share", "/opt"]) {
    if (!(await exists(folder)) || (await isWritable(folder)) || (await exists(join(folder, ".git")))) continue;
    return folder;
  }
  return null;
}

function exists(path: string): Promise<boolean> {
  return access(path).then(
    () => true,
    () => false,
  );
}

function isWritable(path: string): Promise<boolean> {
  return access(path, constants.W_OK).then(
    () => true,
    () => false,
  );
}

async function writeReport(result: RunResult): Promise<void> {
  const report = { ...result, platform: process.platform, expectations };
  const path = join(outputRoot, "report.json");
  await writeFile(path, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\nReport: ${path}\n`);
}

function runProcess(
  command: string,
  args: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv },
): Promise<{ exitCode: number | null; output: string }> {
  return new Promise((done, fail) => {
    const child = spawn(command, args, { ...options, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
    });
    child.stderr.on("data", (chunk) => {
      output += chunk;
    });
    child.on("error", fail);
    child.on("close", (exitCode) => done({ exitCode, output }));
  });
}
