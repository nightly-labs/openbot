import {
  type EmailSyncStatus,
  isEmailAccountInput,
  isEmailAccountPatch,
  isEmailAccountRef,
  isEmailAccountResult,
  isEmailApplyResult,
  isEmailAttachmentInput,
  isEmailChange,
  isEmailDetectInput,
  isEmailDetectResult,
  isEmailEnhanceInput,
  isEmailEnhanceResult,
  isEmailListInput,
  isEmailListPage,
  isEmailLocateInput,
  isEmailLocateResult,
  isEmailMessageLinkInput,
  isEmailMessageLinkResult,
  isEmailOverview,
  isEmailPictureData,
  isEmailPictureRef,
  isEmailPictureResult,
  isEmailPictureUpload,
  isEmailSaveResult,
  isEmailSendInput,
  isEmailSendResult,
  isEmailSettings,
  isEmailSignatureCardInput,
  isEmailSignatureCardList,
  isEmailSignatureDefault,
  isEmailSignatureInput,
  isEmailSignatureResult,
  isEmailSuggestInput,
  isEmailSuggestResult,
  isEmailSyncStatusList,
  isEmailTemplateInput,
  isEmailTemplateLibrary,
  isEmailTemplateRef,
  isEmailTemplateResult,
  isEmailThread,
  isEmailThreadInput,
} from "../ipc-email";
import { isDynamicRecord } from "../runtime-values";
import { type AdminDecoder, adminRoute, empty, type OptionalRouteCodec } from "./admin-wire";
import { decodeTeamProtocolV2Json } from "./webrtc-framing";

export const EMAIL_CAPABILITY = "email-v1";
export const EMAIL_ORDER_CAPABILITY = "email-order-v1";

export const EMAIL_SUGGEST_CAPABILITY = "email-suggest-v1";

export const EMAIL_FILES_CAPABILITY = "email-files-v1";
export const EMAIL_SYNC_CAPABILITY = "email-sync-v1";

export const EMAIL_TEMPLATES_CAPABILITY = "email-templates-v1";
export const EMAIL_SIGNATURE_CARDS_CAPABILITY = "email-signature-cards-v1";

export const EMAIL_DOMAIN_RULES_CAPABILITY = "email-domain-rules-v1";

export const EMAIL_MULTI_ACCOUNT_CAPABILITY = "email-multi-account-v1";

export const EMAIL_BCC_CAPABILITY = "email-bcc-v1";
export const EMAIL_LINKS_CAPABILITY = "email-links-v1";
export const EMAIL_SEND_REFUSALS_CAPABILITY = "email-send-refusals-v1";

export const EMAIL_ROUTES = {
  settings: "/v1/email/settings",
  setSettings: "/v1/email/set-settings",
  overview: "/v1/email/overview",
  detect: "/v1/email/detect",
  addAccount: "/v1/email/add-account",
  updateAccount: "/v1/email/update-account",
  removeAccount: "/v1/email/remove-account",
  list: "/v1/email/list",
  thread: "/v1/email/thread",
  apply: "/v1/email/apply",
  send: "/v1/email/send",
  enhance: "/v1/email/enhance",
  suggest: "/v1/email/suggest",
  attachment: "/v1/email/attachment",
} as const;

export const EMAIL_TEMPLATE_ROUTES = {
  templates: "/v1/email/templates",
  saveTemplate: "/v1/email/save-template",
  removeTemplate: "/v1/email/remove-template",
  saveSignature: "/v1/email/save-signature",
  removeSignature: "/v1/email/remove-signature",
  setDefaultSignature: "/v1/email/set-default-signature",
  addPicture: "/v1/email/add-picture",
  picture: "/v1/email/picture",
} as const;

export const EMAIL_SIGNATURE_CARD_ROUTES = {
  cards: "/v1/email/signature-cards",
  saveCard: "/v1/email/save-signature-card",
} as const;

export const EMAIL_LINK_ROUTES = {
  messageLink: "/v1/email/message-link",
  locate: "/v1/email/locate",
} as const;

export const EMAIL_ADMIN_ROUTES: ReadonlySet<string> = new Set([
  EMAIL_ROUTES.setSettings,
  EMAIL_ROUTES.detect,
  EMAIL_ROUTES.addAccount,
  EMAIL_ROUTES.updateAccount,
  EMAIL_ROUTES.removeAccount,
]);

export type EmailEvent = { type: "email-changed" };

export function emailEvent(value: unknown): EmailEvent | null {
  if (!isDynamicRecord(value) || value.type !== "email-changed") return null;
  return { type: "email-changed" };
}

export type EmailTemplatesEvent = { type: "email-templates-changed" };

export function emailTemplatesEvent(value: unknown): EmailTemplatesEvent | null {
  if (!isDynamicRecord(value) || value.type !== "email-templates-changed") return null;
  return { type: "email-templates-changed" };
}

const fileOnly: AdminDecoder = () => {
  throw new Error("Invalid email attachment.");
};
export type EmailSyncEvent = { type: "email-sync-changed"; accounts: EmailSyncStatus[] };

