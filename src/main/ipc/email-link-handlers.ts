import { type EmailLink, emailLinkFromParts } from "@openbot/contracts/email-links";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { handler, type IpcGroupHandlers, payloadHandler } from "./define-ipc-group";

interface EmailLinkIpcDependencies {
  takePending: () => EmailLink | null;
  openInMainWindow: (link: EmailLink) => void;
}

function parseEmailLink(value: unknown): EmailLink {
  const link =
    isDynamicRecord(value) &&
    typeof value.serverId === "string" &&
    typeof value.accountId === "string" &&
    typeof value.messageId === "string"
      ? emailLinkFromParts(value.serverId, value.accountId, value.messageId)
      : null;
  if (!link) throw new Error("Invalid email link.");
  return link;
}

export function emailLinkIpcHandlers({
  takePending,
  openInMainWindow,
}: EmailLinkIpcDependencies): Pick<IpcGroupHandlers, "emailLinks"> {
  return {
    emailLinks: {
      takePending: handler(takePending),
      openInMainWindow: payloadHandler(parseEmailLink, openInMainWindow),
    },
  };
}
