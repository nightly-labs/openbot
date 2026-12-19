import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parse } from "yaml";

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
type JsonObject = { [key: string]: JsonValue };

type ScenarioResult = {
  name: string;
  passed: boolean;
  details: string;
};

type AgyResponse = {
  exitCode?: number;
  stdout?: string;
  stderr?: string;
  nextHead?: string;
  receipt?: "missing" | "stale";
  cancel?: "parent" | "child" | "timeout" | "head-read";
};

type StubState = {
  pr: { baseSha: string; headSha: string; title: string; body: string };
  comments: JsonObject[];
  permissions: { [login: string]: string };
  permissionReads: string[];
  agyResponses: AgyResponse[];
  agyCalls: JsonObject[];
  postedComments: string[];
  deletedCommentIds: string[];
  statuses: JsonObject[];
};

const REPO_ROOT = resolve(import.meta.dirname, "..");
const RUNNER_SOURCE = join(REPO_ROOT, "scripts", "norbiai-review.ts");
const PROMPT_SOURCE = join(REPO_ROOT, ".github", "norbiai-review-prompt.md");
const ENGLISH = "packages/i18n/src/messages/en/common.ts";
const FRENCH = "packages/i18n/src/messages/fr/common.ts";
const CHINESE = "packages/i18n/src/messages/zh-Hant/mobile/app.ts";

function isJsonObject(value: JsonValue | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toJsonValue(value: unknown): JsonValue | undefined {
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(toJsonValue).filter((entry): entry is JsonValue => entry !== undefined);
  }
  if (typeof value === "object") {
    const record: JsonObject = {};
    for (const [key, entry] of Object.entries(value)) {
      const converted = toJsonValue(entry);
      if (converted !== undefined) record[key] = converted;
    }
    return record;
  }
  return undefined;
}

function parseJsonObject(raw: string): JsonObject {
  const parsed = toJsonValue(JSON.parse(raw));
  assert(isJsonObject(parsed), "Expected JSON object");
  return parsed;
}

export function readObjectArray(value: JsonValue | undefined): JsonObject[] {
  assert(Array.isArray(value), "Expected JSON array");
  return value.map((item) => {
    assert(isJsonObject(item), "Expected JSON object entry");
    return item;
  });
}

function readStringArray(value: JsonValue | undefined): string[] {
  assert(Array.isArray(value), "Expected string array");
  return value.map((item) => {
    assert(typeof item === "string", "Expected string entry");
    return item;
  });
}

function readStateSnapshot(stateFile: string) {
  const root = parseJsonObject(readFileSync(stateFile, "utf8"));
  const agyCalls = readObjectArray(root.agyCalls).map((call) => ({
    profile: typeof call.profile === "string" ? call.profile : "",
    prompt: typeof call.prompt === "string" ? call.prompt : "",
    cwd: typeof call.cwd === "string" ? call.cwd : "",
    hasGhToken: call.hasGhToken === true,
    effort: call.effort,
    pid: call.pid,
    fallbackExit: call.fallbackExit,
  }));
  return {
    agyCalls,
    permissionReads: readStringArray(root.permissionReads),
    postedComments: readStringArray(root.postedComments),
    deletedCommentIds: readStringArray(root.deletedCommentIds),
    statuses: readObjectArray(root.statuses),
  };
}

export function git(cwd: string, args: string[]): string {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: "OpenBot Test",
      GIT_AUTHOR_EMAIL: "test@openbot.run",
      GIT_COMMITTER_NAME: "OpenBot Test",
      GIT_COMMITTER_EMAIL: "test@openbot.run",
    },
  }).trim();
}

function writeGitHubStub(binDir: string, stateFile: string): void {
  const ghPath = join(binDir, "gh");

  const ghScript = `#!/usr/bin/env bun
import { readFileSync, writeFileSync } from "node:fs";

const stateFile = ${JSON.stringify(stateFile)};
const state = JSON.parse(readFileSync(stateFile, "utf8"));
const args = process.argv.slice(2);

let method = "GET";
let endpoint = "";
let useStdin = false;
const fields = {};
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === "--method") {
    method = args[++i];
  } else if (arg === "--input") {
    useStdin = args[++i] === "-";
  } else if (arg === "-f") {
    const pair = args[++i];
    const eq = pair.indexOf("=");
    fields[pair.slice(0, eq)] = pair.slice(eq + 1);
  } else if (arg === "api" || arg === "--paginate" || arg === "--slurp") {
    continue;
  } else if (!arg.startsWith("-")) {
    endpoint = arg;
  }
}

const stdinText = useStdin ? readFileSync(0, "utf8") : "";
if (endpoint.endsWith("/pulls/42") && method === "GET") {
  if (state.agyCalls.length && state.agyResponses[0].cancel === "head-read") {
    process.kill(process.ppid, "SIGTERM");
    process.exit(1);
  }
  process.stdout.write(JSON.stringify({
    title: state.pr.title,
    body: state.pr.body,
    base: { sha: state.pr.baseSha },
    head: { sha: state.pr.headSha },
  }));
  process.exit(0);
}
if (endpoint.includes("/issues/42/comments") && method === "GET") {
  process.stdout.write(JSON.stringify([state.comments]));
  process.exit(0);
}
if (endpoint.includes("/collaborators/") && endpoint.endsWith("/permission")) {
  const match = /collaborators\\/([^/]+)\\/permission$/.exec(endpoint);
  const login = match ? match[1] : "";
  const permission = state.permissions[login] ?? "none";
  state.permissionReads.push(login);
  writeFileSync(stateFile, JSON.stringify(state));
  process.stdout.write(JSON.stringify({ permission }));
  process.exit(0);
}
if (endpoint.endsWith("/issues/42/comments") && method === "POST") {
  const payload = useStdin ? JSON.parse(stdinText) : fields;
  state.postedComments.push(payload.body);
  writeFileSync(stateFile, JSON.stringify(state, null, 2));
  process.stdout.write(JSON.stringify({ id: 9000 + state.postedComments.length }));
  process.exit(0);
}
if (endpoint.includes("/issues/comments/") && method === "DELETE") {
  const id = endpoint.split("/").pop();
  state.deletedCommentIds.push(id);
  writeFileSync(stateFile, JSON.stringify(state, null, 2));
  process.stdout.write("{}");
  process.exit(0);
}
if (endpoint.includes("/statuses/") && method === "POST") {
  state.statuses.push({ endpoint, ...fields });
  writeFileSync(stateFile, JSON.stringify(state, null, 2));
  process.stdout.write("{}");
  process.exit(0);
}
process.stderr.write("Unhandled gh call: " + args.join(" ") + "\\n");
process.exit(1);
`;

  writeFileSync(ghPath, ghScript, { mode: 0o755 });
}

