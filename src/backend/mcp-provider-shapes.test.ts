import type { McpServerConfig } from "@openbot/contracts/ipc";
import { describe, expect, it } from "vitest";
import { acpMcpServers, type UsableMcpServer } from "./mcp-provider-shapes";

function stdioConfig(name: string, workingDirectory = ""): McpServerConfig {
  return {
    id: `id-${name}`,
    name,
    transport: "stdio",
    enabled: true,
    command: "/bin/echo",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory,
    url: "",
    headers: [],
  };
}

function httpConfig(name: string): McpServerConfig {
  return {
    id: `id-${name}`,
    name,
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: "https://mcp.example.test/sse",
    headers: [],
  };
}

function usable(config: McpServerConfig, url = "", authorization: string | null = null): UsableMcpServer {
  return {
    config,
    command: config.transport === "stdio" ? config.command : "",
    args: config.transport === "stdio" ? config.args : [],
    workingDirectory: config.workingDirectory,
    path: null,
    url,
    authorization,
    proxied: false,
  };
}

describe("acpMcpServers", () => {
  it("keeps an HTTP server when the agent supports them (the default)", () => {
    const handoff = acpMcpServers([usable(httpConfig("remote"), "https://mcp.example.test/sse")]);
    expect(handoff.dropped).toEqual([]);
    expect(handoff.servers).toEqual([
      {
        type: "http",
        name: "remote",
        url: "https://mcp.example.test/sse",
        headers: [],
      },
    ]);
  });

  it("drops an HTTP server when the agent did not advertise HTTP support", () => {
    const handoff = acpMcpServers(
      [usable(httpConfig("remote"), "https://mcp.example.test/sse")],
      [],
      undefined,
      false,
      Number.POSITIVE_INFINITY,
      false,
    );
    expect(handoff.servers).toEqual([]);
    expect(handoff.dropped).toEqual([
      {
        name: "remote",
        reason: "http_unsupported",
        detail: "This provider does not support HTTP MCP servers.",
      },
    ]);
  });

  it("keeps a stdio server while dropping an HTTP server for a stdio-only agent", () => {
    const handoff = acpMcpServers(
      [usable(stdioConfig("local")), usable(httpConfig("remote"), "https://mcp.example.test/sse")],
      [],
      undefined,
      false,
      Number.POSITIVE_INFINITY,
      false,
    );
    expect(handoff.servers).toEqual([{ name: "local", command: "/bin/echo", args: [], env: [] }]);
    expect(handoff.dropped.map((drop) => drop.name)).toEqual(["remote"]);
  });

  it("still drops a stdio server with a working directory when stdio is not relayed", () => {
    const handoff = acpMcpServers(
      [usable(stdioConfig("nested", "/tmp/project/tools"))],
      [],
      undefined,
      false,
      Number.POSITIVE_INFINITY,
      false,
    );
    expect(handoff.servers).toEqual([]);
    expect(handoff.dropped).toEqual([
      {
        name: "nested",
        reason: "working_directory_unsupported",
        detail: "This provider cannot start a server in a working directory.",
      },
    ]);
  });
});
