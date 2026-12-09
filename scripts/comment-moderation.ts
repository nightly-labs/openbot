import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const OUTSIDE_ASSOCIATIONS = new Set(["NONE", "FIRST_TIME_CONTRIBUTOR", "FIRST_TIMER"]);
const TRUSTED_PERMISSIONS = new Set(["admin", "maintain", "write", "triage"]);
const NEW_ACCOUNT_DAYS = 60;
const DAY_MS = 24 * 60 * 60 * 1000;
const WARNING_MARKER = "<!-- comment-moderation -->";
const WARNING_AUTHOR = "github-actions";
const REPORT_PATH = ".openbot-build/comment-moderation/report.json";

const TRUSTED_HOSTS = [
  "openbot.run",
  "claude.ai",
  "bun.sh",
  "bun.com",
  "chatgpt.com",
  "astral.sh",
  "hermes-agent.nousresearch.com",
  "opencode.ai",
  "ollama.com",
  "sh.rustup.rs",
  "get.pnpm.io",
  "nodejs.org",
];
const TRUSTED_GITHUB_OWNERS = ["nightly-labs"];

const URL_PATTERN = /https?:\/\/[^\s<>()[\]"'`|]+/giu;
const INSTALL_COMMAND =
  /\b(?:curl|wget|irm|iwr|invoke-restmethod|invoke-webrequest)\b(?:\s+-{1,2}[\w-]+)*\s+["']?(https?:\/\/[^\s"'|)]+)["']?(?:\s+-{1,2}[\w-]+)*\s*\|\s*(?:sudo\s+)?(?:iex|invoke-expression|bash|sh|zsh)\b/giu;
const EXECUTABLE_EXTENSIONS = /\.(?:exe|msi|scr|bat|cmd|ps1|vbs|vbe|wsf|hta|lnk|jar|apk|dmg|pkg|iso|img|appimage)$/iu;
const ARCHIVE_EXTENSIONS = /\.(?:zip|rar|7z|tar|tgz|gz|xz)$/iu;
const ARCHIVE_PASSWORD = /\b(?:password|passcode|pass|pwd)\b\s*[:=]/iu;
const INVISIBLE_CHARACTERS = /[­​-‏⁠-⁤﻿]/gu;
const POWERSHELL_ESCAPE = /(?<=\w)`(?=\w)/gu;
const TRAILING_PUNCTUATION = /[.,;:!?]+$/u;
const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

const RULES: ReadonlyArray<{ readonly name: string; readonly pattern: RegExp }> = [
  { name: "powershell-run", pattern: /\b(?:iex|invoke-expression)\b/iu },
  {
    name: "powershell-download",
    pattern: /\b(?:irm|iwr|invoke-restmethod|invoke-webrequest|downloadstring|downloadfile|start-bitstransfer)\b/iu,
  },
  {
    name: "encoded-command",
    pattern:
      /\bpowershell(?:\.exe)?\b[^\n]*\s-(?:e|ec|enc|encodedcommand)\b|\bfrombase64string\b|\s-w(?:indowstyle)?\s+hidden\b/iu,
  },
  {
    name: "pipe-to-shell",
    pattern:
      /\b(?:curl|wget)\b[^\n]*\|\s*(?:sudo\s+)?(?:ba|z|da|k)?sh\b|\b(?:ba|z)?sh\s+(?:-c\s+)?["']?\$\(\s*(?:curl|wget)\b|\bbash\s+<\(\s*(?:curl|wget)\b|\bbase64\s+(?:-d|--decode)\b[^\n]*\|\s*(?:ba|z)?sh\b/iu,
  },
  {
    name: "system-binary",
    pattern:
      /\bmshta(?:\.exe)?\b|\bcertutil\b[^\n]*-urlcache\b|\bbitsadmin\b[^\n]*\/transfer\b|\bregsvr32\b[^\n]*\/i:|\brundll32\b[^\n]*(?:javascript:|https?:)/iu,
  },
  {
    name: "run-dialog",
    pattern:
      /\b(?:win|windows)(?:\s*key)?\s*\+\s*[rx]\b|\bpaste\s+(?:this|that|it|the\s+following|the\s+command|the\s+line|below)?\s*(?:in|into)\s+(?:a\s+|an\s+|the\s+)?(?:admin\s+|elevated\s+)?(?:windows\s+)?(?:powershell|terminal|command\s+prompt|cmd|run\s+(?:box|dialog))\b/iu,
  },
];

const MINIMIZE_COMMENT =
  "mutation($id: ID!) { minimizeComment(input: { subjectId: $id, classifier: OFF_TOPIC }) { minimizedComment { isMinimized } } }";
const DELETE_DISCUSSION_COMMENT =
  "mutation($id: ID!) { deleteDiscussionComment(input: { id: $id }) { comment { id } } }";
const DISCUSSION_COMMENTS =
  "query($id: ID!) { node(id: $id) { ... on Discussion { comments(last: 100) { nodes { body author { login } } } } } }";
const ADD_DISCUSSION_COMMENT =
  "mutation($id: ID!, $body: String!) { addDiscussionComment(input: { discussionId: $id, body: $body }) { comment { id } } }";

type CommentTarget =
  | { readonly kind: "issue"; readonly number: number; readonly commentId: number }
  | { readonly kind: "discussion"; readonly nodeId: string };

interface CommentEvent {
  readonly target: CommentTarget;
  readonly commentNodeId: string;
  readonly login: string;
  readonly userType: string;
  readonly association: string;
  readonly body: string;
  readonly url: string;
  readonly repository: string;
  readonly organization: string;
}

type BlockResult = "blocked" | "already" | "no-token" | "failed";

interface Decision {
  readonly result: "skipped" | "hidden" | "moderated";
  readonly reason?: string;
  readonly login: string;
  readonly url: string;
  readonly findings: readonly string[];
  readonly accountAgeDays?: number;
  readonly blocked?: BlockResult;
  readonly warned?: boolean;
}

function hasKey<K extends string>(value: unknown, key: K): value is { readonly [P in K]: unknown } {
  return typeof value === "object" && value !== null && key in value;
}

function stringAt(value: unknown, path: readonly string[]): string | undefined {
  let current = value;
  for (const key of path) current = hasKey(current, key) ? current[key] : undefined;
  return typeof current === "string" ? current : undefined;
}

function numberAt(value: unknown, path: readonly string[]): number | undefined {
  let current = value;
  for (const key of path) current = hasKey(current, key) ? current[key] : undefined;
  return typeof current === "number" ? current : undefined;
}

function someItem(value: unknown, match: (item: unknown) => boolean): boolean {
  return Array.isArray(value) && value.some(match);
}

function required(value: string | undefined, field: string): string {
  if (value === undefined) throw new Error(`The event has no ${field}.`);
  return value;
}

function parseEvent(path: string): CommentEvent {
  const payload = JSON.parse(readFileSync(path, "utf8"));
  const discussionNodeId = stringAt(payload, ["discussion", "node_id"]);
  const issueNumber = numberAt(payload, ["issue", "number"]);
  const commentId = numberAt(payload, ["comment", "id"]);
  let target: CommentTarget;
  if (discussionNodeId !== undefined) target = { kind: "discussion", nodeId: discussionNodeId };
  else if (issueNumber !== undefined && commentId !== undefined && Number.isInteger(issueNumber))
    target = { kind: "issue", number: issueNumber, commentId };
  else throw new Error("The event has no issue or discussion.");
  return {
    target,
    commentNodeId: required(stringAt(payload, ["comment", "node_id"]), "comment node ID"),
    login: required(stringAt(payload, ["comment", "user", "login"]), "comment author"),
    userType: required(stringAt(payload, ["comment", "user", "type"]), "author type"),
    association: required(stringAt(payload, ["comment", "author_association"]), "author association"),
    body: stringAt(payload, ["comment", "body"]) ?? "",
    url: stringAt(payload, ["comment", "html_url"]) ?? "",
    repository: required(stringAt(payload, ["repository", "full_name"]), "repository name"),
    organization: required(stringAt(payload, ["repository", "owner", "login"]), "repository owner"),
  };
}

function codePoint(value: number, original: string): string {
  return Number.isInteger(value) && value >= 0 && value <= 0x10ffff ? String.fromCodePoint(value) : original;
}

function normalize(body: string): string {
  return body
    .replace(/&#x([0-9a-f]+);?/giu, (original, hex: string) => codePoint(Number.parseInt(hex, 16), original))
    .replace(/&#(\d+);?/gu, (original, decimal: string) => codePoint(Number.parseInt(decimal, 10), original))
    .replace(/&([a-z]+);/giu, (original, name: string) => NAMED_ENTITIES[name.toLowerCase()] ?? original)
    .replace(INVISIBLE_CHARACTERS, "")
    .replace(POWERSHELL_ESCAPE, "")
    .normalize("NFKC");
}

function parseLink(link: string): URL | undefined {
  try {
    return new URL(link.replace(TRAILING_PUNCTUATION, ""));
  } catch {
    return undefined;
  }
}

function pathSegments(url: URL): string[] {
  return url.pathname
    .split("/")
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });
}

function isTrustedLink(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  if (TRUSTED_HOSTS.some((trusted) => host === trusted || host.endsWith(`.${trusted}`))) return true;
  const [owner, , section, action] = pathSegments(url);
  return (
    host === "github.com" &&
    owner !== undefined &&
    TRUSTED_GITHUB_OWNERS.includes(owner.toLowerCase()) &&
    section === "releases" &&
    action === "download"
  );
}

function isGitHubAttachment(url: URL): boolean {
  return url.hostname.toLowerCase() === "github.com" && pathSegments(url)[0] === "user-attachments";
}

function linkFindings(body: string): string[] {
  const findings = new Set<string>();
  const hasPassword = ARCHIVE_PASSWORD.test(body);
  for (const [link] of body.matchAll(URL_PATTERN)) {
    const url = parseLink(link);
    if (url === undefined || isTrustedLink(url)) continue;
    const segments = pathSegments(url);
    if (segments.some((segment) => EXECUTABLE_EXTENSIONS.test(segment))) findings.add("executable-link");
    else if (segments.some((segment) => ARCHIVE_EXTENSIONS.test(segment)) && (hasPassword || !isGitHubAttachment(url)))
      findings.add("archive-link");
  }
  return [...findings];
}

function findLures(body: string): string[] {
  const normalized = normalize(body);
  const withoutTrustedInstalls = normalized.replace(INSTALL_COMMAND, (command, link: string) => {
    const url = parseLink(link);
    return url !== undefined && isTrustedLink(url) ? " " : command;
  });
  return [
    ...RULES.filter((rule) => rule.pattern.test(withoutTrustedInstalls)).map((rule) => rule.name),
    ...linkFindings(normalized),
  ];
}

function errorOutput(error: unknown): string {
  const stderr = hasKey(error, "stderr") ? String(error.stderr) : "";
  return `${stderr}${error instanceof Error ? error.message : String(error)}`;
}

function gh(args: readonly string[], options: { readonly token?: string; readonly input?: string } = {}): string {
  return execFileSync("gh", args, {
    encoding: "utf8",
    input: options.input ?? "",
    env: { ...process.env, GH_TOKEN: options.token ?? process.env.GH_TOKEN ?? "" },
    stdio: ["pipe", "pipe", "pipe"],
  });
}

function ghUnlessNotFound(args: readonly string[], token?: string): string | undefined {
  try {
    return gh(args, token === undefined ? {} : { token });
  } catch (error) {
    if (errorOutput(error).includes("HTTP 404")) return undefined;
    throw error;
  }
}

function accountAgeDays(login: string): number {
  const createdAt = stringAt(JSON.parse(gh(["api", `users/${login}`])), ["created_at"]);
  const created = Date.parse(createdAt ?? "");
  if (Number.isNaN(created)) throw new Error(`GitHub gave no valid creation time for ${login}.`);
  return Math.floor((Date.now() - created) / DAY_MS);
}

function hasRepositoryAccess(event: CommentEvent): boolean {
  const response = ghUnlessNotFound(["api", `repos/${event.repository}/collaborators/${event.login}/permission`]);
  if (response === undefined) return false;
  return TRUSTED_PERMISSIONS.has(stringAt(JSON.parse(response), ["permission"]) ?? "");
}

function hideComment(nodeId: string): void {
  gh(["api", "graphql", "-f", `query=${MINIMIZE_COMMENT}`, "-f", `id=${nodeId}`]);
}

function deleteComment(event: CommentEvent): void {
  process.stdout.write(`Deleted comment body: ${JSON.stringify(event.body)}\n`);
  if (event.target.kind === "issue") {
    gh(["api", "-X", "DELETE", `repos/${event.repository}/issues/comments/${event.target.commentId}`]);
    return;
  }
  gh(["api", "graphql", "-f", `query=${DELETE_DISCUSSION_COMMENT}`, "-f", `id=${event.commentNodeId}`]);
}

function isWarning(comment: unknown, authorField: "user" | "author"): boolean {
  const login = stringAt(comment, [authorField, "login"]) ?? "";
  const body = stringAt(comment, ["body"]) ?? "";
  return login.replace(/\[bot\]$/u, "") === WARNING_AUTHOR && body.startsWith(WARNING_MARKER);
}

function hasWarning(event: CommentEvent): boolean {
  if (event.target.kind === "issue") {
    const pages = JSON.parse(
      gh(["api", "--paginate", "--slurp", `repos/${event.repository}/issues/${event.target.number}/comments`]),
    );
    return someItem(pages, (page) => someItem(page, (comment) => isWarning(comment, "user")));
  }
  const response = JSON.parse(
    gh(["api", "graphql", "-f", `query=${DISCUSSION_COMMENTS}`, "-f", `id=${event.target.nodeId}`]),
  );
  let nodes = response;
  for (const key of ["data", "node", "comments", "nodes"]) nodes = hasKey(nodes, key) ? nodes[key] : undefined;
  return someItem(nodes, (comment) => isWarning(comment, "author"));
}

function warningText(blocked: BlockResult): string {
  const action =
    blocked === "blocked" || blocked === "already"
      ? "We deleted the comment, and its author was blocked."
      : "We deleted the comment.";
  return [
    WARNING_MARKER,
    `**Warning:** a comment here told readers to run a command or to download a file. ${action}`,
    "",
    "Do not run commands or open files from comments of people that you do not know. The OpenBot team does not ask you to paste commands into PowerShell, a terminal or the Run dialog.",
  ].join("\n");
}

function postWarning(event: CommentEvent, blocked: BlockResult): void {
  const body = warningText(blocked);
  if (event.target.kind === "issue") {
    gh(["api", "-X", "POST", `repos/${event.repository}/issues/${event.target.number}/comments`, "-F", "body=@-"], {
      input: body,
    });
    return;
  }
  gh([
    "api",
    "graphql",
    "-f",
    `query=${ADD_DISCUSSION_COMMENT}`,
    "-f",
    `id=${event.target.nodeId}`,
    "-f",
    `body=${body}`,
  ]);
}

function blockAuthor(event: CommentEvent, token: string): BlockResult {
  if (token === "") return "no-token";
  const path = `orgs/${event.organization}/blocks/${event.login}`;
  try {
    if (ghUnlessNotFound(["api", path], token) !== undefined) return "already";
    gh(["api", "-X", "PUT", path], { token });
    return "blocked";
  } catch (error) {
    process.stdout.write(`::error::Could not block ${event.login}: ${errorOutput(error).trim()}\n`);
    return "failed";
  }
}

function moderate(event: CommentEvent, blockToken: string): Decision {
  const base = { login: event.login, url: event.url };
  if (event.userType === "Bot") return { ...base, result: "skipped", reason: "bot", findings: [] };
  if (!OUTSIDE_ASSOCIATIONS.has(event.association))
    return { ...base, result: "skipped", reason: `association ${event.association}`, findings: [] };
  const findings = findLures(event.body);
  const ageDays = accountAgeDays(event.login);
  if (ageDays >= NEW_ACCOUNT_DAYS)
    return { ...base, result: "skipped", reason: "established account", findings, accountAgeDays: ageDays };
  if (hasRepositoryAccess(event))
    return { ...base, result: "skipped", reason: "repository access", findings, accountAgeDays: ageDays };
  if (findings.length === 0) {
    hideComment(event.commentNodeId);
    process.stdout.write(`::notice::Hid a comment by ${event.login}, an account of ${ageDays} days.\n`);
    return { ...base, result: "hidden", reason: "new account", findings, accountAgeDays: ageDays };
  }
  deleteComment(event);
  const blocked = blockAuthor(event, blockToken);
  if (blocked === "no-token")
    process.stdout.write(`::warning::${event.login} was not blocked: the workflow has no token that blocks users.\n`);
  const warned = !hasWarning(event);
  if (warned) postWarning(event, blocked);
  process.stdout.write(`::notice::Deleted a comment by ${event.login} (${findings.join(", ")}).\n`);
  return { ...base, result: "moderated", findings, accountAgeDays: ageDays, blocked, warned };
}

function writeReport(decision: Decision): void {
  mkdirSync(dirname(REPORT_PATH), { recursive: true });
  writeFileSync(REPORT_PATH, `${JSON.stringify(decision, null, 2)}\n`);
}

function scan(path: string): void {
  const lines = readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => line.trim() !== "");
  let matches = 0;
  for (const line of lines) {
    const comment = JSON.parse(line);
    const findings = findLures(stringAt(comment, ["body"]) ?? "");
    if (findings.length === 0) continue;
    matches += 1;
    const login = stringAt(comment, ["login"]) ?? "";
    process.stdout.write(`${login}\t${stringAt(comment, ["html_url"]) ?? ""}\t${findings.join(",")}\n`);
  }
  process.stdout.write(`${matches} of ${lines.length} comments match.\n`);
}

function main(): void {
  const [command, path] = process.argv.slice(2);
  if (command === "scan" && path !== undefined) {
    scan(path);
    return;
  }
  if (command !== "event" || path === undefined)
    throw new Error("Usage: comment-moderation.ts event <event.json> | scan <comments.jsonl>");
  const decision = moderate(parseEvent(path), process.env.BLOCK_TOKEN ?? "");
  writeReport(decision);
  if (decision.blocked === "failed") process.exitCode = 1;
}

main();
