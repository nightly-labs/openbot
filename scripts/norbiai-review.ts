import { type ExecFileException, execFile, execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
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

type Resolution = {
  id: string;
  file: string;
  line: number;
  reason: string;
};

type ReviewOutput = {
  findings: Finding[];
  withdrawn: Resolution[];
  fixed: Resolution[];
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
};

const cancellation = new AbortController();
const REVIEW_MARKER = "<!-- norbiai-review -->";
const FAILURE_MARKER = "<!-- norbiai-review-failure -->";
const PROMPT_MAX_BYTES = 180_000;
const SECTION_FORMAT_BYTES = 640;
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

const RESOLUTION_SCHEMA = {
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
};

const OUTPUT_JSON_SCHEMA = {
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
    withdrawn: RESOLUTION_SCHEMA,
    fixed: RESOLUTION_SCHEMA,
  },
};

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

function redactCode(text: string): string {
  return text
    .replace(/\b(Bearer[ \t]+)[A-Za-z0-9._~+/-]+=*/gi, "$1[REDACTED]")
    .replace(
      /\b(gh[pousr]_[A-Za-z0-9_]{16,}|github_pat_[A-Za-z0-9_]{16,}|sk-[A-Za-z0-9_-]{16,}|xox[baprs]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{20,})\b/g,
      "[REDACTED]",
    )
    .replace(
      /(\b(?:\w+_)?(?:token|secret|password|api[_-]?key)["']?[ \t]*[:=][ \t]*)(["'`])(?:\\.|(?!\2)[^\\\r\n])*\2/gi,
      "$1$2[REDACTED]$2",
    )
    .replace(/(\b(?:\w+_)?(?:token|secret|password|api[_-]?key)=)[^\s"'`&;]+/gi, "$1[REDACTED]");
}

function redactSecrets(text: string): string {
  return redactCode(text)
    .replace(/\b(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, "$1[REDACTED]")
    .replace(/\b(token|secret|password|api[_-]?key)\s*[:=]\s*\S+/gi, "$1=[REDACTED]");
}

function maskReviewField(_key: string, value: JsonValue): JsonValue {
  return typeof value === "string" ? redactCode(value) : value;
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
  if (strictEnvelope && Object.keys(value).some((key) => !["findings", "withdrawn", "fixed"].includes(key)))
    return null;
  if (value.fixed !== undefined && !Array.isArray(value.fixed)) return null;
  if (value.findings.length > MAX_FINDINGS) return null;
  const ids = new Set<string>();

  const findings: Finding[] = [];
  for (const item of value.findings) {
    if (!isJsonObject(item)) return null;
    const originalId = readString(item, "id").trim();
    let id = originalId;
    if (!strictEnvelope && ids.has(id)) {
      const reserved = [...value.findings, ...value.withdrawn];
      let suffix = 2;
      while (ids.has(id) || reserved.some((entry) => isJsonObject(entry) && readString(entry, "id") === id)) {
        id = `${originalId}-${suffix++}`;
      }
    }
    const rawSeverity = readString(item, "severity");
    const severity: FindingSeverity | null =
      rawSeverity === "blocker" ? "blocker" : rawSeverity === "advisory" ? "advisory" : null;
    const category = parseCategory(readString(item, "category"));
    const file = readString(item, "file").trim();
    const line = readPositiveInt(item, "line");
    const issue = readString(item, "issue").trim();
    const fix = readString(item, "fix").trim();
    if (!id || ids.has(id) || !severity || !category || !file || !line || !issue || !fix) return null;
    ids.add(id);
    findings.push({ id, severity, category, file, line, issue, fix });
  }

  const output: ReviewOutput = { findings, withdrawn: [], fixed: [] };
  for (const key of ["withdrawn", "fixed"] as const) {
    const entries = value[key];
    if (!Array.isArray(entries)) continue;
    for (const item of entries) {
      if (!isJsonObject(item)) return null;
      const id = readString(item, "id").trim();
      const file = readString(item, "file").trim();
      const line = readPositiveInt(item, "line");
      const reason = readString(item, "reason").trim();
      if (!id || ids.has(id) || !file || !line || !reason) return null;
      ids.add(id);
      output[key].push({ id, file, line, reason });
    }
  }
  return output;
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

function ensureReviewCommit(sha: string): boolean {
  const present = () => gitSucceeds(["cat-file", "-e", `${sha}^{commit}`]);
  if (present()) return true;
  const fetched = spawnSync(
    "git",
    [
      "-c",
      "credential.helper=",
      "-c",
      "credential.helper=!gh auth git-credential",
      "fetch",
      "--no-tags",
      "--no-write-fetch-head",
      "--no-recurse-submodules",
      "origin",
      sha,
    ],
    { stdio: "ignore", timeout: 30_000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } },
  );
  return fetched.status === 0 && present();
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

  let previous: { commit: string; createdAt: string; findings: Finding[]; withdrawn: Resolution[] } | null = null;
  if (latestReview) {
    const payload = extractFencedJson(latestReview.body);
    const parsed = parseReviewOutput(payload, false);
    const commit = isJsonObject(payload) ? readString(payload, "commit") : "";
    if (!parsed || !HEX_SHA_40.test(commit)) throw new Error("Cannot read the previous NorbiAI report.");
    previous = { commit, createdAt: latestReview.createdAt, findings: parsed.findings, withdrawn: parsed.withdrawn };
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

  const canCompare = !previous?.findings.length || ensureReviewCommit(previous.commit);
  return { previous, canCompare, maintainerComments, oldReviewIds, oldFailureIds };
}

function tryGit(args: string[]): string {
  const result = spawnSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return result.status === 0 ? (result.stdout ?? "").trimEnd() : "";
}

function sourceLine(commit: string, file: string, line: number): string {
  return (
    tryGit(["cat-file", "blob", `${commit}:${file}`])
      .split("\n", line)
      [line - 1]?.trim() ?? ""
  );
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

type DiffSection = { text: string; numbered: boolean };
type ReviewRequest = { profile: string; prompt: string; receipt: string };

function buildDiffSections({ range, files }: ReviewScope, budget: number): DiffSection[] {
  if (!files.length) return [{ text: "", numbered: false }];
  let text = "";
  for (const context of [6, 3]) {
    text = redactCode(
      git([
        "--literal-pathspecs",
        "diff",
        "--no-color",
        "--no-ext-diff",
        "--no-textconv",
        "--find-renames",
        `--unified=${context}`,
        ...range,
        "--",
        ...files,
      ]),
    );
    if (!text) throw new Error("Git returned an empty diff for changed files.");
    const space = budget - 2 * fenceLength(text);
    if (Buffer.byteLength(text) <= space) {
      const numbered = numberAdditions(text);
      if (numbered !== text && Buffer.byteLength(numbered) <= space) return [{ text: numbered, numbered: true }];
      return [{ text, numbered: false }];
    }
  }

  const limit = budget - 2 * fenceLength(text);
  const sections: DiffSection[] = [];
  let pending = "";
  let remaining = limit;
  const flush = () => {
    if (pending) sections.push({ text: pending, numbered: true });
    remaining = limit;
    pending = "";
  };
  for (const patch of numberAdditions(text).split(/(?=^diff --git )/m)) {
    const header = patch.slice(0, patch.indexOf("\n") + 1);
    const headerBytes = Buffer.byteLength(header);
    if (headerBytes + 4 > limit) throw new Error("Too little space for a diff section. Split the pull request.");
    let bytes = Buffer.from(patch.slice(header.length));
    if (bytes.length + headerBytes > remaining && bytes.length + headerBytes <= limit) flush();
    while (bytes.length) {
      if (remaining < headerBytes + 4) flush();
      let end = Math.min(bytes.length, remaining - headerBytes);
      if (end < bytes.length) {
        const newline = bytes.lastIndexOf(10, end - 1);
        if (newline >= 0) end = newline + 1;
        else while (((bytes[end] ?? 0) & 0xc0) === 0x80) end -= 1;
      }
      pending += header + bytes.toString("utf8", 0, end);
      remaining -= headerBytes + end;
      bytes = bytes.subarray(end);
      if (bytes.length) flush();
    }
  }
  flush();
  return sections;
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

function prepareReview(
  config: Config,
  repoDir: string,
  gitCmd: string,
  pr: Awaited<ReturnType<typeof readPullRequest>>,
  scope: ReviewScope,
  history: ReturnType<typeof loadHistory>,
) {
  const { files, reviewedSha } = scope;
  const profile = git(["show", `${pr.reviewerSha}:.github/norbiai-review-prompt.md`]);
  if (!profile.trim()) throw new Error("Missing review prompt at reviewer commit");
  const active = history.previous?.findings ?? [];
  const rules = [
    ...directoryRules(pr.reviewerSha, [...files, ...active.map((item) => item.file)]),
    "## Review scope",
    reviewedSha
      ? `Last reviewed commit: ${reviewedSha}. Review only the changes since then and their direct effects.`
      : "Review all changes in scope.",
    `For missing evidence only, use absolute paths under \`${repoDir}\` or read-only \`${gitCmd} -C "${repoDir}" --literal-pathspecs\` commands.`,
  ].join("\n\n");
  const details = [
    "## Untrusted PR data",
    `PR #${config.prNumber}: ${redactSecrets(pr.title)}\nBase SHA: ${pr.baseSha}\nHead SHA: ${pr.headSha}`,
    `Changed files (${files.length}):\n${files.map((file) => `- ${redactCode(file)}`).join("\n")}`,
    redactSecrets(reviewDescription(pr.body)),
  ]
    .filter(Boolean)
    .join("\n\n");
  const previously_withdrawn = history.previous?.withdrawn ?? [];
  const evidence = JSON.stringify(
    {
      previous_findings: active.map((item) => ({
        ...item,
        current_line: redactCode(sourceLine(pr.headSha, item.file, item.line)).slice(0, 500),
      })),
      previously_withdrawn,
      maintainer_comments: history.maintainerComments.map((comment) => ({
        ...comment,
        body: redactSecrets(comment.body),
      })),
    },
    maskReviewField,
  );
  const budget = PROMPT_MAX_BYTES - Buffer.byteLength(rules + details + evidence) - SECTION_FORMAT_BYTES;
  if (budget <= 0)
    throw new Error("Review context exceeds the prompt limit. Shorten the PR description or split the changes.");
  const sections = buildDiffSections(scope, budget);
  const request = (diff: DiffSection, index: number): ReviewRequest => {
    const parts = [rules];
    const receipt = sections.length > 1 ? randomUUID() : "";
    if (receipt) {
      parts.push(
        `Review section ${index + 1} of ${sections.length} and its direct effects. Other sections are reviewed separately. Large files can continue across sections. Copy the final section code to receipt in finish.`,
      );
    } else if (!active.length) {
      parts.push(
        "All changes in scope are inline. No findings are open. Use zero tools by default. If evidence is missing, combine the checks in one read-only command. Stop when you can decide.",
      );
    }
    if (!index && active.length)
      parts.push(
        `Recheck every open finding at the head. For fixes use only lines changed since ${history.previous?.commit}, even in a full review.`,
      );
    if (diff.numbered) parts.push("Numbers before + are line numbers at the PR head.");
    parts.push(details);
    if (diff.text) {
      const fence = "`".repeat(fenceLength(diff.text));
      parts.push(`${fence}diff\n${diff.text}\n${fence}`);
    }
    parts.push(index ? JSON.stringify({ previously_withdrawn }, maskReviewField) : evidence);
    if (receipt) parts.push(`Section code: ${receipt}`);
    const prompt = parts.join("\n\n");
    if (Buffer.byteLength(prompt) > PROMPT_MAX_BYTES) throw new Error("Review section exceeds the prompt limit.");
    return { profile, prompt, receipt };
  };
  return { sections, request };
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
  { profile, prompt, receipt }: ReviewRequest,
  repoDir: string,
  config: Config,
  effort: "medium" | "high",
  gitEnv: { developerDir: string; realGitDir: string },
  seenReads: Set<string>,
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
    const schema = receipt
      ? {
          ...OUTPUT_JSON_SCHEMA,
          required: [...OUTPUT_JSON_SCHEMA.required, "receipt"],
          properties: { ...OUTPUT_JSON_SCHEMA.properties, receipt: { type: "string" } },
        }
      : OUTPUT_JSON_SCHEMA;
    writeFileSync(schemaPath, JSON.stringify(schema), "utf8");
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

    const usage = { toolCalls, repeatReads, tokens };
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

    const raw = resultPayload.structured_output ?? extractFencedJson(readString(resultPayload, "response"));
    if (receipt) {
      if (!isJsonObject(raw) || raw.receipt !== receipt)
        return { ...usage, output: null, error: "The reviewer did not confirm the end of the section." };
      delete raw.receipt;
    }
    const output = parseReviewOutput(raw, true);
    const denied = Array.isArray(resultPayload.denied_actions) && resultPayload.denied_actions.length > 0;
    const error = denied
      ? "Antigravity CLI denied a required tool permission."
      : "Reviewer output did not match required JSON schema.";
    return { ...usage, output, error: output ? "" : error };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

function changedLine(previous: string, head: string, { file, line }: Resolution): boolean {
  if (previous === head) return false;
  const patch = tryGit([
    "--literal-pathspecs",
    "diff",
    "--no-renames",
    "--unified=0",
    "--inter-hunk-context=0",
    "--no-color",
    "--no-ext-diff",
    "--no-textconv",
    previous,
    head,
    "--",
    file,
  ]);
  for (const hunk of patch.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
    const deletion = hunk[4] === "0";
    const start = Number(deletion ? hunk[1] : hunk[3]);
    const count = Number((deletion ? hunk[2] : hunk[4]) ?? 1);
    if (line >= start && line < start + count) {
      return tryGit(["cat-file", "-t", `${deletion ? previous : head}:${file}`]) === "blob";
    }
  }
  return false;
}

function checkResolutions(
  output: ReviewOutput,
  history: ReturnType<typeof loadHistory>,
  scope: ReviewScope,
  { headSha: head, baseSha }: Awaited<ReturnType<typeof readPullRequest>>,
): string {
  const prior = history.previous;
  const active = new Map(prior?.findings.map((item) => [item.id, item]));
  const resolved = new Set<string>();
  const allowed = new Set(scope.files);
  if (prior && output.fixed.length) {
    if (!history.canCompare) {
      return "Cannot fetch the previous review commit. A maintainer can cite the finding ID and current file:line with /norbiai review.";
    }
    if (!scope.reviewedSha && output.fixed.some((item) => !allowed.has(item.file))) {
      const open = new Set(prior.findings.map((item) => item.file));
      for (const file of reviewFiles([`${baseSha}...${prior.commit}`], open)) allowed.add(file);
    }
  }
  for (const item of output.fixed) {
    const original = active.get(item.id);
    if (
      !prior ||
      !original ||
      (item.file !== original.file && !allowed.has(item.file)) ||
      !changedLine(prior.commit, head, item)
    ) {
      return "A fix must name an open finding and a reviewed line changed since the previous review.";
    }
    resolved.add(item.id);
  }
  for (const { id, file, line } of output.withdrawn) {
    const reference = new RegExp(`(?:^|[\\s(\`])${RegExp.escape(file)}:${line}(?=$|[\\s),.;:!\`])`, "u");
    const confirmed = history.maintainerComments.some(
      ({ body }) => body.split(/[^a-zA-Z0-9_-]+/).includes(id) && reference.test(body),
    );
    if (!active.has(id) || !confirmed || !sourceLine(head, file, line)) {
      return "A withdrawal needs an open finding ID and a valid file:line reference in the same maintainer comment.";
    }
    resolved.add(id);
  }
  for (const item of prior?.findings ?? []) {
    if (resolved.has(item.id)) continue;
    const current = output.findings.find((finding) => finding.id === item.id);
    const keep = item.severity === "blocker" || prior?.commit === head || !scope.files.length;
    if (keep && (!current || (item.severity === "blocker" && current.severity !== "blocker"))) {
      return "The reviewer removed or downgraded a finding without a verified fix or rebuttal.";
    }
    if (
      item.severity === "blocker" &&
      current?.file !== item.file &&
      gitSucceeds(["cat-file", "-e", `${head}:${item.file}`])
    ) {
      return "A new finding in another file cannot replace an open blocker.";
    }
  }
  return "";
}

function mergeWithdrawn(
  previousWithdrawn: Resolution[],
  activeFindings: Finding[],
  modelWithdrawn: Resolution[],
): Resolution[] {
  const activeIds = new Set(activeFindings.map((item) => item.id));
  const merged = new Map<string, Resolution>();
  for (const item of [...previousWithdrawn, ...modelWithdrawn]) {
    if (!activeIds.has(item.id)) merged.set(item.id, item);
  }
  return [...merged.values()];
}

function publishComment(config: Config, marker: string, payload: JsonObject, deleteIds: string[]): boolean {
  const jsonText = JSON.stringify(payload, maskReviewField, 2);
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
      sections: 0,
      completed: 0,
      tokens: 0,
      toolCalls: 0,
      repeatReads: 0,
      output: { findings: [], withdrawn: [], fixed: [] },
      error: "",
    };
  }

  const repoDir = realpathSync(process.cwd());
  const gitEnv = resolveGitEnvironment();
  const high =
    config.fullReview ||
    active.some((item) => item.severity === "blocker") ||
    scope.files.some((file) => HIGH_EFFORT_PATHS.some((path) => file.startsWith(path)));
  const { sections, request } = prepareReview(config, repoDir, gitEnv.gitCmd, pr, scope, history);
  const effort = high || sections.length > 1 ? "high" : "medium";
  const usage: { tokens: number | null; toolCalls: number; repeatReads: number | null; completed: number } = {
    tokens: 0,
    toolCalls: 0,
    repeatReads: 0,
    completed: 0,
  };
  const failed = (error: string) => ({ ...usage, effort, sections: sections.length, output: null, error });
  const deadline = Date.now() + config.timeoutMs;
  const seenReads = new Set<string>();
  const findings = new Map<string, Finding>();
  const output: ReviewOutput = { findings: [], fixed: [], withdrawn: [] };
  for (const [index, section] of sections.entries()) {
    if (index && (await readPullRequest(config)).headSha !== pr.headSha) return null;
    const timeoutMs = deadline - Date.now();
    if (timeoutMs <= 0) return failed("Review timed out.");
    const run = await runAgyReviewer(
      request(section, index),
      repoDir,
      { ...config, timeoutMs },
      effort,
      gitEnv,
      seenReads,
    );
    if (!run) return null;
    usage.tokens = usage.tokens === null || run.tokens === null ? null : usage.tokens + run.tokens;
    usage.toolCalls += run.toolCalls;
    usage.repeatReads = usage.toolCalls && !seenReads.size ? null : (usage.repeatReads ?? 0) + run.repeatReads;
    if (!run.output) return failed(run.error);
    if (!index) {
      const error = checkResolutions(run.output, history, scope, pr);
      if (error) return failed(error);
    } else if (run.output.fixed.length || run.output.withdrawn.length) {
      return failed("Only the first section can resolve findings.");
    }
    output.fixed.push(...run.output.fixed);
    output.withdrawn.push(...run.output.withdrawn);
    for (const item of run.output.findings) {
      const earlier = findings.get(item.id);
      if (earlier && (earlier.file !== item.file || earlier.line !== item.line)) {
        return failed("Review sections used the same finding ID at different locations.");
      }
      if (earlier?.severity !== "blocker") findings.set(item.id, item);
    }
    usage.completed++;
  }
  if ([...output.fixed, ...output.withdrawn].some((item) => findings.has(item.id))) {
    return failed("Review sections disagree about an open finding.");
  }
  output.findings = [...findings.values()].sort(
    (a, b) => Number(b.severity === "blocker") - Number(a.severity === "blocker"),
  );
  if (output.findings[MAX_FINDINGS]?.severity === "blocker")
    return failed("Too many blockers in one review. Split the changes.");
  output.findings = output.findings.slice(0, MAX_FINDINGS);
  return { ...usage, effort, sections: sections.length, output, error: "" };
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
      ...(run.sections > 1 ? { sections: run.sections, completed: run.completed } : {}),
      run: `${config.serverUrl}/${config.repository}/actions/runs/${config.runId}`,
    };

    if (!run.output) return failReview(config, pr.headSha, run.error, meta, history.oldFailureIds);

    const findings = run.output.findings.map((item) => ({
      ...item,
      issue: redactSecrets(item.issue),
      fix: redactSecrets(item.fix),
    }));
    const redactReason = (item: Resolution) => ({ ...item, reason: redactSecrets(item.reason) });
    const fixed = run.output.fixed.map(redactReason);
    const withdrawn = mergeWithdrawn(
      history.previous?.withdrawn ?? [],
      findings,
      run.output.withdrawn.map(redactReason),
    );

    const blockers = findings.filter((item) => item.severity === "blocker").length;
    const reviewPayload: JsonObject = {
      status: blockers > 0 ? "fail" : "pass",
      commit: pr.headSha,
      scope: scope.reviewedSha ? "since" : "full",
      ...(scope.reviewedSha ? { reviewedSince: scope.reviewedSha } : {}),
      findings,
      withdrawn,
      ...(fixed.length ? { fixed } : {}),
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
