import type {
  AttachmentDataInput,
  DraftAttachment,
  EmailAccountInput,
  EmailAccountPatch,
  EmailAccountRef,
  EmailAccountResult,
  EmailApplyResult,
  EmailAttachmentInput,
  EmailChange,
  EmailDetectInput,
  EmailDetectResult,
  EmailDraftInput,
  EmailDraftRef,
  EmailDraftResult,
  EmailEnhanceInput,
  EmailEnhanceResult,
  EmailInlinePicture,
  EmailListInput,
  EmailListPage,
  EmailLocateInput,
  EmailLocateResult,
  EmailMessageLinkInput,
  EmailMessageLinkResult,
  EmailOverview,
  EmailPictureData,
  EmailPictureResult,
  EmailPictureUpload,
  EmailSaveResult,
  EmailSendInput,
  EmailSendResult,
  EmailSettings,
  EmailSignatureCardInput,
  EmailSignatureCardList,
  EmailSignatureDefault,
  EmailSignatureInput,
  EmailSignatureResult,
  EmailSuggestInput,
  EmailSuggestResult,
  EmailSyncStatus,
  EmailTemplateInput,
  EmailTemplateLibrary,
  EmailTemplateRef,
  EmailTemplateResult,
  EmailThread,
  EmailThreadInput,
} from "@openbot/contracts/ipc";
import type { EmailPdfPreview } from "@openbot/ui/features/email/email-model";
import { appPort } from "../../app-port";
import { releaseFilePreviewPage } from "../conversation/conversation-port";

export type EmailChangeCause = "change" | "templates" | "resync";

export interface EmailFeatures {
  suggest: boolean;
  files: boolean;
  signatureCards: boolean;
  domainRules: boolean;
  bcc: boolean;
  links: boolean;
}

export interface EmailLinkTarget {
  serverId: string;
  webOrigin: string;
  copy(text: string): Promise<void>;
}

export interface EmailHost {
  settings(): Promise<EmailSettings>;
  setSettings(input: EmailSettings): Promise<EmailSettings>;
  overview(): Promise<EmailOverview>;
  detect(input: EmailDetectInput): Promise<EmailDetectResult>;
  addAccount(input: EmailAccountInput): Promise<EmailAccountResult>;
  updateAccount(input: EmailAccountPatch): Promise<EmailAccountResult>;
  removeAccount(input: EmailAccountRef): Promise<EmailApplyResult>;
  list(input: EmailListInput): Promise<EmailListPage>;
  thread(input: EmailThreadInput): Promise<EmailThread>;
  apply(change: EmailChange): Promise<EmailApplyResult>;
  send(input: EmailSendInput): Promise<EmailSendResult>;
  saveDraft(input: EmailDraftInput): Promise<EmailDraftResult>;
  deleteDraft(input: EmailDraftRef): Promise<EmailSendResult>;
  enhance(input: EmailEnhanceInput): Promise<EmailEnhanceResult>;
  templates(): Promise<EmailTemplateLibrary>;
  saveTemplate(input: EmailTemplateInput): Promise<EmailTemplateResult>;
  removeTemplate(input: EmailTemplateRef): Promise<EmailSaveResult>;
  saveSignature(input: EmailSignatureInput): Promise<EmailSignatureResult>;
  removeSignature(input: EmailTemplateRef): Promise<EmailSaveResult>;
  setDefaultSignature(input: EmailSignatureDefault): Promise<EmailSaveResult>;
  signatureCards(): Promise<EmailSignatureCardList>;
  saveSignatureCard(input: EmailSignatureCardInput): Promise<EmailSignatureResult>;
  addPicture(input: EmailPictureUpload): Promise<EmailPictureResult>;
  picture(input: EmailTemplateRef): Promise<EmailPictureData>;
  suggest(input: EmailSuggestInput): Promise<EmailSuggestResult>;
  messageLink(input: EmailMessageLinkInput): Promise<EmailMessageLinkResult>;
  locate(input: EmailLocateInput): Promise<EmailLocateResult>;
  previewPdf(input: EmailAttachmentInput): Promise<EmailPdfPreview | null>;
  saveAttachment(input: EmailAttachmentInput): Promise<boolean>;
  inlinePicture(input: EmailAttachmentInput): Promise<EmailInlinePicture>;
  addFiles(files: readonly File[]): Promise<DraftAttachment[]>;
  discardFiles(ids: readonly string[]): void;
  openUrl(url: string): void;
  onChanged(listener: (cause: EmailChangeCause) => void): () => void;
  onSync(listener: (accounts: EmailSyncStatus[]) => void): () => void;
}

