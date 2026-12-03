import type {
  EmailAccountInput,
  EmailAccountPatch,
  EmailAccountRef,
  EmailAccountResult,
  EmailApplyResult,
  EmailChange,
  EmailDetectInput,
  EmailDetectResult,
  EmailDraftInput,
  EmailDraftRef,
  EmailDraftResult,
  EmailEnhanceInput,
  EmailEnhanceResult,
  EmailListInput,
  EmailListPage,
  EmailOverview,
  EmailSendInput,
  EmailSendResult,
  EmailSettings,
  EmailSyncStatus,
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
  saveDraft(input: EmailDraftInput): Effect.Effect<EmailDraftResult, EmailError>;
  deleteDraft(input: EmailDraftRef): Effect.Effect<EmailSendResult, EmailError>;
  enhance(input: EmailEnhanceInput): Effect.Effect<EmailEnhanceResult, EmailError>;
}

export interface EmailServiceOptions {
  directory: string;
  cipher: SecretStorageCipher;
  onChanged: () => void;
  onSyncChanged: (accounts: EmailSyncStatus[]) => void;
  generateText: DictationGenerator;
}

export interface EmailService extends EmailOperations {
  start(): void;
  dispose(): Promise<void>;
}
