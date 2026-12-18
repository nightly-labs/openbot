import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { z } from "zod";
import type { MessagingAllowedSender, MessagingStore } from "../messaging/messaging-store";
import { whatsAppNumberForms } from "../messaging/whatsapp/whatsapp-senders";
import type { DynamicToolCallParams } from "../protocol";
import type { ToolApprovalDecision } from "./attention-registry";
import { type OpenBotToolResponse, openBotToolFailure, openBotToolResult } from "./routine-tools";
import { ToolOperationFailed } from "./tool-operation";

const READ_ONLY_ACTION = "read_only";
const SETTING_PLACE = "Marketplace > Apps > WhatsApp, then Read only on the contact or group";

const readOnlyRequestSchema = z.strictObject({
  connection: z.string().min(1).max(INPUT_LIMITS.identifier),
  place: z.string().min(1).max(INPUT_LIMITS.identifier),
  action: z.literal(READ_ONLY_ACTION),
});

export function isWhatsAppReadOnlyRequest(args: unknown): boolean {
  return typeof args === "object" && args !== null && "action" in args && args.action === READ_ONLY_ACTION;
}

export interface WhatsAppReadOnlyToolOptions {
  store: Pick<MessagingStore, "connection" | "allowedSenders" | "setAllowedSenderReadOnly">;
  requestedByAdministrator: boolean;
  approve(reason: string): Effect.Effect<ToolApprovalDecision, ToolOperationFailed>;
}

export const handleWhatsAppReadOnlyTool = Effect.fn("WhatsAppReadOnlyTool.handle")(
  function* (
    params: DynamicToolCallParams,
    options: WhatsAppReadOnlyToolOptions,
  ): Effect.fn.Return<OpenBotToolResponse, ToolOperationFailed> {
    const parsed = readOnlyRequestSchema.safeParse(params.arguments ?? {});
    if (!parsed.success)
      return openBotToolFailure("read_only takes only connection, place and action. Correct the arguments and retry.");
    const { connection, place } = parsed.data;
    const record = options.store.connection(connection);
    if (!record?.enabled || record.platform !== "whatsapp")
      return openBotToolFailure(
        "read_only works only for a place of a connected personal WhatsApp number. Call openbot.messaging_list_places for the ids.",
      );
    const sender = allowedSender(options.store.allowedSenders(record.connectionId), place);
    if (!sender)
      return openBotToolFailure(
        "That place is not an allowed contact or group of this number. Call openbot.messaging_list_places for the ids. The user's own chat cannot be read only.",
      );
    const name = sender.name || (sender.kind === "contact" ? `+${sender.id}` : sender.id);
    if (sender.readOnly) return openBotToolResult({ status: "unchanged", place: name, readOnly: true });
    if (!options.requestedByAdministrator)
      return openBotToolFailure(
        `Only a message from the owner or an admin of this OpenBot, in your chat or a thread they opened, can make a WhatsApp place read only. Tell the person that they can ask you in the OpenBot app, or change it in ${SETTING_PLACE}.`,
      );
    const decision = yield* options.approve(
      sourceText("status.agent.whatsappReadOnly", { place: name, number: `+${record.workspaceId}` }),
    );
    if (decision === "cancel")
      return openBotToolResult({ status: "cancelled", next: "Nobody answered the card, so the place did not change." });
    if (decision !== "accept")
      return openBotToolResult({
        status: "declined",
        next: "The user selected Deny, so the place did not change. Do not ask again for this request.",
      });
    if (!options.store.setAllowedSenderReadOnly(record.connectionId, sender.id, true))
      return openBotToolFailure("The place is no longer allowed on this number, so nothing changed.");
    return openBotToolResult({
      status: "changed",
      place: name,
      readOnly: true,
      next: `OpenBot keeps reading this place, but no longer posts or answers in it. The user can change it in ${SETTING_PLACE}.`,
    });
  },
  Effect.catchDefect((cause) => Effect.fail(new ToolOperationFailed({ cause }))),
);

function allowedSender(senders: readonly MessagingAllowedSender[], place: string): MessagingAllowedSender | null {
  const exact = senders.find((sender) => sender.id === place);
  if (exact) return exact;
  const [user = "", domain] = place.split("@");
  if (domain !== undefined && domain !== "s.whatsapp.net") return null;
  const forms = whatsAppNumberForms(user.split(":")[0]?.replace(/^\+/u, "") ?? "");
  return senders.find((sender) => sender.kind === "contact" && forms.includes(sender.id)) ?? null;
}
