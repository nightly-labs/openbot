import { classifyFailure } from "@openbot/telemetry";
import type { ExternalToast } from "@openbot/ui";
import { actionToast } from "../../action-toast";

type SuccessOptions = Pick<ExternalToast, "action" | "description" | "duration" | "id" | "onAutoClose" | "onDismiss">;

const sameMessage = (message: string) => `marketplace:${message}`;

export const marketplaceToast = {
  success: (message: string, options?: SuccessOptions) => actionToast.success(message, options),
  warning: (message: string) =>
    actionToast.warning(message, {
      id: sameMessage(message),
      report: { operation: "marketplace", source: "action", cause_code: "unknown" },
    }),
  error: (message: string, cause?: unknown) =>
    actionToast.error(message, {
      id: sameMessage(message),
      report: {
        operation: "marketplace",
        source: "action",
        cause_code: cause === undefined ? "unknown" : classifyFailure(cause),
      },
      ...(cause === undefined ? {} : { error: cause }),
    }),
};
