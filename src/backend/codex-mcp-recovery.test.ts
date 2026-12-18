import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CodexAppServerClient } from "./app-server-client";
import { CODEX_STDIO_STARTUP_TIMEOUT_SEC, codexMcpServers, type UsableMcpServer } from "./mcp-provider-shapes";
import type { LaunchedProcess, ProcessLaunch } from "./process-launch";
import { decodeRecordResponse } from "./protocol";

class FakeCodexProcess extends EventEmitter implements LaunchedProcess {
  readonly stdin = new PassThrough();
  readonly stdout = new PassThrough();
  readonly stderr = new PassThrough();
  exitCode: number | null = null;
  signalCode: NodeJS.Signals | null = null;
  killed = false;
  readonly sent: Array<{ id?: unknown; method?: string; params?: unknown }> = [];
  reloadError = false;

  constructor() {
    super();
    let buffer = "";
    this.stdin.on("data", (chunk: Buffer) => {
      buffer += chunk.toString("utf8");
      let newline = buffer.indexOf("\n");
      while (newline >= 0) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (line) this.#respond(JSON.parse(line));
        newline = buffer.indexOf("\n");
      }
    });
  }

  notify(method: string, params: unknown): void {
    this.stdout.write(`${JSON.stringify({ method, params })}\n`);
  }

  kill(): boolean {
    if (this.killed) return true;
    this.killed = true;
    this.exitCode = 0;
    this.stdout.end();
    this.stderr.end();
    this.emit("exit", 0, null);
    return true;
  }

  #respond(message: { id?: unknown; method?: string; params?: unknown }): void {
    this.sent.push(message);
    if (message.id === undefined) return;
    if (message.method === "config/mcpServer/reload" && this.reloadError) {
      this.stdout.write(
        `${JSON.stringify({ id: message.id, error: { code: -32601, message: "Method not found" } })}\n`,
      );
      return;
    }
    if (message.method === "thread/start") {
      this.stdout.write(`${JSON.stringify({ id: message.id, result: { thread: { id: "thr-1" } } })}\n`);
      return;
    }
    if (message.method === "turn/start") {
      this.stdout.write(
        `${JSON.stringify({ id: message.id, result: { turn: { id: `turn-${this.sent.length}` } } })}\n`,
      );
      return;
    }
    this.stdout.write(`${JSON.stringify({ id: message.id, result: {} })}\n`);
  }
}

function startFakeClient(): { client: CodexAppServerClient; process: FakeCodexProcess } {
  const fake = new FakeCodexProcess();
  const launch: ProcessLaunch = () => fake;
  const client = new CodexAppServerClient("codex", 5_000, undefined, undefined, [], undefined, launch);
  client.start();
  return { client, process: fake };
}

function stdioServer(name: string): UsableMcpServer {
  const config: McpServerConfig = {
    id: `srv-${name}`,
    name,
    transport: "stdio",
    enabled: true,
    command: "npx",
    args: ["-y", "demo-mcp"],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: "",
    headers: [],
  };
  return {
    config,
    command: "/usr/local/bin/npx",
    args: ["-y", "demo-mcp"],
    workingDirectory: "",
    path: "/usr/local/bin",
    url: "",
    authorization: null,
    proxied: false,
  };
}

function httpServer(name: string): UsableMcpServer {
  const config: McpServerConfig = {
    id: `srv-${name}`,
    name,
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: "https://example.test/mcp",
    headers: [],
  };
  return {
    config,
    command: "",
    args: [],
    workingDirectory: "",
    path: null,
    url: "https://example.test/mcp",
    authorization: null,
    proxied: false,
  };
}

