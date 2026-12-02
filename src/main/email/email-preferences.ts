import type { EmailFolderIcon, EmailOrder, EmailRule, EmailTag } from "@openbot/contracts/ipc";
import { EMAIL_LIMITS, isEmailFolderIcon, isEmailFolderPlace, isEmailRule, isEmailTag } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { PreferenceStore } from "../preference-file";
import { saveFailedError } from "./email-errors";
import type { EmailError } from "./email-operations";

export interface EmailPreferences {
  enabled: boolean;
  tags: EmailTag[];
  rules: EmailRule[];
  icons: EmailFolderIcon[];
  order: EmailOrder;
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

function decodePreferences(parsed: unknown): EmailPreferences | null {
  if (!isDynamicRecord(parsed) || parsed.version !== 1) return null;
  const tags = Array.isArray(parsed.tags) ? parsed.tags.filter(isEmailTag).slice(0, EMAIL_LIMITS.tags) : [];
  const rules = Array.isArray(parsed.rules) ? parsed.rules.filter(isEmailRule).slice(0, EMAIL_LIMITS.rules) : [];
  const icons = Array.isArray(parsed.icons)
    ? parsed.icons.filter(isEmailFolderIcon).slice(0, EMAIL_LIMITS.folders * EMAIL_LIMITS.accounts)
    : [];
  return { enabled: parsed.enabled === true, tags, rules, icons, order: decodeOrder(parsed.order, tags) };
}

export class EmailPreferenceStore {
  readonly #store: PreferenceStore<EmailPreferences>;

  constructor(path: string) {
    this.#store = new PreferenceStore({
      path,
      defaultValue: { enabled: false, tags: [], rules: [], icons: [], order: { tags: [], folders: [] } },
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
      tags: [...value.tags],
      rules: [...value.rules],
      icons: [...value.icons],
      order: { tags: [...value.order.tags], folders: [...value.order.folders] },
    };
  }

  update(change: (current: EmailPreferences) => EmailPreferences): Effect.Effect<EmailPreferences, EmailError> {
    return this.#store.update(change).pipe(Effect.mapError(() => saveFailedError()));
  }
}
