import { isEmailDraftInput, isEmailDraftRef, isEmailDraftResult, isEmailSendResult } from "../ipc-email";
import { type AdminDecoder, adminRoute, type OptionalRouteCodec } from "./admin-wire";
import { decodeTeamProtocolV2Json } from "./webrtc-framing";

export const EMAIL_DRAFTS_CAPABILITY = "email-drafts-v1";

export const EMAIL_DRAFTS_ROUTES = {
  saveDraft: "/v1/email/save-draft",
  deleteDraft: "/v1/email/delete-draft",
} as const;

function guarded(guard: (value: unknown) => boolean, label: string): AdminDecoder {
  return (value) => {
    if (!guard(value)) throw new Error(`Invalid email ${label}.`);
    return decodeTeamProtocolV2Json(value);
  };
}

export const EMAIL_DRAFTS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    EMAIL_DRAFTS_ROUTES.saveDraft,
    adminRoute(guarded(isEmailDraftInput, "draft"), guarded(isEmailDraftResult, "draft result")),
  ],
  [
    EMAIL_DRAFTS_ROUTES.deleteDraft,
    adminRoute(guarded(isEmailDraftRef, "draft"), guarded(isEmailSendResult, "draft result")),
  ],
]);
