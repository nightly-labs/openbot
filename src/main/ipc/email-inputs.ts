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
  type EmailSendInput,
  type EmailSettings,
  type EmailSuggestInput,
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
  isEmailSendInput,
  isEmailSettings,
  isEmailSuggestInput,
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

export function parseEmailSuggest(value: unknown): EmailSuggestInput {
  if (!isEmailSuggestInput(value)) throw new Error("Invalid email reply request.");
  return value;
}

export function parseEmailAttachment(value: unknown): EmailAttachmentInput {
  if (!isEmailAttachmentInput(value)) throw new Error("Invalid email attachment request.");
  return value;
}
