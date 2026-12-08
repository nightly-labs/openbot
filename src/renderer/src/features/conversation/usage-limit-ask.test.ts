import { describe, expect, it, vi } from "vitest";
import { type UsageLimitAskSource, usageLimitAskFrom } from "./usage-limit-ask";

const agent: NonNullable<Parameters<ReturnType<typeof usageLimitAskFrom>>[0]> = {
  id: "a1",
  name: "Ada",
  provider: "codex",
  model: "gpt-5",
  reasoningEffort: "medium",
  access: "full",
};

function source(bridge?: UsageLimitAskSource["bridge"]): UsageLimitAskSource {
  return {
    available: () => true,
    rememberable: () => true,
    usageLimits: () => ({ a1: null }),
    waited: () => ({}),
    wait: vi.fn(),
    modelOptions: () => [],
    providers: () => [],
    limited: () => false,
    update: vi.fn(),
    ...(bridge ? { bridge } : {}),
  };
}

describe("usageLimitAskFrom Chat Bridge", () => {
  it("shows no card when there is no backup model and no bridge", () => {
    expect(usageLimitAskFrom(source())(agent)).toBeUndefined();
  });

  it("shows the card with the bridge when there is no backup model", () => {
    const bridge = { onCopyAndOpen: vi.fn(), onImport: vi.fn() };
    const ask = usageLimitAskFrom(source(() => bridge))(agent);
    expect(ask?.bridge).toBe(bridge);
    expect(ask?.options).toEqual([]);
  });

  it("leaves the card hidden when the bridge is unavailable for the server", () => {
    expect(usageLimitAskFrom(source(() => undefined))(agent)).toBeUndefined();
  });
});
