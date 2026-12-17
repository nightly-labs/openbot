import type { OpenBotDesktopApi } from "@openbot/contracts/ipc";

export interface AccountPort {
  agent: Pick<OpenBotDesktopApi["agent"], "getUsage">;
  auth: Pick<
    OpenBotDesktopApi["auth"],
    | "cancelAccountDeletion"
    | "cancelMobileConnect"
    | "createMobileConnect"
    | "createMobileConnectLink"
    | "getAccountDeletion"
    | "getMobileConnectLink"
    | "getState"
    | "listAccountSessions"
    | "listMobileConnectedDevices"
    | "logout"
    | "onEvent"
    | "openCompanySignIn"
    | "openHumanCheck"
    | "requestEmailCode"
    | "retry"
    | "scheduleAccountDeletion"
    | "revokeAccountSession"
    | "revokeMobileConnectedDevice"
    | "revokeMobileConnectLink"
    | "updateAvatar"
    | "updateChatColor"
    | "updateFollowUpPreferences"
    | "updateName"
    | "verifyEmailCode"
  >;
}

export function accountPort(): AccountPort {
  return window.openbot;
}
