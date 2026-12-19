import type { UiAction, UiConfirmBlock, UiConfirmField } from "@openbot/contracts/ui-blocks";
import type { TranslatedLocale } from "./locale";
import { createTranslate, type Translate } from "./message";
import { source as en } from "./messages/en/source";
import { sourceTranslation } from "./source-catalogs";
import { type SourceMessages, sourceText } from "./source-english";
import { createSourceLocalizer } from "./source-matcher";

export type { TranslatedLocale } from "./locale";
export { type SourceMessages, sourceText } from "./source-english";

const localizer = createSourceLocalizer({ source: en, translation: sourceTranslation });

const LEGACY_MCP_NETWORK_ERROR =
  /^(\S+) blocks connections from the network of the computer that runs OpenBot\. Signing in again does not help\. Try again later, or use a different network\.$/u;

function currentSourceText(text: string): string {
  const host = LEGACY_MCP_NETWORK_ERROR.exec(text)?.[1];
  return host ? sourceText("error.backend.mcpServerRequestRefused", { host }) : text;
}

export function localizeSourceText(text: string, locale: TranslatedLocale): string {
  return localizer.localize(currentSourceText(text), locale);
}

export function sourceTextValues(text: string, key: keyof SourceMessages): Readonly<Record<string, string>> | null {
  return localizer.values(currentSourceText(text), key);
}

export function matchingSourceKeys(text: string): readonly string[] {
  return localizer.matchingKeys(currentSourceText(text));
}

const templates: Readonly<Record<string, string | Readonly<Record<string, string>>>> = en;

export function isFixedSourceText(text: string): boolean {
  return matchingSourceKeys(text).some((key) => templates[key] === text);
}

export function* fixedErrorTexts(locale: TranslatedLocale) {
  const messages = sourceTranslation(locale);
  if (!messages) return;
  for (const [key, text] of Object.entries(messages)) {
    if (key.startsWith("error.") && typeof text === "string" && !text.includes("{")) yield text;
  }
}

const sourceTranslators = new Map<TranslatedLocale, Translate<SourceMessages>>();

export function sourceTranslateFor(locale: TranslatedLocale): Translate<SourceMessages> {
  const cached = sourceTranslators.get(locale);
  if (cached) return cached;
  const translation = sourceTranslation(locale);
  if (!translation) return sourceTranslateFor("en");
  const translate = createTranslate({ source: en, translation, locale, sourceLocale: "en" });
  sourceTranslators.set(locale, translate);
  return translate;
}

const GMAIL_SEND_TITLE_KEY = "status.agent.gmailSend.title";

const GMAIL_SEND_FIELD_KEYS = [
  "status.agent.gmailSend.from",
  "status.agent.gmailSend.to",
  "status.agent.gmailSend.cc",
  "status.agent.gmailSend.bcc",
  "status.agent.gmailSend.subject",
  "status.agent.gmailSend.attachments",
] as const satisfies readonly (keyof SourceMessages)[];

type GmailSendLabelKey =
  | (typeof GMAIL_SEND_FIELD_KEYS)[number]
  | "status.agent.gmailSend.send"
  | "status.agent.gmailSend.cancel";

const GMAIL_SEND_ACTION_KEYS: ReadonlyMap<string, GmailSendLabelKey> = new Map([
  ["send", "status.agent.gmailSend.send"],
  ["cancel", "status.agent.gmailSend.cancel"],
]);

function gmailSendFieldKey(field: UiConfirmField): GmailSendLabelKey | undefined {
  if ("select" in field) return undefined;
  return GMAIL_SEND_FIELD_KEYS.find((key) => sourceText(key) === field.label);
}

function gmailSendActionKey(action: UiAction): GmailSendLabelKey | undefined {
  const key = GMAIL_SEND_ACTION_KEYS.get(action.id);
  return key && sourceText(key) === action.label ? key : undefined;
}

function isGmailSendCard(spec: UiConfirmBlock): boolean {
  return (
    spec.title === sourceText(GMAIL_SEND_TITLE_KEY) &&
    spec.actions.length === GMAIL_SEND_ACTION_KEYS.size &&
    spec.actions.every((action) => gmailSendActionKey(action) !== undefined) &&
    (spec.fields ?? []).every((field) => gmailSendFieldKey(field) !== undefined)
  );
}

export function localizeGmailSendCard(spec: UiConfirmBlock, locale: TranslatedLocale): UiConfirmBlock {
  if (locale === "en" || !isGmailSendCard(spec)) return spec;
  const translate = sourceTranslateFor(locale);
  const label = (text: string, key: GmailSendLabelKey | undefined) => (key ? translate(key) : text);
  return {
    ...spec,
    title: translate(GMAIL_SEND_TITLE_KEY),
    ...(spec.fields
      ? { fields: spec.fields.map((field) => ({ ...field, label: label(field.label, gmailSendFieldKey(field)) })) }
      : {}),
    actions: spec.actions.map((action) => ({ ...action, label: label(action.label, gmailSendActionKey(action)) })),
  };
}
