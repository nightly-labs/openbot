import {
  AGENT_MEMORY_APP_URLS,
  agentMemoryAppAccountId,
  agentMemoryAppConfig,
  agentMemoryAppServerId,
  agentMemoryAppUsesSelfHosted,
  agentMemoryServerHostLabel,
  decodeAgentMemorySourceSettings,
  HINDSIGHT_LOCAL_DEFAULT_URL,
  hindsightSingleBankUrl,
  isAgentMemorySource,
  type McpServerConfig,
  parseUpdateAgentMemorySourceInput,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { describe, expect, it, vi } from "vitest";
import type { DynamicToolCallParams } from "../protocol";
import { type ExternalMemoryServers, handleExternalMemoryTool } from "./external-memory";

function toolCall(tool: string, args: DynamicToolCallParams["arguments"]): DynamicToolCallParams {
  return {
    threadId: "thread-1",
    turnId: "turn-1",
    callId: "call-1",
    namespace: "openbot",
    tool,
    arguments: args,
  };
}

function textItem(result: { contentItems: Array<{ type: string; text?: string }> }): string {
  const first = result.contentItems[0];
  return first && "text" in first && typeof first.text === "string" ? first.text : "";
}

function makeServers(configs: McpServerConfig[], signedInIds: string[] = []) {
  const callTool = vi.fn<ExternalMemoryServers["callTool"]>(() =>
    Effect.succeed({ result: { content: [{ type: "text", text: "ok" }] } }),
  );
  const servers: ExternalMemoryServers = {
    list: () => configs,
    signIns: () => signedInIds.map((mcpServerId) => ({ mcpServerId, signedIn: true })),
    redact: (value: string) => value,
    callTool,
  };
  return { servers, callTool };
}

describe("external memory self-hosted Hindsight", () => {
  it("routes remember and search_memories to a local multi-bank Hindsight server without OAuth sign-in", async () => {
    const config = agentMemoryAppConfig("hindsight", "agent-1", { url: HINDSIGHT_LOCAL_DEFAULT_URL });
    const { servers, callTool } = makeServers([config]);

    const saved = await Effect.runPromise(
      handleExternalMemoryTool({
        params: toolCall("remember", { text: "Prefers concise summaries" }),
        agentId: "agent-1",
        source: { app: "hindsight", mcpServerId: config.id },
        servers,
        redact: (value) => value,
      }),
    );
    expect(saved.success).toBe(true);
    expect(callTool).toHaveBeenCalledWith(config, "retain", {
      bank_id: agentMemoryAppAccountId("agent-1"),
      content: "Prefers concise summaries",
    });

    const found = await Effect.runPromise(
      handleExternalMemoryTool({
        params: toolCall("search_memories", { query: "summaries" }),
        agentId: "agent-1",
        source: { app: "hindsight", mcpServerId: config.id },
        servers,
        redact: (value) => value,
      }),
    );
    expect(found.success).toBe(true);
    expect(callTool).toHaveBeenLastCalledWith(config, "recall", {
      bank_id: agentMemoryAppAccountId("agent-1"),
      query: "summaries",
    });
  });

  it("uses a custom bankId on a multi-bank local Hindsight server", async () => {
    const config = agentMemoryAppConfig("hindsight", "agent-1", {
      url: HINDSIGHT_LOCAL_DEFAULT_URL,
      apiKey: "local-secret",
    });
    const { servers, callTool } = makeServers([config]);

    const saved = await Effect.runPromise(
      handleExternalMemoryTool({
        params: toolCall("remember", { text: "Shared project note" }),
        agentId: "agent-1",
        source: { app: "hindsight", mcpServerId: config.id, bankId: "team-bank" },
        servers,
        redact: (value) => value,
      }),
    );
    expect(saved.success).toBe(true);
    expect(callTool).toHaveBeenCalledWith(config, "retain", {
      bank_id: "team-bank",
      content: "Shared project note",
    });
  });

  it("omits bank_id on a single-bank Hindsight URL", async () => {
    const config = agentMemoryAppConfig("hindsight", "agent-1", { url: "http://localhost:8888/mcp/my-bank/" });
    const { servers, callTool } = makeServers([config]);

    const saved = await Effect.runPromise(
      handleExternalMemoryTool({
        params: toolCall("remember", { text: "Single bank note" }),
        agentId: "agent-1",
        source: { app: "hindsight", mcpServerId: config.id, bankId: "ignored-bank" },
        servers,
        redact: (value) => value,
      }),
    );
    expect(saved.success).toBe(true);
    expect(callTool).toHaveBeenCalledWith(config, "retain", { content: "Single bank note" });

    const found = await Effect.runPromise(
      handleExternalMemoryTool({
        params: toolCall("search_memories", { query: "note" }),
        agentId: "agent-1",
        source: { app: "hindsight", mcpServerId: config.id },
        servers,
        redact: (value) => value,
      }),
    );
    expect(found.success).toBe(true);
    expect(callTool).toHaveBeenLastCalledWith(config, "recall", { query: "note" });
  });

  it("reports unavailable when a local Hindsight server row is disabled", async () => {
    const config = {
      ...agentMemoryAppConfig("hindsight", "agent-1", { url: HINDSIGHT_LOCAL_DEFAULT_URL }),
      enabled: false,
    };
    const { servers, callTool } = makeServers([config]);

    const result = await Effect.runPromise(
      handleExternalMemoryTool({
        params: toolCall("search_memories", { query: "anything" }),
        agentId: "agent-1",
        source: { app: "hindsight", mcpServerId: config.id },
        servers,
        redact: (value) => value,
      }),
    );
    expect(result.success).toBe(false);
    expect(textItem(result)).toContain(sourceText("error.backend.memorySourceUnavailable", { name: "Hindsight" }));
    expect(callTool).not.toHaveBeenCalled();
  });

  it("still requires OAuth sign-in for Hindsight Cloud without an API key, and allows API key auth", async () => {
    const cloudConfig = agentMemoryAppConfig("hindsight", "agent-1");
    const signedOut = makeServers([cloudConfig]);
    const refused = await Effect.runPromise(
      handleExternalMemoryTool({
        params: toolCall("search_memories", { query: "anything" }),
        agentId: "agent-1",
        source: { app: "hindsight", mcpServerId: cloudConfig.id },
        servers: signedOut.servers,
        redact: (value) => value,
      }),
    );
    expect(refused.success).toBe(false);
    expect(textItem(refused)).toContain(sourceText("error.backend.memorySourceSignedOut", { name: "Hindsight" }));

    const keyConfig = agentMemoryAppConfig("hindsight", "agent-1", {
      url: AGENT_MEMORY_APP_URLS.hindsight,
      apiKey: "hsk_example",
    });
    const withKey = makeServers([keyConfig]);
    const allowed = await Effect.runPromise(
      handleExternalMemoryTool({
        params: toolCall("search_memories", { query: "anything" }),
        agentId: "agent-1",
        source: { app: "hindsight", mcpServerId: keyConfig.id },
        servers: withKey.servers,
        redact: (value) => value,
      }),
    );
    expect(allowed.success).toBe(true);
    expect(withKey.callTool).toHaveBeenCalledTimes(1);
  });

  it("validates self-hosted contract helpers and URL shapes", () => {
    expect(hindsightSingleBankUrl("http://localhost:8888/mcp")).toBe(false);
    expect(hindsightSingleBankUrl("http://localhost:8888/mcp/")).toBe(false);
    expect(hindsightSingleBankUrl("https://api.hindsight.ai/mcp#account-memory-agent-1")).toBe(false);
    expect(hindsightSingleBankUrl("http://localhost:8888/mcp/my-bank")).toBe(true);
    expect(hindsightSingleBankUrl("http://localhost:8888/mcp/my-bank/#account-memory-agent-1")).toBe(true);

    expect(agentMemoryServerHostLabel("http://localhost:8888/mcp")).toBe("localhost:8888");
    expect(agentMemoryServerHostLabel("https://memory.example.com/mcp")).toBe("memory.example.com");

    const localConfig = agentMemoryAppConfig("hindsight", "agent-1", { url: HINDSIGHT_LOCAL_DEFAULT_URL });
    expect(agentMemoryAppUsesSelfHosted("hindsight", localConfig)).toBe(true);
    expect(agentMemoryAppUsesSelfHosted("mem0", localConfig)).toBe(false);

    expect(
      isAgentMemorySource({
        app: "hindsight",
        mcpServerId: agentMemoryAppServerId("hindsight", "agent-1"),
        bankId: "personal",
      }),
    ).toBe(true);
    expect(
      isAgentMemorySource({
        app: "mem0",
        mcpServerId: agentMemoryAppServerId("mem0", "agent-1"),
        bankId: "personal",
      }),
    ).toBe(false);

    expect(
      parseUpdateAgentMemorySourceInput({
        agentId: "agent-1",
        memory: "hindsight",
        mcpServerId: localConfig.id,
        bankId: "personal",
      }),
    ).toEqual({
      agentId: "agent-1",
      memory: "hindsight",
      mcpServerId: localConfig.id,
      bankId: "personal",
    });

    expect(
      decodeAgentMemorySourceSettings({
        memory: "hindsight",
        account: {
          mcpServerId: localConfig.id,
          name: localConfig.name,
          signedIn: true,
          selfHosted: true,
          url: HINDSIGHT_LOCAL_DEFAULT_URL,
          bankId: "personal",
          hasApiKey: true,
        },
      }),
    ).toEqual({
      memory: "hindsight",
      account: {
        mcpServerId: localConfig.id,
        name: localConfig.name,
        signedIn: true,
        selfHosted: true,
        url: HINDSIGHT_LOCAL_DEFAULT_URL,
        bankId: "personal",
        hasApiKey: true,
      },
    });
  });
});
