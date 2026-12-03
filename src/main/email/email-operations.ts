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
import { EMAIL_ERROR_CODES } from "@openbot/contracts/ipc";
import { type Effect, Schema } from "effect";
import type { SecretStorageCipher } from "../secret-storage-cipher";
import type { DictationGenerator } from "./email-dictation";

export class EmailError extends Schema.TaggedError<EmailError>()("EmailError", {
  code: Schema.Literals(EMAIL_ERROR_CODES),
  message: Schema.String,
}) {}

export interface EmailOperations {
  settings(): Effect.Effect<EmailSettings, EmailError>;
  setSettings(input: EmailSettings): Effect.Effect<EmailSettings, EmailError>;
  overview(): Effect.Effect<EmailOverview, EmailError>;
  detect(input: EmailDetectInput): Effect.Effect<EmailDetectResult, EmailError>;
  addAccount(input: EmailAccountInput): Effect.Effect<EmailAccountResult, EmailError>;
  updateAccount(patch: EmailAccountPatch): Effect.Effect<EmailAccountResult, EmailError>;
  removeAccount(ref: EmailAccountRef): Effect.Effect<EmailApplyResult, EmailError>;
  list(input: EmailListInput): Effect.Effect<EmailListPage, EmailError>;
  thread(input: EmailThreadInput): Effect.Effect<EmailThread, EmailError>;
  apply(change: EmailChange): Effect.Effect<EmailApplyResult, EmailError>;
  send(input: EmailSendInput): Effect.Effect<EmailSendResult, EmailError>;
  enhance(input: EmailEnhanceInput): Effect.Effect<EmailEnhanceResult, EmailError>;
  templates(): Effect.Effect<EmailTemplateLibrary, EmailError>;
  saveTemplate(input: EmailTemplateInput): Effect.Effect<EmailTemplateResult, EmailError>;
  removeTemplate(ref: EmailTemplateRef): Effect.Effect<EmailSaveResult, EmailError>;
  saveSignature(input: EmailSignatureInput): Effect.Effect<EmailSignatureResult, EmailError>;
  removeSignature(ref: EmailTemplateRef): Effect.Effect<EmailSaveResult, EmailError>;
  setDefaultSignature(input: EmailSignatureDefault): Effect.Effect<EmailSaveResult, EmailError>;
  addPicture(upload: EmailPictureUpload): Effect.Effect<EmailPictureResult, EmailError>;
  picture(ref: EmailTemplateRef): Effect.Effect<EmailPictureData, EmailError>;
}

export interface EmailServiceOptions {
  directory: string;
  cipher: SecretStorageCipher;
  onChanged: () => void;
  generateText: DictationGenerator;
}

export interface EmailService extends EmailOperations {
  start(): void;
  dispose(): Promise<void>;
}
