import {
  BROWSER_PASSKEY_CHANNEL,
  BROWSER_PASSKEY_ERRORS,
  type BrowserPasskeyError,
  type BrowserPasskeyResponse,
} from "@openbot/contracts/browser-passkey";
import { isOneOf } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect, Option, Schema } from "effect";
import type {
  CreateCredentialResult,
  GetCredentialResult,
  WebauthnCreateRequestOptions,
  WebauthnGetRequestOptions,
} from "electron-webauthn";
import { getPublicSuffix } from "tldts";

const logger = createOpenBotLogger("browser-passkeys");

const DEFAULT_TIMEOUT_MS = 120_000;
const MIN_TIMEOUT_MS = 15_000;
const MAX_TIMEOUT_MS = 300_000;
const NATIVE_GRACE_MS = 5_000;
const LOOPBACK_HOSTS = ["localhost", "127.0.0.1"];
const ATTACHMENTS = ["platform", "cross-platform"] as const;
const RESIDENT_KEYS = ["discouraged", "preferred", "required"] as const;
const USER_VERIFICATIONS = ["discouraged", "preferred", "required"] as const;
const ATTESTATIONS = ["none", "indirect", "direct", "enterprise"] as const;

export class BrowserPasskeyFailure extends Schema.TaggedError<BrowserPasskeyFailure>()("BrowserPasskeyFailure", {
  cause: Schema.Defect(),
}) {}

export interface BrowserPasskeyAuthenticator {
  create(
    options: PublicKeyCredentialCreationOptions,
    context: WebauthnCreateRequestOptions,
  ): Effect.Effect<CreateCredentialResult, BrowserPasskeyFailure>;
  get(
    options: PublicKeyCredentialRequestOptions,
    context: WebauthnGetRequestOptions,
  ): Effect.Effect<GetCredentialResult, BrowserPasskeyFailure>;
}

export const nativeBrowserPasskeyAuthenticator: BrowserPasskeyAuthenticator = {
  create: (options, context) =>
    Effect.tryPromise({
      try: async () => (await import("electron-webauthn")).createCredential(options, context),
      catch: (cause) => new BrowserPasskeyFailure({ cause }),
    }),
  get: (options, context) =>
    Effect.tryPromise({
      try: async () => (await import("electron-webauthn")).getCredential(options, context),
      catch: (cause) => new BrowserPasskeyFailure({ cause }),
    }),
};

export interface BrowserPasskeyFrame {
  readonly frameToken: string;
  readonly processId: number;
  readonly origin: string;
  readonly detached: boolean;
  readonly parent: unknown;
  isDestroyed(): boolean;
}

export interface BrowserPasskeyEvent {
  readonly senderFrame: BrowserPasskeyFrame | null;
}

export interface BrowserPasskeyContents {
  readonly mainFrame: BrowserPasskeyFrame;
  readonly ipc: {
    handle(
      channel: string,
      listener: (event: BrowserPasskeyEvent, payload: unknown) => Promise<BrowserPasskeyResponse>,
    ): void;
    removeHandler(channel: string): void;
  };
  isDestroyed(): boolean;
  isFocused(): boolean;
  on(event: "did-navigate", listener: () => void): unknown;
}

export interface BrowserPasskeyWindow {
  getNativeWindowHandle(): Buffer;
}

const text = (limit: number) => Schema.String.check(Schema.isMaxLength(limit));
const base64Url = (limit: number) =>
  Schema.String.check(Schema.isMaxLength(limit), Schema.isPattern(/^[A-Za-z0-9_-]+$/u));
const challenge = base64Url(1366);
const credentialId = base64Url(1366);
const timeout = Schema.optionalKey(Schema.Finite);
const descriptors = Schema.optionalKey(
  Schema.Array(Schema.Struct({ type: Schema.Literal("public-key"), id: credentialId })).check(Schema.isMaxLength(64)),
);
const prfValues = Schema.Struct({ first: base64Url(1366), second: Schema.optionalKey(base64Url(1366)) });

