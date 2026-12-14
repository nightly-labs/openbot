import { BROWSER_PASSKEY_CHANNEL, type BrowserPasskeyResponse } from "@openbot/contracts/browser-passkey";
import { Effect } from "effect";
import type {
  CreateCredentialResult,
  GetCredentialResult,
  WebauthnCreateRequestOptions,
  WebauthnGetRequestOptions,
} from "electron-webauthn";
import { describe, expect, it } from "vitest";
import {
  type BrowserPasskeyAuthenticator,
  BrowserPasskeyBridge,
  type BrowserPasskeyContents,
  type BrowserPasskeyEvent,
  BrowserPasskeyFailure,
  type BrowserPasskeyFrame,
  type BrowserPasskeyWindow,
  isPasskeyPublicSuffix,
  passkeyOrigin,
} from "./browser-passkeys";

type Listener = (event: BrowserPasskeyEvent, payload: unknown) => Promise<BrowserPasskeyResponse>;

interface FakeFrame {
  frameToken: string;
  processId: number;
  origin: string;
  detached: boolean;
  parent: object | null;
  destroyed: boolean;
  isDestroyed(): boolean;
}

interface Recorded {
  readonly create: { options: PublicKeyCredentialCreationOptions; context: WebauthnCreateRequestOptions }[];
  readonly get: { options: PublicKeyCredentialRequestOptions; context: WebauthnGetRequestOptions }[];
}

const CREATED: CreateCredentialResult = {
  success: true,
  data: {
    credentialId: "Y3JlZA",
    clientDataJSON: "e30",
    attestationObject: "AQ",
    authData: "Ag",
    publicKey: "Aw",
    publicKeyAlgorithm: -7,
    transports: ["internal", "hybrid"],
    authenticatorAttachment: "platform",
    extensions: { credProps: { rk: true } },
  },
};

const ASSERTED: GetCredentialResult = {
  success: true,
  data: {
    credentialId: "Y3JlZA",
    clientDataJSON: "e30",
    authenticatorData: "Ag",
    signature: "BA",
    userHandle: "dXNlcg",
    authenticatorAttachment: "platform",
  },
};

const CREATE_REQUEST = {
  kind: "create",
  publicKey: {
    rp: { name: "Example" },
    user: { id: "dXNlcg", name: "person@example.com", displayName: "Person" },
    challenge: "Y2hhbGxlbmdl",
    pubKeyCredParams: [{ type: "public-key", alg: -7 }],
  },
};

const GET_REQUEST = { kind: "get", publicKey: { challenge: "Y2hhbGxlbmdl", timeout: 1 } };

function frame(overrides: Partial<Pick<FakeFrame, "frameToken" | "origin" | "parent" | "detached">> = {}): FakeFrame {
  const value: FakeFrame = {
    frameToken: "main",
    processId: 7,
    origin: "https://login.example.com",
    detached: false,
    parent: null,
    destroyed: false,
    isDestroyed: () => value.destroyed,
    ...overrides,
  };
  return value;
}

function tab(options: { focused?: boolean; window?: BrowserPasskeyWindow | null } = {}) {
  const mainFrame = frame();
  const navigations: (() => void)[] = [];
  let listener: Listener | null = null;
  const state = { focused: options.focused ?? true };
  const contents: BrowserPasskeyContents = {
    mainFrame,
    ipc: {
      handle: (channel, handler) => {
        expect(channel).toBe(BROWSER_PASSKEY_CHANNEL);
        listener = handler;
      },
      removeHandler: () => {
        listener = null;
      },
    },
    isDestroyed: () => false,
    isFocused: () => state.focused,
    on: (_event, handler) => navigations.push(handler),
  };
  const window =
    options.window === undefined ? { getNativeWindowHandle: () => Buffer.from([1, 2, 3]) } : options.window;
  const send = (payload: unknown, sender: BrowserPasskeyFrame | null = mainFrame): Promise<BrowserPasskeyResponse> => {
    if (listener === null) throw new Error("The bridge did not attach.");
    return listener({ senderFrame: sender }, payload);
  };
  return {
    contents,
    mainFrame,
    state,
    presenter: () => window,
    send,
    navigate: () => {
      for (const navigation of navigations) navigation();
    },
  };
}

