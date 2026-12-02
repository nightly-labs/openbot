import type { EmailFolderIcon, EmailRule, EmailTag } from "@openbot/contracts/ipc";
import { EMAIL_LIMITS, isEmailFolderIcon, isEmailRule, isEmailTag } from "@openbot/contracts/ipc";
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
}

function decodePreferences(parsed: unknown): EmailPreferences | null {
  if (!isDynamicRecord(parsed) || parsed.version !== 1) return null;
  const tags = Array.isArray(parsed.tags) ? parsed.tags.filter(isEmailTag).slice(0, EMAIL_LIMITS.tags) : [];
  const rules = Array.isArray(parsed.rules) ? parsed.rules.filter(isEmailRule).slice(0, EMAIL_LIMITS.rules) : [];
  const icons = Array.isArray(parsed.icons)
    ? parsed.icons.filter(isEmailFolderIcon).slice(0, EMAIL_LIMITS.folders * EMAIL_LIMITS.accounts)
    : [];
  return { enabled: parsed.enabled === true, tags, rules, icons };
}

export class EmailPreferenceStore {
  readonly #store: PreferenceStore<EmailPreferences>;

  constructor(path: string) {
    this.#store = new PreferenceStore({
      path,
      defaultValue: { enabled: false, tags: [], rules: [], icons: [] },
      decode: decodePreferences,
    });
  }

  load(): Effect.Effect<void, EmailError> {
    return this.#store.load().pipe(Effect.mapError(() => saveFailedError()));
  }

  get(): EmailPreferences {
    const value = this.#store.get();
    return { enabled: value.enabled, tags: [...value.tags], rules: [...value.rules], icons: [...value.icons] };
  }

  update(change: (current: EmailPreferences) => EmailPreferences): Effect.Effect<EmailPreferences, EmailError> {
    return this.#store.update(change).pipe(Effect.mapError(() => saveFailedError()));
  }
}