const CreateOptions = Schema.Struct({
  rp: Schema.Struct({ id: Schema.optionalKey(text(253)), name: text(256) }),
  user: Schema.Struct({ id: base64Url(86), name: text(256), displayName: text(256) }),
  challenge,
  pubKeyCredParams: Schema.Array(Schema.Struct({ type: Schema.Literal("public-key"), alg: Schema.Int })).check(
    Schema.isMaxLength(32),
  ),
  timeout,
  excludeCredentials: descriptors,
  authenticatorSelection: Schema.optionalKey(
    Schema.Struct({
      authenticatorAttachment: Schema.optionalKey(text(32)),
      residentKey: Schema.optionalKey(text(32)),
      requireResidentKey: Schema.optionalKey(Schema.Boolean),
      userVerification: Schema.optionalKey(text(32)),
    }),
  ),
  attestation: Schema.optionalKey(text(32)),
  extensions: Schema.optionalKey(
    Schema.Struct({
      credProps: Schema.optionalKey(Schema.Boolean),
      prf: Schema.optionalKey(Schema.Struct({ eval: Schema.optionalKey(prfValues) })),
      largeBlob: Schema.optionalKey(Schema.Struct({ support: Schema.optionalKey(text(32)) })),
    }),
  ),
});

const GetOptions = Schema.Struct({
  challenge,
  timeout,
  rpId: Schema.optionalKey(text(253)),
  allowCredentials: descriptors,
  userVerification: Schema.optionalKey(text(32)),
  extensions: Schema.optionalKey(
    Schema.Struct({
      prf: Schema.optionalKey(
        Schema.Struct({
          eval: Schema.optionalKey(prfValues),
          evalByCredential: Schema.optionalKey(
            Schema.Record(credentialId, prfValues).check(Schema.isMaxProperties(64)),
          ),
        }),
      ),
      largeBlob: Schema.optionalKey(
        Schema.Struct({ read: Schema.optionalKey(Schema.Boolean), write: Schema.optionalKey(base64Url(43_691)) }),
      ),
    }),
  ),
});

const PasskeyRequest = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("create"), publicKey: CreateOptions }),
  Schema.Struct({ kind: Schema.Literal("get"), publicKey: GetOptions }),
]);

type CreateRequest = typeof CreateOptions.Type;
type GetRequest = typeof GetOptions.Type;
type PrfRequest = typeof prfValues.Type;

const decodeRequest = Schema.decodeUnknownOption(PasskeyRequest);

function bytes(value: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(Buffer.from(value, "base64url"));
}

function prfInput(values: PrfRequest): AuthenticationExtensionsPRFValues {
  return values.second === undefined
    ? { first: bytes(values.first) }
    : { first: bytes(values.first), second: bytes(values.second) };
}

function ceremonyTimeout(requested: number | undefined): number {
  return requested === undefined ? DEFAULT_TIMEOUT_MS : Math.min(MAX_TIMEOUT_MS, Math.max(MIN_TIMEOUT_MS, requested));
}

function known<const T extends string>(values: readonly T[], value: string | undefined): T | undefined {
  return isOneOf(values, value) ? value : undefined;
}

