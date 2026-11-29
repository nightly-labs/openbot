import { EventEmitter } from "node:events";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AgentClient, AgentProvider } from "../agent-client";
import { AgentStore } from "../agent-store";
import { OpenBotDatabase } from "../openbot-database";
import type { RequestId, ResponseDecoder, RpcError } from "../protocol";
import { ConversationRuntime } from "./conversation-runtime";
import { ProviderRuntime } from "./provider-runtime";

class FakeAgentClient extends EventEmitter implements AgentClient {
  running = false;
  constructor(readonly provider: AgentProvider) {
    super();
  }

  start(): void {
    this.running = true;
  }

  stop() {
    this.running = false;
    return Effect.void;
  }

  request<T>(method: string, _params: unknown, decoder: ResponseDecoder<T>) {
    if (method === "account/read") {
      const account =
        this.provider === "codex"
          ? { type: "chatgpt", email: "codex@example.com" }
          : { type: "claude", email: "claude@example.com" };
      return Effect.succeed(decoder({ account }));
    }
    if (method === "model/list") {
      const model = this.provider === "codex" ? "gpt-5.5" : "claude-sonnet-4-6";
      return Effect.succeed(decoder({ data: [{ model, displayName: model }] }));
    }
    if (method === "account/rateLimits/read") {
      return Effect.succeed(
        decoder({
          rateLimits: { limitId: this.provider, primary: null, secondary: null },
          rateLimitsByLimitId: null,
        }),
      );
    }
    return Effect.succeed(decoder({}));
  }

  notify(_method: string, _params?: unknown): void {}
  respond(_id: RequestId, _result: unknown): void {}
  respondError(_id: RequestId, _error: RpcError): void {}

  emitExit(error: Error): void {
    this.running = false;
    this.emit("exit", error);
  }
}

function makeFakeCli(dir: string, name: string, versionOutput: string): string {
  const path = join(dir, name);
  writeFileSync(path, `#!/bin/sh\necho "${versionOutput}"\n`, "utf8");
  chmodSync(path, 0o755);
  return path;
}

describe("ProviderRuntime thread isolation", () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) rmSync(dir, { recursive: true, force: true });
    }
  });

  it("keeps healthy provider loaded threads when another provider exits or restarts", async () => {
    const dir = mkdtempSync(join(tmpdir(), "openbot-provider-isolation-"));
    tempDirs.push(dir);
    const codexBin = makeFakeCli(dir, "codex", "codex-cli 0.172.0");
    const claudeBin = makeFakeCli(dir, "claude", "2.1.332 (Claude Code)");
    const previousCodexPath = process.env.OPENBOT_CODEX_PATH;
    const previousClaudePath = process.env.OPENBOT_CLAUDE_PATH;
    process.env.OPENBOT_CODEX_PATH = codexBin;
    process.env.OPENBOT_CLAUDE_PATH = claudeBin;
    const db = new OpenBotDatabase(join(dir, "openbot.db"));
    const store = new AgentStore(join(dir, "user-data"), join(dir, "home"), db);
    const conversation = new ConversationRuntime(
      store,
      () => {},
      () => [],
    );
    const created: Partial<Record<AgentProvider, FakeAgentClient[]>> = {};
    const offProviders = AGENT_PROVIDERS.filter((provider) => provider !== "codex" && provider !== "claude");
    const runtime = new ProviderRuntime({
      offProviders,
      conversation,
      hooks: {
        bindClient: () => {},
        onProvidersReady: () => Effect.void,
        onProviderLost: () => {},
        onClientStopped: () => Effect.void,
        isStopping: () => false,
        isProviderBusy: () => false,
        isAgentBusy: () => false,
        isProviderAssigned: () => true,
        onAgentClientLost: () => Effect.void,
        sharedRoot: () => dir,
        onProviderResumed: () => {},
        onProviderActivated: () => Effect.void,
        captureConfigRevision: () => 0,
      },
      emit: () => {},
      emitError: () => {},
      requestTimeoutMs: 5_000,
      preferredProvider: "codex",
      clientFactory: (provider) => {
        const client = new FakeAgentClient(provider);
        created[provider] ??= [];
        created[provider]?.push(client);
        return client;
      },
      bundledExecutables: {
        codex: codexBin,
        claude: claudeBin,
      },
      credentials: {
        apiKey: () => null,
        customProviders: () => [],
        mcpServers: () => [],
      },
      redactMcp: (text) => text,
    });

    try {
      await Effect.runPromise(runtime.ensureProvider("codex"));
      await Effect.runPromise(runtime.ensureProvider("claude"));

      const codexClient = runtime.currentClient("codex");
      const firstClaudeClient = runtime.currentClient("claude");
      expect(codexClient).toBeInstanceOf(FakeAgentClient);
      expect(firstClaudeClient).toBeInstanceOf(FakeAgentClient);
      if (!(codexClient instanceof FakeAgentClient) || !(firstClaudeClient instanceof FakeAgentClient)) {
        throw new Error("Expected both clients to be active.");
      }

      conversation.markThreadLoaded("codex-thread-1", codexClient);
      conversation.markThreadLoaded("claude-thread-1", firstClaudeClient);

      firstClaudeClient.emitExit(new Error("claude crashed"));

      expect(conversation.loadedClientFor("claude-thread-1")).toBeUndefined();
      expect(conversation.loadedClientFor("codex-thread-1")).toBe(codexClient);

      await Effect.runPromise(runtime.refreshProvider("claude"));
      const secondClaudeClient = runtime.currentClient("claude");
      expect(secondClaudeClient).toBeInstanceOf(FakeAgentClient);
      expect(secondClaudeClient).not.toBe(firstClaudeClient);
      if (!(secondClaudeClient instanceof FakeAgentClient)) throw new Error("Expected refreshed claude client.");

      expect(conversation.loadedClientFor("codex-thread-1")).toBe(codexClient);

      conversation.markThreadLoaded("claude-thread-2", secondClaudeClient);
      await Effect.runPromise(runtime.restartProviderWhenIdle("claude"));
      await vi.waitFor(
        () => {
          expect(runtime.currentClient("claude")).not.toBe(secondClaudeClient);
        },
        { timeout: 5_000, interval: 10 },
      );
      const thirdClaudeClient = runtime.currentClient("claude");
      expect(thirdClaudeClient).toBeInstanceOf(FakeAgentClient);
      expect(thirdClaudeClient).not.toBe(secondClaudeClient);

      expect(conversation.loadedClientFor("claude-thread-2")).toBeUndefined();
      expect(conversation.loadedClientFor("codex-thread-1")).toBe(codexClient);
    } finally {
      await Effect.runPromise(runtime.dispose());
      conversation.dispose();
      db.close();
      if (previousCodexPath === undefined) delete process.env.OPENBOT_CODEX_PATH;
      else process.env.OPENBOT_CODEX_PATH = previousCodexPath;
      if (previousClaudePath === undefined) delete process.env.OPENBOT_CLAUDE_PATH;
      else process.env.OPENBOT_CLAUDE_PATH = previousClaudePath;
    }
  });
});
