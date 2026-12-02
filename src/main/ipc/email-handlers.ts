import { EMAIL_DRAFTS_CAPABILITY, EMAIL_DRAFTS_ROUTES } from "@openbot/contracts/team-protocol/email-drafts-v1";
import { EMAIL_CAPABILITY, EMAIL_ROUTES } from "@openbot/contracts/team-protocol/email-v1";
import { sourceText } from "@openbot/i18n/source";
import {
  decodeRemoteEmailAccountResult,
  decodeRemoteEmailApplyResult,
  decodeRemoteEmailDetectResult,
  decodeRemoteEmailDraftResult,
  decodeRemoteEmailEnhanceResult,
  decodeRemoteEmailListPage,
  decodeRemoteEmailOverview,
  decodeRemoteEmailSendResult,
  decodeRemoteEmailSettings,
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
  parseEmailDraft,
  parseEmailDraftRef,
  parseEmailEnhance,
  parseEmailList,
  parseEmailSend,
  parseEmailSettings,
  parseEmailThread,
} from "./email-inputs";
import { scopedHandler, scopedQueryHandler } from "./scoped-handler";

interface EmailRemoteServers {
  supportsCapability(serverId: string, capability: typeof EMAIL_CAPABILITY | typeof EMAIL_DRAFTS_CAPABILITY): boolean;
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
  function remote<T>(
    serverId: string,
    path: string,
    decoder: ResponseDecoder<T>,
    body: unknown,
    capability: typeof EMAIL_CAPABILITY | typeof EMAIL_DRAFTS_CAPABILITY = EMAIL_CAPABILITY,
  ): Promise<T> {
    if (!remoteServers.supportsCapability(serverId, capability))
      throw new Error(sourceText("error.email.serverTooOld"));
    return runCauseEffect(remoteServers.request(serverId, path, decoder, { method: "POST", body }));
  }
  function hasDrafts(serverId: string): boolean {
    return remoteServers.supportsCapability(serverId, EMAIL_DRAFTS_CAPABILITY);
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
        remote: ({ drafts, ...input }, serverId) =>
          remote(
            serverId,
            EMAIL_ROUTES.thread,
            decodeRemoteEmailThread,
            drafts && hasDrafts(serverId) ? { ...input, drafts } : input,
          ),
      }),
      apply: scopedHandler(parseEmailChange, {
        local: (change) => Effect.runPromise(email.apply(change)),
        remote: (change, serverId) => remote(serverId, EMAIL_ROUTES.apply, decodeRemoteEmailApplyResult, change),
      }),
      send: scopedHandler(parseEmailSend, {
        local: (input) => Effect.runPromise(email.send(input)),
        remote: ({ draft, ...input }, serverId) =>
          remote(
            serverId,
            EMAIL_ROUTES.send,
            decodeRemoteEmailSendResult,
            draft && hasDrafts(serverId) ? { ...input, draft } : input,
          ),
      }),
      saveDraft: scopedHandler(parseEmailDraft, {
        local: (input) => Effect.runPromise(email.saveDraft(input)),
        remote: (input, serverId) =>
          remote(serverId, EMAIL_DRAFTS_ROUTES.saveDraft, decodeRemoteEmailDraftResult, input, EMAIL_DRAFTS_CAPABILITY),
      }),
      deleteDraft: scopedHandler(parseEmailDraftRef, {
        local: (input) => Effect.runPromise(email.deleteDraft(input)),
        remote: (input, serverId) =>
          remote(
            serverId,
            EMAIL_DRAFTS_ROUTES.deleteDraft,
            decodeRemoteEmailSendResult,
            input,
            EMAIL_DRAFTS_CAPABILITY,
          ),
      }),
      enhance: scopedHandler(parseEmailEnhance, {
        local: (input) => Effect.runPromise(email.enhance(input)),
        remote: (input, serverId) => remote(serverId, EMAIL_ROUTES.enhance, decodeRemoteEmailEnhanceResult, input),
      }),
    },
  };
}