function writeAgyStub(binDir: string, stateFile: string): void {
  const agyPath = join(binDir, "agy");
  const agyScript = `#!/usr/bin/env bun
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const arg = (flag) => args[args.indexOf(flag) + 1];
const settings = JSON.parse(readFileSync(arg("--settings"), "utf8"));
assert.equal(arg("--model"), "gemini-4-neon");
assert.equal(arg("--agent"), "norbiai");
const profile = readFileSync(".agents/agents/norbiai.md", "utf8");
assert(args.includes("--sandbox") && args.includes("--no-server") && args.includes("--disable-slash-commands"));
assert.equal(settings.allowNonWorkspaceAccess, false);
assert.deepEqual(settings.trustedWorkspaces, [process.cwd()]);
assert.deepEqual(settings.permissions.deny, ["write_file(*)", "read_url(*)", "execute_url(*)", "mcp(*)"]);
const policy = JSON.parse(readFileSync(".agents/hooks.json", "utf8")).norbiai.PreToolUse[0];
const blocked = new RegExp("^(" + policy.matcher + ")$");
for (const name of ["invoke_subagent", "swarm", "swarm_wait", "search_web", "open_browser_url", "browser_click_element", "run_workflow"]) {
  assert(blocked.test(name), name);
}
for (const name of ["read_file", "view_file", "grep_search", "run_command"]) assert(!blocked.test(name), name);
const decision = execFileSync("/bin/sh", ["-c", policy.hooks[0].command], { encoding: "utf8" });
assert.equal(JSON.parse(decision).decision, "deny");

const stateFile = ${JSON.stringify(stateFile)};
const state = JSON.parse(readFileSync(stateFile, "utf8"));
const rawInput = readFileSync(0, "utf8").trim();
const envelope = rawInput ? JSON.parse(rawInput) : {};
const prompt = envelope?.message?.content ?? "";
assert(Buffer.byteLength(prompt) <= 180_000);
const receipt = /Section code: ([a-f0-9-]{36})$/.exec(prompt)?.[1];
const schema = JSON.parse(readFileSync(arg("--json-schema"), "utf8"));
assert.equal(schema.required.includes("receipt"), Boolean(receipt));
if (receipt) assert(!JSON.stringify(schema).includes(receipt));
const callIndex = state.agyCalls.length;
state.agyCalls.push({
  pid: process.pid,
  effort: arg("--effort"),
  profile,
  prompt,
  cwd: process.cwd(),
  hasGhToken: Boolean(process.env.GH_TOKEN || process.env.GITHUB_TOKEN),
});
writeFileSync(stateFile, JSON.stringify(state, null, 2));

const response = state.agyResponses[callIndex] ?? state.agyResponses[state.agyResponses.length - 1];
if (!response) {
  process.stderr.write("No stub agy response configured\\n");
  process.exit(1);
}
if (response.nextHead) {
  state.pr.headSha = response.nextHead;
  writeFileSync(stateFile, JSON.stringify(state));
}
if (response.cancel === "child") process.kill(process.pid, "SIGINT");
if (response.cancel === "parent") {
  assert.equal(process.ppid, Number(process.env.REVIEW_STEP_PID));
  process.kill(process.ppid, "SIGTERM");
}
if (response.cancel && response.cancel !== "head-read") {
  setTimeout(() => {
    state.agyCalls[callIndex].fallbackExit = true;
    writeFileSync(stateFile, JSON.stringify(state));
    process.exit(1);
  }, 5000);
} else {
  if (response.stderr) process.stderr.write(response.stderr);
  if (response.stdout && receipt && response.receipt !== "missing") {
    const lines = response.stdout.trim().split("\\n").map(line => {
      const event = JSON.parse(line);
      if (event.result?.status === "SUCCESS") {
        const output = JSON.parse(event.result.response);
        output.receipt = response.receipt === "stale" ? "wrong-section" : receipt;
        event.result.response = JSON.stringify(output);
      }
      return JSON.stringify(event);
    });
    process.stdout.write(lines.join("\\n") + "\\n");
  } else if (response.stdout) process.stdout.write(response.stdout);
  process.exit(response.exitCode ?? 0);
}
`;

  writeFileSync(agyPath, agyScript, { mode: 0o755 });
}

export function makeAgyStream(output: JsonObject, toolCalls: number, tokens = 1200): string {
  const events: JsonObject[] = [];
  for (let i = 0; i < toolCalls; i += 1) {
    events.push({
      event: "step_update",
      step_update: { step_type: "tool", state: "DONE", step_index: i + 1, tool_info: {} },
    });
  }
  events.push({
    event: "result",
    result: {
      status: "SUCCESS",
      response: JSON.stringify(output),
      usage: { input_tokens: tokens, cache_read_tokens: 600, output_tokens: 100, total_tokens: tokens + 100 },
    },
  });
  return `${events.map((event) => JSON.stringify(event)).join("\n")}\n`;
}

function makeAgyErrorStream(message: string): string {
  return `${JSON.stringify({
    event: "result",
    result: {
      status: "ERROR",
      error: message,
      usage: { input_tokens: 0, cache_read_tokens: 0, output_tokens: 0 },
    },
  })}\n`;
}

