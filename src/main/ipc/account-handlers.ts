import {
  EXTENSION_SIGN_IN_SNOOZES,
  type ExtensionSignInAnswerInput,
  type ExtensionSignInDenyInput,
  isExtensionSignInChoice,
  isExtensionSignInRequestId,
} from "@openbot/contracts/extension-sign-in";
import { isFollowUpPreferences } from "@openbot/contracts/follow-up-preferences";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { LOCAL_SERVER_ID, type TestCompanySignInInput } from "@openbot/contracts/ipc";
import type { MobileConnectHostBinding } from "@openbot/contracts/mobile-connect";
import { isOneOf } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { CentralAuthManager } from "../central-auth-manager";
import type { HostService } from "../host-service";
import type { HumanCheckWindow } from "../human-check-window";
import { createHostedMobileConnect, createHostedMobileConnectLink } from "../mobile-connect-host";
import { parseChatColor, parseEmailCodeVerification, parseProfileName } from "./app-inputs";
import { parseAvatarImage } from "./avatar-inputs";
import { handler, type IpcGroupHandlers, payloadHandler } from "./define-ipc-group";
import { isObject, requireString, stringPayload } from "./validation";

export interface AccountIpcDependencies {
  centralAuth: CentralAuthManager;
  humanCheck: Pick<HumanCheckWindow, "open">;
  selectedMobileHost: () => MobileConnectHostBinding | null | undefined;
  refreshServers: () => void;
  host: Pick<HostService, "configure" | "getStatus" | "start" | "getMobileConnectHost" | "refreshRegistration">;
}

export function accountIpcHandlers({
  centralAuth,
  humanCheck,
  host,
  selectedMobileHost,
  refreshServers,
}: AccountIpcDependencies): Pick<IpcGroupHandlers, "auth"> {
  const hostId = (serverId: string): string => {
    if (serverId !== LOCAL_SERVER_ID) return serverId;
    const local = host.getStatus().serverId;
    if (!local) throw new Error(sourceText("error.auth.companySignInNoServer"));
    return local;
  };
  const mobileHost = () => {
    const selected = selectedMobileHost();
    return selected === undefined ? host.getMobileConnectHost() : selected;
  };
  const pairingHost = () => {
    const selected = selectedMobileHost();
    if (selected === null) throw new Error(sourceText("error.host.mobileConnectPublishFailed"));
    return selected;
  };
  const mobileConnectHostId = (serverId: string): string | null =>
    serverId === LOCAL_SERVER_ID ? (host.getMobileConnectHost()?.hostId ?? null) : serverId;
  return {
    auth: {
      getState: handler(() => centralAuth.getState()),
      retry: handler(() => runCauseEffect(centralAuth.retry())),
      requestEmailCode: payloadHandler(stringPayload("email", INPUT_LIMITS.email), (email) =>
        runCauseEffect(centralAuth.requestEmailCode(email)),
      ),
      verifyEmailCode: payloadHandler(parseEmailCodeVerification, (verification) =>
        runCauseEffect(
          centralAuth.verifyEmailCode(verification.challengeId, verification.code, verification.referralCode),
        ),
      ),
      updateName: payloadHandler(parseProfileName, (name) => runCauseEffect(centralAuth.updateName(name))),
      updateAvatar: payloadHandler(parseAvatarImage, (parsed) => runCauseEffect(centralAuth.updateAvatar(parsed))),
      updateFollowUpPreferences: payloadHandler(
        (value) => {
          if (!isFollowUpPreferences(value)) throw new Error(sourceText("error.agent.followUpsChange"));
          return value;
        },
        (preferences) => runCauseEffect(centralAuth.updateFollowUpPreferences(preferences)),
      ),
      updateChatColor: payloadHandler(parseChatColor, (chatColor) =>
        runCauseEffect(centralAuth.updateChatColor(chatColor)),
      ),
      createMobileConnect: handler(() => {
        const selected = pairingHost();
        return runCauseEffect(
          selected ? centralAuth.createMobileConnect(selected) : createHostedMobileConnect({ centralAuth, host }),
        );
      }),
      cancelMobileConnect: handler(() => runCauseEffect(centralAuth.cancelMobileConnect(mobileHost()))),
      getMobileConnectLink: handler(() => centralAuth.getMobileConnectLink(mobileHost())),
      createMobileConnectLink: handler(() => {
        const selected = pairingHost();
        return runCauseEffect(
          selected
            ? centralAuth.createMobileConnectLink(selected)
            : createHostedMobileConnectLink({ centralAuth, host }),
        );
      }),
      revokeMobileConnectLink: handler(() => runCauseEffect(centralAuth.revokeMobileConnectLink(mobileHost()))),
      listMobileConnectedDevices: payloadHandler(stringPayload("serverId"), (serverId) =>
        runCauseEffect(centralAuth.listMobileConnectedDevices(mobileConnectHostId(serverId))),
      ),
      listAccountSessions: handler(() => runCauseEffect(centralAuth.listAccountSessions())),
      revokeAccountSession: payloadHandler(stringPayload("sessionId", INPUT_LIMITS.identifier), (sessionId) =>
        runCauseEffect(centralAuth.revokeAccountSession(sessionId)),
      ),
      getAccountDeletion: handler(() => runCauseEffect(centralAuth.accountDeletion("GET"))),
      scheduleAccountDeletion: handler(() => runCauseEffect(centralAuth.accountDeletion("POST"))),
      cancelAccountDeletion: handler(() => runCauseEffect(centralAuth.accountDeletion("DELETE"))),
      revokeMobileConnectedDevice: payloadHandler(stringPayload("sessionId", INPUT_LIMITS.identifier), (sessionId) =>
        runCauseEffect(centralAuth.revokeMobileConnectedDevice(sessionId)),
      ),
      logout: handler(() => runCauseEffect(centralAuth.logout())),
      openCompanySignIn: handler(() => runCauseEffect(centralAuth.openCompanySignIn())),
      openHumanCheck: handler(() => {
        const url = centralAuth.humanCheckUrl();
        return url ? runCauseEffect(humanCheck.open(url)) : false;
      }),
      getCompanySignIn: payloadHandler(stringPayload("serverId"), (serverId) =>
        runCauseEffect(centralAuth.companySignInSettings(hostId(serverId))),
      ),
      testCompanySignIn: payloadHandler(parseTestCompanySignIn, ({ serverId, ...input }) =>
        runCauseEffect(centralAuth.testCompanySignIn(hostId(serverId), input)),
      ),
      cancelCompanySignInTest: handler(() => runCauseEffect(centralAuth.cancelCompanySignInTest())),
      setCompanySignInEnabled: payloadHandler(parseSetCompanySignInEnabled, ({ serverId, enabled }) =>
        runCauseEffect(centralAuth.setCompanySignInEnabled(hostId(serverId), enabled)),
      ),
      removeCompanySignIn: payloadHandler(stringPayload("serverId"), (serverId) =>
        runCauseEffect(centralAuth.removeCompanySignIn(hostId(serverId))),
      ),
      createCompanySignInScimToken: payloadHandler(stringPayload("serverId"), (serverId) =>
        runCauseEffect(centralAuth.createCompanySignInScimToken(hostId(serverId))),
      ),
      revokeCompanySignInScimToken: payloadHandler(stringPayload("serverId"), (serverId) =>
        runCauseEffect(centralAuth.revokeCompanySignInScimToken(hostId(serverId))),
      ),
      listOwnerTransfers: handler(() => runCauseEffect(centralAuth.incomingOwnerTransfers())),
      acceptOwnerTransfer: payloadHandler(stringPayload("transferId", INPUT_LIMITS.identifier), async (transferId) => {
        const accepted = await runCauseEffect(centralAuth.acceptOwnerTransfer(transferId));
        refreshServers();
        return accepted;
      }),
      declineOwnerTransfer: payloadHandler(stringPayload("transferId", INPUT_LIMITS.identifier), (transferId) =>
        runCauseEffect(centralAuth.declineOwnerTransfer(transferId)),
      ),
      listExtensionSignInRequests: handler(() => runCauseEffect(centralAuth.extensionSignInRequests())),
      answerExtensionSignInRequest: payloadHandler(parseExtensionSignInAnswer, ({ id, number }) =>
        runCauseEffect(centralAuth.answerExtensionSignIn(id, number)),
      ),
      denyExtensionSignInRequest: payloadHandler(parseExtensionSignInDeny, ({ id, snooze }) =>
        runCauseEffect(centralAuth.denyExtensionSignIn(id, snooze)),
      ),
      unsnoozeExtensionSignIn: handler(() => runCauseEffect(centralAuth.unsnoozeExtensionSignIn())),
    },
  };
}

