import { type BrowserPasskeyResponse, decodeBrowserPasskeyResponse } from "@openbot/contracts/browser-passkey";
import { describe, expect, it } from "vitest";

const REFUSED: BrowserPasskeyResponse = { ok: false, error: "NotAllowedError" };

const created = {
  ok: true,
  kind: "create",
  credential: {
    id: "Y3JlZA",
    clientDataJSON: "e30",
    attestationObject: "AQ",
    authenticatorData: "Ag",
    publicKey: "Aw",
    publicKeyAlgorithm: -7,
    transports: ["internal"],
    authenticatorAttachment: "platform",
    clientExtensionResults: { credProps: { rk: true }, prf: { enabled: true, results: { first: "BQ" } } },
  },
} satisfies BrowserPasskeyResponse;

const asserted = {
  ok: true,
  kind: "get",
  credential: {
    id: "Y3JlZA",
    clientDataJSON: "e30",
    authenticatorData: "Ag",
    signature: "BA",
    userHandle: null,
    authenticatorAttachment: "cross-platform",
    clientExtensionResults: { largeBlob: { blob: "Bg", written: false } },
  },
} satisfies BrowserPasskeyResponse;

describe("browser passkey response decoding", () => {
  it.each([
    ["a new passkey", created],
    ["a sign-in", asserted],
    ["a refusal", { ok: false, error: "InvalidStateError" }],
  ])("keeps %s unchanged", (_name, value) => {
    expect(decodeBrowserPasskeyResponse(value)).toEqual(value);
  });

  it("drops fields that main did not name", () => {
    const decoded = decodeBrowserPasskeyResponse({
      ...asserted,
      errorObject: "native detail",
      credential: {
        ...asserted.credential,
        rawId: "extra",
        clientExtensionResults: { ...asserted.credential.clientExtensionResults, appid: true },
      },
    });

    expect(decoded).toEqual(asserted);
  });

  it.each([
    ["no object", null],
    ["an unknown error", { ok: false, error: "UnknownError" }],
    ["an unknown kind", { ...created, kind: "list" }],
    ["bytes that are not base64url", { ...created, credential: { ...created.credential, attestationObject: "a+b" } }],
    ["a credential id that is not base64url", { ...asserted, credential: { ...asserted.credential, id: "<script>" } }],
    ["a wrong attachment", { ...asserted, credential: { ...asserted.credential, authenticatorAttachment: "phone" } }],
    ["a text transport list", { ...created, credential: { ...created.credential, transports: "internal" } }],
    [
      "a sign-in PRF result with no first value",
      {
        ...asserted,
        credential: { ...asserted.credential, clientExtensionResults: { prf: { results: { second: "AQ" } } } },
      },
    ],
    [
      "a credProps result that is not a boolean",
      { ...created, credential: { ...created.credential, clientExtensionResults: { credProps: { rk: "yes" } } } },
    ],
    ["a create result with a get body", { ...created, credential: asserted.credential }],
  ])("refuses %s", (_name, value) => {
    expect(decodeBrowserPasskeyResponse(value)).toEqual(REFUSED);
  });
});
