import { randomUUID } from "node:crypto";
import {
  decodeHealthReadAnswer,
  decodeHealthWriteAnswer,
  HEALTH_UNITS,
  type HealthInterval,
  type HealthReadAnswer,
  type HealthReadRequest,
  type HealthType,
  type HealthUnit,
  type HealthWorkoutActivity,
  type HealthWriteResult,
  isHealthRangeType,
  isHealthTotalType,
  type UiBlockHealthRequest,
} from "@openbot/contracts/health";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type {
  AgentApprovalPermissions,
  AgentPromptQuestion,
  AgentPromptResolution,
  RespondToBrowserTakeoverInput,
} from "@openbot/contracts/ipc";
import {
  COMPUTER_USE_MCP_SERVER_NAME,
  isReservedMcpServerName,
  MCP_ELICITATION_DECISION_QUESTION_ID,
  vaultExpiryText,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { decodeSharedLocationAnswer } from "@openbot/contracts/team-protocol/ui-block-location-v1";
import {
  normalizeUiBlockSpec,
  UI_API_KEY_SCOPE_FIELD_ID,
  UI_CONFIRM_ACTION_QUESTION_ID,
  UI_CONFIRM_EDIT_ACTION_ID,
  UI_HEALTH_FIELD_ID,
  UI_LOCATION_FIELD_ID,
  UI_VAULT_REQUEST_FIELDS,
  UI_VAULT_SECRET_FIELDS,
  type UiBlockResponse,
  type UiBlockSpec,
  type UiFormField,
  type UiVaultRequestField,
  uiBlockFallbackQuestions,
} from "@openbot/contracts/ui-blocks";
import { sourceText } from "@openbot/i18n/source";
import type { SavedApiKey } from "../agent-api-keys";
import type { BrowserToolArguments } from "../browser-tools";
import { isWebProtocol, websiteUrl } from "../password-vault";
import { type DynamicToolResult, getArray, getRecord, getString, isRecord } from "../protocol";

const MCP_ELICITATION_ALLOW_ONCE = "Allow once";
const MCP_ELICITATION_ALLOW_ALWAYS = "Always allow";
const MCP_ELICITATION_DECLINE = "Don't allow";
const MCP_SIGN_IN_PAGE_DONE = sourceText("status.provider.confirmContinue");
const MCP_SIGN_IN_PAGE_DECLINE = sourceText("status.agent.mcpSignInPageDecline");
const SECRET_FIELD_PATTERN = /api[_-]?key|secret|token|password|passphrase|credential/i;

export type ElicitationFieldValue = string | number | boolean | string[];

export function secretElicitationField(id: string, property: DynamicRecord | undefined): boolean {
  if (property?.writeOnly === true || getString(property, "format") === "password") return true;
  return SECRET_FIELD_PATTERN.test(`${id} ${getString(property, "title") ?? ""}`);
}

function elicitationOptionLabel(text: string): string {
  return text.slice(0, INPUT_LIMITS.promptOptionLabel);
}

function isElicitationOptionAnswer(text: string, answer: string | undefined): boolean {
  return text === answer || elicitationOptionLabel(text) === answer;
}

type ElicitationChoice = { text: string; value: string; description: string };

function titledElicitationChoices(options: unknown): ElicitationChoice[] | null {
  if (!Array.isArray(options)) return null;
  return options.filter(isRecord).flatMap((option) => {
    const value = getString(option, "const");
    if (!value) return [];
    return [{ text: getString(option, "title") ?? value, value, description: getString(option, "description") ?? "" }];
  });
}

function elicitationChoices(property: DynamicRecord): ElicitationChoice[] | null {
  const items = getRecord(property, "items");
  const source = property.type === "array" ? items : property;
  if (!source) return null;
  const titled =
    property.type === "array"
      ? (titledElicitationChoices(source.anyOf) ?? titledElicitationChoices(source.oneOf))
      : titledElicitationChoices(source.oneOf);
  if (titled) return titled;
  if (!Array.isArray(source.enum)) return null;
  const values = source.enum.filter(isString);
  const names = Array.isArray(source.enumNames) ? source.enumNames : [];
  const named = names.length === values.length && names.every((name) => isString(name) && name.trim() !== "");
  return values.map((value, index) => {
    const name = names[index];
    return { text: named && isString(name) ? name.trim() : value, value, description: "" };
  });
}

function isElicitationMultiSelect(property: DynamicRecord): boolean {
  return property.type === "array" && (elicitationChoices(property)?.length ?? 0) > 0;
}

export function isElicitationChoiceAnswer(property: DynamicRecord, answer: string): boolean {
  if (property.type === "boolean") return answer === "Yes" || answer === "No";
  return elicitationChoices(property)?.some(({ text }) => isElicitationOptionAnswer(text, answer)) ?? false;
}

function elicitationOptions(property: DynamicRecord): Array<{ label: string; description: string }> | null {
  const choices = elicitationChoices(property);
  if (choices) {
    return choices.map(({ text, description }) => ({
      label: elicitationOptionLabel(text),
      description: description.slice(0, INPUT_LIMITS.promptOptionDescription),
    }));
  }
  if (property.type === "boolean") {
    return [
      { label: "Yes", description: "" },
      { label: "No", description: "" },
    ];
  }
  return null;
}

export function elicitationValue(property: DynamicRecord | undefined, answers: string[]): ElicitationFieldValue {
  if (!property) return answers[0] ?? "";
  const choices = elicitationChoices(property);
  const choiceValue = (answer: string | undefined) =>
    choices?.find(({ text }) => isElicitationOptionAnswer(text, answer))?.value;
  if (property.type === "array") return answers.map((answer) => choiceValue(answer) ?? answer);
  if (property.type === "boolean") return /^(yes|true|1)$/i.test(answers[0] ?? "");
  const selected = choiceValue(answers[0]);
  if (selected !== undefined) return selected;
  if (property.type === "number" || property.type === "integer") {
    const parsed = Number(answers[0]);
    return Number.isFinite(parsed) ? parsed : (answers[0] ?? "");
  }
  return answers[0] ?? "";
}

export function commandText(params: unknown): string | null {
  if (!isRecord(params)) return null;
  const command = params.command;
  if (isString(command)) return command;
  if (Array.isArray(command) && command.every(isString)) return command.join(" ");
  return null;
}

function promptQuestionDetail(question: DynamicRecord): { detail?: string } {
  const detail = getString(question, "detail")?.trim();
  return detail ? { detail: detail.slice(0, INPUT_LIMITS.promptQuestion) } : {};
}

export function promptQuestions(params: unknown): AgentPromptQuestion[] {
  return getArray(params, "questions")
    .filter(isRecord)
    .map((question) => ({
      id: getString(question, "id") ?? randomUUID(),
      header: getString(question, "header") ?? "Question",
      question: getString(question, "question") ?? "The agent needs more information.",
      ...promptQuestionDetail(question),
      isSecret: question.isSecret === true,
      options: Array.isArray(question.options)
        ? question.options.filter(isRecord).map((option) => ({
            label: getString(option, "label") ?? "Option",
            description: getString(option, "description") ?? "",
          }))
        : null,
      ...(question.multiSelect === true ? { multiSelect: true } : {}),
    }));
}

function elicitationConsentQuestion(params: unknown, serverName: string | null): AgentPromptQuestion | null {
  const message = getString(params, "message")?.trim();
  if (!message) return null;
  const subject = serverName === COMPUTER_USE_MCP_SERVER_NAME ? "Computer Use" : (serverName ?? "this plugin");
  const persistence = getArray(getRecord(params, "_meta"), "persist").filter(isString);
  return {
    id: MCP_ELICITATION_DECISION_QUESTION_ID,
    header: subject.slice(0, INPUT_LIMITS.promptHeader),
    question: message.slice(0, INPUT_LIMITS.promptQuestion),
    isSecret: false,
    options: [
      { label: MCP_ELICITATION_ALLOW_ONCE, description: `Allow this ${subject} request.` },
      ...(persistence.includes("always")
        ? [{ label: MCP_ELICITATION_ALLOW_ALWAYS, description: `Remember this access for future ${subject} requests.` }]
        : []),
      { label: MCP_ELICITATION_DECLINE, description: "Keep access blocked." },
    ],
  };
}

function elicitationFieldQuestions(params: unknown, subject: string): AgentPromptQuestion[] {
  const properties = getRecord(getRecord(params, "requestedSchema"), "properties") ?? {};
  const message = getString(params, "message")?.trim() || undefined;
  return Object.entries(properties).flatMap(([id, property], index) => {
    if (!isRecord(property)) return [];
    const description = getString(property, "description");
    const question = description ?? message ?? `${subject} needs more information.`;
    const options = elicitationOptions(property);
    const hidden = options?.slice(INPUT_LIMITS.promptOptions).map((option) => option.label) ?? [];
    const detail = [
      index === 0 && description && message && message !== description ? message : undefined,
      hidden.length > 0 ? sourceText("status.agent.elicitationMoreOptions", { options: hidden.join(", ") }) : undefined,
    ]
      .filter(Boolean)
      .join(" ");
    return [
      {
        id,
        header: (getString(property, "title") ?? id).slice(0, INPUT_LIMITS.promptHeader),
        question: question.slice(0, INPUT_LIMITS.promptQuestion),
        ...(detail ? { detail: detail.slice(0, INPUT_LIMITS.promptQuestion) } : {}),
        isSecret: secretElicitationField(id, property),
        options: options?.slice(0, INPUT_LIMITS.promptOptions) ?? null,
        ...(isElicitationMultiSelect(property) ? { multiSelect: true } : {}),
      },
    ];
  });
}

const CHOICE_FREE_TEXT_SUFFIXES = ["_custom", "__other", "_other"] as const;
const NUMBERED_QUESTION_ID = /^q\d+$/u;

function choiceFreeTextFields(fields: AgentPromptQuestion[], required: ReadonlySet<string>): Map<string, string> {
  const choices = new Set(fields.filter(({ options }) => options?.length).map(({ id }) => id));
  const freeText = new Map<string, string>();
  for (const { id, options } of fields) {
    if (required.has(id) || options) continue;
    const suffix = CHOICE_FREE_TEXT_SUFFIXES.find((end) => id.endsWith(end) && choices.has(id.slice(0, -end.length)));
    if (suffix) freeText.set(id, id.slice(0, -suffix.length));
  }
  return freeText;
}

function titleAsQuestion(question: AgentPromptQuestion, property: unknown): AgentPromptQuestion {
  const title = getString(property, "title")?.trim();
  if (!title || getString(property, "description")?.trim()) return question;
  return { ...question, question: title.slice(0, INPUT_LIMITS.promptQuestion) };
}

function inQuestionNumberOrder(questions: AgentPromptQuestion[]): AgentPromptQuestion[] {
  if (!questions.every(({ id }) => NUMBERED_QUESTION_ID.test(id))) return questions;
  return questions.toSorted((left, right) => Number(left.id.slice(1)) - Number(right.id.slice(1)));
}

export function acpElicitationQuestions(
  params: unknown,
  questionInTitle: boolean,
): { questions: AgentPromptQuestion[]; typedTextFields: Map<string, string> } {
  const schema = getRecord(params, "requestedSchema");
  const properties = getRecord(schema, "properties") ?? {};
  const required = new Set(getArray(schema, "required").filter(isString));
  const fields = elicitationFieldQuestions(params, "ACP");
  const freeText = choiceFreeTextFields(fields, required);
  const questions = inQuestionNumberOrder(
    fields
      .filter(({ id }) => !freeText.has(id))
      .map((question) => (questionInTitle ? titleAsQuestion(question, properties[question.id]) : question)),
  );
  const typedTextFields = new Map(
    [...freeText]
      .filter(([id, choice]) => !id.endsWith("_custom") && !required.has(choice))
      .map(([id, choice]) => [choice, id]),
  );
  return { questions, typedTextFields };
}

function mcpSignInPage(params: unknown): { url: string; address: string } | null {
  const url = getString(params, "url");
  if (!url || !URL.canParse(url)) return null;
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) return null;
  return {
    url: parsed.href.replaceAll("(", "%28").replaceAll(")", "%29").replaceAll("`", "%60"),
    address: `${parsed.origin}${parsed.pathname}`.replaceAll("`", "%60"),
  };
}

