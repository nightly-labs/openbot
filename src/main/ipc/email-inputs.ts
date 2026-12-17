import {
  type EmailAccountInput,
  type EmailAccountPatch,
  type EmailAccountRef,
  type EmailAttachmentInput,
  type EmailChange,
  type EmailDetectInput,
  type EmailDraftInput,
  type EmailDraftRef,
  type EmailEnhanceInput,
  type EmailListInput,
  type EmailLocateInput,
  type EmailMessageLinkInput,
  type EmailPictureUpload,
  type EmailSendInput,
  type EmailSettings,
  type EmailSignatureCardInput,
  type EmailSignatureDefault,
  type EmailSignatureInput,
  type EmailSuggestInput,
  type EmailTemplateInput,
  type EmailTemplateRef,
  type EmailThreadInput,
  isEmailAccountInput,
  isEmailAccountPatch,
  isEmailAccountRef,
  isEmailAttachmentInput,
  isEmailChange,
  isEmailDetectInput,
  isEmailDraftInput,
  isEmailDraftRef,
  isEmailEnhanceInput,
  isEmailListInput,
  isEmailLocateInput,
  isEmailMessageLinkInput,
  isEmailPictureRef,
  isEmailPictureUpload,
  isEmailSendInput,
  isEmailSettings,
  isEmailSignatureCardInput,
  isEmailSignatureDefault,
  isEmailSignatureInput,
  isEmailSuggestInput,
  isEmailTemplateInput,
  isEmailTemplateRef,
  isEmailThreadInput,
} from "@openbot/contracts/ipc";
import { registerSecretValue } from "@openbot/logging";

export function parseEmailSettings(value: unknown): EmailSettings {
  if (!isEmailSettings(value)) throw new Error("Invalid email settings.");
  return value;
}

export function parseEmailDetect(value: unknown): EmailDetectInput {
  if (!isEmailDetectInput(value)) throw new Error("Invalid email detect request.");
  return value;
}

export function parseEmailAccountInput(value: unknown): EmailAccountInput {
  if (!isEmailAccountInput(value)) throw new Error("Invalid email account.");
  registerSecretValue(value.password, { allowShort: true });
  return value;
}

export function parseEmailAccountPatch(value: unknown): EmailAccountPatch {
  if (!isEmailAccountPatch(value)) throw new Error("Invalid email account change.");
  if (value.password !== undefined) registerSecretValue(value.password, { allowShort: true });
  return value;
}

export function parseEmailAccountRef(value: unknown): EmailAccountRef {
  if (!isEmailAccountRef(value)) throw new Error("Invalid email account request.");
  return value;
}

export function parseEmailList(value: unknown): EmailListInput {
  if (!isEmailListInput(value)) throw new Error("Invalid email list request.");
  return value;
}

export function parseEmailThread(value: unknown): EmailThreadInput {
  if (!isEmailThreadInput(value)) throw new Error("Invalid email thread request.");
  return value;
}

export function parseEmailChange(value: unknown): EmailChange {
  if (!isEmailChange(value)) throw new Error("Invalid email change.");
  return value;
}

export function parseEmailSend(value: unknown): EmailSendInput {
  if (!isEmailSendInput(value)) throw new Error("Invalid email message.");
  return value;
}

export function parseEmailDraft(value: unknown): EmailDraftInput {
  if (!isEmailDraftInput(value)) throw new Error("Invalid email draft.");
  return value;
}

export function parseEmailDraftRef(value: unknown): EmailDraftRef {
  if (!isEmailDraftRef(value)) throw new Error("Invalid email draft.");
  return value;
}

export function parseEmailEnhance(value: unknown): EmailEnhanceInput {
  if (!isEmailEnhanceInput(value)) throw new Error("Invalid email dictation.");
  return value;
}

export function parseEmailTemplateInput(value: unknown): EmailTemplateInput {
  if (!isEmailTemplateInput(value)) throw new Error("Invalid email template.");
  return value;
}

export function parseEmailTemplateRef(value: unknown): EmailTemplateRef {
  if (!isEmailTemplateRef(value)) throw new Error("Invalid email template request.");
  return value;
}

export function parseEmailSignatureInput(value: unknown): EmailSignatureInput {
  if (!isEmailSignatureInput(value)) throw new Error("Invalid email signature.");
  return value;
}

export function parseEmailSignatureCardInput(value: unknown): EmailSignatureCardInput {
  if (!isEmailSignatureCardInput(value)) throw new Error("Invalid email signature.");
  return value;
}

export function parseEmailSignatureDefault(value: unknown): EmailSignatureDefault {
  if (!isEmailSignatureDefault(value)) throw new Error("Invalid email signature default.");
  return value;
}

export function parseEmailPictureUpload(value: unknown): EmailPictureUpload {
  if (!isEmailPictureUpload(value)) throw new Error("Invalid email picture.");
  return value;
}

export function parseEmailPictureRef(value: unknown): EmailTemplateRef {
  if (!isEmailPictureRef(value)) throw new Error("Invalid email picture request.");
  return value;
}

export function parseEmailSuggest(value: unknown): EmailSuggestInput {
  if (!isEmailSuggestInput(value)) throw new Error("Invalid email reply request.");
  return value;
}

export function parseEmailMessageLink(value: unknown): EmailMessageLinkInput {
  if (!isEmailMessageLinkInput(value)) throw new Error("Invalid email link request.");
  return value;
}

export function parseEmailLocate(value: unknown): EmailLocateInput {
  if (!isEmailLocateInput(value)) throw new Error("Invalid email link.");
  return value;
}

export function parseEmailAttachment(value: unknown): EmailAttachmentInput {
  if (!isEmailAttachmentInput(value)) throw new Error("Invalid email attachment request.");
  return value;
}
