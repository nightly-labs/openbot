import { describe, expect, it } from "bun:test";
import { parseTelegramWebhookUpdate } from "./telegram-business-update";

function body(value: unknown): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(value));
}

describe("parseTelegramWebhookUpdate business", () => {
  it("parses business_message with connection id", () => {
    const update = parseTelegramWebhookUpdate(
      body({
        business_message: {
          business_connection_id: "conn-abc",
          chat: { id: 4242, type: "private" },
          text: "шиба ping",
        },
      }),
    );
    expect(update).not.toBeNull();
    expect(update?.business).toBe(true);
    expect(update?.chatId).toBe("4242");
    expect(update?.businessConnectionId).toBe("conn-abc");
    expect(update?.wakes).toBe(true);
    expect(update?.addresses).toBe(true);
  });

  it("parses business_connection without message chat via user_chat_id", () => {
    const update = parseTelegramWebhookUpdate(
      body({
        business_connection: {
          id: "conn-xyz",
          user_chat_id: 99,
          is_enabled: true,
        },
      }),
    );
    expect(update?.business).toBe(true);
    expect(update?.chatId).toBe("99");
    expect(update?.businessConnectionId).toBe("conn-xyz");
  });

  it("keeps ordinary private messages non-business", () => {
    const update = parseTelegramWebhookUpdate(
      body({
        message: {
          chat: { id: 7, type: "private" },
          text: "hello",
        },
      }),
    );
    expect(update?.business).toBe(false);
    expect(update?.chatId).toBe("7");
    expect(update?.businessConnectionId).toBeNull();
  });
});