function mcpSignInPageQuestion(params: unknown, serverName: string | null): AgentPromptQuestion | null {
  const page = mcpSignInPage(params);
  const name = serverName?.trim();
  if (!page || !name || name === CODEX_APPS_MCP_SERVER_NAME) return null;
  const subject = name === COMPUTER_USE_MCP_SERVER_NAME ? "Computer Use" : name;
  const message = getString(params, "message")?.trim();
  return {
    id: MCP_ELICITATION_DECISION_QUESTION_ID,
    header: subject.slice(0, INPUT_LIMITS.promptHeader),
    question: sourceText("status.agent.mcpSignInPage", { name: subject, ...page }),
    ...(message ? { detail: message.slice(0, INPUT_LIMITS.promptQuestion) } : {}),
    isSecret: false,
    options: [
      { label: MCP_SIGN_IN_PAGE_DONE, description: sourceText("status.agent.mcpSignInPageDoneDetail") },
      { label: MCP_SIGN_IN_PAGE_DECLINE, description: sourceText("status.agent.mcpSignInPageDeclineDetail") },
    ],
  };
}

function elicitationServerName(params: unknown): string | null {
  const name = getString(params, "serverName")?.trim() || null;
  const shown = name?.startsWith("openbot_") ? name.slice("openbot_".length) : name;
  return shown && name && !isReservedMcpServerName(name) && shown !== CODEX_APPS_MCP_SERVER_NAME ? shown : name;
}

