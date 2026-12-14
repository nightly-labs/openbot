import type { AgentProviderId } from "./agent-providers";
import type { ConversationMessage } from "./ipc-conversation-messages";
import { isDynamicRecord, isOneOf, isString } from "./runtime-values";

const ISSUE_FORM = "https://github.com/nightly-labs/openbot/issues/new?template=";

export const FEEDBACK_CHECK_CAPABILITY = "feedback-check-v1";

export function feedbackChatPath(path: string, openingChat: boolean): string {
  return openingChat ? `${path}${path.includes("?") ? "&" : "?"}chat=1` : path;
}

export const FEEDBACK_REPOSITORY = "nightly-labs/openbot";

export const FEEDBACK_KINDS = ["bug", "idea"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

const FEEDBACK_SENT_LABEL = "from-app";
const FEEDBACK_AGENT_LABEL = "agent-reported";

const MOBILE_BUG_FORM = { template: "mobile_bug_report.yml", titlePrefix: "[Mobile]: " } as const;
const MOBILE_SERVER_KINDS = {
  "Desktop app": "Desktop app on my computer",
  Server: "Self-hosted server",
  "Hosted server": "Hosted server",
} as const satisfies Record<FeedbackHost, string>;

const ISSUE_FORMS = {
  bug: { template: "bug_report.yml", titlePrefix: "[Bug]: ", labels: ["bug", "needs-triage"] },
  idea: { template: "feature_request.yml", titlePrefix: "[Feature]: ", labels: ["enhancement", "needs-triage"] },
} as const satisfies Record<FeedbackKind, { template: string; titlePrefix: string; labels: readonly string[] }>;

export type BugReportPlatform = "macOS" | "Windows" | "Linux" | "Web client";

export function bugReportPlatform(nodePlatform: string): Exclude<BugReportPlatform, "Web client"> {
  if (nodePlatform === "darwin") return "macOS";
  if (nodePlatform === "win32") return "Windows";
  return "Linux";
}

const PROVIDER_OPTIONS: Partial<Record<AgentProviderId, BugReportProvider>> = {
  codex: "ChatGPT (Codex CLI)",
  claude: "Claude (Claude Code)",
  grok: "Grok",
  opencode: "OpenCode",
  antigravity: "Gemini (Antigravity)",
  cursor: "Cursor",
  cline: "Cline",
  pi: "Pi",
  muse: "Muse",
  acp: "Custom agent (ACP)",
};

export const BUG_REPORT_INSTALL_SOURCES = ["Built from source", "Other"] as const;
export const BUG_REPORT_PROVIDERS = [
  "ChatGPT (Codex CLI)",
  "Claude (Claude Code)",
  "Grok",
  "OpenCode",
  "Gemini (Antigravity)",
  "Cursor",
  "Cline",
  "Pi",
  "Muse",
  "Custom agent (ACP)",
  "Not related to a provider",
] as const;
export type BugReportProvider = (typeof BUG_REPORT_PROVIDERS)[number];
export const BUG_REPORT_AREAS = [
  "Conversations and messages",
  "Agents and providers",
  "Routines and schedules",
  "Team and shared agents",
  "Browser",
  "Computer use",
  "Connectors and channels (Slack, Discord, Telegram, GitHub)",
  "MCP apps",
  "Skills",
  "Memory",
  "Files and attachments",
  "Remote servers and remote desktop",
  "Phone app and pairing",
  "Voice",
  "Updates and installation",
  "Sign-in and account",
  "Other",
] as const;
export const BUG_REPORT_SEVERITIES = [
  "Crash or the app does not start",
  "Data loss",
  "Blocked, with no workaround",
  "Works, but incorrectly or slowly",
  "Visual or text problem",
] as const;
export const BUG_REPORT_FREQUENCIES = ["Every time", "Sometimes", "One time only"] as const;
export const BUG_REPORT_REGRESSIONS = ["Yes", "No", "I do not know"] as const;
export type BugReportArea = (typeof BUG_REPORT_AREAS)[number];
export type BugReportSeverity = (typeof BUG_REPORT_SEVERITIES)[number];
export type BugReportFrequency = (typeof BUG_REPORT_FREQUENCIES)[number];
export type BugReportRegression = (typeof BUG_REPORT_REGRESSIONS)[number];
const BUG_REPORT_PLATFORMS: readonly BugReportPlatform[] = ["macOS", "Windows", "Linux", "Web client"];

export const FEATURE_REQUEST_TYPES = [
  "Small improvement to an existing feature",
  "New provider",
  "New MCP app or connector",
  "New feature",
  "Change to existing behavior",
] as const;
export type FeatureRequestType = (typeof FEATURE_REQUEST_TYPES)[number];

export const FEEDBACK_HOSTS = ["Desktop app", "Server", "Hosted server"] as const;
export type FeedbackHost = (typeof FEEDBACK_HOSTS)[number];
export const FEEDBACK_SURFACES = ["Desktop app", "Web app", "Phone app"] as const;
export type FeedbackSurface = (typeof FEEDBACK_SURFACES)[number];
export const FEEDBACK_QUESTIONS = ["steps", "frequency", "regression", "error", "recovery", "surface"] as const;
export type FeedbackQuestion = (typeof FEEDBACK_QUESTIONS)[number];

export interface FeedbackFollowUp {
  readonly id: number;
  readonly question: FeedbackQuestion;
}

export const FEEDBACK_FINDERS = ["user", "agent"] as const;
export type FeedbackFinder = (typeof FEEDBACK_FINDERS)[number];

export const FEEDBACK_PHONE_PLATFORMS = ["iOS", "Android"] as const;
export type FeedbackPhonePlatform = (typeof FEEDBACK_PHONE_PLATFORMS)[number];

export const FEEDBACK_LIMITS = {
  title: 200,
  fact: 200,
  text: 1000,
  errors: 1500,
  phoneLog: 6000,
} as const;

export interface FeedbackPhone {
  readonly platform: FeedbackPhonePlatform;
  readonly appVersion: string;
  readonly system: string;
  readonly network: string;
  readonly log: string;
}

export interface FeedbackFacts {
  readonly platform: BugReportPlatform;
  readonly version?: string;
  readonly os?: string;
  readonly builtFromSource?: boolean;
  readonly host?: FeedbackHost;
}

export interface BugReportDetails {
  readonly title?: string;
  readonly description?: string;
  readonly reproduction?: string;
  readonly area?: BugReportArea;
  readonly severity?: BugReportSeverity;
  readonly occurrences?: number;
  readonly frequency?: BugReportFrequency;
  readonly regression?: BugReportRegression;
  readonly provider?: AgentProviderId;
  readonly providerVersion?: string;
}

export interface FeatureRequestDetails {
  readonly title?: string;
  readonly type?: FeatureRequestType;
  readonly problem?: string;
  readonly proposal?: string;
}

function issueFormUrl(kind: FeedbackKind, title: string | undefined, query: URLSearchParams): string {
  const form = ISSUE_FORMS[kind];
  if (title) query.set("title", `${form.titlePrefix}${title}`);
  return `${ISSUE_FORM}${form.template}&${query.toString()}`;
}

function occurrenceCount(count: number) {
  return count === 1 ? "1 occurrence" : `${count} occurrences`;
}

function formDescription(details: Pick<BugReportDetails, "description" | "occurrences">) {
  return details.occurrences
    ? [details.description, `Frequency: ${occurrenceCount(details.occurrences)}`].filter(Boolean).join("\n\n")
    : details.description;
}

export function bugReportFormUrl(facts: FeedbackFacts, details: BugReportDetails = {}): string {
  const query = new URLSearchParams({ platform: facts.platform });
  if (facts.builtFromSource) query.set("install-source", "Built from source");
  if (facts.version) query.set("version", facts.version);
  if (facts.os) query.set("os", facts.os);
  const providerOption = details.provider && PROVIDER_OPTIONS[details.provider];
  if (providerOption) query.set("providers", providerOption);
  if (details.providerVersion) query.set("provider-version", details.providerVersion);
  if (details.area) query.set("area", details.area);
  if (details.severity) query.set("severity", details.severity);
  if (details.frequency) query.set("frequency", details.frequency);
  if (details.regression) query.set("regression", details.regression);
  const description = formDescription(details);
  if (description) query.set("description", description);
  if (details.reproduction) query.set("reproduction", details.reproduction);
  return issueFormUrl("bug", details.title, query);
}

export function mobileBugReportFormUrl(
  details: Pick<
    BugReportDetails,
    "title" | "description" | "reproduction" | "severity" | "frequency" | "occurrences"
  > = {},
  phone?: Omit<FeedbackPhone, "log"> | null,
  server: Pick<FeedbackFacts, "version" | "host"> = {},
): string {
  const query = new URLSearchParams();
  if (phone) {
    query.set("platform", phone.platform);
    query.set("app-version", phone.appVersion);
    query.set("device", phone.system);
    query.set("network", phone.network);
  }
  if (server.version) query.set("server-version", server.version);
  if (server.host) query.set("server-kind", MOBILE_SERVER_KINDS[server.host]);
  if (details.severity) query.set("severity", details.severity);
  if (details.frequency) query.set("frequency", details.frequency);
  const description = formDescription(details);
  if (description) query.set("description", description);
  if (details.reproduction) query.set("reproduction", details.reproduction);
  if (details.title) query.set("title", `${MOBILE_BUG_FORM.titlePrefix}${details.title}`);
  return `${ISSUE_FORM}${MOBILE_BUG_FORM.template}&${query.toString()}`;
}

export function featureRequestFormUrl(details: FeatureRequestDetails = {}): string {
  const query = new URLSearchParams({ contribution: "No" });
  if (details.type) query.set("type", details.type);
  if (details.problem) query.set("problem", details.problem);
  if (details.proposal) query.set("proposal", details.proposal);
  return issueFormUrl("idea", details.title, query);
}

interface SentFacts {
  readonly title: string;
  readonly platform: BugReportPlatform;
  readonly installSource: (typeof BUG_REPORT_INSTALL_SOURCES)[number];
  readonly version: string;
  readonly os: string;
  readonly provider: BugReportProvider;
  readonly providerVersion: string;
  readonly model: string;
  readonly effort: string;
  readonly host: FeedbackHost | null;
  readonly surface: FeedbackSurface | null;
  readonly foundBy: FeedbackFinder;
  readonly recentErrors: string;
  readonly sameAs: number | null;
}

export interface BugReport extends SentFacts {
  readonly kind: "bug";
  readonly area: BugReportArea | null;
  readonly severity: BugReportSeverity | null;
  readonly occurrences?: number;
  readonly frequency: BugReportFrequency | null;
  readonly regression: BugReportRegression | null;
  readonly description: string;
  readonly reproduction: string;
  readonly phone: FeedbackPhone | null;
}

export function feedbackNeedsPhone(feedback: Pick<Feedback, "kind" | "surface">): boolean {
  return feedback.kind === "bug" && feedback.surface === "Phone app";
}

export function feedbackLacksPhone(feedback: Feedback): boolean {
  return feedback.kind === "bug" && feedbackNeedsPhone(feedback) && feedback.phone === null;
}

export function withFeedbackPhone(feedback: BugReport, phone: FeedbackPhone): BugReport {
  return { ...feedback, phone };
}

export interface FeatureRequest extends SentFacts {
  readonly kind: "idea";
  readonly type: FeatureRequestType | null;
  readonly proposal: string;
  readonly problem: string;
}

export type Feedback = BugReport | FeatureRequest;

export function bugReportProviderFacts(
  provider: AgentProviderId,
  version: string,
): { provider: BugReportProvider; providerVersion: string } {
  const option = PROVIDER_OPTIONS[provider];
  if (option) return { provider: option, providerVersion: version };
  return { provider: "Custom agent (ACP)", providerVersion: `${provider} ${version}`.trim() };
}

type Section = readonly [label: string, value: string | null, required: boolean];

function factSections(feedback: Feedback): Section[] {
  const phone = feedback.kind === "bug" ? feedback.phone : null;
  return [
    ["Platform", feedback.platform, true],
    ["Installation source", feedback.installSource, true],
    ["OpenBot version", feedback.version, true],
    ["Operating system and hardware", feedback.os, true],
    ["Agent runs on", feedback.host, false],
    ["Seen in", feedback.surface, false],
    ["Phone platform", phone?.platform ?? null, false],
    ["Mobile app version", phone?.appVersion ?? null, false],
    ["Device and system version", phone?.system ?? null, false],
    ["Network and VPN", phone?.network ?? null, false],
    ["Providers", feedback.provider, true],
    ["Provider CLI version", feedback.providerVersion, false],
    ["Model", feedback.model, false],
    ["Reasoning effort", feedback.effort, false],
  ];
}

function bugFacts(feedback: BugReport): Section[] {
  return [
    ["Area", feedback.area, false],
    ["Severity", feedback.severity, false],
    ["Frequency", feedback.occurrences ? occurrenceCount(feedback.occurrences) : feedback.frequency, false],
    ["Did this work in an earlier version?", feedback.regression, false],
  ];
}

function textSections(feedback: Feedback): Section[] {
  return feedback.kind === "bug"
    ? [
        ...bugFacts(feedback),
        ["What happened?", feedback.description, true],
        ["Steps to reproduce", feedback.reproduction, false],
      ]
    : [
        ["Type of request", feedback.type, false],
        ["Problem", feedback.problem, false],
        ["Proposed behavior", feedback.proposal, true],
      ];
}

function codeBlock(text: string): string {
  const longest = Math.max(2, ...Array.from(text.matchAll(/`+/gu), (match) => match[0].length));
  const fence = "`".repeat(longest + 1);
  return `${fence}text\n${text}\n${fence}`;
}

function sectionsMarkdown(sections: readonly Section[], feedback: Feedback): string[] {
  const answers = sections.flatMap(([label, value, required]) => {
    const answer = noMentions(value?.trim() ?? "");
    if (!answer && !required) return [];
    return [`### ${label}\n\n${answer || "_No response_"}`];
  });
  if (feedback.recentErrors.trim())
    answers.push(`### Recent errors in the chat\n\n${codeBlock(noMentions(feedback.recentErrors.trim()))}`);
  const phoneLog = feedback.kind === "bug" ? feedback.phone?.log.trim() : "";
  if (phoneLog)
    answers.push(
      `### Phone support log\n\n<details>\n<summary>Warnings, errors and connection events</summary>\n\n${codeBlock(noMentions(phoneLog))}\n\n</details>`,
    );
  return answers;
}

function feedbackFooter(feedback: Feedback) {
  return feedback.foundBy === "agent"
    ? "Sent from the OpenBot app. The agent found this problem while it worked, and wrote this text. The user approved it before it was sent."
    : "Sent from the OpenBot app. An agent wrote this text, and the user approved it before it was sent.";
}

export function feedbackIssue(feedback: Feedback): { title: string; body: string; labels: string[] } {
  const sections =
    feedback.kind === "bug"
      ? [...factSections(feedback), ...textSections(feedback)]
      : [...textSections(feedback), ...factSections(feedback)];
  const form = ISSUE_FORMS[feedback.kind];
  const titlePrefix = feedbackNeedsPhone(feedback) ? MOBILE_BUG_FORM.titlePrefix : form.titlePrefix;
  return {
    title: `${titlePrefix}${noMentions(feedback.title)}`,
    body: [...sectionsMarkdown(sections, feedback), "---", feedbackFooter(feedback)].join("\n\n"),
    labels: [...form.labels, FEEDBACK_SENT_LABEL, ...(feedback.foundBy === "agent" ? [FEEDBACK_AGENT_LABEL] : [])],
  };
}

export function feedbackComment(feedback: Feedback): string {
  const sections = [["Title", feedback.title, true] as const, ...textSections(feedback), ...factSections(feedback)];
  return [
    "Another report of this problem from the OpenBot app.",
    ...sectionsMarkdown(sections, feedback),
    "---",
    feedbackFooter(feedback),
  ].join("\n\n");
}

const TECHNICAL_TERM = /^(?:api|mcp|ios|vpn|ssh|cli|dns|acp|tcp|udp|tls|url|cpu|gpu|pdf|sso|otp|[45]\d{2})$/u;

export function feedbackTitleWords(title: string): string[] {
  const words = title
    .normalize("NFKC")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => TECHNICAL_TERM.test(word) || (word.length >= 4 && !SEARCH_STOP_WORDS.has(word)));
  return [...new Set(words)];
}

export function feedbackSearchTerms(title: string): string[] {
  return feedbackTitleWords(title)
    .sort((a, b) => Number(TECHNICAL_TERM.test(b)) - Number(TECHNICAL_TERM.test(a)) || b.length - a.length)
    .slice(0, 6);
}

export function feedbackFingerprint(title: string): string {
  const terms = feedbackSearchTerms(title);
  return terms.length ? terms.sort().join(" ") : title.toLowerCase().trim();
}

const SEARCH_STOP_WORDS: ReadonlySet<string> = new Set([
  "after",
  "feature",
  "mobile",
  "error",
  "failed",
  "fails",
  "cannot",
  "agent",
  "agents",
  "does",
  "doesn",
  "from",
  "have",
  "into",
  "openbot",
  "should",
  "that",
  "the",
  "there",
  "this",
  "when",
  "with",
  "work",
  "works",
]);

export interface SimilarFeedbackIssue {
  readonly closed?: boolean;
  readonly number: number;
  readonly title: string;
  readonly url: string;
  readonly summary: string;
}

export function feedbackPreview(
  feedback: Feedback,
  notes: { recentErrors: string; sameAs: (issue: number) => string },
): string {
  const parts =
    feedback.kind === "bug"
      ? [feedback.title, feedback.description, feedback.reproduction]
      : [feedback.title, feedback.proposal, feedback.problem];
  if (feedback.kind === "bug") {
    const evidence = bugFacts(feedback).flatMap(([label, value]) =>
      value ? [`${label}${label.endsWith("?") ? "" : ":"} ${value}`] : [],
    );
    if (feedback.surface) evidence.unshift(`Seen in: ${feedback.surface}`);
    if (evidence.length) parts.push(evidence.join("\n"));
  }
  if (feedback.recentErrors.trim()) parts.push(notes.recentErrors, feedback.recentErrors.trim());
  if (feedback.sameAs !== null) parts.push(notes.sameAs(feedback.sameAs));
  return parts.filter((part) => part.trim()).join("\n\n");
}

function text(field: unknown, limit: number, required: boolean): string | null {
  if ((field === undefined || field === null) && !required) return "";
  if (!isString(field) || field.length > limit) return null;
  return required && !field.trim() ? null : field;
}

export function parseFeedbackPhone(value: unknown): FeedbackPhone | null {
  if (!isDynamicRecord(value) || !isOneOf(FEEDBACK_PHONE_PLATFORMS, value.platform)) return null;
  const appVersion = text(value.appVersion, FEEDBACK_LIMITS.fact, true);
  const system = text(value.system, FEEDBACK_LIMITS.fact, true);
  const network = text(value.network, FEEDBACK_LIMITS.fact, true);
  const log = text(value.log, FEEDBACK_LIMITS.phoneLog, true);
  if (appVersion === null || system === null || network === null || log === null) return null;
  return { platform: value.platform, appVersion, system, network, log };
}

export function parseFeedback(value: unknown): Feedback | null {
  if (!isDynamicRecord(value)) return null;
  const choice = <const T extends readonly string[]>(options: T, field: unknown): T[number] | null | undefined => {
    if (field === undefined || field === null) return null;
    return isOneOf(options, field) ? field : undefined;
  };
  const title = text(value.title, FEEDBACK_LIMITS.title, true);
  const version = text(value.version, FEEDBACK_LIMITS.fact, true);
  const os = text(value.os, FEEDBACK_LIMITS.fact, true);
  const providerVersion = text(value.providerVersion, FEEDBACK_LIMITS.fact, false);
  const model = text(value.model, FEEDBACK_LIMITS.fact, false);
  const effort = text(value.effort, FEEDBACK_LIMITS.fact, false);
  const recentErrors = text(value.recentErrors, FEEDBACK_LIMITS.errors, false);
  const host = choice(FEEDBACK_HOSTS, value.host);
  const surface = choice(FEEDBACK_SURFACES, value.surface);
  const foundBy =
    value.foundBy === undefined || value.foundBy === null ? "user" : choice(FEEDBACK_FINDERS, value.foundBy);
  const sameAs =
    value.sameAs === undefined || value.sameAs === null ? null : isIssueNumber(value.sameAs) ? value.sameAs : undefined;
  if (
    title === null ||
    version === null ||
    os === null ||
    providerVersion === null ||
    model === null ||
    effort === null ||
    recentErrors === null ||
    host === undefined ||
    surface === undefined ||
    !foundBy ||
    sameAs === undefined ||
    !isOneOf(BUG_REPORT_PLATFORMS, value.platform) ||
    !isOneOf(BUG_REPORT_INSTALL_SOURCES, value.installSource) ||
    !isOneOf(BUG_REPORT_PROVIDERS, value.provider)
  )
    return null;
  const facts: SentFacts = {
    title,
    platform: value.platform,
    installSource: value.installSource,
    version,
    os,
    provider: value.provider,
    providerVersion,
    model,
    effort,
    host,
    surface,
    foundBy,
    recentErrors,
    sameAs,
  };
  if (value.kind === "idea") {
    const type = choice(FEATURE_REQUEST_TYPES, value.type);
    const proposal = text(value.proposal, FEEDBACK_LIMITS.text, true);
    const problem = text(value.problem, FEEDBACK_LIMITS.text, false);
    if (type === undefined || proposal === null || problem === null) return null;
    return { kind: "idea", ...facts, type, proposal, problem };
  }
  if (value.kind !== "bug") return null;
  const description = text(value.description, FEEDBACK_LIMITS.text, true);
  const reproduction = text(value.reproduction, FEEDBACK_LIMITS.text, false);
  const area = choice(BUG_REPORT_AREAS, value.area);
  const severity = choice(BUG_REPORT_SEVERITIES, value.severity);
  const frequency = choice(BUG_REPORT_FREQUENCIES, value.frequency);
  const occurrences = value.occurrences;
  if (occurrences != null && (typeof occurrences !== "number" || !Number.isSafeInteger(occurrences) || occurrences < 1))
    return null;
  const regression = choice(BUG_REPORT_REGRESSIONS, value.regression);
  const phone = value.phone === undefined || value.phone === null ? null : parseFeedbackPhone(value.phone);
  if (
    description === null ||
    reproduction === null ||
    area === undefined ||
    severity === undefined ||
    frequency === undefined ||
    regression === undefined ||
    (phone === null && value.phone !== undefined && value.phone !== null)
  )
    return null;
  return {
    kind: "bug",
    ...facts,
    area,
    severity,
    ...(occurrences != null ? { occurrences, frequency: null } : { frequency }),
    regression,
    description,
    reproduction,
    phone,
  };
}

function isIssueNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1;
}

function noMentions(text: string): string {
  return text.replace(/@(?=[A-Za-z0-9])/gu, "@\u200b");
}

const FEEDBACK_SENT_ITEM_TYPE_PREFIX = "feedback-sent:";
const FEEDBACK_WITHDRAWN_ITEM_TYPE_PREFIX = "feedback-withdrawn:";

export interface FeedbackIssue {
  readonly number: number;
  readonly url: string;
}

export interface FeedbackCardIssue extends FeedbackIssue {
  readonly withdrawn: boolean;
}

function feedbackItemType(prefix: string, number: number): string {
  if (!Number.isSafeInteger(number) || number < 1) throw new Error("A valid issue number is required.");
  return `${prefix}${number}`;
}

export function feedbackSentItemType(number: number): string {
  return feedbackItemType(FEEDBACK_SENT_ITEM_TYPE_PREFIX, number);
}

export function feedbackWithdrawnItemType(number: number): string {
  return feedbackItemType(FEEDBACK_WITHDRAWN_ITEM_TYPE_PREFIX, number);
}

export function feedbackRequest(message: ConversationMessage) {
  if (message.author !== "system" || message.source !== "system" || message.status !== "completed") return null;
  const match = /^feedback-request:([1-9]\d{0,15}):([1-9]\d{0,15}):([a-z]+)$/u.exec(message.itemType ?? "");
  if (!match || !isOneOf(FEEDBACK_QUESTIONS, match[3])) return null;
  const number = Number(match[1]);
  const id = Number(match[2]);
  return isIssueNumber(number) && isIssueNumber(id) ? { number, id, question: match[3] } : null;
}

export function feedbackSentIssue(message: ConversationMessage): FeedbackCardIssue | null {
  if (message.author !== "system" || message.source !== "system" || message.status !== "completed") return null;
  const itemType = message.itemType ?? "";
  const withdrawn = itemType.startsWith(FEEDBACK_WITHDRAWN_ITEM_TYPE_PREFIX);
  if (!withdrawn && !itemType.startsWith(FEEDBACK_SENT_ITEM_TYPE_PREFIX)) return null;
  const digits = itemType.slice(
    (withdrawn ? FEEDBACK_WITHDRAWN_ITEM_TYPE_PREFIX : FEEDBACK_SENT_ITEM_TYPE_PREFIX).length,
  );
  if (!/^[1-9][0-9]{0,15}$/u.test(digits)) return null;
  const number = Number(digits);
  if (!Number.isSafeInteger(number)) return null;
  return { number, url: `https://github.com/${FEEDBACK_REPOSITORY}/issues/${number}`, withdrawn };
}