describe("Codex MCP startup and recovery", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("gives Codex stdio MCP servers the 60-second startup timeout", () => {
    const { servers } = codexMcpServers([stdioServer("kinbox"), httpServer("composio")]);
    expect(servers.openbot_kinbox).toMatchObject({
      command: "/usr/local/bin/npx",
      startup_timeout_sec: CODEX_STDIO_STARTUP_TIMEOUT_SEC,
    });
    expect(servers.openbot_composio).toEqual({
      url: "https://example.test/mcp",
      http_headers: {},
    });
  });

  it("reloads failed MCP servers before later turns with backoff and resets once ready", async () => {
    vi.useFakeTimers();
    const { client, process: fake } = startFakeClient();
    try {
      await Effect.runPromise(client.request("thread/start", {}, decodeRecordResponse));
      fake.notify("mcpServer/startupStatus/updated", {
        threadId: "thr-1",
        name: "openbot_srv",
        status: "failed",
        error: "timeout",
      });

      await Effect.runPromise(
        client.request(
          "turn/start",
          { threadId: "thr-1", input: [{ type: "text", text: "turn 1" }] },
          decodeRecordResponse,
        ),
      );
      expect(fake.sent.filter((entry) => entry.method === "config/mcpServer/reload")).toHaveLength(0);

      await Effect.runPromise(
        client.request(
          "turn/start",
          { threadId: "thr-1", input: [{ type: "text", text: "turn 2" }] },
          decodeRecordResponse,
        ),
      );
      expect(fake.sent.filter((entry) => entry.method === "config/mcpServer/reload")).toHaveLength(1);

      await Effect.runPromise(
        client.request(
          "turn/start",
          { threadId: "thr-1", input: [{ type: "text", text: "turn 3" }] },
          decodeRecordResponse,
        ),
      );
      expect(fake.sent.filter((entry) => entry.method === "config/mcpServer/reload")).toHaveLength(1);

      vi.advanceTimersByTime(60_000);
      await Effect.runPromise(
        client.request(
          "turn/start",
          { threadId: "thr-1", input: [{ type: "text", text: "turn 4" }] },
          decodeRecordResponse,
        ),
      );
      expect(fake.sent.filter((entry) => entry.method === "config/mcpServer/reload")).toHaveLength(2);

      fake.notify("mcpServer/startupStatus/updated", {
        threadId: "thr-1",
        name: "openbot_srv",
        status: "ready",
      });
      await Effect.runPromise(
        client.request(
          "turn/start",
          { threadId: "thr-1", input: [{ type: "text", text: "turn 5" }] },
          decodeRecordResponse,
        ),
      );
      expect(fake.sent.filter((entry) => entry.method === "config/mcpServer/reload")).toHaveLength(2);

      fake.notify("mcpServer/startupStatus/updated", {
        threadId: "thr-1",
        name: "openbot_srv",
        status: "failed",
        error: "down again",
      });
      await Effect.runPromise(
        client.request(
          "turn/start",
          { threadId: "thr-1", input: [{ type: "text", text: "turn 6" }] },
          decodeRecordResponse,
        ),
      );
      expect(fake.sent.filter((entry) => entry.method === "config/mcpServer/reload")).toHaveLength(3);
    } finally {
      await Effect.runPromise(client.stop());
    }
  });

  it("lets reloadMcpServers bypass backoff and keeps turns running if reload is unsupported", async () => {
    const { client, process: fake } = startFakeClient();
    try {
      await Effect.runPromise(client.request("thread/start", {}, decodeRecordResponse));
      fake.notify("mcpServer/startupStatus/updated", {
        threadId: "thr-1",
        name: "openbot_srv",
        status: "failed",
      });
      await Effect.runPromise(
        client.request(
          "turn/start",
          { threadId: "thr-1", input: [{ type: "text", text: "turn 1" }] },
          decodeRecordResponse,
        ),
      );
      fake.reloadError = true;
      await Effect.runPromise(
        client.request(
          "turn/start",
          { threadId: "thr-1", input: [{ type: "text", text: "turn 2" }] },
          decodeRecordResponse,
        ),
      );
      expect(fake.sent.filter((entry) => entry.method === "config/mcpServer/reload")).toHaveLength(1);

      fake.reloadError = false;
      await Effect.runPromise(client.reloadMcpServers());
      expect(fake.sent.filter((entry) => entry.method === "config/mcpServer/reload")).toHaveLength(2);
    } finally {
      await Effect.runPromise(client.stop());
    }
  });
});
