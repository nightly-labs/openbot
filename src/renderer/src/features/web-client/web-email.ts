import {
  type AgentEvent,
  type AttachmentDataInput,
  type DraftAttachment,
  EMAIL_LIMITS,
  type EmailAttachmentInput,
  type EmailInlinePicture,
  emailInlinePictureType,
  isEmailPdf,
  type TeamRealtimeEvent,
} from "@openbot/contracts/ipc";
import { EMAIL_DRAFTS_ROUTES } from "@openbot/contracts/team-protocol/email-drafts-v1";
import {
  EMAIL_LINK_ROUTES,
  EMAIL_ROUTES,
  EMAIL_SIGNATURE_CARD_ROUTES,
  EMAIL_TEMPLATE_ROUTES,
  emailEvent,
  emailSyncEvent,
  emailTemplatesEvent,
} from "@openbot/contracts/team-protocol/email-v1";
import { decodeTeamProtocolV2Json } from "@openbot/contracts/team-protocol/v2";
import { base64ToBytes } from "@openbot/team-client/base64";
import {
  decodeRemoteEmailAccountResult,
  decodeRemoteEmailApplyResult,
  decodeRemoteEmailDetectResult,
  decodeRemoteEmailDraftResult,
  decodeRemoteEmailEnhanceResult,
  decodeRemoteEmailListPage,
  decodeRemoteEmailLocateResult,
  decodeRemoteEmailMessageLinkResult,
  decodeRemoteEmailOverview,
  decodeRemoteEmailPictureData,
  decodeRemoteEmailPictureResult,
  decodeRemoteEmailSaveResult,
  decodeRemoteEmailSendResult,
  decodeRemoteEmailSettings,
  decodeRemoteEmailSignatureCardList,
  decodeRemoteEmailSignatureResult,
  decodeRemoteEmailSuggestResult,
  decodeRemoteEmailTemplateLibrary,
  decodeRemoteEmailTemplateResult,
  decodeRemoteEmailThread,
} from "@openbot/team-client/email-decoding";
import type { TeamApiRequest } from "@openbot/team-client/team-api-requests";
import { currentText } from "@openbot/ui/text";
import { type EmailHost, fileData } from "../email/email-port";
import { createWebFileSaver } from "./web-file-download";
import { decodeWebFile, type WebFile } from "./web-runtime";

function inlinePictureOf(file: WebFile): EmailInlinePicture {
  const type =
    file.base64.length <= Math.ceil(EMAIL_LIMITS.inlinePictureBytes / 3) * 4
      ? emailInlinePictureType(Uint8Array.from(atob(file.base64), (char) => char.charCodeAt(0)))
      : null;
  if (!type) throw new Error(currentText().t("error.email.missing"));
  return { type, data: file.base64 };
}

export interface WebEmailHostOptions {
  request: () => TeamApiRequest;
  download: () => TeamApiRequest;
  importFiles: (data: AttachmentDataInput[]) => Promise<DraftAttachment[]>;
  discardFile: (id: string) => Promise<void>;
  onHostEvent: (listener: (event: AgentEvent | TeamRealtimeEvent) => void) => () => void;
  onHostResync: (listener: () => void) => () => void;
}

export function webEmailHost(options: WebEmailHostOptions): EmailHost {
  const post = <T>(path: string, decode: (value: unknown) => T, body: unknown): Promise<T> =>
    options.request()("POST", path, decode, decodeTeamProtocolV2Json(body));
  const save = createWebFileSaver();
  const attachment = (input: EmailAttachmentInput) =>
    options.download()("POST", EMAIL_ROUTES.attachment, decodeWebFile, decodeTeamProtocolV2Json(input));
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
    templates: () => post(EMAIL_TEMPLATE_ROUTES.templates, decodeRemoteEmailTemplateLibrary, {}),
    saveTemplate: (input) => post(EMAIL_TEMPLATE_ROUTES.saveTemplate, decodeRemoteEmailTemplateResult, input),
    removeTemplate: (input) => post(EMAIL_TEMPLATE_ROUTES.removeTemplate, decodeRemoteEmailSaveResult, input),
    saveSignature: (input) => post(EMAIL_TEMPLATE_ROUTES.saveSignature, decodeRemoteEmailSignatureResult, input),
    removeSignature: (input) => post(EMAIL_TEMPLATE_ROUTES.removeSignature, decodeRemoteEmailSaveResult, input),
    setDefaultSignature: (input) => post(EMAIL_TEMPLATE_ROUTES.setDefaultSignature, decodeRemoteEmailSaveResult, input),
    signatureCards: () => post(EMAIL_SIGNATURE_CARD_ROUTES.cards, decodeRemoteEmailSignatureCardList, {}),
    saveSignatureCard: (input) => post(EMAIL_SIGNATURE_CARD_ROUTES.saveCard, decodeRemoteEmailSignatureResult, input),
    addPicture: (input) => post(EMAIL_TEMPLATE_ROUTES.addPicture, decodeRemoteEmailPictureResult, input),
    picture: (input) => post(EMAIL_TEMPLATE_ROUTES.picture, decodeRemoteEmailPictureData, input),
    suggest: (input) => post(EMAIL_ROUTES.suggest, decodeRemoteEmailSuggestResult, input),
    messageLink: (input) => post(EMAIL_LINK_ROUTES.messageLink, decodeRemoteEmailMessageLinkResult, input),
    locate: (input) => post(EMAIL_LINK_ROUTES.locate, decodeRemoteEmailLocateResult, input),
    async saveAttachment(input) {
      save(await attachment(input));
      return true;
    },
    async previewPdf(input) {
      const bytes = base64ToBytes((await attachment(input)).base64);
      if (!isEmailPdf(bytes)) return null;
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      return { url, release: () => URL.revokeObjectURL(url) };
    },
    inlinePicture: async (input) => inlinePictureOf(await attachment(input)),
    addFiles: async (files) => options.importFiles(await Promise.all(files.map(fileData))),
    discardFiles(ids) {
      for (const id of ids) void options.discardFile(id).catch(() => undefined);
    },
    openUrl: (url) => void window.open(url, "_blank", "noopener,noreferrer"),
    onChanged(listener) {
      const stopEvents = options.onHostEvent((event) => {
        if (emailEvent(event)) listener("change");
        else if (emailTemplatesEvent(event)) listener("templates");
      });
      const stopResync = options.onHostResync(() => listener("resync"));
      return () => {
        stopEvents();
        stopResync();
      };
    },
    onSync: (listener) =>
      options.onHostEvent((event) => {
        const sync = emailSyncEvent(event);
        if (sync) listener(sync.accounts);
      }),
  };
}
