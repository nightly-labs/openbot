import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

function readObjectArray(value: JsonValue | undefined): JsonObject[] {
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

function git(cwd: string, args: string[]): string {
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

function writeStubBinaries(binDir: string, stateFile: string): void {
  const ghPath = join(binDir, "gh");
  const agyPath = join(binDir, "agy");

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
  if (response.stdout) process.stdout.write(response.stdout);
  process.exit(response.exitCode ?? 0);
}
`;

  writeFileSync(ghPath, ghScript, "utf8");
  writeFileSync(agyPath, agyScript, "utf8");
  chmodSync(ghPath, 0o755);
  chmodSync(agyPath, 0o755);
}

function makeAgyStream(output: JsonObject, toolCalls: number, tokens = 1200): string {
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

  writeFileSync(join(repoDir, "src", "feature", "app.ts"), "export const value = 3;\n", "utf8");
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

function main(): void {
  const sandbox = mkdtempSync(join(tmpdir(), "norbiai-review-e2e-"));
  const results: ScenarioResult[] = [];

  try {
    const binDir = join(sandbox, "bin");
    mkdirSync(binDir, { recursive: true });
    const stateFile = join(sandbox, "state.json");
    const stepPath = writeReviewStep(sandbox);
    writeStubBinaries(binDir, stateFile);

    const { repoDir, baseSha, advancedBaseSha, commit1Sha, commit2Sha } = setupRepo(sandbox);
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
    const run = (
      headSha: string,
      options: {
        base?: string;
        body?: string;
        comments?: JsonObject[];
        responses?: AgyResponse[];
        env?: Record<string, string>;
        exitCode?: number;
      } = {},
    ) => {
      const state: StubState = {
        pr: { baseSha: options.base ?? baseSha, headSha, title: "Update feature", body: options.body ?? "" },
        comments: options.comments ?? [],
        permissions: { reader: "read", maintainer: "write" },
        permissionReads: [],
        agyResponses: options.responses ?? [accepted],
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
      assert.equal(result.exitCode, options.exitCode ?? 0, result.stdout + result.stderr);
      const snapshot = readStateSnapshot(stateFile);
      const posted = () => {
        assert.equal(snapshot.postedComments.length, 1, result.stdout + result.stderr);
        const { data, meta } = parsePostedJson(snapshot.postedComments[0] ?? "");
        assert.equal(data.commit, headSha);
        assert.equal(snapshot.statuses.length, 1);
        assert.equal(snapshot.statuses[0]?.context, "NorbiAI review");
        assert.equal(snapshot.statuses[0]?.state, data.status === "pass" ? "success" : "failure");
        assert(String(snapshot.statuses[0]?.endpoint).endsWith(headSha));
        return { data, meta };
      };
      return { ...snapshot, posted, stderr: result.stderr };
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

    const previous = (commit: string, findings: JsonObject[]) =>
      reviewComment(
        201,
        `<!-- norbiai-review -->\n\`\`\`\`json\n${JSON.stringify({ commit, findings, withdrawn: [withdrawn] })}\n\`\`\`\``,
      );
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
          body: "The value cannot be null at src/feature/app.ts:1. /norbiai review",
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

    const corrected = run(notes, { comments: [previous(commit2Sha, [{ ...blocker, file: FRENCH }])] });
    assert(corrected.agyCalls[0]?.prompt.includes("Enregistrer"));
    assert.equal(corrected.posted().data.status, "pass");
    check("resolve-skipped-file", "Showed the text correction for an open finding in a translation.");

    const mixed = commit({
      [ENGLISH]: 'export const messages = {\n  "common.save": "Save",\n} as const;\n',
      "packages/i18n/src/messages/de/app.ts": "export const messages = loadMessages();\n",
      "src/feature/[name].ts": "export const enabled = true;\n",
    });
    const mixedReview = run(mixed, { base: commit2Sha });
    const mixedPrompt = mixedReview.agyCalls[0]?.prompt ?? "";
    assert(mixedPrompt.includes("Changed files (3)"));
    assert(mixedPrompt.includes("loadMessages()") && mixedPrompt.includes("enabled = true"));
    assert(mixedPrompt.includes("messages/en/common.ts"));
    assert(!/changelog\.d|bun\.lock|Enregistrer|測試|icon\.png/.test(mixedPrompt));
    assert.equal(mixedReview.posted().meta.effort, "medium");
    check("filter-only-data", "Kept English, executable translation changes and paths with Git pattern characters.");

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
      "src/feature/big-b.txt": "b".repeat(85_000),
      "src/feature/big-c.txt": "c".repeat(85_000),
    });
    const partial = run(large, {
      base: sensitive,
      responses: [{ stdout: makeAgyStream({}, 0) }, { stdout: makeAgyStream(pass, 2) }],
    });
    assert.equal(partial.agyCalls.length, 2);
    assert.equal(partial.agyCalls[0]?.effort, "high");
    const partialPrompt = partial.agyCalls[0]?.prompt ?? "";
    assert(partialPrompt.includes("Omitted files:\nsrc/feature/big-a.txt\n\n"));
    assert(!partialPrompt.includes("a".repeat(100)));
    assert(partialPrompt.includes("b".repeat(85_000)) && partialPrompt.includes("c".repeat(85_000)));
    const retried = partial.posted();
    assert.equal(retried.meta.tokens, 2600);
    assert.equal(retried.meta.toolCalls, 2);
    assert.equal(retried.data.status, "pass");
    const blind = run(large, { base: sensitive, responses: [accepted], exitCode: 1 });
    assert.equal(blind.agyCalls.length, 2);
    assert.equal(blind.posted().data.status, "error");
    check("partial-diff-blind-retry", "Retried once and reported tokens for both attempts.");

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

    const dense = commit({ "dense.txt": "line\n".repeat(30_000) });
    const denseReview = run(dense, { base: after });
    assert.equal(denseReview.posted().meta.effort, "medium");
    assert(denseReview.agyCalls[0]?.prompt.includes("+line\n".repeat(30_000)));
    check("complete-diff-before-numbers", "Kept the whole patch when line numbers would exceed the limit.");

    const staleBase = commit({
      "scripts/norbiai-review.ts": 'throw new Error("STALE_RUNNER");\n',
      ".github/norbiai-review-prompt.md": "STALE_PROMPT\n",
      "src/feature/AGENTS.md": "STALE_RULE\n",
    });
    const changedProfile = run(staleBase, { base: dense });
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

main();