export function mcpElicitationQuestions(params: unknown): AgentPromptQuestion[] | null {
  const serverName = elicitationServerName(params);
  const mode = getString(params, "mode") ?? "form";
  const requestedSchema = getRecord(params, "requestedSchema");
  const properties = getRecord(requestedSchema, "properties");
  if (mode === "url") {
    const question = mcpSignInPageQuestion(params, serverName);
    return question && validPromptQuestions([question]) ? [question] : null;
  }
  if ((mode !== "form" && mode !== "openai/form") || !requestedSchema || !properties) return null;

  const questions =
    Object.keys(properties).length === 0
      ? [elicitationConsentQuestion(params, serverName)].filter((question) => question !== null)
      : elicitationFieldQuestions(params, serverName ?? "This plugin");
  return validPromptQuestions(questions) ? questions : null;
}

const CODEX_APPS_MCP_SERVER_NAME = "codex_apps";

export function declinedMcpElicitationText(params: unknown): string {
  const serverName = elicitationServerName(params);
  const signIn = getString(params, "mode") === "url";
  if (serverName === CODEX_APPS_MCP_SERVER_NAME) {
    const authFailure = getRecord(getRecord(getRecord(params, "_meta"), "_codex_apps"), "connector_auth_failure");
    const app = getString(authFailure, "connector_name")?.trim();
    return signIn && app
      ? sourceText("error.backend.mcpAppReconnect", { name: app })
      : sourceText("error.backend.mcpRequestDeclined");
  }
  if (!serverName) return sourceText("error.backend.mcpRequestDeclined");
  return sourceText(signIn ? "error.backend.mcpServerSignInPage" : "error.backend.mcpServerRequestDeclined", {
    name: serverName === COMPUTER_USE_MCP_SERVER_NAME ? "Computer Use" : serverName,
  });
}

export function codexAppNeedsAutoReview(item: unknown): boolean {
  if (getString(item, "type") !== "mcpToolCall" || getString(item, "server") !== CODEX_APPS_MCP_SERVER_NAME)
    return false;
  if (getString(item, "status") !== "failed") return false;
  const texts = [
    getString(getRecord(item, "error"), "message"),
    ...getArray(getRecord(item, "result"), "content").map((part) => getString(part, "text")),
  ];
  return texts.some((text) => {
    const lower = text?.toLowerCase() ?? "";
    return lower.includes("automatic approval review") && lower.includes("full access");
  });
}

const CODEX_MCP_TOOL_CALL_APPROVAL_KIND = "mcp_tool_call";

export const MCP_TOOL_CONSENT_ALLOW_ONCE: Record<string, string[]> = {
  [MCP_ELICITATION_DECISION_QUESTION_ID]: [MCP_ELICITATION_ALLOW_ONCE],
};

export function mcpToolCallConsent(params: unknown): boolean {
  const mode = getString(params, "mode") ?? "form";
  const meta = getRecord(params, "_meta");
  const properties = getRecord(getRecord(params, "requestedSchema"), "properties");
  return (
    (mode === "form" || mode === "openai/form") &&
    properties !== null &&
    Object.keys(properties).length === 0 &&
    getString(meta, "codex_approval_kind") === CODEX_MCP_TOOL_CALL_APPROVAL_KIND
  );
}

export function mcpElicitationResult(
  params: unknown,
  answers: Record<string, string[]>,
): { action: "accept" | "cancel" | "decline"; content: DynamicRecord | null; _meta: DynamicRecord | null } {
  if (getString(params, "mode") === "url") {
    const selected = answers[MCP_ELICITATION_DECISION_QUESTION_ID]?.[0];
    if (selected === MCP_SIGN_IN_PAGE_DONE) return { action: "accept", content: null, _meta: null };
    if (selected === MCP_SIGN_IN_PAGE_DECLINE) return { action: "decline", content: null, _meta: null };
    return { action: "cancel", content: null, _meta: null };
  }
  const properties = getRecord(getRecord(params, "requestedSchema"), "properties");
  if (properties && Object.keys(properties).length > 0) {
    return elicitationFieldResult(params, properties, answers);
  }
  const selected = answers[MCP_ELICITATION_DECISION_QUESTION_ID]?.[0];
  if (selected === MCP_ELICITATION_ALLOW_ONCE) {
    return { action: "accept", content: {}, _meta: null };
  }
  if (selected === MCP_ELICITATION_ALLOW_ALWAYS && getArray(getRecord(params, "_meta"), "persist").includes("always")) {
    return { action: "accept", content: {}, _meta: { persist: "always" } };
  }
  if (selected === MCP_ELICITATION_DECLINE) {
    return { action: "decline", content: null, _meta: null };
  }
  return { action: "cancel", content: null, _meta: null };
}

function elicitationFieldResult(
  params: unknown,
  properties: DynamicRecord,
  answers: Record<string, string[]>,
): { action: "accept" | "decline"; content: DynamicRecord | null; _meta: DynamicRecord | null } {
  const content: Record<string, ElicitationFieldValue> = {};
  for (const [id, values] of Object.entries(answers)) {
    if (values.length === 0) continue;
    content[id] = elicitationValue(getRecord(properties, id) ?? undefined, values);
  }
  const required = getArray(getRecord(params, "requestedSchema"), "required").filter(isString);
  if (required.some((id) => !(id in content)) || Object.keys(content).length === 0) {
    return { action: "decline", content: null, _meta: null };
  }
  return { action: "accept", content, _meta: null };
}

