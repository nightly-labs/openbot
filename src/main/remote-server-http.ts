import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { addAttachmentDimensions } from "@openbot/contracts/team-protocol/attachment-dimensions-v1";
import { TEAM_CLIENT_KIND_HEADER } from "@openbot/contracts/team-protocol/client-kind-v1";
import {
  CONDITIONAL_READ_NOT_MODIFIED,
  conditionalReadEntityTag,
  conditionalReadRevisionFromEntityTag,
} from "@openbot/contracts/team-protocol/conditional-read-v1";
import { type TeamCurrentCapability, teamCapabilityHeaders } from "@openbot/contracts/team-protocol/current";
import { teamHttpCodec } from "@openbot/contracts/team-protocol/http-codecs";
import {
  addPromptQuestionDetails,
  TEAM_PROMPT_DETAIL_CAPABILITY,
} from "@openbot/contracts/team-protocol/prompt-detail-v1";
import { type TeamSideRouteOptions, teamSideRouteCodec } from "@openbot/contracts/team-protocol/side-routes";
import { addSkillSuggestionNames, SKILL_LEARNING_CAPABILITY } from "@openbot/contracts/team-protocol/skill-learning-v1";
import { TEAM_APP_VERSION_HEADER, TEAM_PROTOCOL_VERSION_HEADER } from "@openbot/contracts/team-protocol/v1";
import { decodeTeamProtocolV1CurrentHttpResponse } from "@openbot/contracts/team-protocol/v1-adapter";
import { decodeTeamProtocolV2Json, type TeamProtocolV2Json } from "@openbot/contracts/team-protocol/v2";
import { addVoiceRecordings } from "@openbot/contracts/team-protocol/voice-message-audio-v1";
import { sourceText } from "@openbot/i18n/source";
import {
  type ConditionalReadCache,
  conditionalReadBody,
  startConditionalRead,
} from "@openbot/team-client/conditional-read";
import { startRemoteRequest } from "@openbot/team-client/sync-profile";
import { Effect, Result, Schema } from "effect";
import type { ResponseDecoder } from "./remote-host-decoding";
import { RemoteProtocolError, RemoteRequestError } from "./remote-server-errors";

const REMOTE_REQUEST_TIMEOUT_MS = 15_000;

export interface RemoteJsonRequestOptions {
  method?: string | undefined;
  body?: unknown;
  token?: string | undefined;
  protocol?: number | undefined;
  appVersion?: string | undefined;
  capabilities?: readonly TeamCurrentCapability[] | undefined;
  queueWelcome?: boolean | undefined;
  preserveSemanticTags?: boolean | undefined;
  agentCreateModel?: boolean | undefined;
  timeoutMs?: number | undefined;
  conditionalReads?: ConditionalReadCache | undefined;
}

