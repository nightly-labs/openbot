import type { EmailDomainRule, EmailFolderIcon, EmailOrder, EmailRule, EmailTag } from "@openbot/contracts/ipc";
import {
  EMAIL_LIMITS,
  isEmailDomainRule,
  isEmailFolderIcon,
  isEmailFolderPlace,
  isEmailRule,
  isEmailTag,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { PreferenceStore } from "../preference-file";
import { saveFailedError } from "./email-errors";
import type { EmailError } from "./email-operations";

export interface EmailPreferences {
  enabled: boolean;
  defaultAccountId: string | null;
  tags: EmailTag[];
  rules: EmailRule[];
  domainRules: EmailDomainRule[];
  icons: EmailFolderIcon[];
  order: EmailOrder;
  agentsSendWithoutAsking: string[];
}

export const AGENTS_SEND_WITHOUT_ASKING = 500;

function isIdentifier(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 128;
}

function decodeOrder(value: unknown, known: readonly EmailTag[]): EmailOrder {
  if (!isDynamicRecord(value)) return { tags: [], folders: [] };
  const tagIds = new Set(known.map((tag) => tag.id));
  const tags = Array.isArray(value.tags) ? [...new Set(value.tags)].filter((id) => tagIds.has(id)) : [];
  const folders = Array.isArray(value.folders)
    ? value.folders.filter(isEmailFolderPlace).slice(0, EMAIL_LIMITS.folders * EMAIL_LIMITS.accounts)
    : [];
  return { tags, folders };
}

function decodeAgentIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(isIdentifier))].slice(0, AGENTS_SEND_WITHOUT_ASKING);
}

function decodePreferences(parsed: unknown): EmailPreferences | null {
  if (!isDynamicRecord(parsed) || parsed.version !== 1) return null;
  const tags = Array.isArray(parsed.tags) ? parsed.tags.filter(isEmailTag).slice(0, EMAIL_LIMITS.tags) : [];
  const rules = Array.isArray(parsed.rules) ? parsed.rules.filter(isEmailRule).slice(0, EMAIL_LIMITS.rules) : [];
  const domainRules = Array.isArray(parsed.domainRules)
    ? parsed.domainRules
        .filter(isEmailDomainRule)
        .slice(0, EMAIL_LIMITS.rules)
        .map((rule) => ({ ...rule, domain: rule.domain.toLowerCase() }))
    : [];
  const icons = Array.isArray(parsed.icons)
    ? parsed.icons.filter(isEmailFolderIcon).slice(0, EMAIL_LIMITS.folders * EMAIL_LIMITS.accounts)
    : [];
  return {
    enabled: parsed.enabled !== false,
    defaultAccountId: isIdentifier(parsed.defaultAccountId) ? parsed.defaultAccountId : null,
    tags,
    rules,
    domainRules,
    icons,
    order: decodeOrder(parsed.order, tags),
    agentsSendWithoutAsking: decodeAgentIds(parsed.agentsSendWithoutAsking),
  };
}

export class EmailPreferenceStore {
  readonly #store: PreferenceStore<EmailPreferences>;

  constructor(path: string) {
    this.#store = new PreferenceStore({
      path,
      defaultValue: {
        enabled: true,
        defaultAccountId: null,
        tags: [],
        rules: [],
        domainRules: [],
        icons: [],
        order: { tags: [], folders: [] },
        agentsSendWithoutAsking: [],
      },
      decode: decodePreferences,
    });
  }

  load(): Effect.Effect<void, EmailError> {
    return this.#store.load().pipe(Effect.mapError(() => saveFailedError()));
  }

  get(): EmailPreferences {
    const value = this.#store.get();
    return {
      enabled: value.enabled,
      defaultAccountId: value.defaultAccountId,
      tags: [...value.tags],
      rules: [...value.rules],
      domainRules: [...value.domainRules],
      icons: [...value.icons],
      order: { tags: [...value.order.tags], folders: [...value.order.folders] },
      agentsSendWithoutAsking: [...value.agentsSendWithoutAsking],
    };
  }

  update(change: (current: EmailPreferences) => EmailPreferences): Effect.Effect<EmailPreferences, EmailError> {
    return this.#store.update(change).pipe(Effect.mapError(() => saveFailedError()));
  }
}