export function promptQuestionsProblem(questions: AgentPromptQuestion[]): string | null {
  if (questions.length === 0) return "questions must be a non-empty array of question objects, not text.";
  if (questions.length > INPUT_LIMITS.promptQuestions)
    return `questions has ${questions.length} items; the limit is ${INPUT_LIMITS.promptQuestions}.`;
  const ids = new Set<string>();
  for (const [index, question] of questions.entries()) {
    const at = `questions[${index}]`;
    if (question.id.length === 0 || question.id.length > INPUT_LIMITS.identifier)
      return `${at}.id must have 1 to ${INPUT_LIMITS.identifier} characters. Leave id out to get one.`;
    if (ids.has(question.id))
      return `${at}.id is the id of an earlier question. Give each question a different id, or leave id out.`;
    ids.add(question.id);
    if (question.header.length > INPUT_LIMITS.promptHeader)
      return `${at}.header has ${question.header.length} characters; the limit is ${INPUT_LIMITS.promptHeader}.`;
    if (question.question.length === 0 || question.question.length > INPUT_LIMITS.promptQuestion)
      return `${at}.question must have 1 to ${INPUT_LIMITS.promptQuestion} characters.`;
    if (question.options === null) continue;
    if (question.options.length > INPUT_LIMITS.promptOptions)
      return `${at}.options has ${question.options.length} options; the limit is ${INPUT_LIMITS.promptOptions}. Keep the most likely options: the user can also type an answer.`;
    for (const [position, option] of question.options.entries()) {
      if (option.label.length === 0 || option.label.length > INPUT_LIMITS.promptOptionLabel)
        return `${at}.options[${position}].label must have 1 to ${INPUT_LIMITS.promptOptionLabel} characters.`;
      if (option.description.length > INPUT_LIMITS.promptOptionDescription)
        return `${at}.options[${position}].description has ${option.description.length} characters; the limit is ${INPUT_LIMITS.promptOptionDescription}.`;
    }
  }
  return null;
}

export function validPromptQuestions(questions: AgentPromptQuestion[]): boolean {
  return promptQuestionsProblem(questions) === null;
}

export function questionPromptText(questions: AgentPromptQuestion[], resolution: AgentPromptResolution | null): string {
  const responses = resolution?.status === "answered" ? resolution.responses : null;
  return questions
    .map((question) => {
      const lines = [`Question: ${question.question}`];
      if (!responses) return lines.join("\n");
      const response = responses[question.id];
      if (!response || response.status === "skipped") lines.push("Answer: Skipped");
      else if (question.isSecret || !response.answers) lines.push("Answer: Private answer");
      else lines.push(`Answer: ${response.answers.join(", ")}`);
      return lines.join("\n");
    })
    .join("\n\n");
}

export function promptResolution(
  questions: AgentPromptQuestion[],
  answers: Record<string, string[]>,
): AgentPromptResolution {
  if (Object.keys(answers).length === 0) return { status: "cancelled" };
  return {
    status: "answered",
    responses: Object.fromEntries(
      questions.map((question) => {
        const values = answers[question.id] ?? [];
        if (values.length === 0) return [question.id, { status: "skipped" }];
        return [question.id, question.isSecret ? { status: "answered" } : { status: "answered", answers: [...values] }];
      }),
    ),
  };
}

export function dynamicPromptResult(
  questions: AgentPromptQuestion[],
  answers: Record<string, string[]>,
): DynamicToolResult {
  const responses = questions.map((question) => {
    const values = answers[question.id] ?? [];
    const asked = { id: question.id, question: question.question };
    return values.length > 0 ? { ...asked, status: "answered", answer: values } : { ...asked, status: "skipped" };
  });
  return {
    success: true,
    contentItems: [{ type: "inputText", text: JSON.stringify({ responses }) }],
  };
}

const DETACHED_PROMPT_NOTE =
  "The user has not answered yet. The question stays open in the chat until the user answers it, writes a new message, or OpenBot restarts, and an answer arrives as the user's next message, which quotes the question. If it closes with no answer, OpenBot tells you. Do not ask it again while it is open. End your turn unless other work does not need the answer.";

export const OWNER_DECISION_PROMPT_NOTE =
  "A member who cannot choose this card's owner-only action wrote a new message, so the card left this turn. It stays open in the chat until the server owner or an admin answers it or writes a new message, or OpenBot restarts, and an answer arrives as a later message, which quotes the question. If it closes with no answer, OpenBot tells you. Do not ask it again while it is open, and do not ask the member to choose its owner-only action. Follow the new message now.";

export const SPOKEN_TURN_PROMPT_NOTE =
  "The user spoke in a voice call, so the card left this turn. It stays open in the chat until the user answers it, writes a new message, you show a new card or question in this chat, or OpenBot restarts, and an answer arrives as a later message, which quotes the question. If it closes with no answer, OpenBot tells you. Do not ask it again while it is open. Follow the spoken message now.";

const CLOSED_QUESTION_TITLE_LIMIT = 200;

export function closedQuestionTitle(questions: readonly AgentPromptQuestion[], uiBlock: boolean): string {
  const first = questions[0];
  const title = (uiBlock ? first?.header : undefined) || first?.question || "";
  return title.slice(0, CLOSED_QUESTION_TITLE_LIMIT);
}

export function closedQuestionsNote(titles: readonly string[]): string {
  return [
    "A question that you asked earlier in this chat closed with no answer, and the user cannot select it any more:",
    ...titles.map((title) => `- ${title || "(question)"}`),
    "Do not tell the user to use that card. If the message below answers it, use that answer. Otherwise, ask again only if you still need the answer.",
  ].join("\n");
}

export function detachedPromptResult(
  responseKind: "dynamic-tool" | "mcp-elicitation" | "user-input" | "ui-block",
  note = DETACHED_PROMPT_NOTE,
): DynamicToolResult | { answers: Record<string, never>; note: string } {
  if (responseKind === "user-input") return { answers: {}, note };
  const value = { status: "waiting", next: note };
  return { success: true, contentItems: [{ type: "inputText", text: JSON.stringify(value) }] };
}

