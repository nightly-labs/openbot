import {
  isEmailAccountResult,
  isEmailApplyResult,
  isEmailDetectResult,
  isEmailDraftResult,
  isEmailEnhanceResult,
  isEmailListPage,
  isEmailLocateResult,
  isEmailMessageLinkResult,
  isEmailOverview,
  isEmailPictureData,
  isEmailPictureResult,
  isEmailSaveResult,
  isEmailSendResult,
  isEmailSettings,
  isEmailSignatureCardList,
  isEmailSignatureResult,
  isEmailSuggestResult,
  isEmailTemplateLibrary,
  isEmailTemplateResult,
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
export const decodeRemoteEmailTemplateLibrary = guardedDecoder(isEmailTemplateLibrary, "remote email templates");
export const decodeRemoteEmailTemplateResult = guardedDecoder(isEmailTemplateResult, "remote email template result");
export const decodeRemoteEmailSignatureResult = guardedDecoder(isEmailSignatureResult, "remote email signature result");
export const decodeRemoteEmailSignatureCardList = guardedDecoder(
  isEmailSignatureCardList,
  "remote email signature cards",
);
export const decodeRemoteEmailSaveResult = guardedDecoder(isEmailSaveResult, "remote email save result");
export const decodeRemoteEmailPictureResult = guardedDecoder(isEmailPictureResult, "remote email picture result");
export const decodeRemoteEmailPictureData = guardedDecoder(isEmailPictureData, "remote email picture");
export const decodeRemoteEmailSuggestResult = guardedDecoder(isEmailSuggestResult, "remote email reply suggestions");
export const decodeRemoteEmailMessageLinkResult = guardedDecoder(isEmailMessageLinkResult, "remote email link");
export const decodeRemoteEmailLocateResult = guardedDecoder(isEmailLocateResult, "remote email locate result");
export const decodeRemoteEmailDraftResult = guardedDecoder(isEmailDraftResult, "remote email draft result");
