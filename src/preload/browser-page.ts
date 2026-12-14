import {
  BROWSER_PASSKEY_ARGUMENT,
  BROWSER_PASSKEY_CHANNEL,
  type BrowserPasskeyAsserted,
  type BrowserPasskeyCreated,
  type BrowserPasskeyDescriptor,
  type BrowserPasskeyError,
  type BrowserPasskeyPrfValues,
  type BrowserPasskeyRequest,
  type BrowserPasskeyResponse,
  decodeBrowserPasskeyResponse,
} from "@openbot/contracts/browser-passkey";
import { contextBridge, ipcRenderer } from "electron";

type PasskeyRelay = (request: BrowserPasskeyRequest) => Promise<BrowserPasskeyResponse>;

interface AttestationJson {
  clientDataJSON: string;
  attestationObject: string;
  authenticatorData: string;
  transports: string[];
  publicKey: string;
  publicKeyAlgorithm: number;
}

interface AssertionJson {
  clientDataJSON: string;
  authenticatorData: string;
  signature: string;
  userHandle?: string;
}

interface CredentialJson {
  id: string;
  rawId: string;
  type: "public-key";
  authenticatorAttachment: "platform" | "cross-platform";
  response: AttestationJson | AssertionJson;
  clientExtensionResults:
    | BrowserPasskeyCreated["clientExtensionResults"]
    | BrowserPasskeyAsserted["clientExtensionResults"];
}