export function lateAnswerText(questions: AgentPromptQuestion[], answers: Record<string, string[]>): string {
  return questions
    .flatMap((question) => {
      const values = answers[question.id] ?? [];
      if (values.length === 0) return [];
      return [`${quoted(question.question)}\n\n${values.join(", ")}`];
    })
    .join("\n\n");
}

export function editedPreviewQuestions(
  questions: AgentPromptQuestion[],
  spec: UiBlockSpec | undefined,
  preview: string | undefined,
): AgentPromptQuestion[] {
  if (preview === undefined || spec?.type !== "confirm") return questions;
  return uiBlockFallbackQuestions({ ...spec, preview: "" }).map((question) =>
    question.id === UI_CONFIRM_ACTION_QUESTION_ID
      ? { ...question, question: `${question.question}\n\n${preview}` }
      : question,
  );
}

const API_KEY_WAITING_NOTE =
  "The user has not saved the key yet. The form stays open in the chat. When the user saves the key, its name and file path arrive as the user's next message, which quotes the form title. Do not call request_api_key again before that message, also not for another key: a new form in this chat closes this one. End your turn unless other work does not need the key.";

export function apiKeyWaitingResult(blockId: string): DynamicToolResult {
  const value = { status: "waiting", blockId, next: API_KEY_WAITING_NOTE };
  return { success: true, contentItems: [{ type: "inputText", text: JSON.stringify(value) }] };
}

export function apiKeyLateAnswerText(title: string, saved: SavedApiKey | null): string {
  if (saved === null) return "";
  return [title ? quoted(title) : "", `\`${saved.name}\``, `\`${saved.path}\``].filter(Boolean).join("\n\n");
}

export function vaultLateAnswerText(title: string, savedName: string | null): string {
  if (savedName === null) return "";
  return [title ? quoted(title) : "", savedName].filter(Boolean).join("\n\n");
}

function quoted(text: string): string {
  return text
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");
}

export function expiredPromptResult(
  responseKind: "dynamic-tool" | "mcp-elicitation" | "user-input" | "ui-block",
): DynamicToolResult | { answers: Record<string, never> } | { action: "cancel"; content: null; _meta: null } {
  if (responseKind === "mcp-elicitation") return { action: "cancel", content: null, _meta: null };
  if (responseKind === "user-input") return { answers: {} };
  return {
    success: false,
    contentItems: [{ type: "inputText", text: "The question expired before the user answered." }],
  };
}

const USER_MESSAGE_NOTE =
  "The user wrote a new message in this chat instead of answering. Follow that message. If it is not in your input, end your turn: it starts next. Ask again only if you still need the answer.";

export function userMessagePromptResult(
  responseKind: "dynamic-tool" | "user-input" | "ui-block",
  blockId: string | undefined,
  userInputNote = false,
): DynamicToolResult | { answers: Record<string, never>; note?: string } {
  if (responseKind === "user-input") return userInputNote ? { answers: {}, note: USER_MESSAGE_NOTE } : { answers: {} };
  const value = {
    status: "skipped",
    ...(blockId ? { blockId } : {}),
    next: USER_MESSAGE_NOTE,
  };
  return { success: true, contentItems: [{ type: "inputText", text: JSON.stringify(value) }] };
}

export type UiBlockPromptOutcome =
  | { status: "answered"; blockId: string; response: UiBlockResponse; preview?: string | undefined }
  | { status: "skipped" | "expired"; blockId: string };

export function uiBlockPromptResult(outcome: UiBlockPromptOutcome): DynamicToolResult {
  const value =
    outcome.status === "answered"
      ? {
          status: outcome.status,
          blockId: outcome.blockId,
          ...outcome.response,
          ...(outcome.preview
            ? {
                preview: outcome.preview,
                next: "The user edited the preview. For the chosen action, use this text exactly, not your draft.",
              }
            : outcome.response.actionId === UI_CONFIRM_EDIT_ACTION_ID
              ? { next: "The user wants changes to the preview. Ask what to change." }
              : {}),
        }
      : outcome.status === "expired"
        ? {
            status: outcome.status,
            blockId: outcome.blockId,
            next: "The block closed before the user answered. Ask again only if you still need the answer.",
          }
        : { status: outcome.status, blockId: outcome.blockId };
  return { success: outcome.status !== "expired", contentItems: [{ type: "inputText", text: JSON.stringify(value) }] };
}

export const API_KEY_FIELD_ID = "key";

export const API_KEY_SCOPE_FIELD_ID = UI_API_KEY_SCOPE_FIELD_ID;

export const API_KEY_SCOPE_AGENT = sourceText("status.agent.apiKeyScope.agent");

export function apiKeyFormSpec(input: {
  name: string;
  title: string;
  placeholder?: string | undefined;
  submit?: string | undefined;
  vault?: boolean | undefined;
}): UiBlockSpec | null {
  const allAgents = sourceText("status.agent.apiKeyScope.vault");
  return normalizeUiBlockSpec({
    type: "form",
    title: input.title,
    fields: [
      {
        id: API_KEY_FIELD_ID,
        kind: "text",
        label: input.name,
        required: true,
        secret: true,
        ...(input.placeholder ? { placeholder: input.placeholder } : {}),
      },
      ...(input.vault
        ? [
            {
              id: API_KEY_SCOPE_FIELD_ID,
              kind: "segmented",
              label: sourceText("status.agent.apiKeyScope.label"),
              options: [allAgents, API_KEY_SCOPE_AGENT],
              required: true,
              value: allAgents,
            },
          ]
        : []),
    ],
    ...(input.submit ? { submit: input.submit } : {}),
  });
}

export function apiKeyPromptResult(blockId: string, saved: SavedApiKey | null): DynamicToolResult {
  const value = saved
    ? {
        status: "saved",
        blockId,
        name: saved.name,
        path: saved.path,
        ...(saved.source ? { source: saved.source } : {}),
      }
    : { status: "skipped", blockId };
  return { success: true, contentItems: [{ type: "inputText", text: JSON.stringify(value) }] };
}

export type ConfirmedActionOutput = Readonly<Record<string, string>>;

export function confirmedActionPromptResult(blockId: string, output: ConfirmedActionOutput): DynamicToolResult {
  return { success: true, contentItems: [{ type: "inputText", text: JSON.stringify({ ...output, blockId }) }] };
}

