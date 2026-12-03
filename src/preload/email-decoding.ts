import {
  isEmailAccountResult,
  isEmailApplyResult,
  isEmailDetectResult,
  isEmailDraftResult,
  isEmailEnhanceResult,
  isEmailListPage,
  isEmailOverview,
  isEmailSendResult,
  isEmailSettings,
  isEmailSuggestResult,
  isEmailThread,
} from "@openbot/contracts/ipc";
import { guardedDecoder } from "@openbot/contracts/ipc-decoding";
import { isBoolean } from "@openbot/contracts/runtime-values";

export const decodeEmailSettings = guardedDecoder(isEmailSettings, "email feature settings response");
export const decodeEmailOverview = guardedDecoder(isEmailOverview, "email overview response");
export const decodeEmailDetectResult = guardedDecoder(isEmailDetectResult, "email settings response");
export const decodeEmailAccountResult = guardedDecoder(isEmailAccountResult, "email account response");
export const decodeEmailApplyResult = guardedDecoder(isEmailApplyResult, "email change response");
export const decodeEmailListPage = guardedDecoder(isEmailListPage, "email list response");
export const decodeEmailThread = guardedDecoder(isEmailThread, "email thread response");
export const decodeEmailSendResult = guardedDecoder(isEmailSendResult, "email send response");
export const decodeEmailEnhanceResult = guardedDecoder(isEmailEnhanceResult, "email dictation response");
export const decodeEmailSuggestResult = guardedDecoder(isEmailSuggestResult, "email reply suggestions response");
export const decodeEmailAttachmentSaved = guardedDecoder(isBoolean, "email attachment save response");
export const decodeEmailDraftResult = guardedDecoder(isEmailDraftResult, "email draft response");