function creationOptions(request: CreateRequest): PublicKeyCredentialCreationOptions {
  const selection = request.authenticatorSelection;
  const extensions = request.extensions;
  return {
    rp: request.rp.id === undefined ? { name: request.rp.name } : { id: request.rp.id, name: request.rp.name },
    user: { id: bytes(request.user.id), name: request.user.name, displayName: request.user.displayName },
    challenge: bytes(request.challenge),
    pubKeyCredParams: request.pubKeyCredParams.map((parameter) => ({ type: "public-key", alg: parameter.alg })),
    timeout: ceremonyTimeout(request.timeout),
    excludeCredentials: (request.excludeCredentials ?? []).map((item) => ({ type: "public-key", id: bytes(item.id) })),
    ...(selection === undefined
      ? {}
      : {
          authenticatorSelection: {
            authenticatorAttachment: known(ATTACHMENTS, selection.authenticatorAttachment),
            residentKey: known(RESIDENT_KEYS, selection.residentKey),
            requireResidentKey: selection.requireResidentKey,
            userVerification: known(USER_VERIFICATIONS, selection.userVerification),
          },
        }),
    attestation: known(ATTESTATIONS, request.attestation) ?? "none",
    ...(extensions === undefined
      ? {}
      : {
          extensions: {
            ...(extensions.credProps === undefined ? {} : { credProps: extensions.credProps }),
            ...(extensions.prf === undefined
              ? {}
              : { prf: extensions.prf.eval === undefined ? {} : { eval: prfInput(extensions.prf.eval) } }),
            ...(extensions.largeBlob === undefined ? {} : { largeBlob: { support: extensions.largeBlob.support } }),
          },
        }),
  };
}

function requestOptions(request: GetRequest, rpId: string): PublicKeyCredentialRequestOptions {
  const prf = request.extensions?.prf;
  const largeBlob = request.extensions?.largeBlob;
  return {
    challenge: bytes(request.challenge),
    timeout: ceremonyTimeout(request.timeout),
    rpId,
    allowCredentials: (request.allowCredentials ?? []).map((item) => ({ type: "public-key", id: bytes(item.id) })),
    ...(request.userVerification === undefined
      ? {}
      : { userVerification: known(USER_VERIFICATIONS, request.userVerification) }),
    extensions: {
      ...(prf === undefined
        ? {}
        : {
            prf: {
              ...(prf.eval === undefined ? {} : { eval: prfInput(prf.eval) }),
              ...(prf.evalByCredential === undefined
                ? {}
                : {
                    evalByCredential: Object.fromEntries(
                      Object.entries(prf.evalByCredential).map(([id, values]) => [id, prfInput(values)]),
                    ),
                  }),
            },
          }),
      ...(largeBlob === undefined
        ? {}
        : {
            largeBlob: {
              ...(largeBlob.read === undefined ? {} : { read: largeBlob.read }),
              ...(largeBlob.write === undefined ? {} : { write: bytes(largeBlob.write) }),
            },
          }),
    },
  };
}

export function passkeyOrigin(origin: string): string | null {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return null;
  }
  if (url.origin !== origin || url.username !== "" || url.password !== "") return null;
  if (url.protocol === "https:") return url.origin;
  return url.protocol === "http:" && LOOPBACK_HOSTS.includes(url.hostname) ? url.origin : null;
}

export function isPasskeyPublicSuffix(domain: string): boolean {
  return domain !== "localhost" && getPublicSuffix(domain, { allowPrivateDomains: true }) === domain;
}

function sameMainFrame(
  contents: BrowserPasskeyContents,
  frame: BrowserPasskeyFrame | null,
): frame is BrowserPasskeyFrame {
  if (frame === null || contents.isDestroyed() || frame.isDestroyed() || frame.detached || frame.parent !== null)
    return false;
  const main = contents.mainFrame;
  return frame.frameToken === main.frameToken && frame.processId === main.processId;
}

function refused(error: BrowserPasskeyError): BrowserPasskeyResponse {
  return { ok: false, error };
}

function failure(error: string): BrowserPasskeyResponse {
  return refused(isOneOf(BROWSER_PASSKEY_ERRORS, error) ? error : "NotAllowedError");
}

function createdResponse(result: CreateCredentialResult): BrowserPasskeyResponse {
  if (!result.success) return failure(result.error);
  const data = result.data;
  return {
    ok: true,
    kind: "create",
    credential: {
      id: data.credentialId,
      clientDataJSON: data.clientDataJSON,
      attestationObject: data.attestationObject,
      authenticatorData: data.authData,
      publicKey: data.publicKey,
      publicKeyAlgorithm: data.publicKeyAlgorithm,
      transports: [...data.transports],
      authenticatorAttachment: data.authenticatorAttachment,
      clientExtensionResults: data.extensions,
    },
  };
}

