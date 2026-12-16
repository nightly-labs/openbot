import type { EmailLink } from "@openbot/contracts/email-links";
import { handler, type IpcGroupHandlers } from "./define-ipc-group";

interface EmailLinkIpcDependencies {
  takePending: () => EmailLink | null;
}

export function emailLinkIpcHandlers({ takePending }: EmailLinkIpcDependencies): Pick<IpcGroupHandlers, "emailLinks"> {
  return {
    emailLinks: {
      takePending: handler(takePending),
    },
  };
}
