import { describe, expect, it } from "vitest";
import { messagingPromptText } from "./messaging-prompt";

const baseInput = {
  platform: "whatsapp" as const,
  workspaceName: "Espanhol",
  isDirect: false,
  fromOwner: false,
  postsAsOwner: false,
  place: "Espanhol",
  connectionId: "connection",
  placeId: "group",
  authorName: "Maria Rita",
  authorId: "participant",
  mentioned: false,
  everyMessage: true,
  text: "Hola",
  context: [],
  replyTo: null,
  skippedFiles: [],
  memories: [],
  guidanceRead: false,
};

describe("messagingPromptText for WhatsApp every-message groups", () => {
  it("keeps greetings and simple questions answerable", () => {
    const prompt = messagingPromptText(baseInput);

    expect(prompt).toContain("including a greeting or a simple question");
    expect(prompt).toContain("When it is clearly not for you");
    expect(prompt).not.toContain("such as people talking to each other, a greeting or thanks");
  });
});