function matchChromePageValues(hostArch: string, relayPasskey: PasskeyRelay | null): void {
  const nativesRequest = "matchChromePageValues:natives";
  const onWindows = navigator.userAgent.includes("Windows");
  const onMac = navigator.userAgent.includes("Macintosh");
  const onLinux = navigator.userAgent.includes("Linux");
  const frameWidth = onWindows ? 16 : 0;
  const toolbarHeight = onWindows ? 87 : 85;

  const isGlobal = (value: Window | null): value is Window & typeof globalThis => {
    try {
      return value !== null && "Function" in value && typeof value.Function === "function";
    } catch {
      return false;
    }
  };

  const sharedNatives = (): WeakMap<object, string> => {
    let shared: WeakMap<object, string> | undefined;
    let frame: Window = window;
    try {
      while (frame.parent !== frame) {
        frame = frame.parent;
        if (!isGlobal(frame)) continue;
        const request: { [nativesRequest]: WeakMap<object, string> | undefined } = { [nativesRequest]: undefined };
        try {
          frame.Function.prototype.toString.call(request);
        } catch {}
        shared = request[nativesRequest] ?? shared;
      }
    } catch {}
    return shared ?? new WeakMap<object, string>();
  };
  const natives = sharedNatives();

  const removeTrapFrame = (error: unknown): void => {
    try {
      if (typeof error === "object" && error !== null && "stack" in error && typeof error.stack === "string") {
        const lines = error.stack.split("\n");
        const trap = lines.findIndex(
          (line, index) => index > 0 && /^\s+at Object\.(?:apply|setPrototypeOf) \(<anonymous>:\d+:\d+\)$/.test(line),
        );
        if (trap > 0) {
          lines.splice(trap, 1);
          error.stack = lines.join("\n");
        }
      }
    } catch {}
  };

  const nativeProxy = <Method extends (...args: never[]) => unknown>(
    realm: typeof globalThis,
    method: Method,
    apply: NonNullable<ProxyHandler<Method>["apply"]>,
  ): Method => {
    const proxy: Method = new Proxy(method, {
      apply,
      setPrototypeOf: (inner, prototype: object | null) => {
        for (let next = prototype, depth = 0; next !== null && depth < 10_000; depth += 1) {
          if (next === proxy || next === inner) {
            const error = new realm.TypeError("Cyclic __proto__ value");
            removeTrapFrame(error);
            throw error;
          }
          next = Object.getPrototypeOf(next);
        }
        return Reflect.setPrototypeOf(inner, prototype);
      },
    });
    return proxy;
  };

  const wrapGetter = <Owner extends typeof globalThis | HTMLIFrameElement, Key extends keyof Owner & string>(
    realm: typeof globalThis,
    owner: Owner,
    key: Key,
    fix: (value: Owner[Key]) => Owner[Key],
  ): void => {
    const descriptor = Object.getOwnPropertyDescriptor(owner, key);
    const get = descriptor?.get;
    if (!descriptor || !get) return;
    const wrapped = nativeProxy(realm, get, (method, self: unknown) => {
      let value: Owner[Key];
      try {
        value = method.call(self);
      } catch (error) {
        removeTrapFrame(error);
        throw error;
      }
      return fix(value);
    });
    natives.set(wrapped, `get ${key}`);
    Object.defineProperty(owner, key, { ...descriptor, get: wrapped });
  };

  const passkeyMessages: Record<Exclude<BrowserPasskeyError, "TypeError">, string> = {
    NotAllowedError:
      "The operation either timed out or was not allowed. See: https://www.w3.org/TR/webauthn-2/#sctn-privacy-considerations-client.",
    AbortError: "signal is aborted without reason",
    SecurityError: "The operation is insecure.",
    InvalidStateError:
      "The user attempted to register an authenticator that contains one of the credentials already registered with the relying party.",
  };

  const securityKeyTransports = new Set(["usb", "nfc", "ble", "smart-card"]);
  const opensPasskeyDialog = (options: CredentialRequestOptions | undefined): boolean => {
    try {
      const publicKey = options?.publicKey;
      if (!publicKey || options.mediation === "conditional" || options.signal?.aborted) return false;
      if ("hints" in publicKey && Array.isArray(publicKey.hints) && publicKey.hints.includes("security-key")) {
        return false;
      }
      return !Array.from(publicKey.allowCredentials ?? []).some((credential) => {
        const transports = Array.from(credential.transports ?? []);
        return transports.length === 0 || transports.some((transport) => securityKeyTransports.has(transport));
      });
    } catch {
      return false;
    }
  };

  const refusePasskeyDialogs = (target: typeof globalThis): void => {
    if (!("CredentialsContainer" in target)) return;
    const prototype = target.CredentialsContainer.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(prototype, "get");
    if (!descriptor || typeof descriptor.value !== "function") return;
    const get = nativeProxy(target, prototype.get, (method, self: unknown, args: [CredentialRequestOptions?]) => {
      if (self instanceof target.CredentialsContainer && opensPasskeyDialog(args[0])) {
        return target.Promise.reject(new target.DOMException(passkeyMessages.NotAllowedError, "NotAllowedError"));
      }
      try {
        return method.apply(self, args);
      } catch (error) {
        removeTrapFrame(error);
        throw error;
      }
    });
    natives.set(get, "get");
    Object.defineProperty(prototype, "get", { ...descriptor, value: get });
  };

  const relayPasskeys = (target: typeof globalThis, relay: PasskeyRelay): void => {
    if (!("CredentialsContainer" in target) || !("PublicKeyCredential" in target)) return;
    const named = <Method extends (...args: never[]) => unknown>(name: string, method: Method): Method => {
      natives.set(method, name);
      return method;
    };
    const encode = (source: BufferSource): string => {
      const view = ArrayBuffer.isView(source)
        ? new Uint8Array(source.buffer, source.byteOffset, source.byteLength)
        : new Uint8Array(source);
      let binary = "";
      for (const byte of view) binary += String.fromCharCode(byte);
      return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    };
    const decode = (value: string): ArrayBuffer => {
      const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
      const binary = atob(base64 + "===".slice((base64.length + 3) % 4));
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
      return bytes.buffer;
    };
    const descriptors = (list: readonly PublicKeyCredentialDescriptor[] | undefined): BrowserPasskeyDescriptor[] =>
      Array.from(list ?? [])
        .filter((item) => item.type === "public-key")
        .map((item) => ({ type: "public-key", id: encode(item.id) }));
    const prfValues = (values: AuthenticationExtensionsPRFValues): BrowserPasskeyPrfValues =>
      values.second === undefined
        ? { first: encode(values.first) }
        : { first: encode(values.first), second: encode(values.second) };
    const createRequest = (publicKey: PublicKeyCredentialCreationOptions): BrowserPasskeyRequest => {
      const selection = publicKey.authenticatorSelection;
      const extensions = publicKey.extensions;
      return {
        kind: "create",
        publicKey: {
          rp:
            publicKey.rp.id === undefined
              ? { name: publicKey.rp.name }
              : { id: publicKey.rp.id, name: publicKey.rp.name },
          user: { id: encode(publicKey.user.id), name: publicKey.user.name, displayName: publicKey.user.displayName },
          challenge: encode(publicKey.challenge),
          pubKeyCredParams: Array.from(publicKey.pubKeyCredParams, (parameter) => ({
            type: "public-key",
            alg: parameter.alg,
          })),
          ...(publicKey.timeout === undefined ? {} : { timeout: publicKey.timeout }),
          excludeCredentials: descriptors(publicKey.excludeCredentials),
          ...(selection === undefined
            ? {}
            : {
                authenticatorSelection: {
                  ...(selection.authenticatorAttachment === undefined
                    ? {}
                    : { authenticatorAttachment: selection.authenticatorAttachment }),
                  ...(selection.residentKey === undefined ? {} : { residentKey: selection.residentKey }),
                  ...(selection.requireResidentKey === undefined
                    ? {}
                    : { requireResidentKey: selection.requireResidentKey }),
                  ...(selection.userVerification === undefined ? {} : { userVerification: selection.userVerification }),
                },
              }),
          ...(publicKey.attestation === undefined ? {} : { attestation: publicKey.attestation }),
          ...(extensions === undefined
            ? {}
            : {
                extensions: {
                  ...(extensions.credProps === undefined ? {} : { credProps: extensions.credProps }),
                  ...(extensions.prf === undefined
                    ? {}
                    : { prf: extensions.prf.eval === undefined ? {} : { eval: prfValues(extensions.prf.eval) } }),
                  ...(extensions.largeBlob?.support === undefined
                    ? {}
                    : { largeBlob: { support: extensions.largeBlob.support } }),
                },
              }),
        },
      };
    };
    const getRequest = (publicKey: PublicKeyCredentialRequestOptions): BrowserPasskeyRequest => {
      const prf = publicKey.extensions?.prf;
      const largeBlob = publicKey.extensions?.largeBlob;
      const evalByCredential = prf?.evalByCredential;
      return {
        kind: "get",
        publicKey: {
          challenge: encode(publicKey.challenge),
          ...(publicKey.timeout === undefined ? {} : { timeout: publicKey.timeout }),
          ...(publicKey.rpId === undefined ? {} : { rpId: publicKey.rpId }),
          allowCredentials: descriptors(publicKey.allowCredentials),
          ...(publicKey.userVerification === undefined ? {} : { userVerification: publicKey.userVerification }),
          extensions: {
            ...(prf === undefined
              ? {}
              : {
                  prf: {
                    ...(prf.eval === undefined ? {} : { eval: prfValues(prf.eval) }),
                    ...(evalByCredential === undefined
                      ? {}
                      : {
                          evalByCredential: Object.fromEntries(
                            Object.entries(evalByCredential).map(([id, values]) => [id, prfValues(values)]),
                          ),
                        }),
                  },
                }),
            ...(largeBlob === undefined
              ? {}
              : {
                  largeBlob: {
                    ...(largeBlob.read === undefined ? {} : { read: largeBlob.read }),
                    ...(largeBlob.write === undefined ? {} : { write: encode(largeBlob.write) }),
                  },
                }),
          },
        },
      };
    };
    const fixed = <Value>(value: Value): TypedPropertyDescriptor<Value> => ({
      value,
      enumerable: false,
      configurable: true,
    });
    const credential = (
      id: string,
      attachment: "platform" | "cross-platform",
      response: AuthenticatorResponse,
      extensionResults: () => AuthenticationExtensionsClientOutputs,
      json: CredentialJson,
    ): PublicKeyCredential =>
      Object.create(target.PublicKeyCredential.prototype, {
        id: fixed(id),
        rawId: fixed(decode(id)),
        type: fixed("public-key"),
        authenticatorAttachment: fixed(attachment),
        response: fixed(response),
        getClientExtensionResults: fixed(named("getClientExtensionResults", extensionResults)),
        toJSON: fixed(named("toJSON", () => structuredClone(json))),
      });
    const created = (result: BrowserPasskeyCreated): PublicKeyCredential => {
      const authenticatorData = decode(result.authenticatorData);
      const publicKey = decode(result.publicKey);
      const transports = [...result.transports];
      const extensions = result.clientExtensionResults;
      const response: AuthenticatorAttestationResponse = Object.create(
        target.AuthenticatorAttestationResponse.prototype,
        {
          clientDataJSON: fixed(decode(result.clientDataJSON)),
          attestationObject: fixed(decode(result.attestationObject)),
          getTransports: fixed(named("getTransports", () => [...transports])),
          getAuthenticatorData: fixed(named("getAuthenticatorData", () => authenticatorData.slice(0))),
          getPublicKey: fixed(named("getPublicKey", () => publicKey.slice(0))),
          getPublicKeyAlgorithm: fixed(named("getPublicKeyAlgorithm", () => result.publicKeyAlgorithm)),
        },
      );
      const prfResults = extensions.prf?.results;
      const outputs = (): AuthenticationExtensionsClientOutputs => ({
        ...(extensions.credProps === undefined ? {} : { credProps: { ...extensions.credProps } }),
        ...(extensions.prf === undefined
          ? {}
          : {
              prf: {
                ...(extensions.prf.enabled === undefined ? {} : { enabled: extensions.prf.enabled }),
                ...(prfResults?.first === undefined
                  ? {}
                  : {
                      results: {
                        first: decode(prfResults.first),
                        ...(prfResults.second === undefined ? {} : { second: decode(prfResults.second) }),
                      },
                    }),
              },
            }),
        ...(extensions.largeBlob === undefined ? {} : { largeBlob: { ...extensions.largeBlob } }),
      });
      return credential(result.id, result.authenticatorAttachment, response, outputs, {
        id: result.id,
        rawId: result.id,
        type: "public-key",
        authenticatorAttachment: result.authenticatorAttachment,
        response: {
          clientDataJSON: result.clientDataJSON,
          attestationObject: result.attestationObject,
          authenticatorData: result.authenticatorData,
          transports,
          publicKey: result.publicKey,
          publicKeyAlgorithm: result.publicKeyAlgorithm,
        },
        clientExtensionResults: extensions,
      });
    };
    const asserted = (result: BrowserPasskeyAsserted): PublicKeyCredential => {
      const extensions = result.clientExtensionResults;
      const prfResults = extensions.prf?.results;
      const blob = extensions.largeBlob?.blob;
      const response: AuthenticatorAssertionResponse = Object.create(target.AuthenticatorAssertionResponse.prototype, {
        clientDataJSON: fixed(decode(result.clientDataJSON)),
        authenticatorData: fixed(decode(result.authenticatorData)),
        signature: fixed(decode(result.signature)),
        userHandle: fixed(result.userHandle === null ? null : decode(result.userHandle)),
      });
      const outputs = (): AuthenticationExtensionsClientOutputs => ({
        ...(extensions.prf === undefined
          ? {}
          : {
              prf:
                prfResults === undefined
                  ? {}
                  : {
                      results: {
                        first: decode(prfResults.first),
                        ...(prfResults.second === undefined ? {} : { second: decode(prfResults.second) }),
                      },
                    },
            }),
        ...(extensions.largeBlob === undefined
          ? {}
          : {
              largeBlob: {
                ...(blob === undefined ? {} : { blob: decode(blob) }),
                ...(extensions.largeBlob.written === undefined ? {} : { written: extensions.largeBlob.written }),
              },
            }),
      });
      return credential(result.id, result.authenticatorAttachment, response, outputs, {
        id: result.id,
        rawId: result.id,
        type: "public-key",
        authenticatorAttachment: result.authenticatorAttachment,
        response: {
          clientDataJSON: result.clientDataJSON,
          authenticatorData: result.authenticatorData,
          signature: result.signature,
          ...(result.userHandle === null ? {} : { userHandle: result.userHandle }),
        },
        clientExtensionResults: extensions,
      });
    };
    const failure = (error: BrowserPasskeyError): Error =>
      error === "TypeError"
        ? new target.TypeError("The passkey request is not valid.")
        : new target.DOMException(passkeyMessages[error], error);
    const ceremony = (
      request: () => BrowserPasskeyRequest,
      signal: AbortSignal | undefined,
    ): Promise<PublicKeyCredential> => {
      if (signal?.aborted) return target.Promise.reject(signal.reason);
      let built: BrowserPasskeyRequest;
      try {
        built = request();
      } catch {
        return target.Promise.reject(failure("TypeError"));
      }
      return new target.Promise<PublicKeyCredential>((resolve, reject) => {
        const aborted = () => reject(signal?.reason);
        signal?.addEventListener("abort", aborted, { once: true });
        const settle = (response: BrowserPasskeyResponse): void => {
          signal?.removeEventListener("abort", aborted);
          if (!response.ok) reject(failure(response.error));
          else if (response.kind !== built.kind) reject(failure("NotAllowedError"));
          else resolve(response.kind === "create" ? created(response.credential) : asserted(response.credential));
        };
        relay(built).then(settle, () => settle({ ok: false, error: "NotAllowedError" }));
      });
    };
    const passThrough = <Options>(
      method: (options?: Options) => Promise<Credential | null>,
      self: unknown,
      args: [Options?],
    ) => {
      try {
        return method.apply(self, args);
      } catch (error) {
        removeTrapFrame(error);
        throw error;
      }
    };
    const prototype = target.CredentialsContainer.prototype;
    const createDescriptor = Object.getOwnPropertyDescriptor(prototype, "create");
    if (createDescriptor && typeof createDescriptor.value === "function") {
      const create = nativeProxy(
        target,
        prototype.create,
        (method, self: unknown, args: [CredentialCreationOptions?]) => {
          const options = args[0];
          const publicKey = options?.publicKey;
          if (
            !(self instanceof target.CredentialsContainer) ||
            !publicKey ||
            ("mediation" in options && options.mediation === "conditional")
          ) {
            return passThrough(method, self, args);
          }
          return ceremony(() => createRequest(publicKey), options.signal);
        },
      );
      natives.set(create, "create");
      Object.defineProperty(prototype, "create", { ...createDescriptor, value: create });
    }
    const getDescriptor = Object.getOwnPropertyDescriptor(prototype, "get");
    if (getDescriptor && typeof getDescriptor.value === "function") {
      const get = nativeProxy(target, prototype.get, (method, self: unknown, args: [CredentialRequestOptions?]) => {
        const options = args[0];
        const publicKey = options?.publicKey;
        if (!(self instanceof target.CredentialsContainer) || !publicKey || options.mediation === "conditional") {
          return passThrough(method, self, args);
        }
        return ceremony(() => getRequest(publicKey), options.signal);
      });
      natives.set(get, "get");
      Object.defineProperty(prototype, "get", { ...getDescriptor, value: get });
    }
  };

  const refusePrintDialogs = (target: typeof globalThis): void => {
    const descriptor = Object.getOwnPropertyDescriptor(target, "print");
    if (!descriptor || typeof descriptor.value !== "function") return;
    const print = nativeProxy(target, descriptor.value, () => undefined);
    natives.set(print, "print");
    Object.defineProperty(target, "print", { ...descriptor, value: print });
  };

  const silenceAppBadge = (target: typeof globalThis): void => {
    const prototype = target.Navigator.prototype;
    for (const name of ["setAppBadge", "clearAppBadge"] as const) {
      const descriptor = Object.getOwnPropertyDescriptor(prototype, name);
      if (!descriptor || typeof descriptor.value !== "function") continue;
      const silenced = nativeProxy(target, descriptor.value, () => target.Promise.resolve());
      natives.set(silenced, name);
      Object.defineProperty(prototype, name, { ...descriptor, value: silenced });
    }
  };

  const debugVendor = 0x9245; // WEBGL_debug_renderer_info.UNMASKED_VENDOR_WEBGL
  const debugRenderer = 0x9246; // WEBGL_debug_renderer_info.UNMASKED_RENDERER_WEBGL
  const laptopGpu = {
    [debugVendor]: "Google Inc. (Intel)",
    [debugRenderer]: "ANGLE (Intel, Mesa Intel(R) UHD Graphics 620 (KBL GT2), OpenGL 4.6)",
  };
  const armBoardGpu = {
    [debugVendor]: "Google Inc. (Broadcom)",
    [debugRenderer]: "ANGLE (Broadcom, V3D 4.2, OpenGL ES 3.1)",
  };
  const hostGpu = hostArch === "arm64" ? armBoardGpu : laptopGpu;
  const replaceSoftwareGpuName = (target: typeof globalThis): void => {
    for (const context of [target.WebGLRenderingContext, target.WebGL2RenderingContext]) {
      const prototype = context?.prototype;
      const descriptor = prototype && Object.getOwnPropertyDescriptor(prototype, "getParameter");
      if (!descriptor || typeof descriptor.value !== "function") continue;
      const getParameter = nativeProxy(target, prototype.getParameter, (method, self: unknown, args: [number]) => {
        let value: unknown;
        try {
          value = method.apply(self, args);
        } catch (error) {
          removeTrapFrame(error);
          throw error;
        }
        const name = args[0];
        if (typeof value !== "string" || (name !== debugVendor && name !== debugRenderer)) return value;
        const renderer = name === debugRenderer ? value : method.call(self, debugRenderer);
        return typeof renderer === "string" && /SwiftShader/i.test(renderer) ? hostGpu[name] : value;
      });
      natives.set(getParameter, "getParameter");
      Object.defineProperty(prototype, "getParameter", { ...descriptor, value: getParameter });
    }
  };

  const chromeValues = (target: typeof globalThis) => {
    const performance = target.performance;
    const navigation = (): PerformanceNavigationTiming | undefined => {
      const entry = performance.getEntriesByType("navigation")[0];
      return entry instanceof target.PerformanceNavigationTiming ? entry : undefined;
    };
    const seconds = (offset: number | undefined) => (offset ? (performance.timeOrigin + offset) / 1000 : 0);
    const methods = {
      loadTimes() {
        const entry = navigation();
        const protocol = entry?.nextHopProtocol ?? "";
        const multiplexed = protocol === "h2" || protocol === "h3";
        const paint = performance.getEntriesByName("first-paint")[0];
        const navigationType =
          entry?.type === "reload" ? "Reload" : entry?.type === "back_forward" ? "BackForward" : "Other";
        return {
          requestTime: performance.timeOrigin / 1000,
          startLoadTime: performance.timeOrigin / 1000,
          commitLoadTime: seconds(entry?.responseStart),
          finishDocumentLoadTime: seconds(entry?.domContentLoadedEventEnd),
          finishLoadTime: seconds(entry?.loadEventEnd),
          firstPaintTime: seconds(paint?.startTime),
          firstPaintAfterLoadTime: 0,
          navigationType,
          wasFetchedViaSpdy: multiplexed,
          wasNpnNegotiated: multiplexed,
          npnNegotiatedProtocol: multiplexed ? protocol : "unknown",
          wasAlternateProtocolAvailable: false,
          connectionInfo: protocol || "http/1.1",
        };
      },
      csi() {
        const entry = navigation();
        return {
          startE: Math.round(performance.timeOrigin),
          onloadT: Math.round(performance.timeOrigin + (entry?.domContentLoadedEventEnd ?? 0)),
          pageT: performance.now(),
          tran: 15,
        };
      },
    };
    const app = {
      isInstalled: false,
      InstallState: { DISABLED: "disabled", INSTALLED: "installed", NOT_INSTALLED: "not_installed" },
      RunningState: { CANNOT_RUN: "cannot_run", READY_TO_RUN: "ready_to_run", RUNNING: "running" },
      getDetails() {
        return null;
      },
      getIsInstalled() {
        return false;
      },
      installState(callback?: unknown) {
        if (typeof callback === "function") callback("not_installed");
      },
      runningState() {
        return "cannot_run";
      },
    };
    for (const name of ["getDetails", "getIsInstalled", "installState", "runningState"] as const) {
      natives.set(app[name], name);
    }
    natives.set(methods.loadTimes, "loadTimes");
    natives.set(methods.csi, "csi");
    return { loadTimes: methods.loadTimes, csi: methods.csi, app };
  };

  const install = (target: typeof globalThis): void => {
    const existing = "chrome" in target && typeof target.chrome === "object" ? target.chrome : null;
    if (existing && "loadTimes" in existing && typeof existing.loadTimes === "function") return;

    const functionPrototype = target.Function.prototype;
    const maskedToString = nativeProxy(target, functionPrototype.toString, (method, self: unknown) => {
      if (typeof self === "object" && self !== null && nativesRequest in self) {
        Object.defineProperty(self, nativesRequest, { value: natives });
        return "";
      }
      const name = typeof self === "function" ? natives.get(self) : undefined;
      if (name !== undefined) return `function ${name}() { [native code] }`;
      try {
        return method.call(self);
      } catch (error) {
        removeTrapFrame(error);
        throw error;
      }
    });
    natives.set(maskedToString, "toString");
    Object.defineProperty(functionPrototype, "toString", { value: maskedToString });
    if (relayPasskey !== null && target === globalThis && target.window === target.top)
      relayPasskeys(target, relayPasskey);
    else if (onMac || onLinux) refusePasskeyDialogs(target);
    refusePrintDialogs(target);
    silenceAppBadge(target);
    if (onLinux) replaceSoftwareGpuName(target);

    const chrome = existing ?? {};
    for (const [key, value] of Object.entries(chromeValues(target))) {
      Object.defineProperty(chrome, key, { value, writable: true, enumerable: true, configurable: true });
    }
    if (chrome !== existing) {
      Object.defineProperty(target, "chrome", { value: chrome, writable: true, enumerable: true, configurable: true });
    }

    const innerSize = (key: "innerWidth" | "innerHeight"): number => {
      try {
        return target.top?.[key] ?? target[key];
      } catch {
        return target[key];
      }
    };
    wrapGetter(target, target, "outerWidth", (value) =>
      value < innerSize("innerWidth") ? innerSize("innerWidth") + frameWidth : value,
    );
    wrapGetter(target, target, "outerHeight", (value) =>
      value <= innerSize("innerHeight") ? innerSize("innerHeight") + toolbarHeight : value,
    );
    for (const key of ["screenX", "screenY", "screenLeft", "screenTop"] as const) {
      wrapGetter(target, target, key, (value) => (value <= -10_000 ? 0 : value));
    }
    wrapGetter(target, target.HTMLIFrameElement.prototype, "contentWindow", (value) => {
      if (isGlobal(value)) {
        try {
          install(value);
        } catch {}
      }
      return value;
    });
    wrapGetter(target, target.HTMLIFrameElement.prototype, "contentDocument", (value) => {
      const view = value?.defaultView ?? null;
      if (isGlobal(view)) {
        try {
          install(view);
        } catch {}
      }
      return value;
    });
  };

  install(globalThis);
}

const relayPasskey: PasskeyRelay | null = process.argv.includes(BROWSER_PASSKEY_ARGUMENT)
  ? async (request) => decodeBrowserPasskeyResponse(await ipcRenderer.invoke(BROWSER_PASSKEY_CHANNEL, request))
  : null;

contextBridge.executeInMainWorld({ func: matchChromePageValues, args: [process.arch, relayPasskey] });