export const requestJson = Effect.fn("RemoteHttp.requestJson")(function* <T>(
  apiUrl: string,
  path: string,
  decoder: ResponseDecoder<T>,
  options: RemoteJsonRequestOptions = {},
) {
  const controller = yield* Effect.acquireRelease(
    Effect.sync(() => new AbortController()),
    (controller) => Effect.sync(() => controller.abort()),
  );
  const method = options.method ?? (options.body === undefined ? "GET" : "POST");
  const sideRoute = teamSideRouteCodec(path);
  const codec = teamHttpCodec(options.protocol);
  const body =
    options.body === undefined
      ? undefined
      : sideRoute
        ? JSON.stringify(
            sideRoute.request(path, options.body, {
              channelIsolation: true,
              channelPicture: true,
              channelBrowser: true,
              channelTaskRetry: true,
              channelParallelLimit: true,
              providerManyAccounts: true,
              providerManyAccountsV2: true,
            }),
          )
        : codec.encodeRequest(method, path, options.body, {
            ...(options.preserveSemanticTags === undefined
              ? {}
              : { preserveSemanticTags: options.preserveSemanticTags }),
            ...(options.agentCreateModel === undefined ? {} : { agentCreateModel: options.agentCreateModel }),
          });
  const conditional = startConditionalRead(options.conditionalReads, method, path, body ?? "");
  const held = conditional?.held;
  const profile = yield* Effect.acquireRelease(
    Effect.sync(() => startRemoteRequest(method, path, body ?? "", "http")),
    (profile, exit) => Effect.sync(() => profile?.end(exit)),
  );
  const response = yield* remoteFetch(
    new URL(path, apiUrl),
    {
      method,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(options.token ? { Authorization: `Bearer ${options.token}`, [TEAM_CLIENT_KIND_HEADER]: "desktop" } : {}),
        ...(options.protocol ? { [TEAM_PROTOCOL_VERSION_HEADER]: String(options.protocol) } : {}),
        ...(options.appVersion ? { [TEAM_APP_VERSION_HEADER]: options.appVersion } : {}),
        ...(options.capabilities ? teamCapabilityHeaders(options.protocol, options.capabilities) : {}),
        ...(held === undefined ? {} : { "If-None-Match": conditionalReadEntityTag(held.revision) }),
      },
      ...(body === undefined ? {} : { body }),
    },
    options.timeoutMs,
  );
  if (profile)
    profile.responded(
      yield* Effect.tryPromise(() => response.clone().arrayBuffer()).pipe(
        Effect.match({ onFailure: () => 0, onSuccess: (buffer) => buffer.byteLength }),
      ),
    );
  const unchanged =
    response.status === CONDITIONAL_READ_NOT_MODIFIED && held !== undefined ? conditionalReadBody(held) : undefined;
  if (response.status === CONDITIONAL_READ_NOT_MODIFIED && unchanged === undefined)
    return yield* Effect.fail(new RemoteProtocolError("protocol_error", sourceText("error.remote.invalidData"), null));
  const status = unchanged === undefined ? response.status : 200;
  const ok = unchanged !== undefined || response.ok;
  let value: unknown = unchanged;
  if (unchanged === undefined && response.status !== 204) {
    const decoded = yield* Effect.result(
      Effect.tryPromise({
        try: () => response.json(),
        catch: (cause) =>
          isJsonContentType(response.headers.get("content-type"))
            ? new RemoteProtocolError("protocol_error", sourceText("error.remote.invalidData"), null, { cause })
            : new RemoteTransportError({ cause: new TypeError("The reply did not come from the host.", { cause }) }),
      }),
    );
    if (Result.isFailure(decoded)) {
      if (response.ok) return yield* Effect.fail(decoded.failure);
    } else value = decoded.success;
    if (conditional && response.status === 200) {
      const raw = value;
      const revision = conditionalReadRevisionFromEntityTag(response.headers.get("etag"));
      const stored = revision === null ? null : Result.try(() => decodeTeamProtocolV2Json(raw));
      if (revision !== null && stored && Result.isSuccess(stored))
        conditional.cache.store(conditional.key, revision, stored.success);
      else conditional.cache.forget(conditional.key);
    }
  }
  if (value !== undefined) {
    const input = value;
    value = yield* Effect.try({
      try: () =>
        decodeRemoteBody(
          method,
          path,
          status,
          input,
          options.protocol,
          options.capabilities,
          (body) => body,
          options.queueWelcome,
        ),
      catch: (cause) =>
        new RemoteProtocolError("protocol_error", sourceText("error.remote.unsafeData"), null, { cause }),
    });
  }
  if (!ok) {
    const message =
      isDynamicRecord(value) && isString(value.error)
        ? value.error
        : sourceText("error.remote.requestFailedStatus", { status });
    const code = isDynamicRecord(value) && isString(value.code) ? value.code : null;
    return yield* Effect.fail(new RemoteRequestError(status, message, code));
  }
  return yield* Effect.try({
    try: () => decoder(value),
    catch: (cause) => new RemoteProtocolError("protocol_error", sourceText("error.remote.unsafeData"), null, { cause }),
  });
}, Effect.scoped);