export function desktopEmailHost(serverId: string): EmailHost {
  const api = () => window.openbot.email;
  return {
    settings: () => api().settings(serverId),
    setSettings: (input) => api().setSettings(input, serverId),
    overview: () => api().overview(serverId),
    detect: (input) => api().detect(input, serverId),
    addAccount: (input) => api().addAccount(input, serverId),
    updateAccount: (input) => api().updateAccount(input, serverId),
    removeAccount: (input) => api().removeAccount(input, serverId),
    list: (input) => api().list(input, serverId),
    thread: (input) => api().thread(input, serverId),
    apply: (change) => api().apply(change, serverId),
    send: (input) => api().send(input, serverId),
    saveDraft: (input) => api().saveDraft(input, serverId),
    deleteDraft: (input) => api().deleteDraft(input, serverId),
    enhance: (input) => api().enhance(input, serverId),
    templates: () => api().templates(serverId),
    saveTemplate: (input) => api().saveTemplate(input, serverId),
    removeTemplate: (input) => api().removeTemplate(input, serverId),
    saveSignature: (input) => api().saveSignature(input, serverId),
    removeSignature: (input) => api().removeSignature(input, serverId),
    setDefaultSignature: (input) => api().setDefaultSignature(input, serverId),
    signatureCards: () => api().signatureCards(serverId),
    saveSignatureCard: (input) => api().saveSignatureCard(input, serverId),
    addPicture: (input) => api().addPicture(input, serverId),
    picture: (input) => api().picture(input, serverId),
    suggest: (input) => api().suggest(input, serverId),
    messageLink: (input) => api().messageLink(input, serverId),
    locate: (input) => api().locate(input, serverId),
    async previewPdf(input) {
      const url = await api().previewPdf(input, serverId);
      return url ? { url, release: () => releaseFilePreviewPage(url) } : null;
    },
    saveAttachment: (input) => api().saveAttachment(input, serverId),
    inlinePicture: (input) => api().inlinePicture(input, serverId),
    addFiles: async (files) =>
      window.openbot.agent.importAttachmentData(await Promise.all(files.map(fileData)), serverId),
    discardFiles(ids) {
      for (const id of ids) void window.openbot.agent.discardDraftAttachment(id, serverId).catch(() => undefined);
    },
    openUrl: (url) => void appPort().openUrl(url),
    onChanged(listener) {
      const events = window.openbot.agent.onScopedEvent((scoped) => {
        if (scoped.serverId !== serverId) return;
        if (scoped.event.type === "email-changed") listener("change");
        else if (scoped.event.type === "email-templates-changed") listener("templates");
      });
      let online: boolean | undefined;
      const reconnect = window.openbot.servers.onEvent((servers) => {
        const now = servers.some((server) => server.id === serverId && server.state === "online");
        if (now && online === false) listener("resync");
        online = now;
      });
      return () => {
        events();
        reconnect();
      };
    },
    onSync: (listener) =>
      window.openbot.agent.onScopedEvent((scoped) => {
        if (scoped.serverId === serverId && scoped.event.type === "email-sync-changed") listener(scoped.event.accounts);
      }),
  };
}

export async function fileData(file: File): Promise<AttachmentDataInput> {
  return { name: file.name, mimeType: file.type, bytes: new Uint8Array(await file.arrayBuffer()) };
}
