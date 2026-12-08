// @vitest-environment node

import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Effect, Exit } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commandCodeRateLimits, readCommandCodeUsage } from "./commandcode-usage";
import { runCauseEffect } from "./effect-boundary";

// `COMMANDCODE_SANDBOX=true` plus `COMMANDCODE_API_URL` is the CLI's own override for a custom host,
// so these tests exercise the same precedence the CLI uses instead of a private test hook.
const ENV: NodeJS.ProcessEnv = {
  COMMAND_CODE_API_KEY: "test-key",
  COMMANDCODE_SANDBOX: "true",
  COMMANDCODE_API_URL: "https://usage.test",
};

const CREDITS = {
  credits: { monthlyCredits: 68.5, purchasedCredits: 12, freeCredits: 0 },
  windowLimits: {
    limited: true,
    exceeded: null,
    fiveHour: { used: 7, cap: 14, exceeded: false, resetAt: 1_796_392_058_510 },
    weekly: { used: 35, cap: 35, exceeded: false, resetAt: 1_796_912_183_414 },
  },
};

const WHOAMI = { org: { id: "org_123" } };

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), { status: 200, headers: { "content-type": "application/json" } });
}

function routeFetch(handler: (url: string) => Response | null) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    return handler(url) ?? new Response("", { status: 404 });
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("Command Code usage", () => {
  it("maps the five-hour and weekly windows to the account limits", () => {
    expect(commandCodeRateLimits(CREDITS)).toEqual({
      rateLimits: {
        limitId: "commandcode",
        primary: { usedPercent: 50, windowDurationMins: 300, resetsAt: 1_796_392_058 },
        secondary: { usedPercent: 100, windowDurationMins: 10_080, resetsAt: 1_796_912_183 },
        credits: { available: true },
      },
      rateLimitsByLimitId: null,
    });
  });

  it("counts only purchased and free credits as extra usage", () => {
    expect(
      commandCodeRateLimits({ credits: { monthlyCredits: 500 }, windowLimits: CREDITS.windowLimits }).rateLimits
        ?.credits,
    ).toEqual({ available: false });
    expect(
      commandCodeRateLimits({
        credits: { monthlyCredits: 500, purchasedCredits: 0, freeCredits: 0 },
        windowLimits: CREDITS.windowLimits,
      }).rateLimits?.credits,
    ).toEqual({ available: false });
    expect(
      commandCodeRateLimits({
        credits: { monthlyCredits: 0, purchasedCredits: 0, freeCredits: 5 },
        windowLimits: CREDITS.windowLimits,
      }).rateLimits?.credits,
    ).toEqual({ available: true });
  });

  it("reports no usage when the account has no metered window", () => {
    expect(commandCodeRateLimits({ windowLimits: { fiveHour: { used: 0, cap: 0, resetAt: null } } })).toEqual({
      rateLimits: null,
      rateLimitsByLimitId: null,
    });
    expect(commandCodeRateLimits({ unexpected: true })).toEqual({ rateLimits: null, rateLimitsByLimitId: null });
  });

  it("resolves the organization before reading credits", async () => {
    const fetchMock = routeFetch((url) => {
      if (url.startsWith("https://usage.test/alpha/whoami")) return jsonResponse(WHOAMI);
      if (url.startsWith("https://usage.test/alpha/billing/credits")) return jsonResponse(CREDITS);
      return null;
    });
    vi.stubGlobal("fetch", fetchMock);

    const usage = await runCauseEffect(readCommandCodeUsage(ENV));

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://usage.test/alpha/whoami?limits=1",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer test-key" }),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://usage.test/alpha/billing/credits?orgId=org_123",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer test-key" }),
      }),
    );
    expect(usage.rateLimits?.primary?.usedPercent).toBe(50);
    expect(usage.rateLimits?.secondary?.usedPercent).toBe(100);
    expect(usage.rateLimits?.credits).toEqual({ available: true });
  });

  it("reads credits without an organization when whoami omits it", async () => {
    const fetchMock = routeFetch((url) => {
      if (url.startsWith("https://usage.test/alpha/whoami")) return jsonResponse({});
      if (url.startsWith("https://usage.test/alpha/billing/credits")) return jsonResponse(CREDITS);
      return null;
    });
    vi.stubGlobal("fetch", fetchMock);

    await runCauseEffect(readCommandCodeUsage(ENV));

    expect(fetchMock).toHaveBeenNthCalledWith(2, "https://usage.test/alpha/billing/credits", expect.anything());
  });

  it("treats a rejected key as an account without usage", async () => {
    const fetchMock = routeFetch(() => new Response("", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(runCauseEffect(readCommandCodeUsage(ENV))).resolves.toEqual({
      rateLimits: null,
      rateLimitsByLimitId: null,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("continues without an organization when whoami fails", async () => {
    const fetchMock = routeFetch((url) => {
      if (url.startsWith("https://usage.test/alpha/whoami")) return new Response("", { status: 500 });
      if (url.startsWith("https://usage.test/alpha/billing/credits")) return jsonResponse(CREDITS);
      return null;
    });
    vi.stubGlobal("fetch", fetchMock);

    const usage = await runCauseEffect(readCommandCodeUsage(ENV));

    expect(usage.rateLimits?.primary?.usedPercent).toBe(50);
    expect(fetchMock).toHaveBeenNthCalledWith(2, "https://usage.test/alpha/billing/credits", expect.anything());
  });

  it("fails the read when the credits endpoint fails", async () => {
    const fetchMock = routeFetch((url) => {
      if (url.startsWith("https://usage.test/alpha/whoami")) return jsonResponse(WHOAMI);
      return new Response("", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(runCauseEffect(readCommandCodeUsage(ENV))).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("Command Code usage environments", () => {
  let home: string;

  async function signedInHome(files: Record<string, { apiKey: string }>): Promise<string> {
    home = await mkdtemp(join(tmpdir(), "commandcode-usage-"));
    const dir = join(home, ".commandcode");
    await mkdir(dir, { recursive: true });
    for (const [name, value] of Object.entries(files)) {
      await writeFile(join(dir, name), JSON.stringify(value), "utf8");
    }
    return home;
  }

  afterEach(async () => {
    vi.unstubAllGlobals();
    if (home) await rm(home, { recursive: true, force: true });
  });

  it("defaults to the production host with no environment variables", async () => {
    const fetchMock = routeFetch((url) => {
      if (url.startsWith("https://api.commandcode.ai/alpha/whoami")) return jsonResponse(WHOAMI);
      if (url.startsWith("https://api.commandcode.ai/alpha/billing/credits")) return jsonResponse(CREDITS);
      return null;
    });
    vi.stubGlobal("fetch", fetchMock);

    const usage = await runCauseEffect(
      readCommandCodeUsage({ COMMAND_CODE_API_KEY: "test-key", HOME: "/nonexistent-home" }),
    );

    expect(usage.rateLimits?.primary?.usedPercent).toBe(50);
    expect(fetchMock).toHaveBeenNthCalledWith(1, "https://api.commandcode.ai/alpha/whoami?limits=1", expect.anything());
  });

  it("maps COMMANDCODE_API_ENV=staging to the staging host and auth.staging.json", async () => {
    const homeDir = await signedInHome({ "auth.staging.json": { apiKey: "staging-key" } });
    const fetchMock = routeFetch((url) => {
      if (url.startsWith("https://staging-api.commandcode.ai/alpha/whoami")) return jsonResponse(WHOAMI);
      if (url.startsWith("https://staging-api.commandcode.ai/alpha/billing/credits")) return jsonResponse(CREDITS);
      return null;
    });
    vi.stubGlobal("fetch", fetchMock);

    await runCauseEffect(readCommandCodeUsage({ HOME: homeDir, COMMANDCODE_API_ENV: "staging" }));

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://staging-api.commandcode.ai/alpha/whoami?limits=1",
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: "Bearer staging-key" }) }),
    );
  });

  it("maps COMMANDCODE_API_ENV=local to localhost and auth.local.json", async () => {
    const homeDir = await signedInHome({ "auth.local.json": { apiKey: "local-key" } });
    const fetchMock = routeFetch((url) => {
      if (url.startsWith("http://localhost:9090/alpha/whoami")) return jsonResponse(WHOAMI);
      if (url.startsWith("http://localhost:9090/alpha/billing/credits")) return jsonResponse(CREDITS);
      return null;
    });
    vi.stubGlobal("fetch", fetchMock);

    await runCauseEffect(readCommandCodeUsage({ HOME: homeDir, COMMANDCODE_API_ENV: "local" }));

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://localhost:9090/alpha/whoami?limits=1",
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: "Bearer local-key" }) }),
    );
  });

  it("keeps the production default for an unknown COMMANDCODE_API_ENV", async () => {
    const fetchMock = routeFetch((url) => {
      if (url.startsWith("https://api.commandcode.ai/alpha/whoami")) return jsonResponse(WHOAMI);
      if (url.startsWith("https://api.commandcode.ai/alpha/billing/credits")) return jsonResponse(CREDITS);
      return null;
    });
    vi.stubGlobal("fetch", fetchMock);

    await runCauseEffect(
      readCommandCodeUsage({ COMMAND_CODE_API_KEY: "test-key", HOME: "/nonexistent-home", COMMANDCODE_API_ENV: "qa" }),
    );

    expect(fetchMock).toHaveBeenNthCalledWith(1, "https://api.commandcode.ai/alpha/whoami?limits=1", expect.anything());
  });

  it("does not read prod auth.json while pointed at staging", async () => {
    const homeDir = await signedInHome({ "auth.json": { apiKey: "prod-key" } });
    const fetchMock = routeFetch(() => new Response("", { status: 404 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      runCauseEffect(readCommandCodeUsage({ HOME: homeDir, COMMANDCODE_API_ENV: "staging" })),
    ).resolves.toEqual({ rateLimits: null, rateLimitsByLimitId: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("follows COMMANDCODE_API_URL only under COMMANDCODE_SANDBOX, as the CLI does", async () => {
    const sandboxed = routeFetch((url) => {
      if (url.startsWith("http://127.0.0.1:1234/alpha/whoami")) return jsonResponse(WHOAMI);
      if (url.startsWith("http://127.0.0.1:1234/alpha/billing/credits")) return jsonResponse(CREDITS);
      return null;
    });
    vi.stubGlobal("fetch", sandboxed);
    await runCauseEffect(
      readCommandCodeUsage({
        COMMAND_CODE_API_KEY: "test-key",
        HOME: "/nonexistent-home",
        COMMANDCODE_SANDBOX: "true",
        COMMANDCODE_API_URL: "http://127.0.0.1:1234/",
      }),
    );
    expect(sandboxed).toHaveBeenNthCalledWith(1, "http://127.0.0.1:1234/alpha/whoami?limits=1", expect.anything());

    const unmapped = routeFetch((url) => {
      if (url.startsWith("https://api.commandcode.ai/alpha/whoami")) return jsonResponse(WHOAMI);
      if (url.startsWith("https://api.commandcode.ai/alpha/billing/credits")) return jsonResponse(CREDITS);
      return null;
    });
    vi.stubGlobal("fetch", unmapped);
    await runCauseEffect(
      readCommandCodeUsage({
        COMMAND_CODE_API_KEY: "test-key",
        HOME: "/nonexistent-home",
        COMMANDCODE_API_URL: "http://127.0.0.1:1234",
      }),
    );
    expect(unmapped).toHaveBeenNthCalledWith(1, "https://api.commandcode.ai/alpha/whoami?limits=1", expect.anything());
  });

  // The runtime reads usage for every provider in one `Effect.forEach`, and its error channel only
  // carries typed failures. A defect from one provider therefore blanks the panel for all of them, so
  // `Effect.exit` is the assertion here: `isFailure` must be true and `isDie` false.
  it.each([
    ["not-a-url", "not-a-url"],
    ["a URL without its scheme", "127.0.0.1:1234"],
    ["a non-HTTP scheme", "ftp://127.0.0.1:1234"],
    ["only whitespace", "   "],
  ])("never dies on COMMANDCODE_API_URL set to %s", async (_label, apiUrlValue) => {
    const fetchMock = routeFetch((url) => {
      if (url.startsWith("https://api.commandcode.ai/alpha/whoami")) return jsonResponse(WHOAMI);
      if (url.startsWith("https://api.commandcode.ai/alpha/billing/credits")) return jsonResponse(CREDITS);
      return null;
    });
    vi.stubGlobal("fetch", fetchMock);

    const exit = await Effect.runPromise(
      Effect.exit(
        readCommandCodeUsage({
          COMMAND_CODE_API_KEY: "test-key",
          HOME: "/nonexistent-home",
          COMMANDCODE_SANDBOX: "true",
          COMMANDCODE_API_URL: apiUrlValue,
        }),
      ),
    );

    expect(Exit.hasDies(exit)).toBe(false);
    expect(Exit.hasFails(exit)).toBe(false);
    expect(Exit.isSuccess(exit)).toBe(true);
    // A value the CLI would reject counts as absent, so the reader falls back to the production host
    // instead of reporting an empty account.
    expect(fetchMock).toHaveBeenNthCalledWith(1, "https://api.commandcode.ai/alpha/whoami?limits=1", expect.anything());
  });
});
