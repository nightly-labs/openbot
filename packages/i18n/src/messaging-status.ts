import type { AppLanguage } from "@openbot/contracts/app-language";
import type { MessagingStatusKey, MessagingStatusTexts } from "@openbot/contracts/ipc";
import { sourceTranslateFor } from "./source-text";

export const MESSAGING_STATUS_LABELS = {
  working: "common.statusMessages.working",
  queued: "common.statusMessages.queued",
  busy: "common.statusMessages.busy",
  delegated: "common.statusMessages.delegated",
  stopped: "common.statusMessages.stopped",
  failed: "common.statusMessages.failed",
  noAnswer: "common.statusMessages.noAnswer",
} as const satisfies { [Key in MessagingStatusKey]: `common.statusMessages.${Key}` };

export function messagingNoticeDefaults(language: AppLanguage | undefined): Partial<MessagingStatusTexts> {
  if (!language || language === "system") return {};
  const t = sourceTranslateFor(language);
  return { busy: t("status.messaging.busy"), failed: t("status.messaging.failed") };
}
