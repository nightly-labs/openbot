import {
  isEmailAccountResult,
  isEmailApplyResult,
  isEmailDetectResult,
  isEmailDraftResult,
  isEmailEnhanceResult,
  isEmailInlinePicture,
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
export const decodeEmailTemplateLibrary = guardedDecoder(isEmailTemplateLibrary, "email templates response");
export const decodeEmailTemplateResult = guardedDecoder(isEmailTemplateResult, "email template response");
export const decodeEmailSignatureResult = guardedDecoder(isEmailSignatureResult, "email signature response");
export const decodeEmailSignatureCardList = guardedDecoder(isEmailSignatureCardList, "email signature cards response");
export const decodeEmailSaveResult = guardedDecoder(isEmailSaveResult, "email save response");
export const decodeEmailPictureResult = guardedDecoder(isEmailPictureResult, "email picture response");
export const decodeEmailPictureData = guardedDecoder(isEmailPictureData, "email picture data response");
export const decodeEmailSuggestResult = guardedDecoder(isEmailSuggestResult, "email reply suggestions response");
export const decodeEmailMessageLinkResult = guardedDecoder(isEmailMessageLinkResult, "email link response");
export const decodeEmailLocateResult = guardedDecoder(isEmailLocateResult, "email locate response");
export const decodeEmailAttachmentSaved = guardedDecoder(isBoolean, "email attachment save response");
export const decodeEmailInlinePicture = guardedDecoder(isEmailInlinePicture, "email inline picture response");
export const decodeEmailDraftResult = guardedDecoder(isEmailDraftResult, "email draft response");
