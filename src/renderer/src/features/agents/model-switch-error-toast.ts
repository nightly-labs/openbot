import { matchingSourceKeys } from "@openbot/i18n";
import { classifyFailure } from "@openbot/telemetry";
import { toast } from "@openbot/ui";
import { currentText } from "@openbot/ui/text";
import { agentErrorDetails, readableAgentError, remoteAgentError } from "./agent-error-text";

export function showModelSwitchErrorToast(input: {
  key: string;
  agentName: string;
  model: string;
  reason: string;
}): void {
  const { t } = currentText();
  const id = `model-switch-error:${input.key}`;
  const errorId = `${id}:error`;
  const title = t("agent.modelSwitch.toastTitle", { agent: input.agentName, model: input.model });
  const message = remoteAgentError(input.reason);
  const readable = readableAgentError(message);
  const error = agentErrorDetails(message, readable) ?? readable;
  toast.dismiss(errorId);
  toast(title, {
    id,
    description: matchingSourceKeys(input.reason.trim()).includes("error.provider.antigravityLicenseRefused")
      ? t("agent.modelSwitch.toastBodyNoLicense")
      : t("agent.modelSwitch.toastBody"),
    action: {
      label: t("agent.modelSwitch.showError"),
      onClick: (event) => {
        event.preventDefault();
        toast.dismiss(id);
        toast.warning(title, {
          id: errorId,
          description: error,
          duration: Number.POSITIVE_INFINITY,
          report: { operation: "provider", source: "provider", cause_code: classifyFailure(input.reason) },
        });
      },
    },
  });
}
