import { createHash, randomBytes } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { mcpConfigIsValid, type SaveMcpServerInput } from "@openbot/contracts/ipc";
import { resolveLocale, translateFor } from "@openbot/i18n";
import { createOpenBotLogger, registerSecretValue } from "@openbot/logging";
import { Effect } from "effect";
import { z } from "zod";
import type { McpTaskGrant } from "../backend/agent/mcp-task-access";
import { readLimitedBody } from "../backend/limited-body";
import { type McpOperationError, mcpCall, mcpFailure, mcpSync } from "../backend/mcp-effects";
import { readBodyWithin } from "./http-body";

const INVITE = "/mcp/invite";
const AUTHORIZE = "/oauth/authorize";
const TOKEN = "/oauth/token";
const RESOURCE_METADATA = "/.well-known/oauth-protected-resource/mcp";
const SECRET = /^[\w-]{43}$/;
const tokenBody = z.object({ access_token: z.string().regex(SECRET), token_type: z.literal("Bearer") });

type Exchange =
  | { kind: "invite" }
  | { kind: "approval"; redirect: string }
  | { kind: "code"; redirect: string; challenge: string };
type Pending = (Exchange | { kind: "issuing" }) & { grant: McpTaskGrant; until: number; digest: string };
type Issue = (grant: McpTaskGrant, current: () => boolean) => Effect.Effect<string, McpOperationError>;

function digest(value: string) {
  return createHash("sha256").update(value).digest("base64url");
}

function json(response: ServerResponse, body: Record<string, string | boolean | number | string[]>, status = 200) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
  return true;
}

function unique(params: URLSearchParams) {
  return new Set(params.keys()).size === params.size;
}

function consent(response: ServerResponse, grant: McpTaskGrant, redirect: string, language?: string) {
  const locale = resolveLocale("system", language?.split(/[,;]/u)[0] ?? "en");
  const t = translateFor(locale);
  const display = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  response.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "content-security-policy": "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    "referrer-policy": "strict-origin",
    "x-content-type-options": "nosniff",
  });
  response.end(`<!doctype html><html lang="${locale}" dir="auto"><title>OpenBot MCP</title>
<h1>OpenBot MCP · ${t("prompt.approval.title.permissions")}</h1>
<p>${t("server.companySignIn.clientId")} · <bdi>${display(grant.name)}</bdi></p>
<p>${t("server.companySignIn.redirectUrl")} · <bdi>${display(redirect)}</bdi></p>
<p>${t("prompt.approval.permissions")} · <bdi>${display(grant.actions.join(", "))}</bdi></p>
<form method="post">
<label>${t("account.otp.label")} <input type="password" name="approval" autocomplete="one-time-code" required maxlength="43"></label>
<button name="decision" value="allow">${t("prompt.approval.allow")}</button>
<button name="decision" value="deny" formnovalidate>${t("prompt.approval.deny")}</button>
</form></html>`);
  return true;
}

export class OpenBotMcpRemote {
  readonly origin: string;
  readonly challenge: string;
  readonly #issue: Issue;
  readonly #pending = new Map<string, Pending>();

  static configure(origin: string, issue: Issue) {
    const url = URL.parse(origin);
    if (url?.protocol !== "https:" || url.origin !== origin || origin.length + INVITE.length > INPUT_LIMITS.mcpUrl) {
      createOpenBotLogger("openbot-mcp").warn("The OpenBot MCP HTTPS origin is invalid. Remote access stays off.");
      return undefined;
    }
    return new OpenBotMcpRemote(origin, issue);
  }

  private constructor(origin: string, issue: Issue) {
    this.origin = origin;
    this.challenge = `Bearer resource_metadata="${origin}${RESOURCE_METADATA}", scope="openbot"`;
    this.#issue = issue;
  }

  invite(grant: McpTaskGrant): string {
    return `${this.origin}${INVITE}#${this.#prepare(grant, { kind: "invite" })}`;
  }

