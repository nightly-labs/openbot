import type { AgentEvent, TeamRealtimeEvent } from "@openbot/contracts/ipc";
import { EMAIL_DRAFTS_ROUTES } from "@openbot/contracts/team-protocol/email-drafts-v1";
import { EMAIL_ROUTES, emailEvent, emailSyncEvent } from "@openbot/contracts/team-protocol/email-v1";
import { decodeTeamProtocolV2Json } from "@openbot/contracts/team-protocol/v2";
import {
  decodeRemoteEmailAccountResult,
  decodeRemoteEmailApplyResult,
  decodeRemoteEmailDetectResult,
  decodeRemoteEmailDraftResult,
  decodeRemoteEmailEnhanceResult,
  decodeRemoteEmailListPage,
  decodeRemoteEmailOverview,
  decodeRemoteEmailSendResult,
  decodeRemoteEmailSettings,
  decodeRemoteEmailThread,
} from "@openbot/team-client/email-decoding";
import type { TeamApiRequest } from "@openbot/team-client/team-api-requests";
import type { EmailHost } from "../email/email-port";

export interface WebEmailHostOptions {
  request: () => TeamApiRequest;
  onHostEvent: (listener: (event: AgentEvent | TeamRealtimeEvent) => void) => () => void;
}

export function webEmailHost(options: WebEmailHostOptions): EmailHost {
  const post = <T>(path: string, decode: (value: unknown) => T, body: unknown): Promise<T> =>
    options.request()("POST", path, decode, decodeTeamProtocolV2Json(body));
  return {
    settings: () => post(EMAIL_ROUTES.settings, decodeRemoteEmailSettings, {}),
    setSettings: (input) => post(EMAIL_ROUTES.setSettings, decodeRemoteEmailSettings, input),
    overview: () => post(EMAIL_ROUTES.overview, decodeRemoteEmailOverview, {}),
    detect: (input) => post(EMAIL_ROUTES.detect, decodeRemoteEmailDetectResult, input),
    addAccount: (input) => post(EMAIL_ROUTES.addAccount, decodeRemoteEmailAccountResult, input),
    updateAccount: (input) => post(EMAIL_ROUTES.updateAccount, decodeRemoteEmailAccountResult, input),
    removeAccount: (input) => post(EMAIL_ROUTES.removeAccount, decodeRemoteEmailApplyResult, input),
    list: (input) => post(EMAIL_ROUTES.list, decodeRemoteEmailListPage, input),
    thread: (input) => post(EMAIL_ROUTES.thread, decodeRemoteEmailThread, input),
    apply: (change) => post(EMAIL_ROUTES.apply, decodeRemoteEmailApplyResult, change),
    send: (input) => post(EMAIL_ROUTES.send, decodeRemoteEmailSendResult, input),
    saveDraft: (input) => post(EMAIL_DRAFTS_ROUTES.saveDraft, decodeRemoteEmailDraftResult, input),
    deleteDraft: (input) => post(EMAIL_DRAFTS_ROUTES.deleteDraft, decodeRemoteEmailSendResult, input),
    enhance: (input) => post(EMAIL_ROUTES.enhance, decodeRemoteEmailEnhanceResult, input),
    openUrl: (url) => void window.open(url, "_blank", "noopener,noreferrer"),
    onChanged: (listener) =>
      options.onHostEvent((event) => {
        if (event.type === "runtime-snapshot") listener("resync");
        else if (emailEvent(event)) listener("change");
      }),
    onSync: (listener) =>
      options.onHostEvent((event) => {
        const sync = emailSyncEvent(event);
        if (sync) listener(sync.accounts);
      }),
  };
}