const SIDE_ROUTE_RESPONSE_OPTIONS: TeamSideRouteOptions = {
  historyExtent: true,
  channelAttention: true,
  routineCards: true,
  agentTaskUiBlocks: true,
  promptMultiSelect: true,
  channelIsolation: true,
  channelPicture: true,
  channelBrowser: true,
  channelTaskRetry: true,
  channelParallelLimit: true,
  channelSeenSubtasks: true,
  channelTaskWaits: true,
  channelTaskWaitsV2: true,
  channelTaskStarts: true,
  mcpManyServers: true,
  providerManyAccounts: true,
  providerManyAccountsV2: true,
  routineResultsWhatsApp: true,
  storageWorkflowFiles: true,
};

export function decodeRemoteBody<T>(
  method: string,
  path: string,
  status: number,
  input: unknown,
  protocol: number | undefined,
  capabilities: readonly TeamCurrentCapability[] | undefined,
  decoder: ResponseDecoder<T>,
  queueWelcome = false,
): T {
  const sideRoute = teamSideRouteCodec(path);
  const decoded = sideRoute
    ? sideRoute.response(path, status, input, SIDE_ROUTE_RESPONSE_OPTIONS)
    : teamHttpCodec(protocol).decodeResponse(method, path, status, input, queueWelcome);
  if (capabilities?.includes(SKILL_LEARNING_CAPABILITY)) addSkillSuggestionNames(decoded, input);
  if (capabilities?.includes(TEAM_PROMPT_DETAIL_CAPABILITY)) addPromptQuestionDetails(decoded, input);
  addVoiceRecordings(decoded, input);
  addAttachmentDimensions(decoded, input);
  return decoder(decoded);
}

function isJsonContentType(contentType: string | null | undefined): boolean {
  const mimeType = contentType?.split(";", 1)[0]?.trim().toLowerCase();
  return mimeType === "application/json" || mimeType?.endsWith("+json") === true;
}

export function webRtcRequestBody(
  body: RequestInit["body"],
  contentType: string | undefined,
): RequestInit["body"] | TeamProtocolV2Json {
  if (!body || !isJsonContentType(contentType)) return body;
  let text: string;
  if (isString(body)) text = body;
  else if (body instanceof ArrayBuffer) text = new TextDecoder().decode(body);
  else if (ArrayBuffer.isView(body)) {
    text = new TextDecoder().decode(new Uint8Array(body.buffer, body.byteOffset, body.byteLength));
  } else return body;
  try {
    return decodeTeamProtocolV2Json(JSON.parse(text));
  } catch {
    return body;
  }
}

export const throwRemoteResponseError = Effect.fn("RemoteHttp.responseError")(function* (
  response: Response,
  method: string,
  path: string,
) {
  const body = yield* Effect.tryPromise({
    try: () => response.clone().json(),
    catch: (cause) =>
      response.headers.get("content-type")?.toLowerCase().includes("json")
        ? new RemoteProtocolError("protocol_error", sourceText("error.remote.unsafeData"), null, { cause })
        : new RemoteRequestError(
            response.status,
            sourceText("error.remote.requestFailedStatus", { status: response.status }),
          ),
  });
  const value = yield* Effect.try({
    try: () => decodeTeamProtocolV1CurrentHttpResponse(method, path, response.status, body),
    catch: (cause) => new RemoteProtocolError("protocol_error", sourceText("error.remote.unsafeData"), null, { cause }),
  });
  if (!isDynamicRecord(value) || !isString(value.error)) {
    return yield* Effect.fail(
      new RemoteProtocolError("protocol_error", sourceText("error.remote.unsafeData"), null, {
        cause: new Error("Invalid error envelope."),
      }),
    );
  }
  return yield* Effect.fail(
    new RemoteRequestError(response.status, value.error, isString(value.code) ? value.code : null),
  );
});

class RemoteTransportError extends Schema.TaggedError<RemoteTransportError>()("RemoteTransportError", {
  cause: Schema.Defect(),
}) {}

export const remoteFetch = Effect.fn("RemoteHttp.fetch")(
  (input: string | URL, init: RequestInit = {}, timeoutMs = REMOTE_REQUEST_TIMEOUT_MS) =>
    Effect.tryPromise({
      try: (signal) =>
        fetch(input, {
          ...init,
          signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs), ...(init.signal ? [init.signal] : [])]),
        }),
      catch: (cause) => new RemoteTransportError({ cause }),
    }),
);
