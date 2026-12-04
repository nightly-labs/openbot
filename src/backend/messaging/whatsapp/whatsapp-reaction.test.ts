import { Effect } from "effect";
import { describe, expect, it, vi } from "vitest";
import { WhatsAppChatState } from "./whatsapp-chats";
import { whatsAppDriver } from "./whatsapp-driver";
import type { WhatsAppRuntime } from "./whatsapp-runtime";

const group = "120000000000000000@g.us";
const otherGroup = "120000000000000001@g.us";
const messageId = "ABC123";
const lid = "111222333444@lid";
const pn = "5511999999999@s.whatsapp.net";

function fixture(
  participant: string | null = lid,
  readOnly = false,
  sendGate?: Promise<void>,
  reacted = new Set<string>(),
) {
  const sent: Array<{ chat: string; content: unknown }> = [];
  const keys = new Map<string, string>();
  if (participant) keys.set(`${group}:${messageId}`, participant);
  const store = {
    creds: { me: { id: "5511888888888@s.whatsapp.net" } },
    getReactionKey: (chat: string, id: string) => keys.get(`${chat}:${id}`) ?? null,
    putReactionKey: (chat: string, id: string, author: string) => {
      keys.set(`${chat}:${id}`, author);
    },
    hasReaction: (chat: string, id: string) => reacted.has(`${chat}:${id}`),
    markReaction: (chat: string, id: string) => {
      reacted.add(`${chat}:${id}`);
    },
  };
  // biome-ignore lint/nursery/noUnsafeTypeAssertion: The fake store supplies only methods used by this adapter.
  const chats = new WhatsAppChatState(store as unknown as ConstructorParameters<typeof WhatsAppChatState>[0]);
  const runtime = {
    open: () => ({
      store,
      chats,
      session: {
        send: (chat: string, content: unknown) =>
          Effect.promise(async () => {
            sent.push({ chat, content });
            await sendGate;
          }),
      },
    }),
    policy: {
      rules: () => ({
        ownNumber: true,
        contacts: new Map(),
        groups: new Set([group, otherGroup]),
        readOnly: new Set(readOnly ? [group] : []),
      }),
    },
    // biome-ignore lint/nursery/noUnsafeTypeAssertion: The fake runtime supplies only this adapter's boundaries.
  } as unknown as WhatsAppRuntime;
  const adapter = whatsAppDriver({ runtime }).createAdapter(
    { storeId: "store-1", whatsappStoreKey: "" },
    { connectionId: "connection-1", rateLimited: () => {} },
  );
  if (!adapter.reactToMessage) throw new Error("WhatsApp reaction is unavailable");
  return { react: adapter.reactToMessage.bind(adapter), chats, keys, sent };
}

describe("WhatsApp explicit group reaction", () => {
  it.each([lid, pn])("uses the exact native participant %s and skips sequential replay", async (participant) => {
    const { react, sent } = fixture(participant);
    const target = { platformChannelId: group, replyThreadId: `thread:${messageId}` };
    await Effect.runPromise(react(target, messageId));
    await Effect.runPromise(react(target, messageId));
    expect(sent).toEqual([
      {
        chat: group,
        content: {
          react: {
            text: "👍",
            key: { remoteJid: group, id: messageId, fromMe: false, participant },
          },
        },
      },
    ]);
  });

  it("rejects the wrong group, missing ID, ambiguity and outgoing message", async () => {
    const { react, chats, keys, sent } = fixture();
    await expect(
      Effect.runPromise(react({ platformChannelId: otherGroup, replyThreadId: null }, messageId)),
    ).rejects.toThrow();
    await expect(
      Effect.runPromise(react({ platformChannelId: group, replyThreadId: null }, "other-id")),
    ).rejects.toThrow();
    keys.delete(`${group}:${messageId}`);
    await expect(
      Effect.runPromise(react({ platformChannelId: group, replyThreadId: null }, messageId)),
    ).rejects.toThrow();
    keys.set(`${group}:${messageId}`, lid);
    chats.rememberKey(messageId, { chatJid: group, fromMe: true, participant: null, text: "" });
    await expect(
      Effect.runPromise(react({ platformChannelId: group, replyThreadId: null }, messageId)),
    ).rejects.toThrow();
    expect(sent).toEqual([]);
  });

  it("requires permission to post and blocks concurrent duplicate sends", async () => {
    const blocked = fixture(lid, true);
    await expect(
      Effect.runPromise(blocked.react({ platformChannelId: group, replyThreadId: null }, messageId)),
    ).rejects.toThrow();
    expect(blocked.sent).toEqual([]);
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { react, sent } = fixture(lid, false, gate);
    const target = { platformChannelId: group, replyThreadId: null };
    const first = Effect.runPromise(react(target, messageId));
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    await expect(Effect.runPromise(react(target, messageId))).rejects.toThrow();
    release();
    await first;
    expect(sent).toHaveLength(1);
  });

  it("skips a confirmed reaction after adapter restart", async () => {
    const reacted = new Set<string>();
    const first = fixture(lid, false, undefined, reacted);
    await Effect.runPromise(first.react({ platformChannelId: group, replyThreadId: null }, messageId));
    const restarted = fixture(lid, false, undefined, reacted);
    await Effect.runPromise(restarted.react({ platformChannelId: group, replyThreadId: null }, messageId));
    expect(restarted.sent).toEqual([]);
  });
});