export function locationFormSpec(reason: string): UiBlockSpec | null {
  return normalizeUiBlockSpec({
    type: "form",
    title: reason,
    fields: [
      {
        id: UI_LOCATION_FIELD_ID,
        kind: "text",
        label: sourceText("status.agent.location.field"),
        placeholder: sourceText("status.agent.location.placeholder"),
        secret: true,
      },
    ],
    submit: sourceText("status.agent.location.submit"),
  });
}

const LOCATION_USE =
  "Use it only for this request. Do not repeat the coordinates unless the user asks, and do not save them to memory, files, or messages.";

export function locationPromptResult(blockId: string, response: UiBlockResponse | null): DynamicToolResult {
  const answer = response?.values?.[UI_LOCATION_FIELD_ID];
  const text = typeof answer === "string" ? answer.trim() : "";
  const location = text ? decodeSharedLocationAnswer(text) : null;
  const value = location
    ? { status: "shared", blockId, ...location, next: LOCATION_USE }
    : text
      ? { status: "shared", blockId, place: text, next: LOCATION_USE }
      : {
          status: "declined",
          blockId,
          next: "Do not ask again in this turn. Ask the user for a place if you still need one.",
        };
  return { success: true, contentItems: [{ type: "inputText", text: JSON.stringify(value) }] };
}

export function healthFormSpec(reason: string, request: UiBlockHealthRequest): UiBlockSpec | null {
  return normalizeUiBlockSpec({
    type: "form",
    title: reason,
    fields: [
      {
        id: UI_HEALTH_FIELD_ID,
        kind: "text",
        label: sourceText("status.agent.health.field"),
        placeholder: sourceText(
          request.action === "read" ? "status.agent.health.readPlaceholder" : "status.agent.health.writePlaceholder",
        ),
        secret: true,
      },
    ],
    submit: sourceText("status.agent.health.submit"),
  });
}

const HEALTH_READ_USE =
  "A missing type has no data or no read access: Apple Health does not say which. Use the data for this request only. Do not save it to memory, files or messages unless the user asks.";

type HealthRow =
  | { date: string; sum: number }
  | { date: string; average: number; min: number; max: number }
  | { date: string; asleep: number; inBed: number; awake: number; core: number; deep: number; rem: number };

interface HealthSeriesResult {
  unit: HealthUnit;
  values: HealthRow[];
  latest?: { value: number; at: string };
}

interface HealthWorkoutRow {
  activity: HealthWorkoutActivity;
  start: string;
  minutes: number;
  energyKcal?: number;
  distanceMeters?: number;
}

type HealthReadData = Partial<Record<Exclude<HealthType, "workouts">, HealthSeriesResult>> & {
  workouts?: { list: HealthWorkoutRow[]; more?: true };
};

type HealthToolResult =
  | { status: "declined"; next: string }
  | { status: "notSaved"; text: string; next: string }
  | { status: "saved"; entries: { type: HealthType; status: HealthWriteResult | undefined }[]; next: string }
  | { status: "shared"; text: string; next: string }
  | {
      status: "shared";
      timeZone: string;
      interval: HealthInterval;
      start: string;
      end: string;
      data: HealthReadData;
      noData?: HealthType[];
      next: string;
    };

function datedRows<T>(
  buckets: readonly string[],
  values: readonly (T | null)[] | undefined,
  row: (date: string, value: T) => HealthRow,
): HealthRow[] | null {
  if (!values) return null;
  const rows = buckets.flatMap((date, index) => {
    const value = values[index];
    return value === null || value === undefined ? [] : [row(date, value)];
  });
  return rows.length > 0 ? rows : null;
}

function healthSeries(type: Exclude<HealthType, "workouts">, answer: HealthReadAnswer): HealthRow[] | null {
  if (type === "sleep")
    return datedRows(answer.buckets, answer.sleep, (date, [asleep, inBed, awake, core, deep, rem]) => ({
      date,
      asleep,
      inBed,
      awake,
      core,
      deep,
      rem,
    }));
  if (type === "mindfulMinutes" || isHealthTotalType(type))
    return datedRows(answer.buckets, answer.totals[type], (date, sum) => ({ date, sum }));
  return datedRows(answer.buckets, answer.ranges[type], (date, [average, min, max]) => ({ date, average, min, max }));
}

function healthWorkouts(answer: HealthReadAnswer): HealthWorkoutRow[] {
  return (answer.workouts ?? []).map(([activity, start, minutes, energyKcal, distanceMeters]) => ({
    activity,
    start,
    minutes,
    ...(energyKcal === null ? {} : { energyKcal }),
    ...(distanceMeters === null ? {} : { distanceMeters }),
  }));
}

function healthReadData(request: HealthReadRequest, answer: HealthReadAnswer) {
  const data: HealthReadData = {};
  const noData: HealthType[] = [];
  for (const type of request.types) {
    if (type === "workouts") {
      const list = healthWorkouts(answer);
      if (list.length === 0) noData.push(type);
      else data.workouts = answer.moreWorkouts ? { list, more: true } : { list };
      continue;
    }
    const values = healthSeries(type, answer);
    if (!values) {
      noData.push(type);
      continue;
    }
    const latest = isHealthRangeType(type) ? answer.latest[type] : undefined;
    data[type] = {
      unit: HEALTH_UNITS[type],
      values,
      ...(latest ? { latest: { value: latest[0], at: latest[1] } } : {}),
    };
  }
  return { data, noData };
}

function healthAnswerText(response: UiBlockResponse | null): string {
  const answer = response?.values?.[UI_HEALTH_FIELD_ID];
  return typeof answer === "string" ? answer.trim() : "";
}

export function healthAnswered(request: UiBlockHealthRequest, response: UiBlockResponse | null): boolean {
  const text = healthAnswerText(response);
  if (!text) return false;
  if (request.action === "read") return true;
  return decodeHealthWriteAnswer(text, request.entries.length)?.results.includes("saved") === true;
}

function healthToolResult(blockId: string, value: HealthToolResult): DynamicToolResult {
  return { success: true, contentItems: [{ type: "inputText", text: JSON.stringify({ blockId, ...value }) }] };
}

