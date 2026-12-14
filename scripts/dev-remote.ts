import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { createInterface, emitKeypressEvents } from "node:readline";
import { fileURLToPath } from "node:url";
import { createOpenBotLogger } from "@openbot/logging";
import { z } from "zod";
import { developmentInstanceIdForWorktree, developmentUserDataName } from "../src/main/development-profile";
import { devInstanceRegistryDirectory } from "./dev-automation/instance-registry";
import { readDevStackRecords } from "./dev-automation/stack-registry";
import { resolveDevelopmentAppDataRoot } from "./development-state-paths";

const logger = createOpenBotLogger("dev-remote");

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const USAGE = [
  "Usage: bun run dev:remote <ssh host> [issue number | branch | remote worktree path] [--root=<remote worktree folder>] [--dry-run]",
  "       bun run dev:remote <ssh host> --prune [--root=<remote worktree folder>] [--dry-run]",
].join("\n");
const DEFAULT_REMOTE_ROOT = "~/.t3/worktrees/openbot";
const T3_STATE_DATABASE = '"file:$HOME/.t3/userdata/statev2.sqlite?mode=ro"';
const OPEN_THREADS_QUERY = [
  "select title, json_extract(payload_json, '$.worktreePath') as worktree",
  "from orchestration_v2_projection_threads",
  "where deleted_at is null and archived_at is null",
  "and json_extract(payload_json, '$.worktreePath') is not null",
  "and coalesce(json_extract(payload_json, '$.lineage.relationshipToParent'), '') <> 'subagent'",
  "and coalesce(json_extract(payload_json, '$.lineage.sideChat'), 0) <> 1",
  "and coalesce(json_extract(payload_json, '$.settledOverride'), '') <> 'settled'",
  "and (json_extract(payload_json, '$.settledOverride') = 'unsettled' or json_extract(payload_json, '$.settledAt') is null)",
  "order by updated_at desc",
].join(" ");
const openThreadsSchema = z.array(z.object({ title: z.string(), worktree: z.string() }));
const SYNC_DEBOUNCE_MS = 150;
const SSH_OPTIONS = [
  "-o",
  "BatchMode=yes",
  "-o",
  "ServerAliveInterval=15",
  "-o",
  "ServerAliveCountMax=4",
  "-o",
  "ControlMaster=auto",
  "-o",
  "ControlPath=/tmp/openbot-dev-remote-%C",
  "-o",
  "ControlPersist=60",
];
const MIRROR_EXCLUDES = [
  ".git",
  "node_modules",
  ".openbot",
  ".openbot-build",
  ".wrangler",
  "out-dev-app",
  "out-dev-test-client",
  ".env.keys",
  "/apps/mobile/ios",
  "/apps/mobile/android",
  ".expo",
];
const REMOTE_WATCHER = `
const { watch } = require("node:fs");
const skipped = /(^|\\/)(\\.git|node_modules|\\.openbot|\\.openbot-build|\\.wrangler|out-dev-app|out-dev-test-client|\\.expo)(\\/|$)|^apps\\/mobile\\/(ios|android)\\//;
watch(".", { recursive: true }, (_event, file) => {
  if (file && !skipped.test(file)) process.stdout.write(file + "\\n");
});
`;

interface RemoteInvocation {
  host: string;
  selector: string | null;
  root: string;
  prune: boolean;
  dryRun: boolean;
}

interface RemoteWorktree {
  path: string;
  branch: string;
}

export function parseRemoteInvocation(args: string[]): RemoteInvocation {
  const positional = args.filter((argument) => !argument.startsWith("--"));
  const unknown = args.find(
    (argument) =>
      argument.startsWith("--") &&
      argument !== "--dry-run" &&
      argument !== "--prune" &&
      !argument.startsWith("--root="),
  );
  if (unknown) throw new Error(`Unknown option: ${unknown}.\n${USAGE}`);
  const prune = args.includes("--prune");
  const [host, selector] = positional;
  if (!host || positional.length > 2 || (prune && selector !== undefined)) throw new Error(USAGE);
  if (!/^[A-Za-z0-9_.@-]+$/u.test(host) || host.startsWith("-")) {
    throw new Error("The SSH host name has characters that are not permitted.");
  }
  const root = args.find((argument) => argument.startsWith("--root="))?.slice("--root=".length) ?? DEFAULT_REMOTE_ROOT;
  return { host, selector: selector ?? null, root, prune, dryRun: args.includes("--dry-run") };
}

