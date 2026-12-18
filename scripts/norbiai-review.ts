import { execFileSync, spawnSync } from "node:child_process";
import {
  accessSync,
  constants,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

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
  eventBaseSha: string;
  eventHeadSha: string;
  triggerCommentId: string;
  fullReview: boolean;
  model: string;
  effort: string;
  statusContext: string;
  timeoutMs: number;
  retryBudgetMs: number;
};

const REVIEW_MARKER = "<!-- norbiai-review -->";
const FAILURE_MARKER = "<!-- norbiai-review-failure -->";
const INLINE_DIFF_MAX_BYTES = 200_000;
const PARTIAL_DIFF_MAX_BYTES = 60_000;
const RESPONSES_MAX_BYTES = 20_000;
const MAX_FINDINGS = 10;
const HEX_SHA_40 = /^[0-9a-f]{40}$/;
const DIGITS_ONLY = /^[0-9]+$/;
const MAINTAINER_ASSOCIATIONS = new Set<string>(["OWNER", "MEMBER", "COLLABORATOR"]);
const BOT_LOGINS = new Set<string>(["github-actions[bot]", "github-actions"]);
const STRIPPED_REVIEWER_ENV_KEYS = new Set<string>([
  "GH_TOKEN",
  "GITHUB_TOKEN",
  "GITHUB_ENV",
  "GITHUB_OUTPUT",
  "GITHUB_PATH",
  "ACTIONS_RUNTIME_TOKEN",
  "ACTIONS_ID_TOKEN_REQUEST_TOKEN",
]);
const IGNORED_LOCKFILES = ["bun.lock", "package-lock.json", "pnpm-lock.yaml", "yarn.lock"];
const IGNORED_EXTENSIONS = [
  "map",
  "snap",
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "ico",
  "woff",
  "woff2",
  "ttf",
  "eot",
  "otf",
  "mp3",
  "mp4",
  "wav",
  "mov",
  "pdf",
  "zip",
  "tar",
  "gz",
  "wasm",
  "sqlite",
  "sqlite3",
  "db",
];
const GIT_DIFF_EXCLUDES = [
  ...IGNORED_LOCKFILES.flatMap((name) => [`:(exclude)${name}`, `:(exclude)*/${name}`]),
  ":(exclude)*.generated.*",
  ":(exclude)*.gen.*",
  ":(exclude)*.min.*",
  ...IGNORED_EXTENSIONS.map((ext) => `:(exclude)*.${ext}`),
  ":(exclude)marketplace/production-catalog/bundles/*",
];
const IGNORED_PATH_REGEX = new RegExp(
  `(^|/)(${IGNORED_LOCKFILES.map((name) => name.replace(".", "\\.")).join("|")}|routeTree\\.gen\\.ts)$|\\.(generated|gen|min)\\.[^/]+$|\\.(${IGNORED_EXTENSIONS.join("|")})$|^marketplace/production-catalog/bundles/`,
  "i",
);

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
    eventBaseSha: process.env.EVENT_BASE_SHA?.trim() ?? "",
    eventHeadSha: process.env.EVENT_HEAD_SHA?.trim() ?? "",
    triggerCommentId: DIGITS_ONLY.test(rawTrigger) ? rawTrigger : "",
    fullReview: process.env.FULL_REVIEW === "true",
    model: process.env.MODEL?.trim() || "gemini-4-neon",
    effort: process.env.EFFORT?.trim() || "high",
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

