import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import { resolve } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { McpOAuth, type McpOAuthRecord } from "../src/backend/mcp-oauth-provider";
import { inspectMcpServer, type McpSignInPlace } from "../src/backend/mcp-probe";

const out = resolve(import.meta.dirname, "../.openbot-build/mcp-cloudflare-block-page-e2e");

const CLOUDFLARE_BLOCK_PAGE = `<!DOCTYPE html>
<html class="no-js" lang="en-US">
<head>
<title>Attention Required! | Cloudflare</title>
<meta charset="UTF-8" />
<link rel="stylesheet" id="cf_styles-css" href="/cdn-cgi/styles/cf.errors.css" />
</head>
<body>
<div id="cf-wrapper">
<div id="cf-error-details" class="cf-error-details-wrapper">
<div class="cf-wrapper cf-header cf-error-overview">
<h1 data-translate="block_headline">Sorry, you have been blocked</h1>
<h2 class="cf-subheadline"><span data-translate="unable_to_access">You are unable to access</span> example.com</h2>
</div>
<div class="cf-section cf-wrapper">
<h2 data-translate="blocked_why_headline">Why have I been blocked?</h2>
<p data-translate="blocked_why_detail">This website is using a security service to protect itself from online attacks.</p>
</div>
</div>
</div>
</body>
</html>`;

const ORIGIN_FORBIDDEN_PAGE = `<!DOCTYPE html>
<html><head><title>403 Forbidden</title></head>
<body><h1>403 Forbidden</h1><p>A valid API key is required.</p>
<script src="/cdn-cgi/challenge-platform/scripts/jsd/main.js"></script>
</body></html>`;

const CLOUDFLARE_HEADERS = { server: "cloudflare", "cf-ray": "e2e0000000000000-FRA" };

type Reply = (response: ServerResponse, origin: string) => void;

const replies = {
  cloudflareBlockPage: (response) => {
    response.writeHead(403, { ...CLOUDFLARE_HEADERS, "content-type": "text/html; charset=UTF-8" });
    response.end(CLOUDFLARE_BLOCK_PAGE);
  },
  originHtmlForbidden: (response) => {
    response.writeHead(403, { ...CLOUDFLARE_HEADERS, "content-type": "text/html; charset=UTF-8" });
    response.end(ORIGIN_FORBIDDEN_PAGE);
  },
  jsonForbidden: (response) => {
    response.writeHead(403, { ...CLOUDFLARE_HEADERS, "content-type": "application/json" });
    response.end(JSON.stringify({ error: "forbidden" }));
  },
  bearerChallenge: (response, origin) => {
    response.writeHead(401, {
      ...CLOUDFLARE_HEADERS,
      "content-type": "text/html; charset=UTF-8",
      "www-authenticate": `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"`,
    });
    response.end("<html><body>Unauthorized</body></html>");
  },
} satisfies Record<string, Reply>;

type ReplyName = keyof typeof replies;

interface CaseSpec {
  name: string;
  reply: ReplyName;
  signInPlace: McpSignInPlace | null;
  withSignIn: boolean;
  error: string;
  needs: string | null;
  discovery: boolean;
}

const BLOCKS_NETWORK = sourceText("error.backend.mcpServerBlocksNetwork", { host: "127.0.0.1" });
const CREDENTIALS = sourceText("error.backend.mcpServerHttpCredentials", { status: 403 });

