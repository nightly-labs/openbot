import {
  TELEGRAM_CHAT_ID_PATTERN,
  TELEGRAM_LINK_CODE_PATTERN,
} from "@openbot/contracts/signal-protocol/telegram-route";
import { z } from "zod";

const telegramChatSchema = z.object({ id: z.int(), type: z.string().optional().catch(undefined) });
const telegramEntitiesSchema = z
  .array(z.object({ type: z.string() }))
  .optional()
  .catch(undefined);
const telegramBusinessMessageSchema = z.object({
  chat: telegramChatSchema,
  text: z.string().optional(),
  entities: telegramEntitiesSchema,
  caption_entities: telegramEntitiesSchema,
  reply_to_message: z.unknown().optional(),
  message_thread_id: z.unknown().optional(),
});

export const telegramUpdateSchema = z.object({
  message: z
    .object({
      chat: telegramChatSchema,
      text: z.string().optional(),
      entities: telegramEntitiesSchema,
      caption_entities: telegramEntitiesSchema,
      reply_to_message: z.unknown().optional(),
      message_thread_id: z.unknown().optional(),
      new_chat_title: z.unknown().optional(),
      left_chat_member: z.unknown().optional(),
      migrate_to_chat_id: z.unknown().optional(),
    })
    .optional(),
  edited_message: z.object({ chat: telegramChatSchema }).optional(),
  callback_query: z.object({ id: z.string(), message: z.object({ chat: telegramChatSchema }).optional() }).optional(),
  my_chat_member: z.object({ chat: telegramChatSchema }).optional(),
  business_connection: z
    .object({
      id: z.string().min(1).max(128),
      user: z.object({ id: z.int() }).optional(),
      user_chat_id: z.int().optional(),
      is_enabled: z.boolean().optional(),
    })
    .optional(),
  business_message: telegramBusinessMessageSchema
    .extend({
      business_connection_id: z.string().min(1).max(128).optional(),
    })
    .optional(),
  edited_business_message: telegramBusinessMessageSchema
    .extend({
      business_connection_id: z.string().min(1).max(128).optional(),
    })
    .optional(),
  deleted_business_messages: z
    .object({
      business_connection_id: z.string().min(1).max(128).optional(),
      chat: telegramChatSchema,
    })
    .optional(),
});

export type TelegramWebhookUpdate = {
  chatId: string;
  callbackQueryId: string | null;
  linkCode: string | null;
  wakes: boolean;
  addresses: boolean;
  business: boolean;
  businessConnectionId: string | null;
};

const TELEGRAM_START_PATTERN = new RegExp(
  `^/start(?:@[A-Za-z0-9_]{1,64})?\\s+(${TELEGRAM_LINK_CODE_PATTERN.source.slice(1, -1)})$`,
  "u",
);
const TELEGRAM_ADDRESSING_ENTITIES = new Set(["mention", "text_mention", "bot_command"]);

type TelegramMessage = NonNullable<z.output<typeof telegramUpdateSchema>["message"]>;

function telegramMessageAddresses(message: TelegramMessage): boolean {
  return (
    message.chat.type === "private" ||
    [...(message.entities ?? []), ...(message.caption_entities ?? [])].some((entity) =>
      TELEGRAM_ADDRESSING_ENTITIES.has(entity.type),
    )
  );
}

function telegramMessageWakes(message: TelegramMessage): boolean {
  return (
    telegramMessageAddresses(message) ||
    message.reply_to_message !== undefined ||
    message.message_thread_id !== undefined ||
    message.new_chat_title !== undefined ||
    message.left_chat_member !== undefined ||
    message.migrate_to_chat_id !== undefined
  );
}

/** Parse Telegram Bot API webhook body for Signal routing (incl. Business updates). */
export function parseTelegramWebhookUpdate(body: Uint8Array): TelegramWebhookUpdate | null {
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return null;
  }
  const parsed = telegramUpdateSchema.safeParse(value);
  if (!parsed.success) return null;
  const update = parsed.data;
  const businessMessage = update.business_message ?? update.edited_business_message;
  const businessConnectionId =
    businessMessage?.business_connection_id ??
    update.business_connection?.id ??
    update.deleted_business_messages?.business_connection_id ??
    null;
  const businessChat =
    businessMessage?.chat ??
    update.deleted_business_messages?.chat ??
    (update.business_connection?.user_chat_id !== undefined
      ? { id: update.business_connection.user_chat_id }
      : undefined);
  const chat =
    update.message?.chat ??
    update.edited_message?.chat ??
    update.callback_query?.message?.chat ??
    update.my_chat_member?.chat ??
    businessChat;
  const chatId = chat ? String(chat.id) : null;
  if (!chatId || !TELEGRAM_CHAT_ID_PATTERN.test(chatId)) return null;
  const callbackQueryId = update.callback_query?.id ?? "";
  const business =
    businessMessage !== undefined ||
    update.business_connection !== undefined ||
    update.deleted_business_messages !== undefined;
  return {
    chatId,
    callbackQueryId: callbackQueryId.length > 0 && callbackQueryId.length <= 128 ? callbackQueryId : null,
    linkCode: update.message?.text?.match(TELEGRAM_START_PATTERN)?.[1] ?? null,
    wakes:
      business ||
      update.callback_query !== undefined ||
      (update.message !== undefined && telegramMessageWakes(update.message)),
    addresses: business || (update.message !== undefined && telegramMessageAddresses(update.message)),
    business,
    businessConnectionId: businessConnectionId && businessConnectionId.length <= 128 ? businessConnectionId : null,
  };
}