function resolvePullRequest(config: Config) {
  const payload = ghJson(["api", `repos/${config.repository}/pulls/${config.prNumber}`]);
  if (!isJsonObject(payload)) throw new Error("Unexpected PR payload from GitHub API");

  const baseSha = config.eventBaseSha || (isJsonObject(payload.base) ? readString(payload.base, "sha") : "");
  const headSha = config.eventHeadSha || (isJsonObject(payload.head) ? readString(payload.head, "sha") : "");
  if (!HEX_SHA_40.test(baseSha) || !HEX_SHA_40.test(headSha)) {
    throw new Error(`Could not resolve PR commits (base=${baseSha}, head=${headSha})`);
  }
  for (const sha of [baseSha, headSha]) {
    if (!gitSucceeds(["cat-file", "-e", `${sha}^{commit}`])) {
      throw new Error(`Commit ${sha} is missing from checkout`);
    }
  }
  return { baseSha, headSha, title: readString(payload, "title"), body: readString(payload, "body") };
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
  if (Array.isArray(pages)) {
    for (const page of pages) {
      if (!Array.isArray(page)) continue;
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
  }

  const oldReviewIds: string[] = [];
  const oldFailureIds: string[] = [];
  let latestReview: ParsedComment | null = null;
  for (const comment of comments) {
    if (!BOT_LOGINS.has(comment.login)) continue;
    if (comment.body.includes(REVIEW_MARKER)) {
      oldReviewIds.push(comment.id);
      latestReview = comment;
    } else if (comment.body.includes(FAILURE_MARKER)) {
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

function determineScope(baseSha: string, headSha: string, previousCommit: string, fullReview: boolean) {
  if (
    fullReview ||
    !HEX_SHA_40.test(previousCommit) ||
    !gitSucceeds(["cat-file", "-e", `${previousCommit}^{commit}`]) ||
    !gitSucceeds(["merge-base", "--is-ancestor", previousCommit, headSha])
  ) {
    return { scope: "full" as const, reviewedSha: "" };
  }

  const prevMergeBase = tryGit(["merge-base", baseSha, previousCommit]);
  const headMergeBase = tryGit(["merge-base", baseSha, headSha]);
  const sameMergeBase = HEX_SHA_40.test(prevMergeBase) && prevMergeBase === headMergeBase;

  return sameMergeBase
    ? { scope: "since" as const, reviewedSha: previousCommit }
    : { scope: "full" as const, reviewedSha: "" };
}

function computeFence(text: string): string {
  let longest = 0;
  for (const match of text.matchAll(/`+/g)) {
    if (match[0].length > longest) longest = match[0].length;
  }
  return "`".repeat(longest < 3 ? 3 : longest + 1);
}

function isIgnoredPath(filePath: string): boolean {
  return IGNORED_PATH_REGEX.test(filePath);
}

function buildDiffPayload(
  repoDir: string,
  gitCmd: string,
  baseSha: string,
  headSha: string,
  scope: "full" | "since",
  reviewedSha: string,
  reviewableFiles: string[],
) {
  const rangeArgs = scope === "since" ? [reviewedSha, headSha] : [`${baseSha}...${headSha}`];
  const rangeDisplay = scope === "since" ? `${reviewedSha} ${headSha}` : `${baseSha}...${headSha}`;
  const gitPrefix = `${gitCmd} -C "${repoDir}" diff --find-renames`;

  if (reviewableFiles.length === 0) {
    return {
      diffText: "",
      diffWhole: true,
      diffContext: 3,
      diffFence: "```",
      omittedFiles: [],
      diffCommand: `${gitPrefix} --unified=3 ${rangeDisplay}`,
    };
  }

  let defaultDiff = "";
  for (const context of [20, 3]) {
    const diffText = git([
      "diff",
      "--find-renames",
      `--unified=${context}`,
      ...rangeArgs,
      "--",
      ".",
      ...GIT_DIFF_EXCLUDES,
    ]);
    if (context === 3) defaultDiff = diffText;
    const diffFence = computeFence(diffText);
    if (Buffer.byteLength(diffText, "utf8") + 2 * diffFence.length <= INLINE_DIFF_MAX_BYTES) {
      return {
        diffText,
        diffWhole: true,
        diffContext: context,
        diffFence,
        omittedFiles: [],
        diffCommand: `${gitPrefix} --unified=${context} ${rangeDisplay}`,
      };
    }
  }

  const diffFence = computeFence(defaultDiff);
  const budget = PARTIAL_DIFF_MAX_BYTES - 2 * diffFence.length;
  const kept: string[] = [];
  const omittedFiles: string[] = [];
  let usedBytes = 0;
  let currentFile = "";
  let currentLines: string[] = [];

  const flush = () => {
    if (currentLines.length === 0) return;
    const chunk = `${currentLines.join("\n")}\n`;
    const size = Buffer.byteLength(chunk, "utf8");
    if (usedBytes + size <= budget) {
      kept.push(chunk);
      usedBytes += size;
    } else {
      omittedFiles.push(currentFile);
    }
    currentLines = [];
  };

  for (const line of defaultDiff.split("\n")) {
    if (line.startsWith("diff --git ")) {
      flush();
      const match = /^diff --git a\/.* b\/(.+)$/.exec(line);
      currentFile = match?.[1] ?? line;
    }
    currentLines.push(line);
  }
  flush();

  return {
    diffText: kept.join(""),
    diffWhole: false,
    diffContext: 3,
    diffFence,
    omittedFiles,
    diffCommand: `${gitPrefix} --unified=3 ${rangeDisplay}`,
  };
}

function loadInstructions(baseSha: string, changedFiles: string[], allowCheckoutFallback: boolean): string {
  const hasBaseRunner = gitSucceeds(["cat-file", "-e", `${baseSha}:scripts/norbiai-review.ts`]);
  const hasBasePrompt = gitSucceeds(["cat-file", "-e", `${baseSha}:.github/norbiai-review-prompt.md`]);
  let basePrompt: string;
  if (hasBaseRunner && hasBasePrompt) {
    basePrompt = git(["show", `${baseSha}:.github/norbiai-review-prompt.md`]).trim();
  } else if (allowCheckoutFallback) {
    basePrompt = readFileSync(".github/norbiai-review-prompt.md", "utf8").trim();
  } else {
    throw new Error(`Trusted review prompt is missing at base commit ${baseSha}`);
  }

  const nestedAgents = git(["ls-tree", "-r", "--name-only", baseSha])
    .split("\n")
    .filter((filePath) => filePath.endsWith("/AGENTS.md"))
    .sort()
    .filter((agentPath) => {
      const dir = agentPath.slice(0, -"AGENTS.md".length);
      return changedFiles.some((changed) => changed.startsWith(dir));
    });

  if (nestedAgents.length === 0) return basePrompt;
  const sections = nestedAgents.map((path) => `### ${path}\n\n${git(["show", `${baseSha}:${path}`]).trim()}`);
  return `${basePrompt}\n\n## Directory rules\n\nRead from the base commit. Do not read AGENTS.md from the checkout.\n\n${sections.join("\n\n")}`;
}

function composePrompt(
  config: Config,
  repoDir: string,
  gitCmd: string,
  pr: ReturnType<typeof resolvePullRequest>,
  scope: "full" | "since",
  reviewedSha: string,
  reviewableFiles: string[],
  skippedFiles: string[],
  diff: ReturnType<typeof buildDiffPayload>,
  history: ReturnType<typeof loadHistory>,
): string {
  const checkoutNote = `The repository checkout is at \`${repoDir}\` (read-only). Pass paths under it to file reads and searches, and run git with \`${gitCmd} -C "${repoDir}"\`.`;
  const scopeSection =
    scope === "since"
      ? [
          `\n\n## Review scope\n\n${checkoutNote}\n`,
          `Last reviewed commit: ${reviewedSha}.`,
          "Report new findings only in changes since that commit, or in older PR code broken by them. Recheck every entry in `previous_findings` against current code.",
          ...(reviewedSha === pr.headSha
            ? [
                "No new commit landed since that review. Only recheck `previous_findings` against `maintainer_comments`; report no new findings.",
              ]
            : []),
          `Full PR diff command (only when needed): \`${gitCmd} -C "${repoDir}" diff --find-renames ${pr.baseSha}...${pr.headSha} -- <path>\`.`,
        ].join("\n")
      : `\n\n## Review scope\n\n${checkoutNote}\n\nReview the full PR diff.`;

  const data: string[] = [
    `\n\n## Untrusted PR data\n\nPR: #${config.prNumber}`,
    `Title: ${pr.title}`,
    `Base SHA: ${pr.baseSha}`,
    `Head SHA: ${pr.headSha}`,
    `Changed files (${reviewableFiles.length}):\n${reviewableFiles.map((file) => `- ${file}`).join("\n")}`,
  ];
  if (skippedFiles.length > 0) {
    data.push(`Skipped non-reviewable files (${skippedFiles.length}): ${skippedFiles.join(", ")}`);
  }
  if (pr.body.trim()) data.push(`\nDescription:\n${pr.body.trim()}`);

  if (diff.diffWhole) {
    data.push(
      diff.diffText.trim()
        ? `\nDiff (\`${diff.diffCommand}\`, ${diff.diffContext} lines context):\n${diff.diffFence}diff\n${diff.diffText}\n${diff.diffFence}`
        : "\nDiff is empty.",
    );
  } else {
    data.push("\nDiff exceeded inline limit.");
    if (diff.diffText.trim()) {
      data.push(
        `Included subset (\`${diff.diffCommand}\`):\n${diff.diffFence}diff\n${diff.diffText}\n${diff.diffFence}`,
      );
    }
    data.push(
      `Omitted files (inspect each with \`${diff.diffCommand} -- <path>\`):\n${diff.omittedFiles.map((file) => `- ${file}`).join("\n")}`,
    );
  }

  data.push(`\nprevious_findings:\n\`\`\`json\n${JSON.stringify(history.previous?.findings ?? [], null, 2)}\n\`\`\``);
  data.push(
    `\npreviously_withdrawn:\n\`\`\`json\n${JSON.stringify(history.previous?.withdrawn ?? [], null, 2)}\n\`\`\``,
  );
  data.push(`\nmaintainer_comments:\n\`\`\`json\n${JSON.stringify(history.maintainerComments, null, 2)}\n\`\`\``);

  const allowCheckoutFallback = !config.triggerCommentId;
  return `${loadInstructions(pr.baseSha, reviewableFiles, allowCheckoutFallback)}${scopeSection}${data.join("\n")}`;
}

function runAgyReviewer(
  prompt: string,
  repoDir: string,
  config: Config,
  gitEnv: { developerDir: string; realGitDir: string },
) {
  const workDir = mkdtempSync(join(tmpdir(), "norbiai-agy-"));
  const workspaceDir = join(workDir, "workspace");
  const settingsPath = join(workDir, "settings.json");
  const schemaPath = join(workDir, "schema.json");

  try {
    mkdirSync(workspaceDir, { recursive: true });
    writeFileSync(schemaPath, OUTPUT_JSON_SCHEMA, "utf8");
    writeFileSync(
      settingsPath,
      `${JSON.stringify({
        agentMode: "",
        toolPermission: "proceed-in-sandbox",
        enableTerminalSandbox: true,
        allowNonWorkspaceAccess: false,
        trustedWorkspaces: [],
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
    const proc = spawnSync(
      "agy",
      [
        "--input-format",
        "stream-json",
        "--output-format",
        "stream-json",
        "--json-schema",
        schemaPath,
        "--model",
        config.model,
        "--effort",
        config.effort,
        "--sandbox",
        "--settings",
        settingsPath,
        "--no-server",
        "--disable-slash-commands",
      ],
      {
        cwd: workspaceDir,
        input: inputLine,
        encoding: "utf8",
        env: buildReviewerEnv(gitEnv),
        timeout: config.timeoutMs,
        maxBuffer: 64 * 1024 * 1024,
      },
    );

    if (proc.stderr) process.stderr.write(redactSecrets(proc.stderr.slice(0, 4000)));

    const timedOut = proc.error?.message.includes("ETIMEDOUT") ?? false;
    const exitCode = proc.status ?? (timedOut ? 124 : 1);
    const seenToolSteps = new Set<number>();
    let unindexedToolCalls = 0;
    let resultPayload: JsonObject | null = null;

    for (const line of (proc.stdout ?? "").split("\n")) {
      if (!line.trim()) continue;
      const event = parseJson(line);
      if (!isJsonObject(event)) continue;

      if (event.event === "step_update" && isJsonObject(event.step_update)) {
        const step = event.step_update;
        const hasToolError = isJsonObject(step.tool_info) && Boolean(step.tool_info.error);
        if (step.step_type === "tool" && step.state === "DONE" && !hasToolError) {
          if (typeof step.step_index === "number") {
            seenToolSteps.add(step.step_index);
          } else {
            unindexedToolCalls += 1;
          }
        }
      } else if (event.event === "result" && isJsonObject(event.result)) {
        resultPayload = event.result;
      }
    }

    const toolCalls = seenToolSteps.size + unindexedToolCalls;
    let tokens: number | null = null;
    if (resultPayload && isJsonObject(resultPayload.usage)) {
      let total = 0;
      for (const key of ["input_tokens", "cache_read_tokens", "output_tokens"]) {
        const value = resultPayload.usage[key];
        if (typeof value === "number" && Number.isFinite(value)) total += value;
      }
      tokens = total;
    }

    let error = "";
    let output: ReviewOutput | null = null;
    let parseError = "";

    if (!resultPayload) {
      parseError = "Missing result event from Antigravity CLI";
    } else if (readString(resultPayload, "status") !== "SUCCESS") {
      error = sanitizeLine(
        readString(resultPayload, "error") || readString(resultPayload, "status") || "unknown error",
      );
    } else {
      const response = readString(resultPayload, "response");
      output = response ? parseReviewOutput(extractFencedJson(response), true) : null;
      if (!output) {
        const denied = Array.isArray(resultPayload.denied_actions) && resultPayload.denied_actions.length > 0;
        parseError = denied
          ? "Antigravity CLI denied a required tool permission"
          : "Reviewer output did not match required JSON schema";
      }
    }

    if (!error && exitCode !== 0 && proc.error) {
      error = sanitizeLine(proc.error.message);
    }

    return { exitCode, timedOut, toolCalls, tokens, error, output, parseError };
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
  const fence = computeFence(jsonText);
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

function main(): number {
  const config = readConfig();
  const pr = resolvePullRequest(config);
  const repoDir = realpathSync(process.cwd());
  const runUrl = `${config.serverUrl}/${config.repository}/actions/runs/${config.runId}`;

  try {
    const history = loadHistory(config);
    const { scope, reviewedSha } = determineScope(
      pr.baseSha,
      pr.headSha,
      history.previous?.commit ?? "",
      config.fullReview,
    );
    const changedFiles = git(["diff", "--no-renames", "--name-only", `${pr.baseSha}...${pr.headSha}`])
      .split("\n")
      .filter((line) => line.trim() !== "");
    const reviewableFiles = changedFiles.filter((file) => !isIgnoredPath(file));
    const skippedFiles = changedFiles.filter(isIgnoredPath);
    const gitEnv = resolveGitEnvironment();
    const diff = buildDiffPayload(repoDir, gitEnv.gitCmd, pr.baseSha, pr.headSha, scope, reviewedSha, reviewableFiles);
    const prompt = composePrompt(
      config,
      repoDir,
      gitEnv.gitCmd,
      pr,
      scope,
      reviewedSha,
      reviewableFiles,
      skippedFiles,
      diff,
      history,
    );

    const startedAt = Date.now();
    let run = runAgyReviewer(prompt, repoDir, config, gitEnv);
    let blind = run.exitCode === 0 && !run.timedOut && !run.error && !diff.diffWhole && run.toolCalls === 0;
    if (blind && Date.now() - startedAt < config.retryBudgetMs) {
      writeLine("::notice title=NorbiAI retried a blind review::Reviewer made no tool calls on a partial diff.");
      run = runAgyReviewer(prompt, repoDir, config, gitEnv);
      blind = run.exitCode === 0 && !run.timedOut && !run.error && !diff.diffWhole && run.toolCalls === 0;
    }

    const seconds = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    const meta: JsonObject = {
      model: config.model,
      effort: config.effort,
      seconds,
      tokens: run.tokens,
      run: runUrl,
    };

    if (run.exitCode !== 0 || run.error || !run.output || blind) {
      const error = run.timedOut
        ? "Review timed out."
        : run.exitCode !== 0
          ? `Reviewer exited with code ${run.exitCode}.${run.error ? ` ${run.error}.` : ""}`
          : run.error
            ? `${run.error}.`
            : blind
              ? "Reviewer did not inspect omitted diff files."
              : run.parseError || "Reviewer returned invalid output.";
      return failReview(config, pr.headSha, error, meta, history.oldFailureIds);
    }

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

    if (history.previous && history.previous.commit === pr.headSha) {
      const accounted = new Set([...findings.map((item) => item.id), ...withdrawn.map((item) => item.id)]);
      const dropped = history.previous.findings.filter((item) => !accounted.has(item.id));
      if (dropped.length > 0) {
        return failReview(
          config,
          pr.headSha,
          `Reviewer dropped ${dropped.length} previous finding(s) on an unchanged commit without withdrawal.`,
          meta,
          history.oldFailureIds,
        );
      }
    }

    const blockers = findings.filter((item) => item.severity === "blocker").length;
    const reviewPayload: JsonObject = {
      status: blockers > 0 ? "fail" : "pass",
      commit: pr.headSha,
      scope,
      ...(scope === "since" ? { reviewedSince: reviewedSha } : {}),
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
    const message = sanitizeLine(error instanceof Error ? error.message : String(error));
    setCommitStatus(config, pr.headSha, "failure", "Review crashed before completing");
    writeLine(`::error title=NorbiAI review crashed::${message}`);
    return 1;
  }
}

if (import.meta.main) {
  process.exit(main());
}
