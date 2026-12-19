import { type ExecFileException, execFile, execFileSync, spawnSync } from "node:child_process";
import { accessSync, constants, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
type JsonObject = { [key: string]: JsonValue };
type FindingSeverity = "blocker" | "advisory";
type FindingCategory = "bug" | "security" | "data" | "contract" | "pattern" | "delete";

type Finding = {
  id: string;
  severity: FindingSeverity;
  category: FindingCategory;
  file: string;
  line: number;
  issue: string;
  fix: string;
};

type WithdrawnFinding = {
  id: string;
  file: string;
  line: number;
  reason: string;
};

type ReviewOutput = {
  findings: Finding[];
  withdrawn: WithdrawnFinding[];
};

type Config = {
  repository: string;
  serverUrl: string;
  runId: string;
  prNumber: string;
  reviewerSha: string;
  eventBaseSha: string;
  eventHeadSha: string;
  triggerCommentId: string;
  fullReview: boolean;
  model: string;
  statusContext: string;
  timeoutMs: number;
  retryBudgetMs: number;
};

const cancellation = new AbortController();
const REVIEW_MARKER = "<!-- norbiai-review -->";
const FAILURE_MARKER = "<!-- norbiai-review-failure -->";
const INLINE_DIFF_MAX_BYTES = 200_000;
const RESPONSES_MAX_BYTES = 20_000;
const MAX_FINDINGS = 10;
const HEX_SHA_40 = /^[0-9a-f]{40}$/;
const DIGITS_ONLY = /^[0-9]+$/;
const MAINTAINER_ASSOCIATIONS = new Set<string>(["OWNER", "MEMBER", "COLLABORATOR"]);
const BOT_LOGINS = new Set<string>(["github-actions[bot]", "github-actions"]);
const READ_TOOLS = new Set(["view_file", "read_file", "list_dir", "find_by_name", "grep_search", "run_command"]);
const STRIPPED_REVIEWER_ENV_KEYS = new Set<string>([
  "GH_TOKEN",
  "GITHUB_TOKEN",
  "GH_ENTERPRISE_TOKEN",
  "GITHUB_ENTERPRISE_TOKEN",
  "GITHUB_ENV",
  "GITHUB_OUTPUT",
  "GITHUB_PATH",
  "ACTIONS_RUNTIME_TOKEN",
  "ACTIONS_ID_TOKEN_REQUEST_TOKEN",
]);
const IGNORED_FILE =
  /(^|\/)(bun\.lock|package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$|\.(generated|gen|min)\.[^/]+$|\.(map|snap|png|jpe?g|gif|webp|ico|woff2?|ttf|eot|otf|mp[34]|wav|mov|pdf|zip|tar|gz|wasm|sqlite3?|db)$/i;
const RELEASE_NOTE = /^(apps\/mobile\/)?changelog\.d\/(?!README\.md$)[^/]+\.md$/;
const TRANSLATION = /^packages\/i18n\/src\/messages\/(?!en\/)[a-z]{2}(-[A-Za-z]+)?\/.+\.ts$/;
const MESSAGE_LINE = String.raw`^[[:space:]]*"([^"\\]|\\.)*"(:([[:space:]]*"([^"\\]|\\.)*",)?|,)[[:space:]]*$`;
const HIGH_EFFORT_PATHS = [
  ".github/workflows/",
  ".github/norbiai-review-prompt.md",
  "scripts/norbiai-review.ts",
  "src/backend/migrations/",
  "src/backend/openbot-database",
  "apps/auth-api/migrations/",
  "apps/auth-api/src/routes/v1/auth/",
  "packages/contracts/",
  "packages/team-client/",
  "src/preload/",
  "src/main/ipc/",
  "src/main/team-api/",
  "src/main/content-security-policy.ts",
  "src/main/renderer-permissions.ts",
  "src/main/secret-storage-cipher.ts",
];

const OUTPUT_JSON_SCHEMA = JSON.stringify({
  type: "object",
  additionalProperties: false,
  required: ["findings", "withdrawn"],
  properties: {
    findings: {
      type: "array",
      maxItems: MAX_FINDINGS,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "severity", "category", "file", "line", "issue", "fix"],
        properties: {
          id: { type: "string", minLength: 1 },
          severity: { type: "string", enum: ["blocker", "advisory"] },
          category: { type: "string", enum: ["bug", "security", "data", "contract", "pattern", "delete"] },
          file: { type: "string", minLength: 1 },
          line: { type: "integer", minimum: 1 },
          issue: { type: "string", minLength: 1 },
          fix: { type: "string", minLength: 1 },
        },
      },
    },
    withdrawn: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "file", "line", "reason"],
        properties: {
          id: { type: "string", minLength: 1 },
          file: { type: "string", minLength: 1 },
          line: { type: "integer", minimum: 1 },
          reason: { type: "string", minLength: 1 },
        },
      },
    },
  },
});

function writeLine(text: string): void {
  process.stdout.write(`${text}\n`);
}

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

function parseJson(raw: string): JsonValue | undefined {
  try {
    return toJsonValue(JSON.parse(raw));
  } catch {
    return undefined;
  }
}

