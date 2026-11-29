import { describe, expect, it } from "vitest";
import { isBackgroundRead } from "./request-lanes";

describe("isBackgroundRead", () => {
  it("routes secondary fan-out reads into the background lane", () => {
    expect(isBackgroundRead("POST", "/v1/agent-tasks/list")).toBe(true);
    expect(isBackgroundRead("POST", "/v1/agent-threads/reads")).toBe(true);
    expect(isBackgroundRead("POST", "/v1/agent-threads/branches")).toBe(true);
    expect(isBackgroundRead("POST", "/v1/routines-once/list")).toBe(true);
    expect(isBackgroundRead("POST", "/v1/channels/routines")).toBe(true);
    expect(isBackgroundRead("POST", "/v1/admin/providers/accounts/list")).toBe(true);
    expect(isBackgroundRead("POST", "/v1/admin/providers/accounts/usage")).toBe(true);
    expect(isBackgroundRead("POST", "/v1/usage-credits/list")).toBe(true);
    expect(isBackgroundRead("POST", "/v1/admin/skills/list")).toBe(true);
    expect(isBackgroundRead("POST", "/v1/browser/http-sign-in")).toBe(true);
    expect(isBackgroundRead("POST", "/v1/browser/permissions")).toBe(true);
    expect(isBackgroundRead("GET", "/v1/agents/usage")).toBe(true);
    expect(isBackgroundRead("GET", "/v1/browser/tabs")).toBe(true);
    expect(isBackgroundRead("GET", "/v1/mcp-servers")).toBe(true);
    expect(isBackgroundRead("GET", "/v1/agents/agent-1/skills")).toBe(true);
    expect(isBackgroundRead("GET", "/v1/agents/agent-1/routines?limit=10")).toBe(true);
  });

  it("keeps foreground workspace and active chat reads out of the background lane", () => {
    expect(isBackgroundRead("GET", "/v1/compatibility")).toBe(false);
    expect(isBackgroundRead("GET", "/v1/agents")).toBe(false);
    expect(isBackgroundRead("GET", "/v1/agents/conversation-reads")).toBe(false);
    expect(isBackgroundRead("GET", "/v1/agents/agent-1/conversation-page?limit=24")).toBe(false);
    expect(isBackgroundRead("GET", "/v1/channels")).toBe(false);
    expect(isBackgroundRead("POST", "/v1/channels/read")).toBe(false);
    expect(isBackgroundRead("POST", "/v1/agent-threads/read")).toBe(false);
    expect(isBackgroundRead("POST", "/v1/agent-tasks/read")).toBe(false);
  });
});