function healthResultValue(request: UiBlockHealthRequest, text: string): HealthToolResult {
  if (!text)
    return {
      status: "declined",
      next: "Do not ask again in this turn. Ask the user for the values in your answer if you still need them.",
    };
  if (request.action === "write") {
    const written = decodeHealthWriteAnswer(text, request.entries.length);
    if (!written)
      return {
        status: "notSaved",
        text,
        next: "The user typed an answer and nothing was saved. Read it before you continue.",
      };
    return {
      status: "saved",
      entries: request.entries.map((entry, index) => ({ type: entry.type, status: written.results[index] })),
      next: "denied: the user did not allow OpenBot to save this type in Apple Health. Tell the user which entries were not saved.",
    };
  }
  const read = decodeHealthReadAnswer(text);
  if (!read) return { status: "shared", text, next: HEALTH_READ_USE };
  const { data, noData } = healthReadData(request, read);
  return {
    status: "shared",
    timeZone: read.timeZone,
    interval: request.interval,
    start: request.start,
    end: request.end,
    data,
    ...(noData.length > 0 ? { noData } : {}),
    next: HEALTH_READ_USE,
  };
}

export function healthPromptResult(
  blockId: string,
  request: UiBlockHealthRequest,
  response: UiBlockResponse | null,
): DynamicToolResult {
  return healthToolResult(blockId, healthResultValue(request, healthAnswerText(response)));
}

type VaultRequestArguments = BrowserToolArguments<"request_vault_item">;

export const VAULT_WEBSITE_INVALID =
  "website must be an HTTP or HTTPS website, such as example.com or http://192.168.1.1.";

const VAULT_REQUEST_WEBSITE_REFUSED = `${VAULT_WEBSITE_INVALID} The Vault keeps only website logins. Tell the user that OpenBot cannot keep this login in the Vault.`;

const VAULT_REQUEST_WEBSITE_CREDENTIALS =
  "website must not hold a user name or password. Give the website without them, and the user name as username.";

function vaultWebsiteProblem(value: string): string | null {
  const url = websiteUrl(value);
  if (!url || !isWebProtocol(url) || !url.hostname) return VAULT_REQUEST_WEBSITE_REFUSED;
  return url.username || url.password ? VAULT_REQUEST_WEBSITE_CREDENTIALS : null;
}

const VAULT_REQUEST_PREFILL: Record<VaultRequestArguments["kind"], readonly string[]> = {
  login: ["website", "username"],
  card: ["label", "nameOnCard", "expMonth", "expYear"],
  contact: UI_VAULT_REQUEST_FIELDS.contact,
};

const VAULT_REQUEST_REQUIRED: readonly UiVaultRequestField[] = ["website", "password", "number", "expiry"];

const VAULT_REQUEST_LABEL = {
  website: sourceText("status.agent.vaultField.website"),
  username: sourceText("status.agent.vaultField.username"),
  password: sourceText("status.agent.vaultField.password"),
  label: sourceText("status.agent.vaultField.label"),
  nameOnCard: sourceText("status.agent.vaultField.nameOnCard"),
  number: sourceText("status.agent.vaultField.number"),
  expiry: sourceText("status.agent.vaultField.expiry"),
  securityCode: sourceText("status.agent.vaultField.securityCode"),
  fullName: sourceText("status.agent.vaultField.fullName"),
  address: sourceText("status.agent.vaultField.address"),
  address2: sourceText("status.agent.vaultField.address2"),
  city: sourceText("status.agent.vaultField.city"),
  region: sourceText("status.agent.vaultField.region"),
  postalCode: sourceText("status.agent.vaultField.postalCode"),
  country: sourceText("status.agent.vaultField.country"),
  phone: sourceText("status.agent.vaultField.phone"),
  email: sourceText("status.agent.vaultField.email"),
} as const satisfies Record<UiVaultRequestField, string>;