function shellQuote(value: string): string {
  return `'${value.replaceAll("'", `'\\''`)}'`;
}

function remotePath(value: string): string {
  return value.startsWith("~/") ? `"$HOME"/${shellQuote(value.slice(2))}` : shellQuote(value);
}

function remoteLoginCommand(command: string): string {
  return `exec "$SHELL" -lic ${shellQuote(command)}`;
}

function runRemote(host: string, command: string): string {
  const result = spawnSync("ssh", [...SSH_OPTIONS, host, remoteLoginCommand(command)], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 60_000,
  });
  if (result.error) throw new Error(`Could not run ssh: ${result.error.message}`);
  if (result.status !== 0) {
    throw new Error(`The command on ${host} failed with code ${result.status ?? "unknown"}.\n${result.stderr.trim()}`);
  }
  return result.stdout;
}

export function parseWorktrees(porcelain: string): RemoteWorktree[] {
  return porcelain.split(/\n\n+/u).flatMap((block) => {
    const path = /^worktree (.+)$/mu.exec(block)?.[1];
    const branch = /^branch refs\/heads\/(.+)$/mu.exec(block)?.[1];
    return path && branch ? [{ path, branch }] : [];
  });
}

export function selectWorktree(worktrees: RemoteWorktree[], selector: string): RemoteWorktree {
  const issueNumber = /^#?(\d+)$/u.exec(selector)?.[1];
  const matches = issueNumber
    ? worktrees.filter((worktree) => worktree.branch.endsWith(`-${issueNumber}`))
    : worktrees.filter((worktree) => worktree.branch === selector);
  const [match] = matches;
  if (matches.length === 1 && match) return match;
  const subject = issueNumber ? `a branch of issue #${issueNumber}` : `the branch ${selector}`;
  if (!match) throw new Error(`No worktree on the host has ${subject}.`);
  const list = matches.map((worktree) => `- ${worktree.branch} (${worktree.path})`).join("\n");
  throw new Error(`More than one worktree has ${subject}. Give the branch or the path:\n${list}`);
}

function listRemoteWorktrees(host: string, root: string): string {
  return runRemote(
    host,
    `for d in ${remotePath(root)}/*/; do git -C "$d" worktree list --porcelain 2>/dev/null && exit 0; done; exit 3`,
  );
}

export function worktreeNames(porcelain: string): Set<string> {
  return new Set(
    [...porcelain.matchAll(/^worktree (.+)$/gmu)].flatMap((match) => (match[1] ? [basename(match[1])] : [])),
  );
}

interface WorktreeChoice {
  label: string;
  path: string;
}

