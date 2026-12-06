import { Effect } from "effect";
import { describe, expect, it, vi } from "vitest";
import { CentralAuthManager, LOCAL_ACCOUNT_USER } from "./central-auth-manager";

type AuthFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

function manager(fetch: AuthFetch) {
  return new CentralAuthManager({
    apiUrl: "https://api.openbot.run",
    localOnly: true,
    storagePath: "/nonexistent/openbot-central-auth-v1.bin",
    encrypt: (value) => Buffer.from(value),
    decrypt: (value) => value.toString(),
    canPersist: () => false,
    fetch,
  });
}

describe("local-only account", () => {
  it("uses an email accepted by the local team store", () => {
    expect(LOCAL_ACCOUNT_USER.email).toMatch(/^[^@\s]+@[^@\s]+\.[^@\s]+$/u);
  });

  it("initializes as a local signed-in user without contacting the account API", async () => {
    const fetch = vi.fn(() => Promise.reject(new Error("network must not be used")));
    const auth = manager(fetch);
    const state = await Effect.runPromise(auth.initialize());
    expect(state).toEqual({ status: "signed_in", user: LOCAL_ACCOUNT_USER });
    expect(fetch).not.toHaveBeenCalled();
    auth.dispose();
  });

  it("fails authorized requests locally instead of sending them to the cloud", async () => {
    const fetch = vi.fn(() => Promise.reject(new Error("network must not be used")));
    const auth = manager(fetch);
    await Effect.runPromise(auth.initialize());
    const exit = await Effect.runPromiseExit(auth.requestAuthorized("/v1/me", { method: "GET" }, () => ({})));
    expect(exit._tag).toBe("Failure");
    expect(fetch).not.toHaveBeenCalled();
    auth.dispose();
  });
});