export function emailSyncEvent(value: unknown): EmailSyncEvent | null {
  if (!isDynamicRecord(value) || value.type !== "email-sync-changed" || !isEmailSyncStatusList(value.accounts))
    return null;
  return { type: "email-sync-changed", accounts: value.accounts };
}

function guarded(guard: (value: unknown) => boolean, label: string): AdminDecoder {
  return (value) => {
    if (!guard(value)) throw new Error(`Invalid email ${label}.`);
    return decodeTeamProtocolV2Json(value);
  };
}

export const EMAIL_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [EMAIL_ROUTES.settings, adminRoute(empty, guarded(isEmailSettings, "settings"))],
  [EMAIL_ROUTES.setSettings, adminRoute(guarded(isEmailSettings, "settings"), guarded(isEmailSettings, "settings"))],
  [EMAIL_ROUTES.overview, adminRoute(empty, guarded(isEmailOverview, "overview"))],
  [
    EMAIL_ROUTES.detect,
    adminRoute(guarded(isEmailDetectInput, "detect request"), guarded(isEmailDetectResult, "settings")),
  ],
  [
    EMAIL_ROUTES.addAccount,
    adminRoute(guarded(isEmailAccountInput, "account"), guarded(isEmailAccountResult, "account result")),
  ],
  [
    EMAIL_ROUTES.updateAccount,
    adminRoute(guarded(isEmailAccountPatch, "account change"), guarded(isEmailAccountResult, "account result")),
  ],
  [
    EMAIL_ROUTES.removeAccount,
    adminRoute(guarded(isEmailAccountRef, "account"), guarded(isEmailApplyResult, "change result")),
  ],
  [EMAIL_ROUTES.list, adminRoute(guarded(isEmailListInput, "list request"), guarded(isEmailListPage, "list"))],
  [EMAIL_ROUTES.thread, adminRoute(guarded(isEmailThreadInput, "thread request"), guarded(isEmailThread, "thread"))],
  [EMAIL_ROUTES.apply, adminRoute(guarded(isEmailChange, "change"), guarded(isEmailApplyResult, "change result"))],
  [EMAIL_ROUTES.send, adminRoute(guarded(isEmailSendInput, "message"), guarded(isEmailSendResult, "send result"))],
  [
    EMAIL_ROUTES.enhance,
    adminRoute(guarded(isEmailEnhanceInput, "dictation"), guarded(isEmailEnhanceResult, "dictation result")),
  ],
  [EMAIL_TEMPLATE_ROUTES.templates, adminRoute(empty, guarded(isEmailTemplateLibrary, "templates"))],
  [
    EMAIL_TEMPLATE_ROUTES.saveTemplate,
    adminRoute(guarded(isEmailTemplateInput, "template"), guarded(isEmailTemplateResult, "template result")),
  ],
  [
    EMAIL_TEMPLATE_ROUTES.removeTemplate,
    adminRoute(guarded(isEmailTemplateRef, "template"), guarded(isEmailSaveResult, "template result")),
  ],
  [
    EMAIL_TEMPLATE_ROUTES.saveSignature,
    adminRoute(guarded(isEmailSignatureInput, "signature"), guarded(isEmailSignatureResult, "signature result")),
  ],
  [
    EMAIL_TEMPLATE_ROUTES.removeSignature,
    adminRoute(guarded(isEmailTemplateRef, "signature"), guarded(isEmailSaveResult, "signature result")),
  ],
  [
    EMAIL_TEMPLATE_ROUTES.setDefaultSignature,
    adminRoute(guarded(isEmailSignatureDefault, "signature"), guarded(isEmailSaveResult, "signature result")),
  ],
  [EMAIL_SIGNATURE_CARD_ROUTES.cards, adminRoute(empty, guarded(isEmailSignatureCardList, "signature cards"))],
  [
    EMAIL_SIGNATURE_CARD_ROUTES.saveCard,
    adminRoute(guarded(isEmailSignatureCardInput, "signature"), guarded(isEmailSignatureResult, "signature result")),
  ],
  [
    EMAIL_TEMPLATE_ROUTES.addPicture,
    adminRoute(guarded(isEmailPictureUpload, "picture"), guarded(isEmailPictureResult, "picture result")),
  ],
  [
    EMAIL_TEMPLATE_ROUTES.picture,
    adminRoute(guarded(isEmailPictureRef, "picture"), guarded(isEmailPictureData, "picture")),
  ],
  [
    EMAIL_ROUTES.suggest,
    adminRoute(guarded(isEmailSuggestInput, "reply request"), guarded(isEmailSuggestResult, "reply suggestions")),
  ],
  [EMAIL_ROUTES.attachment, adminRoute(guarded(isEmailAttachmentInput, "attachment request"), fileOnly)],
  [
    EMAIL_LINK_ROUTES.messageLink,
    adminRoute(guarded(isEmailMessageLinkInput, "link request"), guarded(isEmailMessageLinkResult, "link")),
  ],
  [
    EMAIL_LINK_ROUTES.locate,
    adminRoute(guarded(isEmailLocateInput, "link"), guarded(isEmailLocateResult, "locate result")),
  ],
]);