const COMPANY_SIGN_IN_FIELD = 1_024;
const COMPANY_SIGN_IN_DOMAINS = 20;

function parseTestCompanySignIn(input: unknown): TestCompanySignInInput {
  if (!isObject(input)) throw new Error("Company sign-in details are required.");
  const { clientSecret, domains } = input;
  if (typeof clientSecret !== "string" || clientSecret.length > COMPANY_SIGN_IN_FIELD) {
    throw new Error("clientSecret must be a string.");
  }
  if (!Array.isArray(domains) || domains.length > COMPANY_SIGN_IN_DOMAINS) {
    throw new Error("domains must be a list of at most 20 domains.");
  }
  return {
    serverId: requireString(input.serverId, "serverId"),
    issuer: requireString(input.issuer, "issuer", INPUT_LIMITS.browserUrl),
    clientId: requireString(input.clientId, "clientId", COMPANY_SIGN_IN_FIELD),
    clientSecret,
    domains: domains.map((domain) => requireString(domain, "domain", INPUT_LIMITS.hostname)),
  };
}

function parseExtensionSignInAnswer(input: unknown): ExtensionSignInAnswerInput {
  if (!isObject(input) || !isExtensionSignInRequestId(input.id)) throw new Error("id must be a sign-in request ID.");
  if (!isExtensionSignInChoice(input.number)) throw new Error("number must be a choice.");
  return { id: input.id, number: input.number };
}

function parseExtensionSignInDeny(input: unknown): ExtensionSignInDenyInput {
  if (!isObject(input) || !isExtensionSignInRequestId(input.id)) throw new Error("id must be a sign-in request ID.");
  const snooze = input.snooze ?? null;
  if (snooze !== null && !isOneOf(EXTENSION_SIGN_IN_SNOOZES, snooze))
    throw new Error("snooze must be a snooze option.");
  return { id: input.id, snooze };
}

function parseSetCompanySignInEnabled(input: unknown): { serverId: string; enabled: boolean } {
  if (!isObject(input) || typeof input.enabled !== "boolean") throw new Error("enabled must be a boolean.");
  return { serverId: requireString(input.serverId, "serverId"), enabled: input.enabled };
}