function parsePostedJson(commentBody: string) {
  const match = /^(`{3,})json\r?\n([\s\S]*?)\r?\n\1(?:\r?\n|$)/m.exec(commentBody);
  assert(match?.[2], "Posted comment must contain a fenced json block");
  const data = parseJsonObject(match[2]);
  assert(isJsonObject(data.meta));
  return { data, meta: data.meta };
}

function setupRepo(rootDir: string) {
  const repoDir = join(rootDir, "repo");
  mkdirSync(join(repoDir, ".github"), { recursive: true });
  mkdirSync(join(repoDir, "scripts"), { recursive: true });
  mkdirSync(join(repoDir, "src", "feature"), { recursive: true });

  git(repoDir, ["init", "-b", "main"]);
  copyFileSync(PROMPT_SOURCE, join(repoDir, ".github", "norbiai-review-prompt.md"));
  copyFileSync(RUNNER_SOURCE, join(repoDir, "scripts", "norbiai-review.ts"));
  for (const file of [ENGLISH, FRENCH, CHINESE]) {
    mkdirSync(dirname(join(repoDir, file)), { recursive: true });
    writeFileSync(join(repoDir, file), "export const messages = {\n} as const;\n");
  }
  writeFileSync(join(repoDir, "AGENTS.md"), "ROOT_AGENTS_MUST_NOT_APPEAR\n", "utf8");
  writeFileSync(join(repoDir, "src", "feature", "AGENTS.md"), "BASE_NESTED_RULE\n", "utf8");
  writeFileSync(join(repoDir, "src", "feature", "app.ts"), "export const value = 1;\n", "utf8");
  git(repoDir, ["add", "."]);
  git(repoDir, ["commit", "-m", "base"]);
  const baseSha = git(repoDir, ["rev-parse", "HEAD"]);

  git(repoDir, ["checkout", "-b", "pr-branch"]);
  writeFileSync(join(repoDir, "src", "feature", "AGENTS.md"), "PR_TAMPERED_RULE\n", "utf8");
  writeFileSync(join(repoDir, "src", "feature", "app.ts"), "export const value = 2;\n", "utf8");
  git(repoDir, ["add", "."]);
  git(repoDir, ["commit", "-m", "commit 1"]);
  const commit1Sha = git(repoDir, ["rev-parse", "HEAD"]);

  writeFileSync(
    join(repoDir, "src", "feature", "app.ts"),
    "export const value = 3;\nexport const label = (name: string) => name.trim();\n",
  );
  writeFileSync(
    join(repoDir, "src", "feature", "[name].ts"),
    'import { label } from "./app";\nexport const show = (name: string | null) => label(name!);\n',
  );
  git(repoDir, ["add", "."]);
  git(repoDir, ["commit", "-m", "commit 2"]);
  const commit2Sha = git(repoDir, ["rev-parse", "HEAD"]);

  git(repoDir, ["checkout", "main"]);
  writeFileSync(join(repoDir, "unrelated.txt"), "main advanced\n", "utf8");
  git(repoDir, ["add", "."]);
  git(repoDir, ["commit", "-m", "advance main"]);
  const advancedBaseSha = git(repoDir, ["rev-parse", "HEAD"]);
  git(repoDir, ["checkout", "pr-branch"]);

  return { repoDir, baseSha, advancedBaseSha, commit1Sha, commit2Sha };
}

function writeReviewStep(sandbox: string) {
  const workflow = toJsonValue(parse(readFileSync(join(REPO_ROOT, ".github/workflows/norbiai-review.yml"), "utf8")));
  assert(isJsonObject(workflow) && isJsonObject(workflow.jobs) && isJsonObject(workflow.jobs.review));
  const step = readObjectArray(workflow.jobs.review.steps).find((item) => item.name === "Run NorbiAI review");
  assert(typeof step?.run === "string");
  const path = join(sandbox, "review.sh");
  writeFileSync(path, `export REVIEW_STEP_PID=$$\n${step.run}`);
  return path;
}

function runRunner(repoDir: string, binDir: string, stepPath: string, envOverrides: { [key: string]: string }) {
  const result = spawnSync("bash", ["--noprofile", "--norc", "-eo", "pipefail", stepPath], {
    cwd: repoDir,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${binDir}:${process.env.PATH ?? ""}`,
      RUNNER_TEMP: dirname(stepPath),
      GITHUB_REPOSITORY: "openbot-hub/openbot",
      GITHUB_SERVER_URL: "https://github.com",
      GITHUB_RUN_ID: "555",
      GH_TOKEN: "test-token",
      PR_NUMBER: "42",
      MODEL: "gemini-4-neon",
      TRIGGER_COMMENT_ID: "",
      FULL_REVIEW: "false",
      REVIEW_TIMEOUT_MS: "10000",
      STATUS_CONTEXT: "NorbiAI review",
      ...envOverrides,
    },
  });
  return {
    exitCode: result.status ?? 1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

function reviewComment(id: number, body: string): JsonObject {
  return {
    id,
    user: { login: "github-actions[bot]", type: "Bot" },
    author_association: "NONE",
    created_at: "2026-12-18T11:00:00Z",
    body,
  };
}

export function reviewFixture(sandbox: string, repoDir: string, baseSha: string) {
  const binDir = join(sandbox, "bin");
  mkdirSync(binDir, { recursive: true });
  const stateFile = join(sandbox, "state.json");
  const stepPath = writeReviewStep(sandbox);
  writeGitHubStub(binDir, stateFile);
  return (
    headSha: string,
    options: {
      base?: string;
      title?: string;
      body?: string;
      comments?: JsonObject[];
      responses?: AgyResponse[];
      env?: Record<string, string>;
      exitCode?: number | null;
    } = {},
  ) => {
    const state: StubState = {
      pr: {
        baseSha: options.base ?? baseSha,
        headSha,
        title: options.title ?? "Update feature",
        body: options.body ?? "",
      },
      comments: options.comments ?? [],
      permissions: { reader: "read", maintainer: "write" },
      permissionReads: [],
      agyResponses: options.responses ?? [{ stdout: makeAgyStream({ findings: [], withdrawn: [] }, 0) }],
      agyCalls: [],
      postedComments: [],
      deletedCommentIds: [],
      statuses: [],
    };
    writeFileSync(stateFile, JSON.stringify(state));
    const result = runRunner(repoDir, binDir, stepPath, {
      GITHUB_EVENT_NAME: "pull_request",
      GITHUB_SHA: headSha,
      EVENT_BASE_SHA: state.pr.baseSha,
      EVENT_HEAD_SHA: headSha,
      ...options.env,
    });
    if (options.exitCode !== null) assert.equal(result.exitCode, options.exitCode ?? 0, result.stdout + result.stderr);
    const snapshot = readStateSnapshot(stateFile);
    const posted = () => {
      assert.equal(snapshot.postedComments.length, 1, result.stdout + result.stderr);
      const { data, meta } = parsePostedJson(snapshot.postedComments[0] ?? "");
      assert.equal(data.commit, headSha);
      assert.equal(result.exitCode, data.status === "pass" ? 0 : 1);
      assert.equal(snapshot.statuses.length, 1);
      assert.equal(snapshot.statuses[0]?.context, "NorbiAI review");
      assert.equal(snapshot.statuses[0]?.state, data.status === "pass" ? "success" : "failure");
      assert(String(snapshot.statuses[0]?.endpoint).endsWith(headSha));
      return { data, meta };
    };
    return { ...snapshot, posted, stderr: result.stderr };
  };
}

function main(): void {
  const sandbox = mkdtempSync(join(tmpdir(), "norbiai-review-e2e-"));
  const results: ScenarioResult[] = [];

  try {
    const { repoDir, baseSha, advancedBaseSha, commit1Sha, commit2Sha } = setupRepo(sandbox);
    const run = reviewFixture(sandbox, repoDir, baseSha);
    writeAgyStub(join(sandbox, "bin"), join(sandbox, "state.json"));
    const commentEvent = {
      GITHUB_EVENT_NAME: "issue_comment",
      GITHUB_SHA: advancedBaseSha,
      EVENT_BASE_SHA: "",
      EVENT_HEAD_SHA: "",
    };
    const pass = { findings: [], withdrawn: [] };
    const accepted = { stdout: makeAgyStream(pass, 0) };
    const check = (name: string, details: string) => results.push({ name, passed: true, details });
    const commit = (files: Record<string, string>) => {
      for (const [file, text] of Object.entries(files)) {
        const path = join(repoDir, file);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, text);
      }
      git(repoDir, ["add", "."]);
      git(repoDir, ["commit", "-m", "Update review fixture"]);
      return git(repoDir, ["rev-parse", "HEAD"]);
    };
    const full = run(commit1Sha, { body: "Free-form description" });
    const call = full.agyCalls[0];
    assert(call);
    assert.equal(full.agyCalls.length, 1);
    assert.equal(call.hasGhToken, false);
    assert.notEqual(call.cwd, repoDir);
    assert.equal(call.effort, "medium");
    assert.equal(call.profile.trim(), git(repoDir, ["show", `${baseSha}:.github/norbiai-review-prompt.md`]));
    const profile = toJsonValue(parse(call.profile.split(/^---\s*$/m)[1] ?? ""));
    assert(isJsonObject(profile));
    assert.equal(profile.name, "norbiai");
    assert.equal(profile.excludeDefaultComponents, true);
    assert.equal(profile.commandExecutionPolicy, "sandbox");
    assert.deepEqual(profile.tools, ["read_file", "run_command", "finish"]);
    assert(call.prompt.includes("Free-form description"));
    const trusted = call.prompt.split("\n## Untrusted PR data\n")[0] ?? "";
    assert(trusted.includes("BASE_NESTED_RULE"));
    assert(!trusted.includes("ROOT_AGENTS_MUST_NOT_APPEAR"));
    assert(!trusted.includes("PR_TAMPERED_RULE"));
    assert.equal(full.posted().data.scope, "full");
    assert.equal(full.posted().meta.effort, "medium");
    assert.equal(full.posted().meta.reviewerSha, baseSha);
    assert.equal(full.posted().meta.toolCalls, 0);
    assert.equal(full.posted().meta.repeatReads, 0);
    check("full-pass-and-base-isolation", "Used base rules and a separate workspace with restricted tools.");

    const blocker = {
      id: "missing-guard",
      severity: "blocker",
      category: "bug",
      file: "src/feature/app.ts",
      line: 1,
      issue: "Missing guard for ```code``` block.",
      fix: "Check for null.",
    };
    const advisory = {
      ...blocker,
      id: "dead-wrapper",
      severity: "advisory",
      category: "delete",
      issue: "Unused wrapper.",
      fix: "Delete it.",
    };
    const withdrawn = { id: "old-fp", file: blocker.file, line: 1, reason: "Already checked at line 1." };
    const priorFailure = reviewComment(102, "<!-- norbiai-review-failure -->\nold failure");
    const blocked = run(commit2Sha, {
      comments: [reviewComment(101, full.postedComments[0] ?? ""), priorFailure],
      responses: [{ stdout: makeAgyStream({ findings: [advisory, blocker], withdrawn: [] }, 1) }],
      exitCode: 1,
    });
    const blockedReview = blocked.posted();
    assert.equal(blockedReview.data.status, "fail");
    assert.deepEqual(readObjectArray(blockedReview.data.findings), [blocker, advisory]);
    assert.deepEqual(blocked.deletedCommentIds, ["101", "102"]);
    assert.equal(blockedReview.meta.toolCalls, 1);
    check("blocker-gate-and-cleanup", "Put blockers first and removed old comments.");

    const unreadable = run(commit2Sha, {
      comments: [
        reviewComment(101, blocked.postedComments[0] ?? ""),
        reviewComment(102, "<!-- norbiai-review -->\nbroken"),
      ],
      exitCode: 1,
    });
    assert.equal(unreadable.agyCalls.length, 0);
    assert.deepEqual(unreadable.postedComments, []);
    assert.deepEqual(unreadable.deletedCommentIds, []);
    assert.equal(unreadable.statuses[0]?.state, "failure");
    check("unreadable-history", "Stopped before review when the most recent report could not be read.");

    const previous = (commit: string, findings: JsonObject[]) =>
      reviewComment(
        201,
        `<!-- norbiai-review -->\n\`\`\`\`json\n${JSON.stringify({ commit, findings, withdrawn: [withdrawn] })}\n\`\`\`\``,
      );
    const duplicate = { ...blocker, line: 2 };
    const renamed = { ...duplicate, id: "missing-guard-2" };
    const legacy = run(commit2Sha, {
      comments: [previous(commit2Sha, [blocker, duplicate])],
      responses: [{ stdout: makeAgyStream({ ...pass, findings: [blocker, renamed] }, 0) }],
      exitCode: 1,
    });
    assert(legacy.agyCalls[0]?.prompt.includes(renamed.id));
    assert.deepEqual(legacy.posted().data.findings, [blocker, renamed]);
    const duplicateOutput = run(commit2Sha, {
      responses: [{ stdout: makeAgyStream({ ...pass, findings: [blocker, duplicate] }, 0) }],
      exitCode: 1,
    });
    assert.equal(duplicateOutput.posted().data.status, "error");
    check("legacy-ids", "Kept both findings in an old report with duplicate IDs. Rejected new duplicates.");
    const rebuttal = run(commit2Sha, {
      base: advancedBaseSha,
      comments: [
        previous(commit1Sha, [blocker]),
        {
          id: 202,
          user: { login: "reader", type: "User" },
          author_association: "COLLABORATOR",
          created_at: "2026-12-18T11:05:00Z",
          body: "READ_ONLY_USER_COMMENT",
        },
        {
          id: 203,
          user: { login: "maintainer", type: "User" },
          author_association: "MEMBER",
          created_at: "2026-12-18T11:06:00Z",
          body: "missing-guard. The value cannot be null at src/feature/app.ts:1. /norbiai review",
        },
      ],
      env: { ...commentEvent, TRIGGER_COMMENT_ID: "203" },
      responses: [
        {
          stdout: makeAgyStream(
            {
              findings: [],
              withdrawn: [{ ...withdrawn, id: blocker.id, reason: "Constant at src/feature/app.ts:1 cannot be null." }],
            },
            1,
          ),
        },
      ],
    });
    const prompt = rebuttal.agyCalls[0]?.prompt ?? "";
    assert(prompt.includes(`Last reviewed commit: ${commit1Sha}`));
    assert(prompt.includes("The value cannot be null") && !prompt.includes("READ_ONLY_USER_COMMENT"));
    assert.deepEqual(rebuttal.permissionReads, ["reader", "maintainer"]);
    assert(!prompt.includes("- src/feature/AGENTS.md"));
    const rechecked = rebuttal.posted();
    assert.equal(rechecked.data.scope, "since");
    assert.equal(rechecked.data.reviewedSince, commit1Sha);
    assert.equal(rechecked.meta.reviewerSha, advancedBaseSha);
    assert.equal(rechecked.meta.effort, "high");
    assert.deepEqual(
      readObjectArray(rechecked.data.withdrawn)
        .map((item) => item.id)
        .sort(),
      ["missing-guard", "old-fp"],
    );
    check(
      "incremental-rebuttal-and-withdrawn-carry",
      "Used the new range after main advanced and checked the maintainer response.",
    );

    const notes = commit({
      "changelog.d/change.md": "### Fixed\n\n- Release note.\n",
      "apps/mobile/changelog.d/change.md": "### Fixed\n\n- Mobile release note.\n",
      [FRENCH]: 'export const messages = {\n  "common.save": "Enregistrer",\n} as const;\n',
      [CHINESE]: 'export const messages = {\n  "app.title":\n    "測試",\n} as const;\n',
      "bun.lock": "lockfile data\n",
      "src/feature/assets/icon.png": "asset data\n",
    });
    for (const options of [{ base: commit2Sha }, { comments: [previous(commit2Sha, [])] }]) {
      const skipped = run(notes, options);
      const { data, meta } = skipped.posted();
      assert.equal(skipped.agyCalls.length, 0);
      assert.equal(data.status, "pass");
      assert.deepEqual(data.withdrawn, options.comments ? [withdrawn] : []);
      assert.equal(meta.tokens, 0);
      assert.equal(meta.toolCalls, 0);
      assert.equal(meta.effort, "none");
    }
    check("skip-empty-full-and-incremental", "Published a pass with zero model calls and kept withdrawals.");

    const command = {
      id: 204,
      user: { login: "maintainer", type: "User" },
      author_association: "MEMBER",
      created_at: "2026-12-18T11:07:00Z",
      body: "/norbiai review",
    };
    const trace = join(sandbox, "same-head.trace");
    const unchanged = run(notes, {
      comments: [previous(notes, []), command],
      env: { ...commentEvent, TRIGGER_COMMENT_ID: "204", GIT_TRACE: trace },
    });
    assert.equal(unchanged.posted().data.reviewedSince, notes);
    assert.equal(unchanged.agyCalls.length, 0);
    assert.deepEqual(unchanged.permissionReads, []);
    assert.doesNotMatch(readFileSync(trace, "utf8"), /git (merge-base|diff) /);
    check("same-head", "Skipped range checks, permission reads and the model for a bare request on a clean head.");

    for (const output of [
      pass,
      { findings: [{ ...blocker, severity: "advisory" }], withdrawn: [] },
      { findings: [], withdrawn: [{ ...withdrawn, id: blocker.id }] },
    ]) {
      const stillOpen = run(notes, {
        comments: [previous(commit2Sha, [blocker]), command],
        responses: [{ stdout: makeAgyStream(output, 0) }],
        env: { ...commentEvent, TRIGGER_COMMENT_ID: "204" },
        exitCode: 1,
      });
      assert.equal(stillOpen.agyCalls.length, 1);
      assert.equal(stillOpen.agyCalls[0]?.effort, "high");
      assert(stillOpen.agyCalls[0]?.prompt.includes("BASE_NESTED_RULE"));
      assert.deepEqual(stillOpen.permissionReads, []);
      assert.equal(stillOpen.posted().data.status, "error");
      assert.deepEqual(stillOpen.deletedCommentIds, []);
    }
    check("keep-open-findings", "Kept a blocker after a change to skipped files without a rebuttal.");

    const reopened = run(notes, {
      comments: [previous(notes, [blocker]), command],
      env: { ...commentEvent, TRIGGER_COMMENT_ID: "204" },
      responses: [{ stdout: makeAgyStream({ findings: [blocker], withdrawn: [] }, 1) }],
      exitCode: 1,
    });
    assert.equal(reopened.posted().data.status, "fail");
    assert(reopened.agyCalls[0]?.prompt.includes(blocker.id));
    assert.equal(reopened.posted().meta.repeatReads, null);
    check("same-head-blocker", "Rechecked an open finding on an unchanged commit.");

    const fix = { id: blocker.id, file: FRENCH, line: 2, reason: "The message now has a value." };
    const resolution = (item: JsonObject) => ({ stdout: makeAgyStream({ ...pass, fixed: [item] }, 0) });
    const ignored = run(notes, {
      comments: [previous(commit2Sha, [blocker])],
      responses: [resolution({ ...fix, file: "changelog.d/change.md", line: 3 })],
      exitCode: 1,
    });
    assert.equal(ignored.posted().data.status, "error");
    assert.deepEqual(ignored.deletedCommentIds, []);
    const corrected = run(notes, {
      comments: [previous(commit2Sha, [{ ...blocker, file: FRENCH }])],
      responses: [resolution(fix)],
    });
    assert(corrected.agyCalls[0]?.prompt.includes("Enregistrer"));
    assert.equal(corrected.posted().data.status, "pass");
    check("resolve-skipped-file", "Showed the text correction for an open finding in a translation.");

    const unrelated = commit({
      [ENGLISH]: 'export const messages = {\n  "common.save": "Save",\n} as const;\n',
      "packages/i18n/src/messages/de/app.ts": "export const messages = loadMessages();\n",
    });
    const mixed = commit({
      "src/feature/[name].ts":
        'import { label } from "./app";\nexport const show = (name: string | null) => name === null ? "" : label(name);\n',
    });
    const mixedReview = run(mixed, { base: commit2Sha });
    const mixedPrompt = mixedReview.agyCalls[0]?.prompt ?? "";
    assert(mixedPrompt.includes("Changed files (3)"));
    assert(mixedPrompt.includes("loadMessages()") && mixedPrompt.includes("label(name)"));
    assert(mixedPrompt.includes("messages/en/common.ts"));
    assert(!/changelog\.d|bun\.lock|Enregistrer|測試|icon\.png/.test(mixedPrompt));
    assert.equal(mixedReview.posted().meta.effort, "medium");
    check("filter-only-data", "Kept English, executable translation changes and paths with Git pattern characters.");

    const callBlocker = { ...blocker, line: 2, issue: "The caller passes null to label. Calling trim then throws." };
    const followUp = [previous(notes, [callBlocker])];
    const changedFile = "src/feature/[name].ts";
    const crossFileFix = {
      id: blocker.id,
      file: changedFile,
      line: 2,
      reason: "The only caller checks for null before it calls label.",
    };
    assert.equal(git(repoDir, ["diff", notes, unrelated, "--", blocker.file, changedFile]), "");
    for (const response of [
      accepted,
      resolution(crossFileFix),
      { stdout: makeAgyStream({ ...pass, findings: [{ ...blocker, file: ENGLISH }] }, 0) },
    ]) {
      const dropped = run(unrelated, { comments: followUp, responses: [response], exitCode: 1 });
      assert.equal(dropped.posted().data.status, "error");
      assert.deepEqual(dropped.deletedCommentIds, []);
    }
    check("unrelated-push", "Kept the blocker when both the caller and the affected function stayed unchanged.");
    for (const response of [
      accepted,
      { stdout: makeAgyStream({ ...pass, findings: [{ ...blocker, severity: "advisory" }] }, 0) },
      resolution({ ...crossFileFix, id: "another-id" }),
      resolution({ ...crossFileFix, file: blocker.file }),
      resolution({ ...crossFileFix, file: "src/feature" }),
      resolution({ ...crossFileFix, line: 1 }),
      resolution({ ...crossFileFix, file: ENGLISH, line: 1 }),
      { stdout: makeAgyStream({ ...pass, findings: [blocker], fixed: [crossFileFix] }, 0) },
    ]) {
      const dropped = run(mixed, { comments: followUp, responses: [response], exitCode: 1 });
      assert.equal(dropped.posted().data.status, "error");
      assert.deepEqual(dropped.deletedCommentIds, []);
      assert(
        dropped.agyCalls[0]?.prompt.includes('"current_line":"export const label = (name: string) => name.trim();"'),
      );
    }
    const forced = run(mixed, {
      comments: followUp,
      env: { FULL_REVIEW: "true" },
      responses: [resolution({ ...crossFileFix, file: blocker.file })],
      exitCode: 1,
    });
    assert.equal(forced.posted().data.status, "error");
    assert.deepEqual(forced.deletedCommentIds, []);
    const replaced = run(unrelated, {
      comments: followUp,
      env: { FULL_REVIEW: "true" },
      responses: [{ stdout: makeAgyStream({ ...pass, findings: [{ ...blocker, file: ENGLISH }] }, 0) }],
      exitCode: 1,
    });
    assert.equal(replaced.posted().data.status, "error");
    assert.deepEqual(replaced.deletedCommentIds, []);
    check("invalid-citation", "Required evidence even when a push fixed the bug or the review covered all changes.");

    const fixed = run(mixed, { comments: followUp, responses: [resolution(crossFileFix)] });
    assert.equal(fixed.posted().data.status, "pass");
    assert.deepEqual(fixed.posted().data.fixed, [crossFileFix]);
    assert.deepEqual(fixed.deletedCommentIds, ["201"]);
    const next = run(mixed, { comments: [reviewComment(202, fixed.postedComments[0] ?? "")] });
    assert.equal(next.agyCalls.length, 0);
    assert.deepEqual(next.posted().data.withdrawn, [withdrawn]);
    assert.equal(next.posted().data.fixed, undefined);
    const incomplete = run(mixed, {
      comments: [previous(notes, [blocker, { ...blocker, id: "another-issue" }])],
      responses: [resolution(crossFileFix)],
      exitCode: 1,
    });
    assert.equal(incomplete.posted().data.status, "error");
    assert.deepEqual(incomplete.deletedCommentIds, []);
    check("fix-evidence", "Checked each ID separately and accepted a fix at a changed line in a different file.");

    const withCallerFrom = (sha: string) =>
      commit({ [changedFile]: `${git(repoDir, ["show", `${sha}:${changedFile}`])}\n` });
    const unsafe = withCallerFrom(notes);
    const restored = withCallerFrom(mixed);
    const reverted = run(restored, {
      base: mixed,
      comments: [previous(unsafe, [callBlocker])],
      env: { FULL_REVIEW: "true" },
      responses: [resolution(crossFileFix)],
    });
    assert.equal(git(repoDir, ["diff", mixed, restored]), "");
    assert.equal(reverted.posted().data.status, "pass");
    check("restored-caller", "Accepted a caller restored to its base version during a full review.");

    const origin = join(sandbox, "prior");
    git(repoDir, ["clone", "--quiet", "--no-hardlinks", repoDir, origin]);
    git(origin, ["checkout", "--quiet", "--detach", unsafe]);
    git(origin, ["commit", "--quiet", "--allow-empty", "-m", "Previous review"]);
    const oldHead = git(origin, ["rev-parse", "HEAD"]);
    git(repoDir, ["remote", "add", "origin", origin]);
    assert.notEqual(spawnSync("git", ["cat-file", "-e", oldHead], { cwd: repoDir }).status, 0);
    const recovered = run(restored, {
      base: mixed,
      comments: [previous(oldHead, [callBlocker])],
      responses: [resolution(crossFileFix)],
    });
    assert.equal(recovered.posted().data.status, "pass");
    assert.equal(git(repoDir, ["cat-file", "-t", oldHead]), "commit");
    const missing = run(restored, {
      comments: [previous("a".repeat(40), [callBlocker])],
      responses: [resolution(crossFileFix)],
      exitCode: 1,
    });
    assert.match(String(missing.posted().data.error), /Cannot fetch the previous review commit/);
    assert.deepEqual(missing.deletedCommentIds, []);
    check("rebase", "Fetched the prior commit from a local origin. Kept the report when the commit was unavailable.");

    const rebutted = { ...withdrawn, id: blocker.id };
    for (const [body, line, valid] of [
      ["I agree with this change.", 1, false],
      ["another-missing-guard src/feature/app.ts:1", 1, false],
      ["missing-guard other/src/feature/app.ts:1", 1, false],
      ["missing-guard src/feature/app.ts:12", 1, false],
      ["missing-guard src/feature/app.ts:12", 12, false],
      ["`missing-guard` cannot be null at `src/feature/app.ts:1`.", 1, true],
    ] as const) {
      const answer = run(mixed, {
        comments: [previous(mixed, [blocker]), { ...command, body }],
        responses: [{ stdout: makeAgyStream({ ...pass, withdrawn: [{ ...rebutted, line }] }, 1) }],
        exitCode: valid ? 0 : 1,
      });
      assert.equal(answer.posted().data.status, valid ? "pass" : "error");
      assert.deepEqual(answer.deletedCommentIds, valid ? ["201"] : []);
    }
    check("rebuttal-reference", "Required the same ID and an existing code reference in an authorized comment.");

    const sensitive = commit({ "src/main/ipc/handler.ts": "export const enabled = false;\n" });
    const risky = run(sensitive, { base: mixed });
    assert.equal(risky.agyCalls[0]?.effort, "high");
    assert.equal(risky.posted().meta.effort, "high");
    const requested = run(notes, {
      comments: [previous(commit2Sha, [])],
      env: { FULL_REVIEW: "true" },
      body: [
        "## What changed",
        "Keep the reason for the change.",
        "## Verification",
        "SKIP_CHECKLIST",
        "## Risk and security impact",
        "Keep the risk.",
        "## Screenshots",
        "SKIP_IMAGE",
        "## Approvability",
        "Keep the reason for the exception.",
        "## Council vote",
        "SKIP_VOTE",
      ].join("\r\n"),
    });
    assert.equal(requested.posted().data.scope, "full");
    assert.equal(requested.agyCalls[0]?.effort, "high");
    const description = requested.agyCalls[0]?.prompt ?? "";
    assert(description.includes("Keep the reason for the change."));
    assert(description.includes("Keep the risk."));
    assert(description.includes("Keep the reason for the exception."));
    assert(!description.includes("SKIP_"));
    check("review-context", "Kept PR intent, risks and exceptions without the checklist, images and votes.");
    check("high-effort", "Selected high effort for IPC and an explicit full review.");

    const large = commit({
      "src/feature/big-a.txt": "a".repeat(150_000),
      "src/feature/big-b.txt": `${"b".repeat(85_000)}\nBearer FICTITIOUS_TEST_VALUE\nconst password = "FICTITIOUS TEST VALUE";\nconst token: string = getToken();\n`,
      "src/feature/big-c.txt": "c".repeat(85_000),
    });
    const unrelatedRead = {
      stdout: [
        JSON.stringify({
          event: "step_update",
          step_update: {
            step_index: 1,
            step_type: "tool",
            state: "DONE",
            tool_name: "read_file",
            tool_info: { parameters: { Path: "unrelated.txt" } },
          },
        }),
        makeAgyStream(pass, 0),
      ].join("\n"),
    };
    const complete = run(large, {
      base: sensitive,
      title: "Bearer FICTITIOUS_TITLE",
      body: "token=FICTITIOUS_BODY",
      comments: [{ ...command, body: "password=FICTITIOUS_COMMENT" }],
      responses: [unrelatedRead, accepted],
    });
    assert.equal(complete.agyCalls.length, 2);
    const prompts = complete.agyCalls.map((item) => item.prompt);
    assert(complete.agyCalls.every((item) => item.effort === "high" && !item.hasGhToken));
    assert(prompts[0]?.includes("Review section 1 of 2") && prompts[1]?.includes("Review section 2 of 2"));
    assert(prompts[0]?.includes("a".repeat(150_000)));
    assert(prompts[1]?.includes("b".repeat(85_000)) && prompts[1]?.includes("c".repeat(85_000)));
    assert(!prompts[1]?.includes("a".repeat(100)));
    const reviewed = complete.posted();
    assert.equal(reviewed.meta.tokens, 2600);
    assert.equal(reviewed.meta.toolCalls, 1);
    assert.equal(reviewed.meta.sections, 2);
    assert.equal(reviewed.meta.completed, 2);
    assert.equal(reviewed.data.status, "pass");
    check("all-diff-sections", "Sent each file inline even after a successful read of an unrelated file.");
    assert(!prompts.join("").includes("FICTITIOUS"));
    assert(prompts[1]?.includes("Bearer [REDACTED]"));
    assert(prompts[1]?.includes('const password = "[REDACTED]";'));
    assert(prompts[1]?.includes("const token: string = getToken();"));
    check("prompt-redaction", "Masked secrets in a large patch, the PR and a maintainer response. Kept the type.");

    const repeatedRead = run(large, { base: sensitive, responses: [unrelatedRead, unrelatedRead] });
    assert.equal(repeatedRead.posted().meta.repeatReads, 1);
    const partialReads = run(large, {
      base: sensitive,
      responses: [unrelatedRead, { stdout: makeAgyStream(pass, 1) }],
    });
    assert.equal(partialReads.posted().meta.repeatReads, 0);
    check("section-reads", "Counted identical reads across sections and kept the count for a mix of tools.");

    for (const receipt of ["missing", "stale"] as const) {
      const unconfirmed = run(large, {
        comments: [previous(sensitive, [])],
        responses: [unrelatedRead, { ...accepted, receipt }],
        exitCode: 1,
      });
      assert.equal(unconfirmed.posted().data.status, "error");
      assert.match(String(unconfirmed.posted().data.error), /end of the section/);
      assert.equal(unconfirmed.posted().meta.completed, 1);
      assert.deepEqual(unconfirmed.deletedCommentIds, []);
    }
    const codes = prompts.map((prompt) => prompt.split("Section code: ").at(-1));
    assert.notEqual(codes[0], codes[1]);
    for (const code of codes) assert(code && !complete.postedComments[0]?.includes(code));
    check("section-receipt", "Rejected missing and incorrect end codes after a successful tool call.");

    const incompleteReview = run(large, {
      comments: [previous(sensitive, [])],
      responses: [unrelatedRead, { stdout: makeAgyStream({}, 0) }],
      exitCode: 1,
    });
    const stoppedAtSecond = incompleteReview.posted();
    assert.equal(stoppedAtSecond.data.status, "error");
    assert.equal(stoppedAtSecond.meta.completed, 1);
    assert.equal(stoppedAtSecond.meta.sections, 2);
    assert.equal(stoppedAtSecond.meta.tokens, 2600);
    assert.equal(stoppedAtSecond.meta.toolCalls, 1);
    assert.deepEqual(incompleteReview.deletedCommentIds, []);
    const superseded = run(large, { base: sensitive, responses: [{ ...unrelatedRead, nextHead: notes }] });
    assert.equal(superseded.agyCalls.length, 1);
    assert.deepEqual(superseded.postedComments, []);
    assert.deepEqual(superseded.statuses, []);
    check(
      "incomplete-section",
      "Preserved the previous report on failure and stopped before the next section on a new head.",
    );

    const lateBlocker = { ...blocker, file: "src/feature/big-c.txt" };
    const rejection = { stdout: makeAgyStream({ ...pass, findings: [lateBlocker] }, 1) };
    const displaced = run(large, {
      comments: [previous(sensitive, [blocker])],
      responses: [accepted, rejection],
      exitCode: 1,
    });
    assert.equal(displaced.posted().data.status, "error");
    assert.equal(displaced.agyCalls.length, 1);
    assert.deepEqual(displaced.deletedCommentIds, []);
    check("section-history", "Stopped before a later section could reuse a missing blocker ID.");
    for (const responses of [
      [unrelatedRead, rejection],
      [rejection, accepted],
      [rejection, rejection],
    ]) {
      const result = run(large, { base: sensitive, responses, exitCode: 1 });
      assert.equal(result.agyCalls.length, 2);
      assert.equal(result.posted().data.status, "fail");
      assert.deepEqual(result.posted().data.findings, [lateBlocker]);
    }
    const anotherLocation = { ...lateBlocker, file: "src/feature/big-a.txt" };
    const ambiguous = run(large, {
      base: sensitive,
      responses: [{ stdout: makeAgyStream({ ...pass, findings: [anotherLocation] }, 0) }, rejection],
      exitCode: 1,
    });
    assert.equal(ambiguous.posted().data.status, "error");
    const combined = run(large, {
      comments: [previous(sensitive, [blocker])],
      responses: [resolution({ ...crossFileFix, file: "src/feature/big-a.txt", line: 1 }), rejection],
      exitCode: 1,
    });
    assert.equal(combined.posted().data.status, "error");
    assert.deepEqual(combined.deletedCommentIds, []);
    check("section-findings", "Kept blockers from every section and rejected conflicting results.");

    const giant = commit({
      "src/feature/one big file.txt": `first\n${"中🙂".repeat(40_000)}\n${"next\n".repeat(26_000)}last\n`,
    });
    const wide = run(giant, { base: large });
    assert(wide.agyCalls.length >= 3);
    const chunks = wide.agyCalls.map(({ prompt }) => {
      const diff = /^(`{3,})diff\n([\s\S]*?)\n\1$/m.exec(prompt);
      assert(diff?.[2] && diff[1]);
      assert(Buffer.byteLength(prompt) <= 180_000);
      assert(diff[2].startsWith("diff --git a/src/feature/one big file.txt b/src/feature/one big file.txt\n"));
      return diff[2].slice(diff[2].indexOf("\n") + 1);
    });
    const body = chunks.join("");
    assert(
      body.endsWith(
        `1 +first\n2 +${"中🙂".repeat(40_000)}\n${Array.from({ length: 26_000 }, (_, i) => `${i + 3} +next\n`).join("")}26003 +last\n`,
      ),
    );
    assert.equal(wide.posted().meta.completed, chunks.length);
    check("oversized-file", "Reconstructed every added line and every byte of a long Unicode line in order.");

    const spacedFile = "src/feature/one big file.txt";
    const spaced = run(giant, {
      comments: [
        previous(giant, [blocker]),
        { ...command, body: `missing-guard. The value is constant at \`${spacedFile}:1\`.` },
      ],
      responses: [{ stdout: makeAgyStream({ ...pass, withdrawn: [{ ...rebutted, file: spacedFile }] }, 0) }],
    });
    assert.equal(spaced.posted().data.status, "pass");
    check("quoted-rebuttal-path", "Accepted a code reference with spaces in the file name.");

    const quotaError = { exitCode: 1, stdout: makeAgyErrorStream("Model quota exceeded"), stderr: "token=testvalue" };
    const failed = run(large, {
      comments: [previous(sensitive, []), priorFailure],
      responses: [quotaError],
      exitCode: 1,
    });
    assert.equal(failed.agyCalls.length, 1);
    assert(failed.postedComments[0]?.includes("<!-- norbiai-review-failure -->"));
    assert.equal(failed.posted().data.status, "error");
    assert(String(failed.posted().data.error).includes("Model quota exceeded"));
    assert(!failed.stderr.includes("testvalue"));
    assert.deepEqual(failed.deletedCommentIds, ["102"]);
    check("error-preserves-previous-review", "Reported the quota error without retrying or removing the prior review.");

    const timeout = run(mixed, { responses: [{ cancel: "timeout" }], env: { REVIEW_TIMEOUT_MS: "300" }, exitCode: 1 });
    assert.equal(timeout.posted().data.error, "Review timed out.");
    check("timeout-is-a-failure", "Kept the failure status when the CLI exceeded the time limit.");

    for (const options of [
      { responses: [{ cancel: "parent" as const }] },
      { responses: [{ cancel: "child" as const }] },
      { responses: [{ ...accepted, cancel: "head-read" as const }] },
      { responses: [{ ...quotaError, nextHead: sensitive }] },
      { responses: [{ ...accepted, nextHead: sensitive }] },
      { env: { EVENT_HEAD_SHA: commit1Sha } },
    ]) {
      const stopped = run(mixed, { ...options, comments: [previous(notes, []), priorFailure] });
      assert.equal(stopped.agyCalls.length, options.env ? 0 : 1);
      for (const stoppedCall of stopped.agyCalls) {
        assert(!stoppedCall.fallbackExit);
        const pid = stoppedCall.pid;
        assert(typeof pid === "number");
        assert.throws(() => process.kill(pid, 0), { code: "ESRCH" });
      }
      assert.deepEqual(stopped.postedComments, []);
      assert.deepEqual(stopped.deletedCommentIds, []);
      assert.deepEqual(stopped.statuses, []);
    }
    check("cancel-and-supersede", "Sent SIGTERM and SIGINT and changed the PR head. No run changed GitHub.");

    const context = Array.from({ length: 60 }, (_, i) => `row ${i}\n`).join("");
    const before = commit({ ".gitattributes": "b.txt -text\n", "a.txt": `old\nremove\n${context}last` });
    const after = commit({ "a.txt": `new\n${context}++last`, "b.txt": "first\r\nsecond\r\n" });
    const read = (index: number, parameters: JsonObject, error = "") =>
      JSON.stringify({
        event: "step_update",
        step_update: {
          step_type: "tool",
          state: "DONE",
          step_index: index,
          tool_name: "view_file",
          tool_info: { parameters, error },
        },
      });
    const file = "private-read-path";
    const first = read(1, { file, start: 5, toolSummary: "first" });
    const numbered = run(after, {
      base: before,
      env: { FULL_REVIEW: "true" },
      responses: [
        {
          stdout: [
            first,
            first,
            read(2, { file, start: 5 }, "denied"),
            read(3, { start: 5, file, toolSummary: "again" }),
            read(4, { file, start: 9 }),
            makeAgyStream(pass, 0),
          ].join("\n"),
        },
      ],
    });
    const numberedPrompt = numbered.agyCalls[0]?.prompt ?? "";
    assert(numberedPrompt.includes("\n1 +new\n"));
    assert(numberedPrompt.includes("\n62 +++last\n"));
    assert(numberedPrompt.includes("row 5\n") && !numberedPrompt.includes("row 6\n"));
    assert(numberedPrompt.includes("\n1 +first\r\n2 +second\r\n"));
    assert(!numbered.postedComments[0]?.includes(file));
    assert.equal(numbered.posted().meta.toolCalls, 3);
    assert.equal(numbered.posted().meta.repeatReads, 1);
    check("line-numbers-and-reads", "Checked head lines across hunks and files. Counted one repeated read.");

    const dense = commit({ "dense.txt": "line\n".repeat(28_000) });
    const denseReview = run(dense, { base: after });
    assert.equal(denseReview.posted().meta.effort, "medium");
    assert(denseReview.agyCalls[0]?.prompt.includes("+line\n".repeat(28_000)));
    check("complete-diff-before-numbers", "Kept the whole patch when line numbers would exceed the limit.");
    const longBody = run(dense, { base: after, body: "説明".repeat(5000) });
    assert(longBody.agyCalls.length > 1);
    assert(longBody.agyCalls.every(({ prompt }) => Buffer.byteLength(prompt) <= 180_000 && prompt.includes("説明")));
    assert.equal(longBody.posted().meta.completed, longBody.agyCalls.length);
    check("request-budget", "Counted the PR description and rules against the byte limit before sending the diff.");

    const removed = commit({ "dense.txt": "line\n" });
    const deletion = run(removed, {
      comments: [previous(dense, [{ ...blocker, file: "dense.txt", line: 12 }])],
      responses: [resolution({ id: blocker.id, file: "dense.txt", line: 12, reason: "Removed the unsafe call." })],
    });
    assert.equal(deletion.posted().data.status, "pass");
    check("deletion-fix", "Accepted a line removed from the previous commit without a replacement.");

    const staleBase = commit({
      "scripts/norbiai-review.ts": 'throw new Error("STALE_RUNNER");\n',
      ".github/norbiai-review-prompt.md": "STALE_PROMPT\n",
      "src/feature/AGENTS.md": "STALE_RULE\n",
    });
    const changedProfile = run(staleBase, { base: removed });
    const profileCall = changedProfile.agyCalls[0];
    assert(profileCall);
    assert.equal(profileCall.profile, call.profile);
    assert(profileCall.prompt.split("\n## Untrusted PR data\n")[1]?.includes("STALE_PROMPT"));
    check("profile-isolation", "Showed the proposed profile in the diff and ran the trusted profile.");
    const newHead = commit({ "src/feature/app.ts": "export const value = 4;\n" });
    const repeat = run(newHead, {
      base: staleBase,
      comments: [previous(newHead, []), { ...command, body: " /norbiai full review\n" }],
      env: { ...commentEvent, TRIGGER_COMMENT_ID: "204", FULL_REVIEW: "true" },
    });
    const repeatPrompt = repeat.agyCalls[0]?.prompt ?? "";
    assert.equal(
      repeat.agyCalls[0]?.profile.trim(),
      git(repoDir, ["show", `${advancedBaseSha}:.github/norbiai-review-prompt.md`]),
    );
    assert(!repeatPrompt.includes("# NorbiAI review"));
    assert(repeatPrompt.includes("BASE_NESTED_RULE"));
    assert(repeatPrompt.includes(`Base SHA: ${staleBase}`));
    assert(repeatPrompt.includes("Changed files (1):\n- src/feature/app.ts"));
    assert(!repeatPrompt.includes("STALE_"));
    assert(!repeatPrompt.includes("/norbiai full review"));
    assert.deepEqual(repeat.permissionReads, []);
    const repeated = repeat.posted();
    assert.equal(repeated.data.scope, "full");
    assert.equal(repeated.meta.reviewerSha, advancedBaseSha);
    check("comment-source", "Used the workflow commit for the reviewer and the PR base for the diff.");

    for (const env of [{ EVENT_BASE_SHA: "" }, { ...commentEvent, GITHUB_SHA: "HEAD" }]) {
      const rejected = run(newHead, { env, exitCode: 1 });
      assert(rejected.stderr.includes("Invalid NorbiAI reviewer SHA."));
      assert.equal(rejected.agyCalls.length, 0);
      assert.deepEqual(rejected.postedComments, []);
      assert.deepEqual(rejected.statuses, []);
    }
    check("invalid-source", "Stopped before loading a reviewer from an empty or symbolic revision.");

    const reportDir = join(REPO_ROOT, ".openbot-build");
    mkdirSync(reportDir, { recursive: true });
    const reportPath = join(reportDir, "norbiai-review-e2e.json");
    writeFileSync(
      reportPath,
      JSON.stringify({ passed: true, scenarios: results, timestamp: new Date().toISOString() }, null, 2),
      "utf8",
    );
    process.stdout.write(`All ${results.length} scenarios passed. Report: ${reportPath}\n`);
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
}

if (import.meta.main) main();
