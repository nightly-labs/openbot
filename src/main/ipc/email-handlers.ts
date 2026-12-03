import {
  EMAIL_CAPABILITY,
  EMAIL_ROUTES,
  EMAIL_TEMPLATE_ROUTES,
  EMAIL_TEMPLATES_CAPABILITY,
} from "@openbot/contracts/team-protocol/email-v1";
import { sourceText } from "@openbot/i18n/source";
import {
  decodeRemoteEmailAccountResult,
  decodeRemoteEmailApplyResult,
  decodeRemoteEmailDetectResult,
  decodeRemoteEmailEnhanceResult,
  decodeRemoteEmailListPage,
  decodeRemoteEmailOverview,
  decodeRemoteEmailPictureData,
  decodeRemoteEmailPictureResult,
  decodeRemoteEmailSaveResult,
  decodeRemoteEmailSendResult,
  decodeRemoteEmailSettings,
  decodeRemoteEmailSignatureResult,
  decodeRemoteEmailTemplateLibrary,
  decodeRemoteEmailTemplateResult,
  decodeRemoteEmailThread,
} from "@openbot/team-client/email-decoding";
import { Effect } from "effect";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { EmailOperations } from "../email/email-operations";
import type { ResponseDecoder } from "../remote-host-decoding";
import type { RemoteRequestInit } from "../remote-server-client";
import type { RemoteWorkflowError } from "../remote-service-effects";
import type { IpcGroupHandlers } from "./define-ipc-group";
import {
  parseEmailAccountInput,
  parseEmailAccountPatch,
  parseEmailAccountRef,
  parseEmailChange,
  parseEmailDetect,
  parseEmailEnhance,
  parseEmailList,
  parseEmailPictureRef,
  parseEmailPictureUpload,
  parseEmailSend,
  parseEmailSettings,
  parseEmailSignatureDefault,
  parseEmailSignatureInput,
  parseEmailTemplateInput,
  parseEmailTemplateRef,
  parseEmailThread,
} from "./email-inputs";
import { scopedHandler, scopedQueryHandler } from "./scoped-handler";

interface EmailRemoteServers {
  supportsCapability(
    serverId: string,
    capability: typeof EMAIL_CAPABILITY | typeof EMAIL_TEMPLATES_CAPABILITY,
  ): boolean;
  request<T>(
    serverId: string,
    path: string,
    decoder: ResponseDecoder<T>,
    init?: RemoteRequestInit,
  ): Effect.Effect<T, RemoteWorkflowError>;
}

interface EmailIpcDependencies {
  email: EmailOperations;
  remoteServers: EmailRemoteServers;
}

