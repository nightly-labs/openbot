import { mkdir, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { resolve } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { McpOAuth, type McpOAuthRecord } from "../src/backend/mcp-oauth-provider";
import { testMcpServer } from "../src/backend/mcp-probe";

const out = resolve(import.meta.dirname, "../.openbot-build/mcp-sign-in-metadata-invalid-e2e");

type Answer = (request: IncomingMessage, response: ServerResponse, origin: string) => void;

interface Case {
  name: string;
  error: string | null;
  openedPages: string[];
  requests: string[];
  failures: string[];
}

function portOf(server: Server): number {
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("The test server has no port.");
  return address.port;
}

function json(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

function homeAssistant(addressSet: boolean): Answer {
  return (request, response, origin) => {
    const path = request.url ?? "";
    if (path.startsWith("/.well-known/oauth-protected-resource")) {
      if (!addressSet) return json(response, 404, { message: "No URL available" });
      return json(response, 200, { resource: `${origin}/api/mcp`, authorization_servers: [origin] });
    }
    if (path === "/.well-known/oauth-authorization-server") {
      const prefix = addressSet ? origin : "";
      return json(response, 200, {
        authorization_endpoint: `${prefix}/auth/authorize`,
        token_endpoint: `${prefix}/auth/token`,
        revocation_endpoint: `${prefix}/auth/revoke`,
        grant_types_supported: ["authorization_code", "refresh_token"],
        token_endpoint_auth_methods_supported: ["none"],
        client_id_metadata_document_supported: true,
        code_challenge_methods_supported: ["S256"],
        response_types_supported: ["code"],
        ...(addressSet ? { issuer: origin } : {}),
      });
    }
    if (path === "/api/mcp" && request.method === "POST") {
      response.writeHead(401, { "content-type": "text/plain" });
      return response.end("401: Unauthorized");
    }
    response.writeHead(path === "/api/mcp" ? 405 : 404);
    response.end();
  };
}

const unreadableInitialize: Answer = (request, response) => {
  if (request.url === "/api/mcp" && request.method === "POST")
    return json(response, 200, { jsonrpc: "2.0", id: 0, result: { unexpected: true } });
  response.writeHead(request.url === "/api/mcp" ? 405 : 404);
  response.end();
};

function httpConfig(url: string, headers: McpServerConfig["headers"]): McpServerConfig {
  return {
    id: "metadata-invalid",
    name: "metadata_invalid",
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url,
    headers,
  };
}

async function runCase(
  name: string,
  answer: Answer,
  expect: (result: Omit<Case, "name" | "failures">) => string[],
  headers: McpServerConfig["headers"] = [],
): Promise<Case> {
  const requests: string[] = [];
  const server = createServer((request, response) => {
    requests.push(`${request.method} ${request.url}`);
    answer(request, response, `http://127.0.0.1:${portOf(server)}`);
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const url = `http://127.0.0.1:${portOf(server)}/api/mcp`;
  const records = new Map<string, McpOAuthRecord>();
  const openedPages: string[] = [];
  const oauth = new McpOAuth({
    storage: {
      read: (resource) => records.get(resource) ?? null,
      write: (resource, record) => Effect.sync(() => void records.set(resource, record)),
      clear: (resource) => Effect.sync(() => void records.delete(resource)),
    },
    openExternal: async (page) => void openedPages.push(new URL(page).pathname),
    redirectUrl: "http://127.0.0.1:28417/mcp-auth",
    signInTimeoutMs: 1_500,
  });
  try {
    const authority = {
      accessToken: (resource: string) => oauth.accessToken(resource),
      signIn: (resource: string) => oauth.signIn(resource),
    };
    const { error } = await runCauseEffect(
      testMcpServer(httpConfig(url, headers), 10_000, undefined, authority, "here"),
    );
    const result = { error, openedPages, requests };
    return { name, ...result, failures: expect(result) };
  } finally {
    await runCauseEffect(oauth.close());
    server.close();
  }
}

async function main(): Promise<void> {
  await mkdir(out, { recursive: true });
  const metadataInvalid = sourceText("error.backend.mcpSignInMetadataInvalid");
  const incompatible = sourceText("error.backend.mcpServerIncompatible");
  const keyNotAccepted = sourceText("error.backend.mcpServerKeyNotAccepted");
  const cases = [
    await runCase("sign-in information with no issuer and relative addresses", homeAssistant(false), (result) => [
      ...(result.error === metadataInvalid ? [] : [`expected the sign-in information text, got: ${result.error}`]),
      ...(result.openedPages.length === 0 ? [] : ["a sign-in page opened"]),
    ]),
    await runCase("valid sign-in information", homeAssistant(true), (result) => [
      ...(result.openedPages.includes("/auth/authorize") ? [] : ["the sign-in page did not open"]),
      ...(result.error !== metadataInvalid ? [] : ["the sign-in information text showed for valid information"]),
    ]),
    await runCase(
      "sign-in information with no issuer and a key that the server refuses",
      homeAssistant(false),
      (result) => [...(result.error === keyNotAccepted ? [] : [`expected the refused key text, got: ${result.error}`])],
      [{ key: "Authorization", value: "Bearer refused-e2e-key" }],
    ),
    await runCase("unreadable initialize answer with sign-in", unreadableInitialize, (result) => [
      ...(result.error === incompatible ? [] : [`expected the incompatible server text, got: ${result.error}`]),
    ]),
  ];
  const report = { passed: cases.every((entry) => entry.failures.length === 0), cases };
  await writeFile(resolve(out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}

await main();