function readOpenThreads(host: string): z.infer<typeof openThreadsSchema> | null {
  try {
    const output = runRemote(host, `sqlite3 -readonly -json ${T3_STATE_DATABASE} ${shellQuote(OPEN_THREADS_QUERY)}`);
    const parsed = openThreadsSchema.safeParse(output.trim() ? JSON.parse(output) : []);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function worktreeChoices(
  worktrees: RemoteWorktree[],
  threads: z.infer<typeof openThreadsSchema> | null,
): WorktreeChoice[] {
  const paths = new Set(worktrees.map((worktree) => worktree.path));
  const rows = threads
    ? threads.flatMap((thread) => (paths.has(thread.worktree) ? [{ path: thread.worktree, detail: thread.title }] : []))
    : worktrees.map((worktree) => ({ path: worktree.path, detail: worktree.branch }));
  const width = Math.max(0, ...rows.map((row) => basename(row.path).length));
  return rows.map((row) => ({ label: `${basename(row.path).padEnd(width)} | ${row.detail}`, path: row.path }));
}

export function visibleWindow(count: number, selected: number, height: number): { start: number; end: number } {
  const size = Math.max(1, Math.min(count, height));
  const start = Math.min(Math.max(0, selected - size + 1), Math.max(0, count - size), selected);
  return { start, end: start + size };
}

function pickChoice(title: string, labels: string[]): Promise<number> {
  const input = process.stdin;
  const output = process.stdout;
  if (!input.isTTY || !output.isTTY) {
    return Promise.reject(
      new Error(`${title}\n${labels.map((label) => `- ${label}`).join("\n")}\nGive one as an argument.`),
    );
  }
  let selected = 0;
  let drawnLines = 0;
  const render = (): void => {
    const width = Math.max(20, (output.columns || 80) - 3);
    const { start, end } = visibleWindow(labels.length, selected, Math.max(3, (output.rows || 24) - 3));
    if (drawnLines > 0) output.write(`\u001b[${drawnLines}A`);
    const lines = labels.slice(start, end).map((label, offset) => {
      const text = label.length > width ? `${label.slice(0, width - 1)}…` : label;
      return start + offset === selected ? `\u001b[36m❯ ${text}\u001b[39m` : `  ${text}`;
    });
    if (labels.length > end - start) lines.push(`\u001b[2m  ${selected + 1}/${labels.length}\u001b[22m`);
    for (const line of lines) output.write(`\u001b[2K${line}\n`);
    drawnLines = lines.length;
  };
  output.write(`${title} \u001b[2m(↑/↓, Enter, Esc)\u001b[22m\n\u001b[?25l`);
  render();
  emitKeypressEvents(input);
  input.setRawMode(true);
  input.resume();
  return new Promise((resolvePick, rejectPick) => {
    const finish = (choice: number | null): void => {
      input.off("keypress", onKey);
      input.setRawMode(false);
      input.pause();
      output.write("\u001b[?25h");
      if (choice === null) rejectPick(new Error("No worktree was chosen."));
      else resolvePick(choice);
    };
    const onKey = (_text: string | undefined, key: { name?: string; ctrl?: boolean } | undefined): void => {
      if (!key) return;
      if ((key.ctrl && key.name === "c") || key.name === "escape" || key.name === "q") {
        finish(null);
        return;
      }
      if (key.name === "return") {
        finish(selected);
        return;
      }
      if (key.name === "up" || key.name === "k") selected = (selected - 1 + labels.length) % labels.length;
      else if (key.name === "down" || key.name === "j") selected = (selected + 1) % labels.length;
      else return;
      render();
    };
    input.on("keypress", onKey);
  });
}

async function pickRemoteWorktree(invocation: RemoteInvocation): Promise<string> {
  const worktrees = parseWorktrees(listRemoteWorktrees(invocation.host, invocation.root));
  const threads = readOpenThreads(invocation.host);
  if (!threads) logger.warn(`Could not read the T3 threads of ${invocation.host}. Showing its worktrees.`);
  const choices = worktreeChoices(worktrees, threads);
  const [first] = choices;
  if (!first) throw new Error(`${invocation.host} has no open T3 thread with a worktree. Give a branch or a path.`);
  const title = threads ? `Open threads on ${invocation.host}` : `Worktrees on ${invocation.host}`;
  const index = await pickChoice(
    title,
    choices.map((choice) => choice.label),
  );
  return choices[index]?.path ?? first.path;
}

function resolveRemoteWorktree(invocation: RemoteInvocation, selector: string): string {
  const path =
    selector.startsWith("/") || selector.startsWith("~/")
      ? runRemote(invocation.host, `cd ${remotePath(selector)} && test -f package.json && pwd -P`).trim()
      : selectWorktree(parseWorktrees(listRemoteWorktrees(invocation.host, invocation.root)), selector).path;
  if (!/^\/[A-Za-z0-9_./-]+$/u.test(path)) throw new Error(`The remote worktree path ${path} is not supported.`);
  return path;
}

function runLocal(command: string, args: string[], cwd: string, failure: string): void {
  const result = spawnSync(command, args, {
    cwd,
    stdio: ["ignore", "inherit", "inherit"],
    env: { ...process.env, GIT_SSH_COMMAND: ["ssh", ...SSH_OPTIONS].join(" ") },
  });
  if (result.status !== 0) throw new Error(failure);
}

function mirrorFolder(host: string): string {
  return join(dirname(devInstanceRegistryDirectory()), "dev-remote", host);
}

function mirrorReference(host: string, name: string): string {
  return `refs/dev-remote/${host}/${name}`;
}

function mirrorProfile(mirror: string): string {
  return resolve(
    resolveDevelopmentAppDataRoot(process.platform, process.env),
    developmentUserDataName("app", developmentInstanceIdForWorktree(mirror)),
  );
}

function localMirrorNames(host: string): Set<string> {
  const folder = mirrorFolder(host);
  const folders = existsSync(folder)
    ? readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? [entry.name] : []))
    : [];
  const prefix = mirrorReference(host, "");
  const references = spawnSync("git", ["for-each-ref", "--format=%(refname)", prefix], {
    cwd: projectRoot,
    encoding: "utf8",
  })
    .stdout.split("\n")
    .flatMap((reference) => (reference.startsWith(prefix) ? [reference.slice(prefix.length)] : []));
  return new Set([...folders, ...references]);
}

