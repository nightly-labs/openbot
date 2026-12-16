import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:https";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { z } from "zod";
import { grantSchema } from "../src/backend/agent/mcp-task-access";
import { listenLoopbackExact } from "../src/main/listen-loopback";
import { OpenBotMcpRemote, redeemOpenBotMcpInvite } from "../src/main/openbot-mcp-remote";

const out = resolve(import.meta.dirname, "../.openbot-build/openbot-mcp-remote-e2e");

async function check(directory: string) {
  const grant = grantSchema.parse({
    name: "editor",
    agentIds: ["agent-review"],
    actions: ["tasks"],
    expiresAt: new Date(Date.now() + 3600000).toISOString(),
  });
  const issued: string[] = [];
  const issue = () =>
    Effect.sync(() => {
      const token = randomBytes(32).toString("base64url");
      issued.push(token);
      return token;
    });
  const server = createServer({
    key: await readFile(join(directory, "key.pem")),
    cert: await readFile(join(directory, "cert.pem")),
  });
  const port = await listenLoopbackExact(server, () => new Error("Missing test port."), 0);
  const origin = `https://127.0.0.1:${port}`;
  const remote = OpenBotMcpRemote.configure(origin, issue);
  assert.ok(remote);
  server.on("request", (request, response) => {
    void Effect.runPromise(remote.handle(request, response)).then(
      (handled) => {
        if (!handled) response.writeHead(404).end();
      },
      () => response.destroy(),
    );
  });
  const report: string[] = [];
  const verify = (condition: boolean, label: string) => {
    assert.ok(condition, label);
    report.push(label);
  };
  try {
    assert.equal(OpenBotMcpRemote.configure("http://example.org", issue), undefined);
    const invite = remote.invite({ ...grant, expiresAt: null });
    const redeem = (link: string) => Effect.runPromise(Effect.option(redeemOpenBotMcpInvite(link, "review")));
    const attempts = await Promise.all([redeem(invite), redeem(invite)]);
    const accepted = attempts.find((attempt) => attempt._tag === "Some");
    assert.ok(accepted);
    verify(
      issued.length === 1 && attempts.some((attempt) => attempt._tag === "None"),
      "Concurrent redemption issues one credential.",
    );
    const { config } = accepted.value;
    verify(
      !config.enabled && config.url === `${origin}/mcp` && config.headers[0]?.value === `Bearer ${issued[0]}`,
      "The invite installs a disabled connection at the issuer.",
    );
    verify((await redeem(invite))._tag === "None", "The invite works once.");
    const revoked = remote.invite(grant);
    remote.invalidate(grant.name);
    verify((await redeem(revoked))._tag === "None", "Revocation blocks unused invites.");
    const stale = remote.invite({ ...grant, expiresAt: new Date(0).toISOString() });
    verify((await redeem(stale))._tag === "None", "A grant that expired cannot issue a token.");
    verify((await redeem(invite.replace("https:", "http:")))._tag === "None", "Redemption requires HTTPS.");

    const resource = `${origin}/mcp`;
    const metadata = await fetch(`${origin}/.well-known/oauth-protected-resource/mcp`);
    const discovery = z
      .object({ resource: z.string(), authorization_servers: z.array(z.string()) })
      .parse(await metadata.json());
    verify(
      discovery.resource === resource && discovery.authorization_servers[0] === origin,
      "Resource metadata identifies the issuer.",
    );
    const endpoints = z
      .object({ authorization_endpoint: z.string(), token_endpoint: z.string() })
      .parse(await (await fetch(`${origin}/.well-known/oauth-authorization-server`)).json());
    const redirect = "http://127.0.0.1:28417/callback";
    assert.throws(() => remote.register("http://example.org/callback", grant));
    const firstApproval = remote.register(redirect, grant);
    const verifier = randomBytes(32).toString("base64url");
    const authorize = (changes = {}) =>
      endpoints.authorization_endpoint +
      "?" +
      new URLSearchParams({
        response_type: "code",
        client_id: grant.name,
        redirect_uri: redirect,
        state: "opaqueState",
        resource,
        scope: "openbot",
        code_challenge_method: "S256",
        code_challenge: createHash("sha256").update(verifier).digest("base64url"),
        ...changes,
      });
    const post = (url: string, fields: Record<string, string>, from = origin) =>
      fetch(url, {
        method: "POST",
        redirect: "manual",
        headers: { origin: from },
        body: new URLSearchParams(fields),
      });
    verify(
      (await fetch(authorize({ redirect_uri: `${redirect}2` }))).status === 400,
      "The callback must match exactly.",
    );
    verify((await fetch(authorize({ code_challenge_method: "plain" }))).status === 400, "PKCE requires S256.");
    verify((await fetch(authorize())).status === 200, "The server requests consent.");
    await post(authorize(), { decision: "deny", approval: firstApproval });
    verify(
      (await post(authorize(), { decision: "allow", approval: firstApproval })).status === 400,
      "An owner denial invalidates the approval.",
    );
    const approval = remote.register(redirect, grant);
    verify(
      (await post(authorize(), { decision: "allow", approval }, "https://example.org")).status === 403,
      "The consent form requires the issuer origin.",
    );
    verify(
      (await post(authorize(), { decision: "allow", approval: "bad" })).status === 400,
      "The client ID alone cannot authorize an app.",
    );
    const denied = await post(authorize(), { decision: "deny" });
    verify(
      new URL(denied.headers.get("location") ?? "").searchParams.get("error") === "access_denied",
      "Deny returns no code.",
    );
    const approvals = await Promise.all([
      post(authorize(), { decision: "allow", approval }),
      post(authorize(), { decision: "allow", approval }),
    ]);
    const result = approvals.find((item) => item.status === 303);
    assert.ok(result);
    verify(
      approvals.some((item) => item.status === 400),
      "Concurrent approvals issue one code.",
    );
    const callback = new URL(result.headers.get("location") ?? "");
    const code = callback.searchParams.get("code");
    assert.ok(code);
    verify(
      callback.searchParams.get("state") === "opaqueState" && callback.searchParams.get("iss") === origin,
      "The callback preserves state and identifies the issuer.",
    );
    verify((await post(authorize(), { decision: "allow", approval })).status === 400, "The owner approval works once.");
    const exchange = (changes = {}) =>
      post(endpoints.token_endpoint, {
        grant_type: "authorization_code",
        client_id: grant.name,
        redirect_uri: redirect,
        code,
        code_verifier: verifier,
        resource,
        ...changes,
      });
    verify(
      (await exchange({ code_verifier: randomBytes(32).toString("base64url") })).status === 400,
      "A different verifier cannot use this code.",
    );
    verify((await exchange({ resource: origin })).status === 400, "The token request must name the same resource.");
    const access = z
      .object({ access_token: z.string(), expires_in: z.number().positive() })
      .parse(await (await exchange()).json());
    verify(access.access_token === issued[1] && access.expires_in <= 3600, "The token lasts no longer than the grant.");
    verify((await exchange()).status === 400 && issued.length === 2, "A code can issue only one token.");
    await writeFile(join(out, "report.json"), JSON.stringify({ passed: true, checks: report }, null, 2));
    process.stdout.write(`OpenBot MCP remote · ${report.length} checks passed.\n`);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

if (process.argv[2] === "--remote-mcp-check" && process.argv[3]) await check(process.argv[3]);
else {
  await mkdir(out, { recursive: true });
  const directory = await mkdtemp(join(out, "test-"));
  try {
    const certificate = join(directory, "cert.pem");
    const config = join(directory, "openssl.cnf");
    await writeFile(
      config,
      "[req]\ndistinguished_name=subject\nx509_extensions=ext\n[subject]\n[ext]\nsubjectAltName=IP:127.0.0.1\n",
    );
    execFileSync(
      "openssl",
      [
        "req",
        "-x509",
        "-newkey",
        "rsa:2048",
        "-nodes",
        "-days",
        "1",
        "-subj",
        "/CN=127.0.0.1",
        "-config",
        config,
        "-keyout",
        join(directory, "key.pem"),
        "-out",
        certificate,
      ],
      { stdio: "ignore" },
    );
    execFileSync("node", ["--import", "tsx", import.meta.filename, "--remote-mcp-check", directory], {
      env: { ...process.env, NODE_EXTRA_CA_CERTS: certificate },
      stdio: "inherit",
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
