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

export const decodeRemoteEmailSettings = guardedDecoder(isEmailSettings, "remote email feature settings");
export const decodeRemoteEmailOverview = guardedDecoder(isEmailOverview, "remote email overview");
export const decodeRemoteEmailDetectResult = guardedDecoder(isEmailDetectResult, "remote email settings");
export const decodeRemoteEmailAccountResult = guardedDecoder(isEmailAccountResult, "remote email account result");
export const decodeRemoteEmailApplyResult = guardedDecoder(isEmailApplyResult, "remote email change result");
export const decodeRemoteEmailListPage = guardedDecoder(isEmailListPage, "remote email list");
export const decodeRemoteEmailThread = guardedDecoder(isEmailThread, "remote email thread");
export const decodeRemoteEmailSendResult = guardedDecoder(isEmailSendResult, "remote email send result");
export const decodeRemoteEmailEnhanceResult = guardedDecoder(isEmailEnhanceResult, "remote email dictation result");
export const decodeRemoteEmailSuggestResult = guardedDecoder(isEmailSuggestResult, "remote email reply suggestions");
export const decodeRemoteEmailDraftResult = guardedDecoder(isEmailDraftResult, "remote email draft result");
