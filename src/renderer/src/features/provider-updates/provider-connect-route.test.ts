import type { ServerSummary } from "@openbot/contracts/ipc";
import { ANTIGRAVITY_CODE_SIGN_IN_CAPABILITY } from "@openbot/contracts/team-protocol/antigravity-code-sign-in-v1";
import { PROVIDERS_V8_CAPABILITY } from "@openbot/contracts/team-protocol/providers-v8";
import { accountCodeSignInOffered } from "@openbot/ui/components/provider-accounts";
import { describe, expect, test } from "vitest";
import { accountSignInMethod, providerConnectRoute } from "./provider-connect-route";

function remoteServer(capabilities: string[]): ServerSummary {
  return {
    id: "host-1",
    kind: "remote",
    name: "OpenBot Local Dev Host",
    role: "owner",
    active: true,
    state: "online",
    compatibility: {
      protocolVersion: 1,
      minClientProtocolVersion: 1,
      capabilities: capabilities as NonNullable<ServerSummary["compatibility"]>["capabilities"],
    },
  } as unknown as ServerSummary;
}

describe("antigravity account sign-in routing", () => {
  test("selects code login when relay is unavailable on a web-server or remote host", () => {
    const server = remoteServer([
      "providers-v1",
      "providers-v3",
      "providers-v4",
      PROVIDERS_V8_CAPABILITY,
      "provider-accounts-v1",
      "provider-account-code-v1",
      ANTIGRAVITY_CODE_SIGN_IN_CAPABILITY,
      "provider-account-relay-v1",
    ]);
    const webRoute = providerConnectRoute("antigravity", { kind: "web-server", server });
    expect(webRoute.connect).toBe("code");
    expect(
      accountSignInMethod(webRoute, {
        relay: false,
        hasAccountCode: true,
        hasHostSignIn: false,
      }),
    ).toBe("code");

    const desktopRemoteRoute = providerConnectRoute("antigravity", { kind: "app-server", server });
    expect(
      accountSignInMethod(desktopRemoteRoute, {
        relay: false,
        hasAccountCode: true,
        hasHostSignIn: true,
      }),
    ).toBe("code");
    expect(
      accountSignInMethod(desktopRemoteRoute, {
        relay: true,
        hasAccountCode: true,
        hasHostSignIn: true,
      }),
    ).toBe("relay");
  });

  test("offers Add account with code for antigravity in Web UI when accountCode is supported", () => {
    expect(
      accountCodeSignInOffered("antigravity", {
        connect: async () => undefined,
        connectWithCode: async () => undefined,
        pasteCodeSignIn: true,
        cancel: async () => undefined,
        rename: async () => undefined,
        remove: async () => undefined,
      }),
    ).toBe(true);
  });
});