function vaultRequestValue(args: VaultRequestArguments, field: UiVaultRequestField): string | undefined {
  if (field === "expiry")
    return args.expMonth !== undefined && args.expYear !== undefined
      ? vaultExpiryText(args.expMonth, args.expYear)
      : undefined;
  if (UI_VAULT_SECRET_FIELDS.includes(field)) return undefined;
  const value = Object.entries(args).find(([key]) => key === field)?.[1];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export function vaultRequestFormSpec(args: VaultRequestArguments): UiBlockSpec | string {
  const allowed = VAULT_REQUEST_PREFILL[args.kind];
  const misplaced = Object.entries(args).find(
    ([key, value]) => value !== undefined && key !== "kind" && key !== "title" && !allowed.includes(key),
  );
  if (misplaced) return `${misplaced[0]} is not a field of a ${args.kind}. You can fill in: ${allowed.join(", ")}.`;
  const websiteProblem = args.website?.trim() ? vaultWebsiteProblem(args.website) : null;
  if (websiteProblem) return websiteProblem;
  if ((args.expMonth === undefined) !== (args.expYear === undefined)) return "Give expMonth and expYear together.";
  const fields = UI_VAULT_REQUEST_FIELDS[args.kind].map((id): UiFormField => {
    const value = vaultRequestValue(args, id);
    return {
      id,
      kind: "text",
      label: VAULT_REQUEST_LABEL[id],
      ...(VAULT_REQUEST_REQUIRED.includes(id) ? { required: true } : {}),
      ...(UI_VAULT_SECRET_FIELDS.includes(id) ? { secret: true } : {}),
      ...(id === "expiry" ? { placeholder: sourceText("status.agent.vaultExpiryHint") } : {}),
      ...(value === undefined ? {} : { value }),
    };
  });
  return (
    normalizeUiBlockSpec({ type: "form", title: args.title, fields, submit: sourceText("status.agent.vaultSave") }) ??
    "OpenBot could not show this form. Use a shorter title or shorter values and retry."
  );
}

export function vaultPromptResult(
  blockId: string,
  saved: { id: string; kind: string; name: string } | null,
): DynamicToolResult {
  const value = saved
    ? { status: "saved", blockId, id: saved.id, kind: saved.kind, name: saved.name }
    : {
        status: "skipped",
        blockId,
        next: "The user closed the form. Tell them in one sentence that nothing was saved. Do not call request_vault_item for this item again unless the user asks.",
      };
  return { success: true, contentItems: [{ type: "inputText", text: JSON.stringify(value) }] };
}

const TAKEOVER_SIGN_IN_MISSING_NEXT =
  "No sign-in came from the user's own device. Take a fresh snapshot. If the page still asks for a sign-in, tell the user in one short sentence that this site accepts only a sign-in from the OpenBot desktop app on their computer, then call request_takeover with reason sign-in-blocked once more so that they can answer the card there. If this result comes again, do not ask again: tell the user and end your turn.";

const TAKEOVER_SIGN_IN_UNCHECKED_NEXT =
  "OpenBot cannot tell if the site accepted this sign-in. Take a fresh snapshot. If the page still asks for a sign-in, tell the user in one short sentence that the site did not accept the sign-in, and wait for the user. Otherwise continue the task.";

const TAKEOVER_USER_CANCELLED_NEXT =
  "The user selected Cancel. Do not call submit_secret or request_takeover again for this step, and do not try to get the same result another way. Say in your reply that the user cancelled it, and wait for the user before you try again.";

const TAKEOVER_PAGE_RELOADED =
  "The page did not answer because a script on it kept running, so OpenBot reloaded it before the user took over. Values that were on the page before the reload are gone.";

function browserTakeoverNotes(
  vault: string | undefined,
  vaultSkipped: string | undefined,
  signInMissing: boolean,
  secureInputFailed: string | undefined,
  pageReloaded: boolean,
) {
  return {
    ...(pageReloaded ? { page: TAKEOVER_PAGE_RELOADED } : {}),
    ...(vault ? { vault } : {}),
    ...(vaultSkipped ? { vaultSkipped } : {}),
    ...(signInMissing ? { signIn: "not-received" } : {}),
    ...(secureInputFailed === undefined
      ? {}
      : {
          secureInput: `OpenBot could not finish entering the value.${secureInputFailed ? ` ${secureInputFailed}` : ""} The page went to the user.`,
        }),
  };
}

export function browserTakeoverLateNotes(
  vault: string | undefined,
  vaultSkipped: string | undefined,
  signInMissing: boolean,
  secureInputFailed: string | undefined,
  pageReloaded: boolean,
  signInUnchecked = false,
): string {
  const notes = browserTakeoverNotes(vault, vaultSkipped, signInMissing, secureInputFailed, pageReloaded);
  const next = signInMissing || signInUnchecked ? completedTakeoverNext(signInMissing, signInUnchecked) : undefined;
  if (Object.keys(notes).length === 0 && next === undefined) return "";
  return JSON.stringify(next === undefined ? notes : { ...notes, next });
}

function completedTakeoverNext(signInMissing: boolean, signInUnchecked: boolean) {
  if (signInMissing) return TAKEOVER_SIGN_IN_MISSING_NEXT;
  return signInUnchecked ? TAKEOVER_SIGN_IN_UNCHECKED_NEXT : "Take a fresh snapshot and continue the task.";
}

export function browserTakeoverResult(
  decision: RespondToBrowserTakeoverInput["decision"],
  vault?: string,
  vaultSkipped?: string,
  signInMissing = false,
  userCancelled = false,
  secureInputFailed?: string,
  pageReloaded = false,
  signInUnchecked = false,
): DynamicToolResult {
  return {
    success: true,
    contentItems: [
      {
        type: "inputText",
        text: JSON.stringify({
          status: decision === "complete" ? "completed" : "cancelled",
          ...browserTakeoverNotes(vault, vaultSkipped, signInMissing, secureInputFailed, pageReloaded),
          ...(decision === "complete"
            ? { next: completedTakeoverNext(signInMissing, signInUnchecked) }
            : userCancelled
              ? { next: TAKEOVER_USER_CANCELLED_NEXT }
              : {}),
        }),
      },
    ],
  };
}

export const BROWSER_TAKEOVER_BLOCKS_TOOLS =
  "Browser tools are unavailable during user takeover. A browser card waits for the user in one of your chats. Tell the user in one short sentence to finish the browser step and select “I’m done” on that card, or “Cancel” to stop it. Do not call browser tools again until the user answers the card.";

export function browserTakeoverWaitingResult(tool: string, tabId: string): DynamicToolResult {
  const value = {
    status: "waiting",
    next: `The user has not finished yet. The card stays open. Call ${tool} again now with tabId "${tabId}" to keep waiting for it; that call does not show a new card. Do not end your turn: the card closes when the turn ends.`,
  };
  return { success: true, contentItems: [{ type: "inputText", text: JSON.stringify(value) }] };
}

export function ownerCardWaitingResult(tool: string): DynamicToolResult {
  const value = {
    status: "waiting",
    next: `The owner has not answered the card yet. The card stays open. Call ${tool} again now with the same arguments to keep waiting for the answer; that call does not show a new card. Do not end your turn: the card closes when the turn ends.`,
  };
  return { success: true, contentItems: [{ type: "inputText", text: JSON.stringify(value) }] };
}

export function browserTakeoverReleasedResult(tool: string, tabId: string): DynamicToolResult {
  const value = {
    status: "waiting",
    next: `The user has not finished yet. The card stays open for the user, and the browser tools of this chat stay unavailable until the user finishes. When the user finishes or cancels, the result arrives as the user's next message. Do not call ${tool} again for tab "${tabId}" in this turn. Tell the user in one short sentence that the browser waits for them, and end your turn unless other work does not need the browser.`,
  };
  return { success: true, contentItems: [{ type: "inputText", text: JSON.stringify(value) }] };
}

export function browserTakeoverExpiredResult(): DynamicToolResult {
  const value = {
    status: "expired",
    next: "The user did not answer in time, and the card closed. Tell the user in one short sentence what they must do in the browser, and end your turn.",
  };
  return { success: true, contentItems: [{ type: "inputText", text: JSON.stringify(value) }] };
}

export function browserUserControlResult(): DynamicToolResult {
  return {
    success: true,
    contentItems: [
      {
        type: "inputText",
        text: JSON.stringify({
          status: "user-control-ended",
          note: "The user controlled this tab and may have changed the page. The tool call did not run.",
          next: "Take a fresh snapshot before you act on this tab again.",
        }),
      },
    ],
  };
}

export function browserTakeoverError(
  message = "OpenBot could not create a browser takeover request.",
): DynamicToolResult {
  return {
    success: false,
    contentItems: [{ type: "inputText", text: message }],
  };
}

export function approvalPermissions(params: unknown): AgentApprovalPermissions {
  const permissions = getRecord(params, "permissions");
  const fileSystem = getRecord(permissions, "fileSystem");
  const network = getRecord(permissions, "network");
  const read = getArray(fileSystem, "read").filter(isString);
  const write = getArray(fileSystem, "write").filter(isString);
  return {
    fileSystem: { read, write },
    network: network?.enabled === true,
  };
}
