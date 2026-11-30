import { type ConversationMessage, MODEL_SWITCH_ITEM_TYPES } from "@openbot/contracts/ipc";
import { sourceTextValues } from "@openbot/i18n";
import { toast } from "@openbot/ui";
import { currentText } from "@openbot/ui/text";

const NEW_NOTE_MS = 120_000;
const WINDOW_LOADED_AT = Date.now();
const shownNotes = new Set<string>();

type SwitchNote = Pick<ConversationMessage, "id" | "itemType" | "text" | "createdAt">;

export function toastNewLicenseRefusals(
  agentName: string | undefined,
  messages: readonly SwitchNote[],
  quiet = false,
): void {
  if (!agentName) return;
  for (const message of messages) {
    if (message.itemType !== MODEL_SWITCH_ITEM_TYPES["provider-error"] || shownNotes.has(message.id)) continue;
    const createdAt = Date.parse(message.createdAt);
    if (!(createdAt > WINDOW_LOADED_AT && Date.now() - createdAt < NEW_NOTE_MS)) continue;
    const values = sourceTextValues(message.text, "status.agent.modelSwitchedForNoLicense");
    if (!values?.previous || !values.model) continue;
    shownNotes.add(message.id);
    if (quiet) continue;
    const { t } = currentText();
    toast.warning(t("chat.toast.licenseRefused", { agent: agentName, model: values.model }), {
      id: `license-refused-${message.id}`,
      description: t("chat.toast.licenseRefusedDetail", { previous: values.previous }),
    });
  }
}
