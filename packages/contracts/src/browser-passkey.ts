interface DynamicRecord {
  readonly [key: string]: unknown;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isNumber(value: unknown): value is number {
  return typeof value === "number";
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

function isDynamicRecord(value: unknown): value is DynamicRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOneOf<T>(values: readonly T[], value: unknown): value is T {
  return values.some((candidate) => candidate === value);
}

export const BROWSER_PASSKEY_CHANNEL = "browser-page:passkey";
export const BROWSER_PASSKEY_ARGUMENT = "--openbot-browser-passkeys";

export const BROWSER_PASSKEY_ERRORS = [
  "NotAllowedError",
  "AbortError",
  "SecurityError",
  "InvalidStateError",
  "TypeError",
] as const;

export type BrowserPasskeyError = (typeof BROWSER_PASSKEY_ERRORS)[number];

export interface BrowserPasskeyDescriptor {
  type: "public-key";
  id: string;
}

export interface BrowserPasskeyPrfValues {
  first: string;
  second?: string;
}

export interface BrowserPasskeyCreateOptions {
  rp: { id?: string; name: string };
  user: { id: string; name: string; displayName: string };
  challenge: string;
  pubKeyCredParams: Array<{ type: "public-key"; alg: number }>;
  timeout?: number;
  excludeCredentials?: BrowserPasskeyDescriptor[];
  authenticatorSelection?: {
    authenticatorAttachment?: string;
    residentKey?: string;
    requireResidentKey?: boolean;
    userVerification?: string;
  };
  attestation?: string;
  extensions?: {
    credProps?: boolean;
    prf?: { eval?: BrowserPasskeyPrfValues };
    largeBlob?: { support?: string };
  };
}

export interface BrowserPasskeyGetOptions {
  challenge: string;
  timeout?: number;
  rpId?: string;
  allowCredentials?: BrowserPasskeyDescriptor[];
  userVerification?: string;
  extensions?: {
    prf?: { eval?: BrowserPasskeyPrfValues; evalByCredential?: Record<string, BrowserPasskeyPrfValues> };
    largeBlob?: { read?: boolean; write?: string };
  };
}

export type BrowserPasskeyRequest =
  | { kind: "create"; publicKey: BrowserPasskeyCreateOptions }
  | { kind: "get"; publicKey: BrowserPasskeyGetOptions };

export interface BrowserPasskeyCreated {
  id: string;
  clientDataJSON: string;
  attestationObject: string;
  authenticatorData: string;
  publicKey: string;
  publicKeyAlgorithm: number;
  transports: string[];
  authenticatorAttachment: "platform" | "cross-platform";
  clientExtensionResults: {
    credProps?: { rk: boolean };
    prf?: { enabled?: boolean; results?: { first?: string; second?: string } };
    largeBlob?: { supported?: boolean };
  };
}

export interface BrowserPasskeyAsserted {
  id: string;
  clientDataJSON: string;
  authenticatorData: string;
  signature: string;
  userHandle: string | null;
  authenticatorAttachment: "platform" | "cross-platform";
  clientExtensionResults: {
    prf?: { results?: { first: string; second?: string } };
    largeBlob?: { blob?: string; written?: boolean };
  };
}

export type BrowserPasskeyResponse =
  | { ok: true; kind: "create"; credential: BrowserPasskeyCreated }
  | { ok: true; kind: "get"; credential: BrowserPasskeyAsserted }
  | { ok: false; error: BrowserPasskeyError };

const BASE64URL = /^[A-Za-z0-9_-]*$/u;
const ATTACHMENTS = ["platform", "cross-platform"] as const;
const REFUSED: BrowserPasskeyResponse = { ok: false, error: "NotAllowedError" };

function isEncoded(value: unknown): value is string {
  return isString(value) && BASE64URL.test(value);
}

function isOptionalEncoded(value: unknown): value is string | undefined {
  return value === undefined || isEncoded(value);
}

function isOptionalBoolean(value: unknown): value is boolean | undefined {
  return value === undefined || isBoolean(value);
}

function record(value: unknown): DynamicRecord | undefined {
  return isDynamicRecord(value) ? value : undefined;
}

function prfResults(value: unknown): { first?: string; second?: string } | null | undefined {
  if (value === undefined) return undefined;
  const results = record(value);
  if (!results || !isOptionalEncoded(results.first) || !isOptionalEncoded(results.second)) return null;
  return {
    ...(results.first === undefined ? {} : { first: results.first }),
    ...(results.second === undefined ? {} : { second: results.second }),
  };
}

function createdExtensions(value: unknown): BrowserPasskeyCreated["clientExtensionResults"] | null {
  const extensions = record(value);
  if (!extensions) return null;
  const decoded: BrowserPasskeyCreated["clientExtensionResults"] = {};
  if (extensions.credProps !== undefined) {
    const credProps = record(extensions.credProps);
    if (!credProps || !isBoolean(credProps.rk)) return null;
    decoded.credProps = { rk: credProps.rk };
  }
  if (extensions.prf !== undefined) {
    const prf = record(extensions.prf);
    const results = prf && prfResults(prf.results);
    if (!prf || results === null || !isOptionalBoolean(prf.enabled)) return null;
    decoded.prf = {
      ...(prf.enabled === undefined ? {} : { enabled: prf.enabled }),
      ...(results === undefined ? {} : { results }),
    };
  }
  if (extensions.largeBlob !== undefined) {
    const largeBlob = record(extensions.largeBlob);
    if (!largeBlob || !isOptionalBoolean(largeBlob.supported)) return null;
    decoded.largeBlob = largeBlob.supported === undefined ? {} : { supported: largeBlob.supported };
  }
  return decoded;
}

function assertedExtensions(value: unknown): BrowserPasskeyAsserted["clientExtensionResults"] | null {
  const extensions = record(value);
  if (!extensions) return null;
  const decoded: BrowserPasskeyAsserted["clientExtensionResults"] = {};
  if (extensions.prf !== undefined) {
    const prf = record(extensions.prf);
    const results = prf && prfResults(prf.results);
    if (!prf || results === null) return null;
    if (results !== undefined) {
      if (results.first === undefined) return null;
      decoded.prf = {
        results:
          results.second === undefined ? { first: results.first } : { first: results.first, second: results.second },
      };
    } else {
      decoded.prf = {};
    }
  }
  if (extensions.largeBlob !== undefined) {
    const largeBlob = record(extensions.largeBlob);
    if (!largeBlob || !isOptionalEncoded(largeBlob.blob) || !isOptionalBoolean(largeBlob.written)) return null;
    decoded.largeBlob = {
      ...(largeBlob.blob === undefined ? {} : { blob: largeBlob.blob }),
      ...(largeBlob.written === undefined ? {} : { written: largeBlob.written }),
    };
  }
  return decoded;
}

function decodeCreated(value: unknown): BrowserPasskeyCreated | null {
  const credential = record(value);
  if (
    !credential ||
    !isEncoded(credential.id) ||
    !isEncoded(credential.clientDataJSON) ||
    !isEncoded(credential.attestationObject) ||
    !isEncoded(credential.authenticatorData) ||
    !isEncoded(credential.publicKey) ||
    !isNumber(credential.publicKeyAlgorithm) ||
    !Array.isArray(credential.transports) ||
    !credential.transports.every(isString) ||
    !isOneOf(ATTACHMENTS, credential.authenticatorAttachment)
  ) {
    return null;
  }
  const clientExtensionResults = createdExtensions(credential.clientExtensionResults);
  if (clientExtensionResults === null) return null;
  return {
    id: credential.id,
    clientDataJSON: credential.clientDataJSON,
    attestationObject: credential.attestationObject,
    authenticatorData: credential.authenticatorData,
    publicKey: credential.publicKey,
    publicKeyAlgorithm: credential.publicKeyAlgorithm,
    transports: credential.transports.filter(isString),
    authenticatorAttachment: credential.authenticatorAttachment,
    clientExtensionResults,
  };
}

function decodeAsserted(value: unknown): BrowserPasskeyAsserted | null {
  const credential = record(value);
  if (
    !credential ||
    !isEncoded(credential.id) ||
    !isEncoded(credential.clientDataJSON) ||
    !isEncoded(credential.authenticatorData) ||
    !isEncoded(credential.signature) ||
    !(credential.userHandle === null || isEncoded(credential.userHandle)) ||
    !isOneOf(ATTACHMENTS, credential.authenticatorAttachment)
  ) {
    return null;
  }
  const clientExtensionResults = assertedExtensions(credential.clientExtensionResults);
  if (clientExtensionResults === null) return null;
  return {
    id: credential.id,
    clientDataJSON: credential.clientDataJSON,
    authenticatorData: credential.authenticatorData,
    signature: credential.signature,
    userHandle: credential.userHandle,
    authenticatorAttachment: credential.authenticatorAttachment,
    clientExtensionResults,
  };
}

export function decodeBrowserPasskeyResponse(value: unknown): BrowserPasskeyResponse {
  const response = record(value);
  if (!response) return REFUSED;
  if (response.ok === false) {
    return isOneOf(BROWSER_PASSKEY_ERRORS, response.error) ? { ok: false, error: response.error } : REFUSED;
  }
  if (response.ok !== true) return REFUSED;
  if (response.kind === "create") {
    const credential = decodeCreated(response.credential);
    return credential ? { ok: true, kind: "create", credential } : REFUSED;
  }
  if (response.kind === "get") {
    const credential = decodeAsserted(response.credential);
    return credential ? { ok: true, kind: "get", credential } : REFUSED;
  }
  return REFUSED;
}