export function emailIpcHandlers({ email, remoteServers }: EmailIpcDependencies): Pick<IpcGroupHandlers, "email"> {
  function remote<T>(serverId: string, path: string, decoder: ResponseDecoder<T>, body: unknown): Promise<T> {
    if (!remoteServers.supportsCapability(serverId, EMAIL_CAPABILITY))
      throw new Error(sourceText("error.email.serverTooOld"));
    return runCauseEffect(remoteServers.request(serverId, path, decoder, { method: "POST", body }));
  }
  function remoteTemplates<T>(serverId: string, path: string, decoder: ResponseDecoder<T>, body: unknown): Promise<T> {
    if (!remoteServers.supportsCapability(serverId, EMAIL_TEMPLATES_CAPABILITY))
      throw new Error(sourceText("error.email.serverTooOld"));
    return remote(serverId, path, decoder, body);
  }
  return {
    email: {
      settings: scopedQueryHandler({
        local: () => Effect.runPromise(email.settings()),
        remote: (serverId) => remote(serverId, EMAIL_ROUTES.settings, decodeRemoteEmailSettings, {}),
      }),
      setSettings: scopedHandler(parseEmailSettings, {
        local: (input) => Effect.runPromise(email.setSettings(input)),
        remote: (input, serverId) => remote(serverId, EMAIL_ROUTES.setSettings, decodeRemoteEmailSettings, input),
      }),
      overview: scopedQueryHandler({
        local: () => Effect.runPromise(email.overview()),
        remote: (serverId) => remote(serverId, EMAIL_ROUTES.overview, decodeRemoteEmailOverview, {}),
      }),
      detect: scopedHandler(parseEmailDetect, {
        local: (input) => Effect.runPromise(email.detect(input)),
        remote: (input, serverId) => remote(serverId, EMAIL_ROUTES.detect, decodeRemoteEmailDetectResult, input),
      }),
      addAccount: scopedHandler(parseEmailAccountInput, {
        local: (input) => Effect.runPromise(email.addAccount(input)),
        remote: (input, serverId) => remote(serverId, EMAIL_ROUTES.addAccount, decodeRemoteEmailAccountResult, input),
      }),
      updateAccount: scopedHandler(parseEmailAccountPatch, {
        local: (patch) => Effect.runPromise(email.updateAccount(patch)),
        remote: (patch, serverId) =>
          remote(serverId, EMAIL_ROUTES.updateAccount, decodeRemoteEmailAccountResult, patch),
      }),
      removeAccount: scopedHandler(parseEmailAccountRef, {
        local: (ref) => Effect.runPromise(email.removeAccount(ref)),
        remote: (ref, serverId) => remote(serverId, EMAIL_ROUTES.removeAccount, decodeRemoteEmailApplyResult, ref),
      }),
      list: scopedHandler(parseEmailList, {
        local: (input) => Effect.runPromise(email.list(input)),
        remote: (input, serverId) => remote(serverId, EMAIL_ROUTES.list, decodeRemoteEmailListPage, input),
      }),
      thread: scopedHandler(parseEmailThread, {
        local: (input) => Effect.runPromise(email.thread(input)),
        remote: (input, serverId) => remote(serverId, EMAIL_ROUTES.thread, decodeRemoteEmailThread, input),
      }),
      apply: scopedHandler(parseEmailChange, {
        local: (change) => Effect.runPromise(email.apply(change)),
        remote: (change, serverId) => remote(serverId, EMAIL_ROUTES.apply, decodeRemoteEmailApplyResult, change),
      }),
      send: scopedHandler(parseEmailSend, {
        local: (input) => Effect.runPromise(email.send(input)),
        remote: (input, serverId) => {
          if (input.template && !remoteServers.supportsCapability(serverId, EMAIL_TEMPLATES_CAPABILITY))
            throw new Error(sourceText("error.email.serverTooOld"));
          return remote(serverId, EMAIL_ROUTES.send, decodeRemoteEmailSendResult, input);
        },
      }),
      enhance: scopedHandler(parseEmailEnhance, {
        local: (input) => Effect.runPromise(email.enhance(input)),
        remote: (input, serverId) => remote(serverId, EMAIL_ROUTES.enhance, decodeRemoteEmailEnhanceResult, input),
      }),
      templates: scopedQueryHandler({
        local: () => Effect.runPromise(email.templates()),
        remote: (serverId) =>
          remoteTemplates(serverId, EMAIL_TEMPLATE_ROUTES.templates, decodeRemoteEmailTemplateLibrary, {}),
      }),
      saveTemplate: scopedHandler(parseEmailTemplateInput, {
        local: (input) => Effect.runPromise(email.saveTemplate(input)),
        remote: (input, serverId) =>
          remoteTemplates(serverId, EMAIL_TEMPLATE_ROUTES.saveTemplate, decodeRemoteEmailTemplateResult, input),
      }),
      removeTemplate: scopedHandler(parseEmailTemplateRef, {
        local: (ref) => Effect.runPromise(email.removeTemplate(ref)),
        remote: (ref, serverId) =>
          remoteTemplates(serverId, EMAIL_TEMPLATE_ROUTES.removeTemplate, decodeRemoteEmailSaveResult, ref),
      }),
      saveSignature: scopedHandler(parseEmailSignatureInput, {
        local: (input) => Effect.runPromise(email.saveSignature(input)),
        remote: (input, serverId) =>
          remoteTemplates(serverId, EMAIL_TEMPLATE_ROUTES.saveSignature, decodeRemoteEmailSignatureResult, input),
      }),
      removeSignature: scopedHandler(parseEmailTemplateRef, {
        local: (ref) => Effect.runPromise(email.removeSignature(ref)),
        remote: (ref, serverId) =>
          remoteTemplates(serverId, EMAIL_TEMPLATE_ROUTES.removeSignature, decodeRemoteEmailSaveResult, ref),
      }),
      setDefaultSignature: scopedHandler(parseEmailSignatureDefault, {
        local: (input) => Effect.runPromise(email.setDefaultSignature(input)),
        remote: (input, serverId) =>
          remoteTemplates(serverId, EMAIL_TEMPLATE_ROUTES.setDefaultSignature, decodeRemoteEmailSaveResult, input),
      }),
      addPicture: scopedHandler(parseEmailPictureUpload, {
        local: (upload) => Effect.runPromise(email.addPicture(upload)),
        remote: (upload, serverId) =>
          remoteTemplates(serverId, EMAIL_TEMPLATE_ROUTES.addPicture, decodeRemoteEmailPictureResult, upload),
      }),
      picture: scopedHandler(parseEmailPictureRef, {
        local: (ref) => Effect.runPromise(email.picture(ref)),
        remote: (ref, serverId) =>
          remoteTemplates(serverId, EMAIL_TEMPLATE_ROUTES.picture, decodeRemoteEmailPictureData, ref),
      }),
    },
  };
}
