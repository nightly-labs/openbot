import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
type JsonObject = { [key: string]: JsonValue };

type ScenarioResult = {
  name: string;
  passed: boolean;
  details: string;
};

type StubState = {
  pr: { baseSha: string; headSha: string; title: string; body: string };
  comments: JsonObject[];
  permissions: { [login: string]: string };
  agyResponses: { exitCode: number; stdout: string; stderr?: string }[];
  agyCalls: { args: string[]; prompt: string; cwd: string; hasGhToken: boolean }[];
  postedComments: string[];
  deletedCommentIds: string[];
  statuses: JsonObject[];
};

const REPO_ROOT = resolve(import.meta.dirname, "..");
const RUNNER_SOURCE = join(REPO_ROOT, "scripts", "norbiai-review.ts");
const PROMPT_SOURCE = join(REPO_ROOT, ".github", "norbiai-review-prompt.md");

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
    prompt: typeof call.prompt === "string" ? call.prompt : "",
    cwd: typeof call.cwd === "string" ? call.cwd : "",
    hasGhToken: call.hasGhToken === true,
  }));
  return {
    agyCalls,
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
import { readFileSync, writeFileSync } from "node:fs";

const stateFile = ${JSON.stringify(stateFile)};
const state = JSON.parse(readFileSync(stateFile, "utf8"));
const rawInput = readFileSync(0, "utf8").trim();
const envelope = rawInput ? JSON.parse(rawInput) : {};
const prompt = envelope?.message?.content ?? "";
const callIndex = state.agyCalls.length;
state.agyCalls.push({
  args: process.argv.slice(2),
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
if (response.stderr) process.stderr.write(response.stderr);
if (response.stdout) process.stdout.write(response.stdout);
process.exit(response.exitCode);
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
      usage: { input_tokens: tokens, cache_read_tokens: 0, output_tokens: 100 },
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

function parsePostedJson(commentBody: string): JsonObject {
  const match = /^(`{3,})json\r?\n([\s\S]*?)\r?\n\1(?:\r?\n|$)/m.exec(commentBody);
  assert(match?.[2], "Posted comment must contain a fenced json block");
  return parseJsonObject(match[2]);
}

function setupRepo(rootDir: string) {
  const repoDir = join(rootDir, "repo");
  mkdirSync(join(repoDir, ".github"), { recursive: true });
  mkdirSync(join(repoDir, "scripts"), { recursive: true });
  mkdirSync(join(repoDir, "src", "feature"), { recursive: true });

  git(repoDir, ["init", "-b", "main"]);
  copyFileSync(PROMPT_SOURCE, join(repoDir, ".github", "norbiai-review-prompt.md"));
  copyFileSync(RUNNER_SOURCE, join(repoDir, "scripts", "norbiai-review.ts"));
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

function runRunner(repoDir: string, binDir: string, bunfigPath: string, envOverrides: { [key: string]: string }) {
  const result = spawnSync("bun", [`--config=${bunfigPath}`, "--no-env-file", "--no-install", RUNNER_SOURCE], {
    cwd: repoDir,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${binDir}:${process.env.PATH ?? ""}`,
      GITHUB_REPOSITORY: "openbot-hub/openbot",
      GITHUB_SERVER_URL: "https://github.com",
      GITHUB_RUN_ID: "555",
      GH_TOKEN: "test-token",
      PR_NUMBER: "42",
      MODEL: "gemini-4-neon",
      EFFORT: "high",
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

function main(): void {
  const sandbox = mkdtempSync(join(tmpdir(), "norbiai-review-e2e-"));
  const results: ScenarioResult[] = [];

  try {
    const binDir = join(sandbox, "bin");
    mkdirSync(binDir, { recursive: true });
    const stateFile = join(sandbox, "state.json");
    const bunfigPath = join(sandbox, "empty-bunfig.toml");
    writeFileSync(bunfigPath, "", "utf8");
    writeStubBinaries(binDir, stateFile);

    const { repoDir, baseSha, advancedBaseSha, commit1Sha, commit2Sha } = setupRepo(sandbox);
    let largeSha = "";

    {
      const state: StubState = {
        pr: { baseSha, headSha: commit1Sha, title: "Update feature value", body: "Small test PR" },
        comments: [],
        permissions: {},
        agyResponses: [{ exitCode: 0, stdout: makeAgyStream({ findings: [], withdrawn: [] }, 0) }],
        agyCalls: [],
        postedComments: [],
        deletedCommentIds: [],
        statuses: [],
      };
      writeFileSync(stateFile, JSON.stringify(state), "utf8");
      const run = runRunner(repoDir, binDir, bunfigPath, {
        EVENT_BASE_SHA: baseSha,
        EVENT_HEAD_SHA: commit1Sha,
      });
      const finalState = readStateSnapshot(stateFile);
      assert.equal(run.exitCode, 0, run.stdout + run.stderr);
      assert.equal(finalState.agyCalls.length, 1);
      assert.equal(finalState.agyCalls[0]?.hasGhToken, false, "Reviewer must not inherit GH_TOKEN");
      assert.notEqual(finalState.agyCalls[0]?.cwd, repoDir, "agy must run from empty isolated workspace");
      const prompt = finalState.agyCalls[0]?.prompt ?? "";
      const trustedSection = prompt.split("\n## Untrusted PR data\n")[0] ?? "";
      assert(trustedSection.includes("BASE_NESTED_RULE"), "Expected base nested AGENTS.md in prompt");
      assert(!trustedSection.includes("ROOT_AGENTS_MUST_NOT_APPEAR"), "Root AGENTS.md must not be injected");
      assert(
        !trustedSection.includes("PR_TAMPERED_RULE"),
        "PR-modified AGENTS.md must not appear under Directory rules",
      );
      assert.equal(finalState.postedComments.length, 1);
      const posted = parsePostedJson(finalState.postedComments[0] ?? "");
      assert.equal(posted.status, "pass");
      assert.equal(posted.commit, commit1Sha);
      assert.equal(posted.scope, "full");
      assert.equal(finalState.statuses[0]?.state, "success");
      assert.equal(finalState.statuses[0]?.context, "NorbiAI review");
      results.push({
        name: "full-pass-and-base-isolation",
        passed: true,
        details: "Passed with isolated base rules and empty agy workspace",
      });
    }

    {
      const state: StubState = {
        pr: { baseSha, headSha: commit1Sha, title: "Update feature value", body: "" },
        comments: [
          {
            id: 101,
            user: { login: "github-actions[bot]", type: "Bot" },
            author_association: "NONE",
            created_at: "2026-12-18T10:00:00Z",
            body: "<!-- norbiai-review -->\nold review",
          },
          {
            id: 102,
            user: { login: "github-actions[bot]", type: "Bot" },
            author_association: "NONE",
            created_at: "2026-12-18T10:05:00Z",
            body: "<!-- norbiai-review-failure -->\nold failure",
          },
        ],
        permissions: {},
        agyResponses: [
          {
            exitCode: 0,
            stdout: makeAgyStream(
              {
                findings: [
                  {
                    id: "dead-wrapper",
                    severity: "advisory",
                    category: "delete",
                    file: "src/feature/app.ts",
                    line: 1,
                    issue: "Unused helper.",
                    fix: "Delete helper.",
                  },
                  {
                    id: "missing-guard",
                    severity: "blocker",
                    category: "bug",
                    file: "src/feature/app.ts",
                    line: 1,
                    issue: "Missing null guard.",
                    fix: "Check null before use.",
                  },
                ],
                withdrawn: [],
              },
              1,
            ),
          },
        ],
        agyCalls: [],
        postedComments: [],
        deletedCommentIds: [],
        statuses: [],
      };
      writeFileSync(stateFile, JSON.stringify(state), "utf8");
      const run = runRunner(repoDir, binDir, bunfigPath, {
        EVENT_BASE_SHA: baseSha,
        EVENT_HEAD_SHA: commit1Sha,
      });
      const finalState = readStateSnapshot(stateFile);
      assert.equal(run.exitCode, 1);
      const posted = parsePostedJson(finalState.postedComments[0] ?? "");
      assert.equal(posted.status, "fail");
      const findings = readObjectArray(posted.findings);
      assert.equal(findings[0]?.severity, "blocker");
      assert.equal(findings[1]?.severity, "advisory");
      assert.deepEqual(finalState.deletedCommentIds.sort(), ["101", "102"]);
      assert.equal(finalState.statuses[0]?.state, "failure");
      results.push({
        name: "blocker-gate-and-cleanup",
        passed: true,
        details: "Sorted blockers first and cleaned old comments",
      });
    }

    {
      const prevBody = `<!-- norbiai-review -->\n\`\`\`\`json\n${JSON.stringify({
        status: "fail",
        commit: commit1Sha,
        scope: "full",
        findings: [
          {
            id: "missing-guard",
            severity: "blocker",
            category: "bug",
            file: "src/feature/app.ts",
            line: 1,
            issue: "Missing guard for ```code``` block.",
            fix: "Add guard.",
          },
        ],
        withdrawn: [
          {
            id: "old-fp",
            file: "src/feature/app.ts",
            line: 1,
            reason: "Already checked at line 1.",
          },
        ],
      })}\n\`\`\`\``;
      const state: StubState = {
        pr: { baseSha: advancedBaseSha, headSha: commit2Sha, title: "Update feature value", body: "" },
        comments: [
          {
            id: 201,
            user: { login: "github-actions[bot]", type: "Bot" },
            author_association: "NONE",
            created_at: "2026-12-18T11:00:00Z",
            body: prevBody,
          },
          {
            id: 202,
            user: { login: "reader-user", type: "User" },
            author_association: "COLLABORATOR",
            created_at: "2026-12-18T11:05:00Z",
            body: "READ_ONLY_USER_COMMENT",
          },
          {
            id: 203,
            user: { login: "maintainer-user", type: "User" },
            author_association: "MEMBER",
            created_at: "2026-12-18T11:06:00Z",
            body: "missing-guard: wrong, constant cannot be null at src/feature/app.ts:1. /norbiai review",
          },
        ],
        permissions: { "reader-user": "read", "maintainer-user": "write" },
        agyResponses: [
          {
            exitCode: 0,
            stdout: makeAgyStream(
              {
                findings: [],
                withdrawn: [
                  {
                    id: "missing-guard",
                    file: "src/feature/app.ts",
                    line: 1,
                    reason: "Constant value at src/feature/app.ts:1 cannot be null.",
                  },
                ],
              },
              0,
            ),
          },
        ],
        agyCalls: [],
        postedComments: [],
        deletedCommentIds: [],
        statuses: [],
      };
      writeFileSync(stateFile, JSON.stringify(state), "utf8");
      const run = runRunner(repoDir, binDir, bunfigPath, {
        TRIGGER_COMMENT_ID: "203",
      });
      const finalState = readStateSnapshot(stateFile);
      assert.equal(run.exitCode, 0, run.stdout + run.stderr);
      const prompt = finalState.agyCalls[0]?.prompt ?? "";
      assert(prompt.includes(`Last reviewed commit: ${commit1Sha}`), "Expected incremental review scope");
      assert(prompt.includes("maintainer-user"), "Expected write maintainer rebuttal");
      assert(!prompt.includes("READ_ONLY_USER_COMMENT"), "Read-only user comment must be excluded");
      const posted = parsePostedJson(finalState.postedComments[0] ?? "");
      assert.equal(posted.status, "pass");
      assert.equal(posted.scope, "since");
      assert.equal(posted.reviewedSince, commit1Sha);
      const withdrawn = readObjectArray(posted.withdrawn);
      assert.deepEqual(withdrawn.map((item) => item.id).sort(), ["missing-guard", "old-fp"]);
      assert.equal(finalState.statuses[0]?.state, "success");
      results.push({
        name: "incremental-rebuttal-and-withdrawn-carry",
        passed: true,
        details: "Preserved prior withdrawal and filtered comments",
      });
    }

    {
      writeFileSync(join(repoDir, "src", "feature", "big-a.txt"), `${"a".repeat(120_000)}\n`, "utf8");
      writeFileSync(join(repoDir, "src", "feature", "big-b.txt"), `${"b".repeat(120_000)}\n`, "utf8");
      git(repoDir, ["add", "."]);
      git(repoDir, ["commit", "-m", "large diff"]);
      largeSha = git(repoDir, ["rev-parse", "HEAD"]);

      const state: StubState = {
        pr: { baseSha, headSha: largeSha, title: "Large PR", body: "" },
        comments: [],
        permissions: {},
        agyResponses: [
          { exitCode: 0, stdout: makeAgyStream({ findings: [], withdrawn: [] }, 0) },
          { exitCode: 0, stdout: makeAgyStream({ findings: [], withdrawn: [] }, 2) },
        ],
        agyCalls: [],
        postedComments: [],
        deletedCommentIds: [],
        statuses: [],
      };
      writeFileSync(stateFile, JSON.stringify(state), "utf8");
      const run = runRunner(repoDir, binDir, bunfigPath, {
        EVENT_BASE_SHA: baseSha,
        EVENT_HEAD_SHA: largeSha,
      });
      const finalState = readStateSnapshot(stateFile);
      assert.equal(run.exitCode, 0, run.stdout + run.stderr);
      assert.equal(finalState.agyCalls.length, 2, "Expected one retry after blind review on partial diff");
      assert.equal(finalState.statuses[0]?.state, "success");
      results.push({ name: "partial-diff-blind-retry", passed: true, details: "Retried blind review once and passed" });
    }

    {
      const state: StubState = {
        pr: { baseSha, headSha: largeSha, title: "Error on large diff", body: "" },
        comments: [
          {
            id: 301,
            user: { login: "github-actions[bot]", type: "Bot" },
            author_association: "NONE",
            created_at: "2026-12-18T11:00:00Z",
            body: "<!-- norbiai-review -->\nprevious success",
          },
          {
            id: 302,
            user: { login: "github-actions[bot]", type: "Bot" },
            author_association: "NONE",
            created_at: "2026-12-18T11:05:00Z",
            body: "<!-- norbiai-review-failure -->\nprevious failure",
          },
        ],
        permissions: {},
        agyResponses: [{ exitCode: 1, stdout: makeAgyErrorStream("Model quota exceeded") }],
        agyCalls: [],
        postedComments: [],
        deletedCommentIds: [],
        statuses: [],
      };
      writeFileSync(stateFile, JSON.stringify(state), "utf8");
      const run = runRunner(repoDir, binDir, bunfigPath, {
        EVENT_BASE_SHA: baseSha,
        EVENT_HEAD_SHA: largeSha,
      });
      const finalState = readStateSnapshot(stateFile);
      assert.equal(run.exitCode, 1);
      assert((finalState.postedComments[0] ?? "").includes("<!-- norbiai-review-failure -->"));
      const posted = parsePostedJson(finalState.postedComments[0] ?? "");
      assert.equal(posted.status, "error");
      assert(String(posted.error).includes("Model quota exceeded"));
      assert.deepEqual(finalState.deletedCommentIds, ["302"]);
      assert.equal(finalState.statuses[0]?.state, "failure");
      results.push({
        name: "error-preserves-previous-review",
        passed: true,
        details: "Published failure JSON and kept previous review",
      });
    }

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