function readString(obj: JsonObject, key: string): string {
  const value = obj[key];
  return typeof value === "string" ? value : "";
}

function readPositiveInt(obj: JsonObject, key: string): number | null {
  const value = obj[key];
  return typeof value === "number" && Number.isInteger(value) && value >= 1 ? value : null;
}

function parseCategory(value: string): FindingCategory | null {
  switch (value) {
    case "bug":
    case "security":
    case "data":
    case "contract":
    case "pattern":
    case "delete":
      return value;
    default:
      return null;
  }
}

function redactSecrets(text: string): string {
  return text
    .replace(/\b(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, "$1[REDACTED]")
    .replace(
      /\b(gh[pousr]_[A-Za-z0-9_]{16,}|github_pat_[A-Za-z0-9_]{16,}|sk-[A-Za-z0-9_-]{16,}|xox[baprs]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{20,})\b/g,
      "[REDACTED]",
    )
    .replace(/\b(token|secret|password|api[_-]?key)\s*[:=]\s*\S+/gi, "$1=[REDACTED]");
}

function sanitizeLine(text: string): string {
  return redactSecrets(text)
    .replace(/[\r\n]+/g, " ")
    .replace(/[^A-Za-z0-9 .,:;/()[\]-]/g, " ")
    .trim()
    .replace(/\.+$/, "")
    .slice(0, 240);
}

function resolveGitEnvironment(): { gitCmd: string; developerDir: string; realGitDir: string } {
  let developerDir = "";
  let realGitDir = "";
  let gitCmd = "git";

  try {
    developerDir = execFileSync("xcode-select", ["-p"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    developerDir = "";
  }

  let resolvedGit = "";
  for (const dir of (process.env.PATH ?? "").split(":")) {
    if (!dir) continue;
    const candidate = join(dir, "git");
    try {
      accessSync(candidate, constants.X_OK);
      resolvedGit = candidate;
      break;
    } catch {}
  }

  if (resolvedGit === "/usr/bin/git") {
    try {
      const realGit = execFileSync("xcrun", ["--find", "git"], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
      if (realGit) {
        accessSync(realGit, constants.X_OK);
        realGitDir = dirname(realGit);
        gitCmd = `"${realGit}"`;
      }
    } catch {}
  }

  return { gitCmd, developerDir, realGitDir };
}

function buildReviewerEnv(gitEnv: { developerDir: string; realGitDir: string }): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value === undefined || STRIPPED_REVIEWER_ENV_KEYS.has(key)) continue;
    env[key] = value;
  }
  if (gitEnv.developerDir) env.DEVELOPER_DIR = gitEnv.developerDir;
  if (gitEnv.realGitDir) env.PATH = env.PATH ? `${gitEnv.realGitDir}:${env.PATH}` : gitEnv.realGitDir;
  return env;
}

function readConfig(): Config {
  const requireEnv = (name: string): string => {
    const value = process.env[name]?.trim() ?? "";
    if (!value) throw new Error(`Missing required environment variable: ${name}`);
    return value;
  };
  const parseMs = (name: string, fallback: number): number => {
    const parsed = Number(process.env[name]?.trim() ?? "");
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
  };

  const prNumber = requireEnv("PR_NUMBER");
  if (!DIGITS_ONLY.test(prNumber)) throw new Error(`Invalid PR_NUMBER: ${prNumber}`);
  const rawTrigger = process.env.TRIGGER_COMMENT_ID?.trim() ?? "";

  return {
    repository: requireEnv("GITHUB_REPOSITORY"),
    serverUrl: process.env.GITHUB_SERVER_URL?.trim() || "https://github.com",
    runId: requireEnv("GITHUB_RUN_ID"),
    prNumber,
    reviewerSha: process.env.REVIEWER_SHA?.trim() ?? "",
    eventBaseSha: process.env.EVENT_BASE_SHA?.trim() ?? "",
    eventHeadSha: process.env.EVENT_HEAD_SHA?.trim() ?? "",
    triggerCommentId: DIGITS_ONLY.test(rawTrigger) ? rawTrigger : "",
    fullReview: process.env.FULL_REVIEW === "true",
    model: process.env.MODEL?.trim() || "gemini-4-neon",
    statusContext: process.env.STATUS_CONTEXT?.trim() || "NorbiAI review",
    timeoutMs: parseMs("REVIEW_TIMEOUT_MS", 900_000),
    retryBudgetMs: parseMs("RETRY_BUDGET_MS", 300_000),
  };
}

function git(args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

function gitSucceeds(args: string[]): boolean {
  return spawnSync("git", args, { stdio: "ignore" }).status === 0;
}

function ghJson(args: string[], stdin?: string): JsonValue {
  const stdout = execFileSync("gh", args, { encoding: "utf8", input: stdin, maxBuffer: 64 * 1024 * 1024 });
  const parsed = parseJson(stdout);
  if (parsed === undefined) throw new Error(`Invalid JSON from gh ${args.join(" ")}`);
  return parsed;
}

async function readPullRequest(config: Config) {
  const { stdout } = await promisify(execFile)("gh", ["api", `repos/${config.repository}/pulls/${config.prNumber}`], {
    encoding: "utf8",
    signal: cancellation.signal,
  });
  const payload = parseJson(stdout);
  if (!isJsonObject(payload)) throw new Error("Unexpected PR payload from GitHub API");

  const baseSha = config.eventBaseSha || (isJsonObject(payload.base) ? readString(payload.base, "sha") : "");
  const headSha = isJsonObject(payload.head) ? readString(payload.head, "sha") : "";
  if (!HEX_SHA_40.test(baseSha) || !HEX_SHA_40.test(headSha)) {
    throw new Error(`Could not resolve PR commits (base=${baseSha}, head=${headSha})`);
  }
  const reviewerSha = config.reviewerSha || baseSha;
  if (!HEX_SHA_40.test(reviewerSha)) throw new Error("Invalid NorbiAI reviewer SHA.");
  return { baseSha, headSha, reviewerSha, title: readString(payload, "title"), body: readString(payload, "body") };
}

function parseReviewOutput(value: JsonValue | undefined, strictEnvelope: boolean): ReviewOutput | null {
  if (!isJsonObject(value) || !Array.isArray(value.findings) || !Array.isArray(value.withdrawn)) return null;
  if (strictEnvelope && Object.keys(value).some((key) => key !== "findings" && key !== "withdrawn")) return null;

  const findings: Finding[] = [];
  for (const item of value.findings) {
    if (!isJsonObject(item)) return null;
    const id = readString(item, "id").trim();
    const rawSeverity = readString(item, "severity");
    const severity: FindingSeverity | null =
      rawSeverity === "blocker" ? "blocker" : rawSeverity === "advisory" ? "advisory" : null;
    const category = parseCategory(readString(item, "category"));
    const file = readString(item, "file").trim();
    const line = readPositiveInt(item, "line");
    const issue = readString(item, "issue").trim();
    const fix = readString(item, "fix").trim();
    if (!id || !severity || !category || !file || !line || !issue || !fix) return null;
    findings.push({ id, severity, category, file, line, issue, fix });
  }

  const withdrawn: WithdrawnFinding[] = [];
  const activeIds = new Set(findings.map((item) => item.id));
  for (const item of value.withdrawn) {
    if (!isJsonObject(item)) return null;
    const id = readString(item, "id").trim();
    const file = readString(item, "file").trim();
    const line = readPositiveInt(item, "line");
    const reason = readString(item, "reason").trim();
    if (!id || !file || !line || !reason || activeIds.has(id)) return null;
    withdrawn.push({ id, file, line, reason });
  }

  findings.sort((left, right) => (left.severity === right.severity ? 0 : left.severity === "blocker" ? -1 : 1));
  return { findings: findings.slice(0, MAX_FINDINGS), withdrawn };
}

function extractFencedJson(text: string): JsonValue | undefined {
  const direct = parseJson(text.trim());
  if (direct !== undefined) return direct;
  const match = /^(`{3,})json\r?\n([\s\S]*?)\r?\n\1(?:\r?\n|$)/m.exec(text);
  return match?.[2] ? parseJson(match[2].trim()) : undefined;
}

function canMerge(repository: string, login: string): boolean {
  try {
    const payload = ghJson(["api", `repos/${repository}/collaborators/${login}/permission`]);
    if (!isJsonObject(payload)) return false;
    const permission = readString(payload, "permission");
    return permission === "admin" || permission === "write";
  } catch {
    return false;
  }
}

function loadHistory(config: Config) {
  type ParsedComment = {
    id: string;
    login: string;
    userType: string;
    association: string;
    createdAt: string;
    body: string;
  };
  const comments: ParsedComment[] = [];

  const pages = ghJson([
    "api",
    "--paginate",
    "--slurp",
    `repos/${config.repository}/issues/${config.prNumber}/comments?per_page=100`,
  ]);
  if (!Array.isArray(pages)) throw new Error("Missing GitHub comment history");
  for (const page of pages) {
    if (!Array.isArray(page)) throw new Error("Invalid GitHub comment history");
    for (const entry of page) {
      if (!isJsonObject(entry) || !isJsonObject(entry.user)) continue;
      const id = typeof entry.id === "number" ? String(entry.id) : typeof entry.id === "string" ? entry.id : "";
      const login = readString(entry.user, "login");
      if (!id || !login) continue;
      comments.push({
        id,
        login,
        userType: readString(entry.user, "type"),
        association: readString(entry, "author_association"),
        createdAt: readString(entry, "created_at"),
        body: readString(entry, "body"),
      });
    }
  }
  const oldReviewIds: string[] = [];
  const oldFailureIds: string[] = [];
  let latestReview: ParsedComment | null = null;
  for (const comment of comments) {
    if (!BOT_LOGINS.has(comment.login)) continue;
    if (comment.body.startsWith(REVIEW_MARKER)) {
      oldReviewIds.push(comment.id);
      latestReview = comment;
    } else if (comment.body.startsWith(FAILURE_MARKER)) {
      oldFailureIds.push(comment.id);
    }
  }

  let previous: { commit: string; createdAt: string; findings: Finding[]; withdrawn: WithdrawnFinding[] } | null = null;
  if (latestReview) {
    const payload = extractFencedJson(latestReview.body);
    const parsed = parseReviewOutput(payload, false);
    const commit = isJsonObject(payload) ? readString(payload, "commit") : "";
    if (parsed && HEX_SHA_40.test(commit)) {
      previous = { commit, createdAt: latestReview.createdAt, findings: parsed.findings, withdrawn: parsed.withdrawn };
    }
  }

  const since = previous?.createdAt ?? "";
  const candidates = comments.filter(
    (comment) =>
      comment.userType !== "Bot" &&
      MAINTAINER_ASSOCIATIONS.has(comment.association) &&
      !/^\/norbiai (?:full )?review$/i.test(comment.body.trim()) &&
      (!since || comment.createdAt > since || comment.id === config.triggerCommentId),
  );

  const allowed = new Set<string>();
  const checked = new Set<string>();
  for (const comment of candidates) {
    if (checked.has(comment.login)) continue;
    checked.add(comment.login);
    if (canMerge(config.repository, comment.login)) allowed.add(comment.login);
  }

  const authorized = candidates.filter((comment) => allowed.has(comment.login));
  const maintainerComments: { author: string; createdAt: string; body: string }[] = [];
  let usedBytes = 0;

  const trigger = config.triggerCommentId
    ? authorized.find((comment) => comment.id === config.triggerCommentId)
    : undefined;
  if (trigger) {
    maintainerComments.push({ author: trigger.login, createdAt: trigger.createdAt, body: trigger.body });
    usedBytes += Buffer.byteLength(trigger.body, "utf8");
  }
  for (let index = authorized.length - 1; index >= 0; index -= 1) {
    const comment = authorized[index];
    if (!comment || comment.id === config.triggerCommentId) continue;
    const size = Buffer.byteLength(comment.body, "utf8");
    if (usedBytes + size > RESPONSES_MAX_BYTES) break;
    maintainerComments.push({ author: comment.login, createdAt: comment.createdAt, body: comment.body });
    usedBytes += size;
  }

  return { previous, maintainerComments, oldReviewIds, oldFailureIds };
}

function tryGit(args: string[]): string {
  const result = spawnSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return result.status === 0 ? (result.stdout ?? "").trim() : "";
}

function determineScope(
  baseSha: string,
  headSha: string,
  previous: ReturnType<typeof loadHistory>["previous"],
  fullReview: boolean,
) {
  const previousCommit = previous?.commit ?? "";
  if (!fullReview && previousCommit === headSha) {
    return { reviewedSha: headSha, range: [headSha, headSha], files: [] };
  }
  let reviewedSha = "";
  if (
    !fullReview &&
    HEX_SHA_40.test(previousCommit) &&
    gitSucceeds(["merge-base", "--is-ancestor", previousCommit, headSha])
  ) {
    const mergeBase = tryGit(["merge-base", baseSha, headSha]);
    if (HEX_SHA_40.test(mergeBase) && mergeBase === tryGit(["merge-base", baseSha, previousCommit])) {
      reviewedSha = previousCommit;
    }
  }
  const range = reviewedSha ? [reviewedSha, headSha] : [`${baseSha}...${headSha}`];
  const openFiles = new Set(previous?.findings.map((item) => item.file));
  return { reviewedSha, range, files: reviewFiles(range, openFiles) };
}

type ReviewScope = ReturnType<typeof determineScope>;

function fenceLength(text: string): number {
  let longest = 0;
  for (const match of text.matchAll(/`+/g)) {
    if (match[0].length > longest) longest = match[0].length;
  }
  return Math.max(3, longest + 1);
}

function reviewFiles(range: string[], openFiles: Set<string>): string[] {
  const files = git(["diff", "--no-renames", "--name-only", "-z", ...range])
    .split("\0")
    .filter(Boolean);
  const structuralChanges = new Set<string>();
  if (files.some((file) => TRANSLATION.test(file))) {
    const stats = git([
      "diff",
      "--no-renames",
      "--numstat",
      "-z",
      `-I${MESSAGE_LINE}`,
      ...range,
      "--",
      "packages/i18n/src/messages/",
    ]);
    for (const row of stats.split("\0")) structuralChanges.add(row.replace(/^[^\t]+\t[^\t]+\t/, ""));
  }
  return files.filter((file) => {
    if (openFiles.has(file)) return true;
    if (TRANSLATION.test(file)) return structuralChanges.has(file);
    return (
      !IGNORED_FILE.test(file) &&
      !RELEASE_NOTE.test(file) &&
      !file.startsWith("marketplace/production-catalog/bundles/")
    );
  });
}

function numberAdditions(text: string): string {
  let next = 0;
  const lines = text.split("\n");
  for (const [index, line] of lines.entries()) {
    if (line.startsWith("diff --git ")) next = 0;
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
    if (hunk) next = Number(hunk[1]);
    if (!next) continue;
    if (line.startsWith("+")) lines[index] = `${next} ${line}`;
    if (line.startsWith("+") || line.startsWith(" ")) next += 1;
  }
  return lines.join("\n");
}

function buildDiffPayload({ range, files }: ReviewScope) {
  if (!files.length) return { text: "", omitted: [] };
  let text = "";
  for (const context of [6, 3]) {
    text = git(["--literal-pathspecs", "diff", "--find-renames", `--unified=${context}`, ...range, "--", ...files]);
    const size = Buffer.byteLength(text);
    if (size <= INLINE_DIFF_MAX_BYTES && size + 2 * fenceLength(text) <= INLINE_DIFF_MAX_BYTES)
      return { text, omitted: [] };
  }

  const patches = text.split(/(?=^diff --git )/m).map((patch) => ({ patch, size: Buffer.byteLength(patch) }));
  const kept: string[] = [];
  const omitted: string[] = [];
  let remaining = INLINE_DIFF_MAX_BYTES;
  let fence = 3;
  for (const { patch, size } of patches.sort((a, b) => a.size - b.size)) {
    const nextFence = size > remaining ? fence : Math.max(fence, fenceLength(patch));
    if (size + 2 * nextFence <= remaining) {
      kept.push(patch);
      remaining -= size;
      fence = nextFence;
    } else {
      const header = patch.slice(0, patch.indexOf("\n"));
      omitted.push(header.replace(/^diff --git a\/.* b\//, ""));
    }
  }
  return { text: kept.join(""), omitted };
}

function directoryRules(reviewerSha: string, changedFiles: string[]): string[] {
  return git(["ls-tree", "-r", "-z", "--name-only", reviewerSha])
    .split("\0")
    .filter((filePath) => filePath.endsWith("/AGENTS.md"))
    .sort()
    .filter((agentPath) => {
      const dir = agentPath.slice(0, -"AGENTS.md".length);
      return changedFiles.some((changed) => changed.startsWith(dir));
    })
    .map((path) => `## ${path}\n\n${git(["show", `${reviewerSha}:${path}`]).trim()}`);
}

function reviewDescription(body: string): string {
  if (!/^## What changed[ \t]*$/im.test(body)) return body.trim();
  return body
    .split(/(?=^## )/m)
    .filter((section) => !/^## (?:Verification|Screenshots|Council vote)[ \t]*$/im.test(section))
    .join("")
    .trim();
}

function composePrompt(
  config: Config,
  repoDir: string,
  gitCmd: string,
  pr: Awaited<ReturnType<typeof readPullRequest>>,
  { files, reviewedSha, range }: ReviewScope,
  diff: ReturnType<typeof buildDiffPayload>,
  history: ReturnType<typeof loadHistory>,
) {
  const profile = git(["show", `${pr.reviewerSha}:.github/norbiai-review-prompt.md`]);
  if (!profile.trim()) throw new Error("Missing review prompt at reviewer commit");
  const active = history.previous?.findings ?? [];
  const gitPrefix = `${gitCmd} -C "${repoDir}" --literal-pathspecs`;
  const sections = [
    ...directoryRules(pr.reviewerSha, [...files, ...active.map((item) => item.file)]),
    "## Review scope",
    reviewedSha
      ? `Last reviewed commit: ${reviewedSha}. Review only the changes since then and their direct effects.`
      : "Review all changes in scope.",
  ];
  if (diff.omitted.length) {
    sections.push(
      `Inspect all omitted changes in batches with \`${gitPrefix} diff --find-renames --unified=3 ${range.join(" ")} -- <paths>\`.`,
    );
  } else if (!active.length) {
    sections.push(
      "All changes in scope are inline. No findings are open. Use zero tools by default. If evidence is missing, combine the checks in one read-only command. Stop when you can decide.",
    );
  }
  if (active.length) sections.push("Recheck each open finding against the current code, even when the diff is empty.");
  sections.push(
    `For missing evidence only, use absolute paths under \`${repoDir}\` or read-only \`${gitPrefix}\` commands.`,
  );

  const fence = "`".repeat(fenceLength(diff.text));
  const numbered = numberAdditions(diff.text);
  const showNumbers = numbered !== diff.text && Buffer.byteLength(numbered) + 2 * fence.length <= INLINE_DIFF_MAX_BYTES;
  if (showNumbers) sections.push("Numbers before + are line numbers at the PR head.");

  sections.push(
    "## Untrusted PR data",
    `PR #${config.prNumber}: ${pr.title}\nBase SHA: ${pr.baseSha}\nHead SHA: ${pr.headSha}`,
    `Changed files (${files.length}):\n${files.map((file) => `- ${file}`).join("\n")}`,
  );
  const description = reviewDescription(pr.body);
  if (description) sections.push(description);
  if (diff.text) {
    sections.push(`${fence}diff\n${showNumbers ? numbered : diff.text}\n${fence}`);
  }
  if (diff.omitted.length) sections.push(`Omitted files:\n${diff.omitted.join("\n")}`);
  sections.push(
    JSON.stringify({
      previous_findings: active,
      previously_withdrawn: history.previous?.withdrawn ?? [],
      maintainer_comments: history.maintainerComments,
    }),
  );
  return { profile, prompt: sections.join("\n\n") };
}

function readSignature(step: JsonObject): string | null {
  const info = step.tool_info;
  if (!isJsonObject(info) || !isJsonObject(info.parameters)) return null;
  const name = readString(step, "tool_name") || readString(info, "name");
  if (!READ_TOOLS.has(name)) return null;
  const args = Object.entries(info.parameters)
    .filter(([key]) => key !== "toolSummary" && key !== "tool_summary")
    .sort(([a], [b]) => a.localeCompare(b));
  return args.length ? JSON.stringify([name, args]) : null;
}

async function runAgyReviewer(
  { profile, prompt }: ReturnType<typeof composePrompt>,
  repoDir: string,
  config: Config,
  effort: "medium" | "high",
  gitEnv: { developerDir: string; realGitDir: string },
) {
  const workDir = mkdtempSync(join(tmpdir(), "norbiai-agy-"));
  const workspaceDir = join(workDir, "workspace");
  const settingsPath = join(workDir, "settings.json");
  const schemaPath = join(workDir, "schema.json");

  try {
    const hookDir = join(workspaceDir, ".agents");
    const agentsDir = join(hookDir, "agents");
    mkdirSync(agentsDir, { recursive: true });
    writeFileSync(join(agentsDir, "norbiai.md"), profile);
    const deny = {
      matcher:
        ".*browser.*|.*subagent.*|swarm.*|search_web|search_marketplace|run_workflow|schedule|generate_image|send_message|manage_inbox|delete_knowledge|notebook_.*",
      hooks: [{ command: `printf '%s' '{"decision":"deny","reason":"Use only local reads for code review."}'` }],
    };
    writeFileSync(join(hookDir, "hooks.json"), JSON.stringify({ norbiai: { PreToolUse: [deny] } }));
    writeFileSync(schemaPath, OUTPUT_JSON_SCHEMA, "utf8");
    writeFileSync(
      settingsPath,
      `${JSON.stringify({
        agentMode: "",
        toolPermission: "proceed-in-sandbox",
        enableTerminalSandbox: true,
        allowNonWorkspaceAccess: false,
        trustedWorkspaces: [realpathSync(workspaceDir)],
        disableSlashCommands: true,
        permissions: {
          allow: [`read_file(${repoDir})`],
          ask: [],
          deny: ["write_file(*)", "read_url(*)", "execute_url(*)", "mcp(*)"],
        },
      })}\n`,
      "utf8",
    );

    const inputLine = `${JSON.stringify({ event: "user", message: { content: prompt } })}\n`;
    const args = [
      "--input-format",
      "stream-json",
      "--output-format",
      "stream-json",
      "--json-schema",
      schemaPath,
      "--agent",
      "norbiai",
      "--model",
      config.model,
      "--effort",
      effort,
      "--sandbox",
      "--settings",
      settingsPath,
      "--no-server",
      "--disable-slash-commands",
    ];
    const proc = await new Promise<{ error: ExecFileException | null; stdout: string; stderr: string }>(
      (resolve, reject) => {
        const child = execFile(
          "agy",
          args,
          {
            cwd: workspaceDir,
            encoding: "utf8",
            env: buildReviewerEnv(gitEnv),
            signal: cancellation.signal,
            timeout: config.timeoutMs,
            killSignal: "SIGKILL",
            maxBuffer: 64 * 1024 * 1024,
          },
          (error, stdout, stderr) => resolve({ error, stdout, stderr }),
        );
        child.stdin
          ?.on("error", (error: NodeJS.ErrnoException) => {
            if (error.code !== "EPIPE") reject(error);
          })
          .end(inputLine);
      },
    );
    if (cancellation.signal.aborted || proc.error?.signal === "SIGINT" || proc.error?.signal === "SIGTERM") return null;
    if (proc.stderr) process.stderr.write(redactSecrets(proc.stderr).slice(0, 4000));

    const seenToolSteps = new Set<number>();
    const seenReads = new Set<string>();
    let toolCalls = 0;
    let repeatReads = 0;
    let resultPayload: JsonObject | null = null;

    for (const line of (proc.stdout ?? "").split("\n")) {
      if (!line.trim()) continue;
      const event = parseJson(line);
      if (!isJsonObject(event)) continue;

      if (event.event === "step_update" && isJsonObject(event.step_update)) {
        const step = event.step_update;
        const hasToolError = isJsonObject(step.tool_info) && Boolean(step.tool_info.error);
        if (step.step_type !== "tool" || step.state !== "DONE" || hasToolError) continue;
        if (typeof step.step_index === "number") {
          if (seenToolSteps.has(step.step_index)) continue;
          seenToolSteps.add(step.step_index);
        }
        toolCalls += 1;
        const read = readSignature(step);
        if (read) {
          if (seenReads.has(read)) repeatReads += 1;
          seenReads.add(read);
        }
      } else if (event.event === "result" && isJsonObject(event.result)) {
        resultPayload = event.result;
      }
    }

    let tokens: number | null = null;
    if (resultPayload && isJsonObject(resultPayload.usage)) {
      const { total_tokens, input_tokens, output_tokens } = resultPayload.usage;
      if (typeof total_tokens === "number") tokens = total_tokens;
      else if (typeof input_tokens === "number" && typeof output_tokens === "number")
        tokens = input_tokens + output_tokens;
    }

    const usage = {
      toolCalls,
      repeatReads: toolCalls && !seenReads.size ? null : repeatReads,
      tokens,
      effort,
      blind: !proc.error && resultPayload?.status === "SUCCESS" && toolCalls === 0,
    };
    if (proc.error?.killed && proc.error.signal === "SIGKILL") {
      return { ...usage, output: null, error: "Review timed out." };
    }
    if (proc.error || !resultPayload || resultPayload.status !== "SUCCESS") {
      const error = resultPayload && readString(resultPayload, "error");
      const message = proc.error
        ? `Reviewer exited with code ${proc.error.code ?? proc.error.signal ?? 1}`
        : "Missing successful result from Antigravity CLI";
      return { ...usage, output: null, error: `${sanitizeLine(error || message)}.` };
    }

    const output = parseReviewOutput(
      resultPayload.structured_output ?? extractFencedJson(readString(resultPayload, "response")),
      true,
    );
    const denied = Array.isArray(resultPayload.denied_actions) && resultPayload.denied_actions.length > 0;
    const error = denied
      ? "Antigravity CLI denied a required tool permission."
      : "Reviewer output did not match required JSON schema.";
    return { ...usage, output, error: output ? "" : error };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

function mergeWithdrawn(
  previousWithdrawn: WithdrawnFinding[],
  activeFindings: Finding[],
  modelWithdrawn: WithdrawnFinding[],
): WithdrawnFinding[] {
  const activeIds = new Set(activeFindings.map((item) => item.id));
  const merged = new Map<string, WithdrawnFinding>();
  for (const item of [...previousWithdrawn, ...modelWithdrawn]) {
    if (!activeIds.has(item.id)) merged.set(item.id, item);
  }
  return [...merged.values()];
}

function publishComment(config: Config, marker: string, payload: JsonObject, deleteIds: string[]): boolean {
  const jsonText = JSON.stringify(payload, null, 2);
  const fence = "`".repeat(fenceLength(jsonText));
  const body = `${marker}\n${fence}json\n${jsonText}\n${fence}\n`;
  try {
    const created = ghJson(
      ["api", "--method", "POST", `repos/${config.repository}/issues/${config.prNumber}/comments`, "--input", "-"],
      JSON.stringify({ body }),
    );
    if (!isJsonObject(created) || !created.id) return false;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    writeLine(`::warning title=NorbiAI comment failed::${sanitizeLine(message)}`);
    return false;
  }

  for (const commentId of deleteIds) {
    try {
      execFileSync("gh", ["api", "--method", "DELETE", `repos/${config.repository}/issues/comments/${commentId}`], {
        stdio: "ignore",
      });
    } catch {
      writeLine(`::warning title=NorbiAI comment cleanup failed::Could not delete old comment ${commentId}`);
    }
  }
  return true;
}

function setCommitStatus(config: Config, headSha: string, state: "success" | "failure", description: string): void {
  const runUrl = `${config.serverUrl}/${config.repository}/actions/runs/${config.runId}`;
  execFileSync(
    "gh",
    [
      "api",
      "--method",
      "POST",
      `repos/${config.repository}/statuses/${headSha}`,
      "-f",
      `state=${state}`,
      "-f",
      `context=${config.statusContext}`,
      "-f",
      `description=${description}`,
      "-f",
      `target_url=${runUrl}`,
    ],
    { stdio: "ignore" },
  );
}

function failReview(config: Config, headSha: string, error: string, meta: JsonObject, oldFailureIds: string[]): number {
  publishComment(config, FAILURE_MARKER, { status: "error", commit: headSha, error, meta }, oldFailureIds);
  setCommitStatus(config, headSha, "failure", "Review did not complete");
  writeLine(`::error title=NorbiAI review failed::${error}`);
  return 1;
}

async function reviewChanges(
  config: Config,
  pr: Awaited<ReturnType<typeof readPullRequest>>,
  history: ReturnType<typeof loadHistory>,
  scope: ReviewScope,
) {
  const active = history.previous?.findings ?? [];
  if (scope.files.length === 0 && active.length === 0) {
    return {
      effort: "none",
      tokens: 0,
      toolCalls: 0,
      repeatReads: 0,
      output: { findings: [], withdrawn: [] },
      error: "",
    };
  }

  const repoDir = realpathSync(process.cwd());
  const gitEnv = resolveGitEnvironment();
  const high =
    config.fullReview ||
    active.some((item) => item.severity === "blocker") ||
    scope.files.some((file) => HIGH_EFFORT_PATHS.some((path) => file.startsWith(path)));
  const diff = buildDiffPayload(scope);
  const effort = high || diff.omitted.length ? "high" : "medium";
  const prompt = composePrompt(config, repoDir, gitEnv.gitCmd, pr, scope, diff, history);
  const startedAt = Date.now();
  let run = await runAgyReviewer(prompt, repoDir, config, effort, gitEnv);
  if (!run?.blind || !diff.omitted.length) return run;

  if (Date.now() - startedAt < config.retryBudgetMs) {
    if ((await readPullRequest(config)).headSha !== pr.headSha) return null;
    writeLine("::notice title=NorbiAI retried a blind review::Reviewer made no tool calls on a partial diff.");
    const retry = await runAgyReviewer(prompt, repoDir, config, effort, gitEnv);
    if (!retry) return null;
    const tokens = run.tokens === null || retry.tokens === null ? null : run.tokens + retry.tokens;
    run = { ...retry, tokens };
  }
  if (!run.blind) return run;
  return { ...run, output: null, error: "Reviewer did not inspect omitted diff files." };
}

async function main(): Promise<number> {
  const config = readConfig();
  let headSha = "";
  try {
    const pr = await readPullRequest(config);
    if (config.eventHeadSha && config.eventHeadSha !== pr.headSha) {
      writeLine("NorbiAI skipped a superseded commit.");
      return 0;
    }
    headSha = pr.headSha;
    const history = loadHistory(config);
    const scope = determineScope(pr.baseSha, pr.headSha, history.previous, config.fullReview);
    const startedAt = Date.now();
    const run = await reviewChanges(config, pr, history, scope);
    if (!run || (await readPullRequest(config)).headSha !== pr.headSha || cancellation.signal.aborted) {
      writeLine("NorbiAI stopped a cancelled or superseded review.");
      return 0;
    }
    const seconds = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    const meta: JsonObject = {
      model: config.model,
      reviewerSha: pr.reviewerSha,
      effort: run.effort,
      seconds,
      tokens: run.tokens,
      toolCalls: run.toolCalls,
      repeatReads: run.repeatReads,
      run: `${config.serverUrl}/${config.repository}/actions/runs/${config.runId}`,
    };

    if (!run.output) return failReview(config, pr.headSha, run.error, meta, history.oldFailureIds);

    const findings = run.output.findings.map((item) => ({
      ...item,
      issue: redactSecrets(item.issue),
      fix: redactSecrets(item.fix),
    }));
    const withdrawn = mergeWithdrawn(
      history.previous?.withdrawn ?? [],
      findings,
      run.output.withdrawn.map((item) => ({ ...item, reason: redactSecrets(item.reason) })),
    );

    if (history.previous && (history.previous.commit === pr.headSha || (scope.reviewedSha && !scope.files.length))) {
      const rebutted = new Set(history.maintainerComments.length ? withdrawn.map((item) => item.id) : []);
      const dropped = history.previous.findings.filter((prior) => {
        const current = findings.find((item) => item.id === prior.id);
        if (!current) return !rebutted.has(prior.id);
        return prior.severity === "blocker" && current.severity !== "blocker";
      });
      if (dropped.length > 0) {
        return failReview(
          config,
          pr.headSha,
          `Reviewer removed or downgraded ${dropped.length} finding(s) without a code change or verified rebuttal.`,
          meta,
          history.oldFailureIds,
        );
      }
    }

    const blockers = findings.filter((item) => item.severity === "blocker").length;
    const reviewPayload: JsonObject = {
      status: blockers > 0 ? "fail" : "pass",
      commit: pr.headSha,
      scope: scope.reviewedSha ? "since" : "full",
      ...(scope.reviewedSha ? { reviewedSince: scope.reviewedSha } : {}),
      findings,
      withdrawn,
      meta,
    };

    const published = publishComment(config, REVIEW_MARKER, reviewPayload, [
      ...history.oldReviewIds,
      ...history.oldFailureIds,
    ]);
    if (!published) {
      setCommitStatus(config, pr.headSha, "failure", "Review comment was not published");
      writeLine("::error title=NorbiAI review was not published::Could not post PR comment.");
      return 1;
    }

    if (blockers > 0) {
      setCommitStatus(config, pr.headSha, "failure", `${blockers} unresolved blocker finding(s)`);
      writeLine(
        `::error title=NorbiAI found blocking issues::${blockers} unresolved blocker finding(s). Fix them, or comment concrete code evidence and /norbiai review.`,
      );
      return 1;
    }

    setCommitStatus(config, pr.headSha, "success", "No unresolved blocker findings");
    writeLine(
      `NorbiAI review passed (${findings.length} advisory, ${withdrawn.length} withdrawn, ${seconds}s, ${run.tokens ?? "unknown"} tokens).`,
    );
    return 0;
  } catch (error) {
    if (cancellation.signal.aborted) return 0;
    const message = sanitizeLine(error instanceof Error ? error.message : String(error));
    if (headSha) setCommitStatus(config, headSha, "failure", "Review crashed before completing");
    writeLine(`::error title=NorbiAI review crashed::${message}`);
    return 1;
  }
}

if (import.meta.main) {
  process.once("SIGINT", () => cancellation.abort());
  process.once("SIGTERM", () => cancellation.abort());
  process.exit(await main());
}