function assertedResponse(result: GetCredentialResult): BrowserPasskeyResponse {
  if (!result.success) return failure(result.error);
  const data = result.data;
  return {
    ok: true,
    kind: "get",
    credential: {
      id: data.credentialId,
      clientDataJSON: data.clientDataJSON,
      authenticatorData: data.authenticatorData,
      signature: data.signature,
      userHandle: data.userHandle,
      authenticatorAttachment: data.authenticatorAttachment,
      clientExtensionResults: data.extensions ?? {},
    },
  };
}

export class BrowserPasskeyBridge {
  readonly #authenticator: BrowserPasskeyAuthenticator;
  #busy = false;

  constructor(authenticator: BrowserPasskeyAuthenticator) {
    this.#authenticator = authenticator;
  }

  attach(contents: BrowserPasskeyContents, presenter: () => BrowserPasskeyWindow | null): void {
    let navigations = 0;
    contents.on("did-navigate", () => {
      navigations += 1;
    });
    contents.ipc.removeHandler(BROWSER_PASSKEY_CHANNEL);
    contents.ipc.handle(BROWSER_PASSKEY_CHANNEL, (event, payload) =>
      Effect.runPromise(this.#answer(contents, presenter, () => navigations, event.senderFrame, payload)),
    );
  }

  readonly #answer = Effect.fn("BrowserPasskeyBridge.answer")(function* (
    this: BrowserPasskeyBridge,
    contents: BrowserPasskeyContents,
    presenter: () => BrowserPasskeyWindow | null,
    navigations: () => number,
    frame: BrowserPasskeyFrame | null,
    payload: unknown,
  ) {
    if (!sameMainFrame(contents, frame)) return refused("SecurityError");
    const origin = passkeyOrigin(frame.origin);
    if (origin === null) return refused("SecurityError");
    const window = presenter();
    if (window === null || !contents.isFocused() || this.#busy) return refused("NotAllowedError");
    const request = decodeRequest(payload);
    if (Option.isNone(request)) return refused("TypeError");
    const startedAt = navigations();
    const token = frame.frameToken;
    const context = {
      currentOrigin: origin,
      topFrameOrigin: undefined,
      isPublicSuffix: isPasskeyPublicSuffix,
      nativeWindowHandle: window.getNativeWindowHandle(),
    };
    this.#busy = true;
    const response = yield* this.#ceremony(request.value, origin, context).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          this.#busy = false;
        }),
      ),
    );
    const unchanged =
      navigations() === startedAt &&
      sameMainFrame(contents, frame) &&
      frame.frameToken === token &&
      frame.origin === origin;
    return unchanged ? response : refused("AbortError");
  });

  #ceremony(
    request: typeof PasskeyRequest.Type,
    origin: string,
    context: WebauthnCreateRequestOptions,
  ): Effect.Effect<BrowserPasskeyResponse> {
    if (request.kind === "create") {
      const options = creationOptions(request.publicKey);
      return this.#authenticator.create(options, context).pipe(
        Effect.timeout(ceremonyTimeout(request.publicKey.timeout) + NATIVE_GRACE_MS),
        Effect.map(createdResponse),
        Effect.catch((error) => this.#nativeFailure(error)),
      );
    }
    const rpId = request.publicKey.rpId ?? new URL(origin).hostname;
    return this.#authenticator.get(requestOptions(request.publicKey, rpId), context).pipe(
      Effect.timeout(ceremonyTimeout(request.publicKey.timeout) + NATIVE_GRACE_MS),
      Effect.map(assertedResponse),
      Effect.catch((error) => this.#nativeFailure(error)),
    );
  }

  #nativeFailure(error: unknown): Effect.Effect<BrowserPasskeyResponse> {
    return Effect.sync(() => {
      logger.warn("The system passkey request failed", { error: toLogValue(error) });
      return refused("NotAllowedError");
    });
  }
}