const specs: CaseSpec[] = [
  {
    name: "Cloudflare block page, key test",
    reply: "cloudflareBlockPage",
    signInPlace: null,
    withSignIn: false,
    error: BLOCKS_NETWORK,
    needs: null,
    discovery: false,
  },
  {
    name: "Cloudflare block page, first setup with sign-in lookup",
    reply: "cloudflareBlockPage",
    signInPlace: "here",
    withSignIn: false,
    error: BLOCKS_NETWORK,
    needs: null,
    discovery: false,
  },
  {
    name: "Cloudflare block page, test of a saved sign-in server",
    reply: "cloudflareBlockPage",
    signInPlace: "here",
    withSignIn: true,
    error: BLOCKS_NETWORK,
    needs: null,
    discovery: false,
  },
  {
    name: "origin HTML 403 behind Cloudflare keeps the key text",
    reply: "originHtmlForbidden",
    signInPlace: "here",
    withSignIn: false,
    error: CREDENTIALS,
    needs: "key",
    discovery: true,
  },
  {
    name: "JSON 403 keeps the key text",
    reply: "jsonForbidden",
    signInPlace: null,
    withSignIn: false,
    error: CREDENTIALS,
    needs: "key",
    discovery: false,
  },
  {
    name: "Bearer challenge keeps the sign-in request",
    reply: "bearerChallenge",
    signInPlace: "here",
    withSignIn: false,
    error: sourceText("error.backend.mcpSignInRequired"),
    needs: "sign_in",
    discovery: false,
  },
];

interface CaseResult {
  name: string;
  error: string | null;
  needs: string | null;
  requests: string[];
  pagesOpened: number;
  failures: string[];
}

function httpConfig(url: string): McpServerConfig {
  return {
    id: "cloudflare-block-page",
    name: "cloudflare-block-page",
    enabled: true,
    transport: "http",
    url,
    headers: [],
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
  };
}

async function runCase(spec: CaseSpec): Promise<CaseResult> {
  const requests: string[] = [];
  const server = createServer((request, response) => {
    requests.push(`${request.method} ${request.url}`);
    request.resume();
    if (request.url === "/mcp") {
      replies[spec.reply](response, `http://${request.headers.host}`);
      return;
    }
    response.writeHead(404, { "content-type": "text/plain" });
    response.end("not found");
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const url = `http://127.0.0.1:${address.port}/mcp`;
  const records = new Map<string, McpOAuthRecord>();
  const pagesOpened: string[] = [];
  const oauth = new McpOAuth({
    storage: {
      read: (resource) => records.get(resource) ?? null,
      write: (resource, record) => Effect.sync(() => void records.set(resource, record)),
      clear: (resource) => Effect.sync(() => void records.delete(resource)),
    },
    openExternal: async (page) => {
      pagesOpened.push(page);
    },
    redirectUrl: "http://127.0.0.1:28417/mcp-auth",
    signInTimeoutMs: 5_000,
  });
  const authority = spec.withSignIn
    ? {
        accessToken: (resource: string) => oauth.accessToken(resource),
        signIn: (resource: string) => oauth.signIn(resource),
      }
    : undefined;
  try {
    const outcome = await runCauseEffect(
      inspectMcpServer(httpConfig(url), 10_000, undefined, authority, spec.signInPlace),
    );
    const failures: string[] = [];
    if (outcome.error !== spec.error)
      failures.push(`error ${JSON.stringify(outcome.error)} !== ${JSON.stringify(spec.error)}`);
    if (outcome.needs !== spec.needs) failures.push(`needs ${outcome.needs} !== ${spec.needs}`);
    const discovered = requests.some((line) => line.includes("/.well-known/"));
    if (discovered !== spec.discovery) failures.push(`discovery ${discovered} !== ${spec.discovery}`);
    if (pagesOpened.length > 0) failures.push(`${pagesOpened.length} sign-in pages opened`);
    return {
      name: spec.name,
      error: outcome.error,
      needs: outcome.needs,
      requests,
      pagesOpened: pagesOpened.length,
      failures,
    };
  } finally {
    await new Promise<void>((done) => server.close(() => done()));
  }
}

const cases: CaseResult[] = [];
for (const spec of specs) cases.push(await runCase(spec));
const failures = cases.flatMap((result) => result.failures.map((failure) => `${result.name}: ${failure}`));
const report = { passed: failures.length === 0, cases, failures };
await mkdir(out, { recursive: true });
await writeFile(resolve(out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!report.passed) process.exitCode = 1;
