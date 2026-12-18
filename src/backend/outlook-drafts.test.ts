import type { FetchLike } from "@modelcontextprotocol/sdk/shared/transport.js";
import { Effect } from "effect";
import { describe, expect, it } from "vitest";
import { findOutlookDraft, outlookSendCardSpec, sendOutlookDraft } from "./outlook-drafts";

describe("outlook-drafts", () => {
  it("reads a draft, builds a confirmation card, and sends when changeKey matches", async () => {
    const calls: string[] = [];
    const fakeFetch: FetchLike = async (input, init) => {
      const url = String(input);
      calls.push(`${init?.method ?? "GET"} ${url}`);
      if (url.endsWith("/send")) return new Response(null, { status: 202 });
      return Response.json({
        id: "draft-1",
        changeKey: "ck-1",
        conversationId: "conv-1",
        isDraft: true,
        subject: "Status update",
        from: { emailAddress: { name: "Alex", address: "alex@outlook.com" } },
        toRecipients: [{ emailAddress: { address: "team@example.com" } }],
        body: { contentType: "html", content: "<p>All green.</p>" },
        attachments: [{ name: "report.pdf", isInline: false }],
      });
    };

    const accounts = [{ name: "outlook-mail", token: "tok-1" }];
    const draft = await Effect.runPromise(findOutlookDraft(accounts, "draft-1", { fetch: fakeFetch }));
    if (!draft) throw new Error("Expected Outlook draft");
    expect(draft.to).toBe("team@example.com");
    expect(draft.body).toBe("All green.");
    expect(draft.attachments).toEqual(["report.pdf"]);

    const card = outlookSendCardSpec(draft);
    expect(card?.type).toBe("confirm");
    expect(card?.type === "confirm" ? card.actions.map((a) => a.id) : []).toEqual(["send", "cancel"]);

    const sent = await Effect.runPromise(sendOutlookDraft(draft, Effect.succeed(accounts), { fetch: fakeFetch }));
    expect(sent).toEqual({ messageId: "draft-1", conversationId: "conv-1" });
    expect(calls.some((entry) => entry.startsWith("POST ") && entry.endsWith("/me/messages/draft-1/send"))).toBe(true);
  });

  it("refuses to send when the draft changed after the card was shown", async () => {
    let sentCalled = false;
    const fakeFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.endsWith("/send")) {
        sentCalled = true;
        return new Response(null, { status: 202 });
      }
      return Response.json({
        id: "draft-1",
        changeKey: "ck-modified",
        isDraft: true,
      });
    };

    const draft = {
      draftId: "draft-1",
      changeKey: "ck-original",
      conversationId: "conv-1",
      account: { name: "outlook-mail", token: "tok-1" },
      from: "alex@outlook.com",
      to: "team@example.com",
      cc: "",
      bcc: "",
      subject: "Hello",
      body: "Original text",
      bodyCut: false,
      attachments: [],
    };

    const error = await Effect.runPromise(
      Effect.flip(sendOutlookDraft(draft, Effect.succeed([draft.account]), { fetch: fakeFetch })),
    );
    expect(sentCalled).toBe(false);
    expect(error.message).toContain("draft changed");
  });
});
