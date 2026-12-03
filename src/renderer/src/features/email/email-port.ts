import type {
  EmailAccountInput,
  EmailAccountPatch,
  EmailAccountRef,
  EmailAccountResult,
  EmailApplyResult,
  EmailChange,
  EmailDetectInput,
  EmailDetectResult,
  EmailEnhanceInput,
  EmailEnhanceResult,
  EmailListInput,
  EmailListPage,
  EmailOverview,
  EmailPictureData,
  EmailPictureResult,
  EmailPictureUpload,
  EmailSaveResult,
  EmailSendInput,
  EmailSendResult,
  EmailSettings,
  EmailSignatureDefault,
  EmailSignatureInput,
  EmailSignatureResult,
  EmailTemplateInput,
  EmailTemplateLibrary,
  EmailTemplateRef,
  EmailTemplateResult,
  EmailThread,
  EmailThreadInput,
} from "@openbot/contracts/ipc";
import { appPort } from "../../app-port";

export type EmailChangeCause = "change" | "resync";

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
  enhance(input: EmailEnhanceInput): Promise<EmailEnhanceResult>;
  templates(): Promise<EmailTemplateLibrary>;
  saveTemplate(input: EmailTemplateInput): Promise<EmailTemplateResult>;
  removeTemplate(input: EmailTemplateRef): Promise<EmailSaveResult>;
  saveSignature(input: EmailSignatureInput): Promise<EmailSignatureResult>;
  removeSignature(input: EmailTemplateRef): Promise<EmailSaveResult>;
  setDefaultSignature(input: EmailSignatureDefault): Promise<EmailSaveResult>;
  addPicture(input: EmailPictureUpload): Promise<EmailPictureResult>;
  picture(input: EmailTemplateRef): Promise<EmailPictureData>;
  openUrl(url: string): void;
  onChanged(listener: (cause: EmailChangeCause) => void): () => void;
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
    enhance: (input) => api().enhance(input, serverId),
    templates: () => api().templates(serverId),
    saveTemplate: (input) => api().saveTemplate(input, serverId),
    removeTemplate: (input) => api().removeTemplate(input, serverId),
    saveSignature: (input) => api().saveSignature(input, serverId),
    removeSignature: (input) => api().removeSignature(input, serverId),
    setDefaultSignature: (input) => api().setDefaultSignature(input, serverId),
    addPicture: (input) => api().addPicture(input, serverId),
    picture: (input) => api().picture(input, serverId),
    openUrl: (url) => void appPort().openUrl(url),
    onChanged(listener) {
      const events = window.openbot.agent.onScopedEvent((scoped) => {
        if (scoped.serverId === serverId && scoped.event.type === "email-changed") listener("change");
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
  };
}