function authenticator(
  answer: {
    create?: Effect.Effect<CreateCredentialResult, BrowserPasskeyFailure>;
    get?: Effect.Effect<GetCredentialResult, BrowserPasskeyFailure>;
  } = {},
) {
  const recorded: Recorded = { create: [], get: [] };
  const value: BrowserPasskeyAuthenticator = {
    create: (options, context) => {
      recorded.create.push({ options, context });
      return answer.create ?? Effect.succeed(CREATED);
    },
    get: (options, context) => {
      recorded.get.push({ options, context });
      return answer.get ?? Effect.succeed(ASSERTED);
    },
  };
  return { value, recorded };
}

function attached(options: Parameters<typeof tab>[0] = {}, answer: Parameters<typeof authenticator>[0] = {}) {
  const fake = authenticator(answer);
  const page = tab(options);
  new BrowserPasskeyBridge(fake.value).attach(page.contents, page.presenter);
  return { ...page, recorded: fake.recorded };
}

function released<A>(): { effect: Effect.Effect<A>; release: (value: A) => void; started: Promise<void> } {
  let markStarted: () => void = () => undefined;
  let release: (value: A) => void = () => undefined;
  const started = new Promise<void>((done) => {
    markStarted = done;
  });
  const answer = new Promise<A>((done) => {
    release = done;
  });
  const effect = Effect.promise(() => {
    markStarted();
    return answer;
  });
  return { effect, release, started };
}