  register(redirectUri: string, grant: McpTaskGrant): string {
    const url = new URL(redirectUri);
    const loopback = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (
      (!loopback && url.protocol !== "https:") ||
      url.username ||
      url.password ||
      redirectUri.includes("#") ||
      /[\s\\]/u.test(redirectUri) ||
      ["code", "state", "iss", "error"].some((key) => url.searchParams.has(key))
    )
      throw new Error("Invalid OpenBot MCP redirect.");
    return this.#prepare(grant, { kind: "approval", redirect: redirectUri });
  }

  invalidate(name: string) {
    this.#pending.delete(name);
  }

  #prepare(grant: McpTaskGrant, exchange: Exchange): string {
    const secret = randomBytes(32).toString("base64url");
    registerSecretValue(secret);
    const deadline = Date.now() + (exchange.kind === "code" ? 60_000 : 300_000);
    const until = grant.expiresAt === null ? deadline : Math.min(Date.parse(grant.expiresAt), deadline);
    this.#pending.set(grant.name, { ...exchange, grant, until, digest: digest(secret) });
    return secret;
  }

  readonly handle = Effect.fn("OpenBotMcpRemote.handle")(function* (
    this: OpenBotMcpRemote,
    request: IncomingMessage,
    response: ServerResponse,
  ) {
    const path = request.url?.split("?")[0];
    const resource = `${this.origin}/mcp`;
    response.setHeader("cache-control", "no-store");
    if (request.method === "GET") {
      if (path === RESOURCE_METADATA || path === "/.well-known/oauth-protected-resource")
        return json(response, { resource, authorization_servers: [this.origin], scopes_supported: ["openbot"] });
      if (path === "/.well-known/oauth-authorization-server")
        return json(response, {
          issuer: this.origin,
          authorization_endpoint: this.origin + AUTHORIZE,
          token_endpoint: this.origin + TOKEN,
          token_endpoint_auth_methods_supported: ["none"],
          code_challenge_methods_supported: ["S256"],
          response_types_supported: ["code"],
          grant_types_supported: ["authorization_code"],
          scopes_supported: ["openbot"],
          authorization_response_iss_parameter_supported: true,
        });
    }
    if (path !== AUTHORIZE && path !== TOKEN && path !== INVITE) return false;
    const invalid = () => json(response, { error: "invalid_request" }, 400);
    const denied = () => json(response, { error: "invalid_grant" }, 400);
    let form = new URLSearchParams();
    if (request.method === "POST") {
      if (path === AUTHORIZE && request.headers.origin !== this.origin)
        return json(response, { error: "access_denied" }, 403);
      if (!/^application\/x-www-form-urlencoded(?:;|$)/i.test(request.headers["content-type"] ?? "")) return invalid();
      const body = yield* mcpCall(() => readBodyWithin(request, 8192));
      if (!body) return invalid();
      form = new URLSearchParams(body.toString("utf8"));
      if (!unique(form)) return invalid();
    } else if (path !== AUTHORIZE || request.method !== "GET") return invalid();

    for (const [name, pending] of this.#pending) if (!(pending.until > Date.now())) this.invalidate(name);
    if (path === AUTHORIZE) {
      const query = new URL(request.url ?? "", this.origin).searchParams;
      const client = query.get("client_id") ?? "";
      const pending = this.#pending.get(client);
      const challenge = query.get("code_challenge") ?? "";
      if (
        !unique(query) ||
        pending?.kind !== "approval" ||
        query.get("redirect_uri") !== pending.redirect ||
        query.get("response_type") !== "code" ||
        query.get("resource") !== resource ||
        (query.get("scope") ?? "openbot") !== "openbot" ||
        query.get("code_challenge_method") !== "S256" ||
        !SECRET.test(challenge) ||
        query.has("request_uri") ||
        query.has("request")
      )
        return invalid();
      if (request.method === "GET")
        return consent(response, pending.grant, pending.redirect, request.headers["accept-language"]);
      const redirect = new URL(pending.redirect);
      const state = query.get("state");
      if (state !== null) redirect.searchParams.set("state", state);
      redirect.searchParams.set("iss", this.origin);
      const owner = digest(form.get("approval") ?? "") === pending.digest;
      if (form.get("decision") === "deny") {
        if (owner) this.invalidate(client);
        redirect.searchParams.set("error", "access_denied");
      } else {
        if (form.get("decision") !== "allow" || !owner) return denied();
        redirect.searchParams.set(
          "code",
          this.#prepare(pending.grant, { kind: "code", redirect: pending.redirect, challenge }),
        );
      }
      response.writeHead(303, { location: redirect.href, "referrer-policy": "no-referrer" });
      response.end();
      return true;
    }

    let pending: Pending | undefined;
    if (path === INVITE) {
      const proof = digest(form.get("invite") ?? "");
      pending = [...this.#pending.values()].find((item) => item.kind === "invite" && item.digest === proof);
      if (!pending) return denied();
    } else {
      pending = this.#pending.get(form.get("client_id") ?? "");
      const verifier = form.get("code_verifier") ?? "";
      if (
        pending?.kind !== "code" ||
        form.get("grant_type") !== "authorization_code" ||
        form.get("resource") !== resource ||
        form.get("redirect_uri") !== pending.redirect ||
        digest(form.get("code") ?? "") !== pending.digest ||
        !/^[\w.~-]{43,128}$/.test(verifier) ||
        digest(verifier) !== pending.challenge ||
        form.has("client_secret") ||
        request.headers.authorization
      )
        return denied();
    }
    if (pending.kind === "code" && pending.grant.expiresAt === null) return denied();
    const issuing: Pending = { ...pending, kind: "issuing" };
    const name = issuing.grant.name;
    this.#pending.set(name, issuing);
    const current = () => this.#pending.get(name) === issuing && issuing.until > Date.now();
    const token = yield* this.#issue(issuing.grant, current).pipe(
      Effect.orElseSucceed(() => null),
      Effect.ensuring(
        Effect.sync(() => {
          if (this.#pending.get(name) === issuing) this.invalidate(name);
        }),
      ),
    );
    const { expiresAt } = pending.grant;
    const expires = expiresAt === null ? null : Math.floor((Date.parse(expiresAt) - Date.now()) / 1000);
    if (!token || (expires !== null && expires <= 0)) return denied();
    registerSecretValue(token);
    return json(response, {
      access_token: token,
      token_type: "Bearer",
      ...(expires === null ? {} : { expires_in: expires }),
      scope: "openbot",
    });
  }).bind(this);
}

export const redeemOpenBotMcpInvite = Effect.fn("redeemOpenBotMcpInvite")(function* (
  link: string,
  name: string,
): Effect.fn.Return<SaveMcpServerInput, McpOperationError> {
  const failure = () => mcpFailure(new Error("MCP invite unavailable."));
  const url = URL.parse(link);
  if (
    url?.protocol !== "https:" ||
    link !== url.origin + INVITE + url.hash ||
    !SECRET.test(url.hash.slice(1)) ||
    url.origin.length + INVITE.length > INPUT_LIMITS.mcpUrl
  )
    return yield* Effect.fail(failure());
  const config: SaveMcpServerInput["config"] = {
    id: "",
    name,
    url: `${url.origin}/mcp`,
    enabled: false,
    transport: "http",
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    headers: [],
  };
  if (!mcpConfigIsValid(config)) return yield* Effect.fail(failure());
  const response = yield* Effect.tryPromise({
    try: (signal) =>
      fetch(url.origin + INVITE, {
        method: "POST",
        redirect: "error",
        body: new URLSearchParams({ invite: url.hash.slice(1) }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
      }),
    catch: failure,
  });
  const body = yield* readLimitedBody(response, 4096, failure);
  if (!response.ok) return yield* Effect.fail(failure());
  const parsed = yield* mcpSync(() => tokenBody.parse(JSON.parse(body.toString("utf8")))).pipe(
    Effect.mapError(failure),
  );
  registerSecretValue(parsed.access_token);
  config.headers.push({ key: "Authorization", value: `Bearer ${parsed.access_token}` });
  return { config };
});