function pruneMirrors(invocation: RemoteInvocation): void {
  const remoteNames = worktreeNames(listRemoteWorktrees(invocation.host, invocation.root));
  if (remoteNames.size === 0)
    throw new Error(`Could not read the worktrees of ${invocation.host}. Nothing was removed.`);
  const running = new Set(readDevStackRecords().map((record) => resolve(record.projectRoot)));
  const stale = [...localMirrorNames(invocation.host)].filter((name) => !remoteNames.has(name));
  if (stale.length === 0) {
    logger.info(`Each mirror of ${invocation.host} still has its worktree there. Nothing to remove.`);
    return;
  }
  for (const name of stale) {
    const mirror = join(mirrorFolder(invocation.host), name);
    const profile = mirrorProfile(mirror);
    if (running.has(mirror)) {
      logger.warn(`Skipping ${name}: its dev app runs. Stop it, then prune again.`);
      continue;
    }
    if (invocation.dryRun) {
      logger.info(`Would remove ${mirror}, its ref and the profile ${profile}.`);
      continue;
    }
    if (existsSync(mirror)) {
      const removed = spawnSync("git", ["worktree", "remove", "--force", mirror], {
        cwd: projectRoot,
        stdio: "ignore",
      });
      if (removed.status !== 0) rmSync(mirror, { recursive: true, force: true });
    }
    spawnSync("git", ["update-ref", "-d", mirrorReference(invocation.host, name)], {
      cwd: projectRoot,
      stdio: "ignore",
    });
    rmSync(profile, { recursive: true, force: true });
    logger.info(`Removed ${name}: the mirror, its ref and its dev profile.`);
  }
  if (!invocation.dryRun) spawnSync("git", ["worktree", "prune"], { cwd: projectRoot, stdio: "ignore" });
}

function prepareMirrorWorktree(host: string, worktree: string, mirror: string): void {
  const reference = mirrorReference(host, basename(worktree));
  runLocal(
    "git",
    ["fetch", "--quiet", "--no-tags", `${host}:${worktree}`, `+HEAD:${reference}`],
    projectRoot,
    `Could not fetch the commit of ${host}:${worktree}.`,
  );
  if (existsSync(join(mirror, ".git"))) {
    runLocal("git", ["reset", "--quiet", reference], mirror, `Could not move ${mirror} to the fetched commit.`);
    return;
  }
  mkdirSync(dirname(mirror), { recursive: true });
  runLocal(
    "git",
    ["worktree", "add", "--quiet", "--detach", mirror, reference],
    projectRoot,
    `Could not make the local worktree ${mirror}.`,
  );
}

