import { type OpenBotDesktopApi, SCREEN_ASK_FILE } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";

export interface ScreenAskPort {
  screenAsk: OpenBotDesktopApi["screenAsk"];
  agent: Pick<OpenBotDesktopApi["agent"], "importAttachmentData" | "discardDraftAttachment" | "sendMessage">;
  openChatWindow: OpenBotDesktopApi["openChatWindow"];
  openUrl: OpenBotDesktopApi["openUrl"];
}

export function screenAskPort(): ScreenAskPort {
  return window.openbot;
}

export async function sendScreenQuestion(
  port: ScreenAskPort["agent"],
  input: { agentId: string; serverId: string; text: string; clientMessageId: string },
  image?: { blob: Blob; retry: boolean },
): Promise<string> {
  const { serverId, ...message } = input;
  let draftId: string | undefined;
  try {
    if (image) {
      const bytes = new Uint8Array(await image.blob.arrayBuffer());
      const [draft] = await port.importAttachmentData(
        [{ name: SCREEN_ASK_FILE, mimeType: "image/png", bytes }],
        serverId,
      );
      if (!draft) throw new Error(sourceText("error.attachment.notFound"));
      draftId = draft.id;
    }
    const receipt = await port.sendMessage(
      { ...message, ...(draftId ? { attachmentDraftIds: [draftId] } : {}) },
      serverId,
    );
    if (!image?.retry) draftId = undefined;
    return (
      receipt.deliveries.find((delivery) => delivery.recipientAgentId === message.agentId)?.id ?? receipt.messageId
    );
  } finally {
    if (draftId) await port.discardDraftAttachment(draftId, serverId).catch(() => undefined);
  }
}