describe("browser passkey bridge", () => {
  it("creates a passkey for the focused top page and names its origin", async () => {
    const page = attached();

    const response = await page.send(CREATE_REQUEST);

    expect(response).toEqual({
      ok: true,
      kind: "create",
      credential: {
        id: "Y3JlZA",
        clientDataJSON: "e30",
        attestationObject: "AQ",
        authenticatorData: "Ag",
        publicKey: "Aw",
        publicKeyAlgorithm: -7,
        transports: ["internal", "hybrid"],
        authenticatorAttachment: "platform",
        clientExtensionResults: { credProps: { rk: true } },
      },
    } satisfies BrowserPasskeyResponse);
    const [call] = page.recorded.create;
    expect(call?.context.currentOrigin).toBe("https://login.example.com");
    expect(call?.context.topFrameOrigin).toBeUndefined();
    expect(call?.context.nativeWindowHandle).toEqual(Buffer.from([1, 2, 3]));
    expect(call?.options.attestation).toBe("none");
    expect(call?.options.timeout).toBe(120_000);
    expect(call?.options.challenge).toEqual(Uint8Array.from(Buffer.from("challenge")));
  });

  it("uses the page host as the relying party and keeps the timeout in its limits", async () => {
    const page = attached();

    const response = await page.send(GET_REQUEST);

    expect(response).toMatchObject({ ok: true, kind: "get", credential: { userHandle: "dXNlcg" } });
    expect(page.recorded.get[0]?.options.rpId).toBe("login.example.com");
    expect(page.recorded.get[0]?.options.timeout).toBe(15_000);
  });

  it.each([
    ["a child frame", frame({ frameToken: "child", parent: {} })],
    ["another frame token", frame({ frameToken: "other" })],
    ["a detached frame", frame({ detached: true })],
  ])("refuses a request from %s", async (_name, sender) => {
    const page = attached();

    expect(await page.send(GET_REQUEST, sender)).toEqual({ ok: false, error: "SecurityError" });
    expect(page.recorded.get).toEqual([]);
  });

  it("refuses a request with no sender frame", async () => {
    const page = attached();

    expect(await page.send(GET_REQUEST, null)).toEqual({ ok: false, error: "SecurityError" });
  });

  it.each(["http://example.com", "file://", "null", "chrome-extension://abc", "https://user:secret@example.com"])(
    "refuses the origin %s",
    async (origin) => {
      const page = attached();
      Object.assign(page.mainFrame, { origin });

      expect(await page.send(GET_REQUEST)).toEqual({ ok: false, error: "SecurityError" });
      expect(page.recorded.get).toEqual([]);
    },
  );

  it("allows a loopback page over http", async () => {
    const page = attached();
    Object.assign(page.mainFrame, { origin: "http://localhost:5173" });

    expect(await page.send(GET_REQUEST)).toMatchObject({ ok: true });
    expect(page.recorded.get[0]?.options.rpId).toBe("localhost");
  });

  it("refuses a tab that is not shown in a focused window", async () => {
    const hidden = attached({ window: null });
    const unfocused = attached({ focused: false });

    expect(await hidden.send(GET_REQUEST)).toEqual({ ok: false, error: "NotAllowedError" });
    expect(await unfocused.send(GET_REQUEST)).toEqual({ ok: false, error: "NotAllowedError" });
    expect(hidden.recorded.get).toEqual([]);
    expect(unfocused.recorded.get).toEqual([]);
  });

  it.each([
    ["no kind", { publicKey: GET_REQUEST.publicKey }],
    ["a challenge that is not base64url", { kind: "get", publicKey: { challenge: "a+b/" } }],
    [
      "too many credentials",
      {
        kind: "get",
        publicKey: { challenge: "AA", allowCredentials: Array(65).fill({ type: "public-key", id: "AA" }) },
      },
    ],
    ["a text payload", "get"],
  ])("refuses a request with %s", async (_name, payload) => {
    const page = attached();

    expect(await page.send(payload)).toEqual({ ok: false, error: "TypeError" });
    expect(page.recorded.get).toEqual([]);
  });

  it("runs one ceremony at a time", async () => {
    const pending = released<GetCredentialResult>();
    const page = attached({}, { get: pending.effect });

    const first = page.send(GET_REQUEST);
    await pending.started;
    expect(await page.send(GET_REQUEST)).toEqual({ ok: false, error: "NotAllowedError" });
    pending.release(ASSERTED);
    expect(await first).toMatchObject({ ok: true });
    expect(await page.send(GET_REQUEST)).toMatchObject({ ok: true });
  });

  it("drops the result when the page navigates during the ceremony", async () => {
    const pending = released<GetCredentialResult>();
    const page = attached({}, { get: pending.effect });

    const response = page.send(GET_REQUEST);
    await pending.started;
    page.navigate();
    pending.release(ASSERTED);

    expect(await response).toEqual({ ok: false, error: "AbortError" });
  });

  it("drops the result when the frame changes origin during the ceremony", async () => {
    const pending = released<GetCredentialResult>();
    const page = attached({}, { get: pending.effect });

    const response = page.send(GET_REQUEST);
    await pending.started;
    Object.assign(page.mainFrame, { origin: "https://other.example.com" });
    pending.release(ASSERTED);

    expect(await response).toEqual({ ok: false, error: "AbortError" });
  });

  it("forwards a known system error and hides a native failure", async () => {
    const refused = attached(
      {},
      {
        create: Effect.succeed({ success: false, error: "InvalidStateError", errorObject: new Error("secret detail") }),
      },
    );
    const failed = attached({}, { get: Effect.fail(new BrowserPasskeyFailure({ cause: new Error("native crash") })) });

    expect(await refused.send(CREATE_REQUEST)).toEqual({ ok: false, error: "InvalidStateError" });
    expect(await failed.send(GET_REQUEST)).toEqual({ ok: false, error: "NotAllowedError" });
    expect(await failed.send(GET_REQUEST)).toEqual({ ok: false, error: "NotAllowedError" });
  });

  it("names public suffixes so a page cannot claim one as its relying party", () => {
    expect(isPasskeyPublicSuffix("com")).toBe(true);
    expect(isPasskeyPublicSuffix("github.io")).toBe(true);
    expect(isPasskeyPublicSuffix("example.com")).toBe(false);
    expect(isPasskeyPublicSuffix("localhost")).toBe(false);
  });

  it("accepts only normalized secure origins", () => {
    expect(passkeyOrigin("https://example.com")).toBe("https://example.com");
    expect(passkeyOrigin("https://example.com/")).toBeNull();
    expect(passkeyOrigin("http://127.0.0.1:8080")).toBe("http://127.0.0.1:8080");
    expect(passkeyOrigin("http://10.0.0.1")).toBeNull();
  });
});
