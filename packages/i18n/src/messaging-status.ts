import type { MessagingStatusKey } from "@openbot/contracts/ipc";

export const MESSAGING_STATUS_LABELS = {
  working: "common.statusMessages.working",
  queued: "common.statusMessages.queued",
  busy: "common.statusMessages.busy",
  delegated: "common.statusMessages.delegated",
  stopped: "common.statusMessages.stopped",
  failed: "common.statusMessages.failed",
  noAnswer: "common.statusMessages.noAnswer",
} as const satisfies { [Key in MessagingStatusKey]: `common.statusMessages.${Key}` };