function rsyncArguments(host: string, worktree: string, mirror: string): string[] {
  return [
    "-a",
    "--delete",
    ...MIRROR_EXCLUDES.map((pattern) => `--exclude=${pattern}`),
    "-e",
    ["ssh", ...SSH_OPTIONS].join(" "),
    `${host}:${worktree}/`,
    `${mirror}/`,
  ];
}

function followRemoteChanges(host: string, worktree: string, mirror: string): ChildProcess {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let pending = false;
  const sync = (): void => {
    if (running) {
      pending = true;
      return;
    }
    running = true;
    const rsync = spawn("rsync", rsyncArguments(host, worktree, mirror), { stdio: ["ignore", "ignore", "inherit"] });
    rsync.once("exit", (code) => {
      running = false;
      if (code !== 0) logger.warn(`rsync stopped with code ${code ?? "unknown"}. The next change tries again.`);
      if (pending) {
        pending = false;
        sync();
      }
    });
  };
  const watcher = spawn(
    "ssh",
    [
      ...SSH_OPTIONS,
      host,
      remoteLoginCommand(`cd ${remotePath(worktree)} && exec bun -e ${shellQuote(REMOTE_WATCHER)}`),
    ],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  if (watcher.stdout) {
    createInterface({ input: watcher.stdout }).on("line", () => {
      clearTimeout(timer);
      timer = setTimeout(sync, SYNC_DEBOUNCE_MS);
    });
  }
  watcher.once("exit", (code, signal) => {
    if (!signal)
      logger.warn(`The file watcher on ${host} stopped with code ${code ?? "unknown"}. Changes do not sync.`);
  });
  return watcher;
}

function installAndMigrate(mirror: string): void {
  const prepare =
    'import { prepareDevelopmentEnvironment } from "./scripts/prepare-dev-environment.ts"; prepareDevelopmentEnvironment();';
  runLocal(
    process.execPath,
    ["-e", prepare],
    mirror,
    `Could not install the dependencies and migrations in ${mirror}.`,
  );
}

async function main(): Promise<void> {
  const invocation = parseRemoteInvocation(process.argv.slice(2).filter((argument) => argument !== "--"));
  if (invocation.prune) {
    pruneMirrors(invocation);
    return;
  }
  const worktree = resolveRemoteWorktree(invocation, invocation.selector ?? (await pickRemoteWorktree(invocation)));
  const mirror = join(mirrorFolder(invocation.host), basename(worktree));
  logger.info(`Remote worktree: ${invocation.host}:${worktree}`);
  logger.info(`Local mirror: ${mirror}`);
  if (invocation.dryRun) return;

  prepareMirrorWorktree(invocation.host, worktree, mirror);
  runLocal(
    "rsync",
    rsyncArguments(invocation.host, worktree, mirror),
    mirror,
    `Could not copy the files of ${invocation.host}:${worktree}.`,
  );
  installAndMigrate(mirror);

  const watcher = followRemoteChanges(invocation.host, worktree, mirror);
  logger.info(`Changes on ${invocation.host} sync to the mirror. Do not edit the mirror: the next sync replaces it.`);
  const dev = spawn(process.execPath, ["scripts/dev-services.ts", "app", "--foreground"], {
    cwd: mirror,
    stdio: "inherit",
  });
  process.on("SIGINT", () => undefined);
  for (const signal of ["SIGTERM", "SIGHUP"] as const) {
    process.on(signal, () => {
      if (dev.exitCode === null) dev.kill("SIGTERM");
    });
  }
  dev.once("exit", (code) => {
    watcher.kill("SIGTERM");
    spawnSync("ssh", [...SSH_OPTIONS, "-O", "exit", invocation.host], { stdio: "ignore" });
    process.exit(code ?? 1);
  });
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    logger.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
