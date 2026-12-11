import { writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { app, session } from "electron";
import { createReasoningProbe } from "../src/main/model-reasoning-probe";
import { probeModels } from "../src/main/model-server-probe";
import { sessionNetFetch } from "../src/main/session-net-fetch";

const PROXIED_HOST = "models.proxy-e2e.test";
const PROBE_TIMEOUT_MS = 5_000;

function argument(name: string): string {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`));
  if (!value) throw new Error(`Missing --${name}=`);
  return value.slice(name.length + 3);
}

function answer(path: string, response: ServerResponse): void {
  if (path.includes("/redirect/")) {
    response.writeHead(302, { Location: `http://${PROXIED_HOST}/elsewhere` });
    response.end();
    return;
  }
  const body = path.endsWith("/v1/models")
    ? { data: [{ id: "proxied-model" }] }
    : path.endsWith("/api/version")
      ? { version: "0.9.0" }
      : path.endsWith("/api/show")
        ? { capabilities: ["completion"] }
        : null;
  response.writeHead(body ? 200 : 404, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body ?? {}));
}

async function listen(record: string[], pathOf: (request: IncomingMessage) => string): Promise<number> {
  const server = createServer((request, response) => {
    const path = pathOf(request);
    record.push(request.url ?? "");
    answer(path, response);
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("The test server has no port");
  return address.port;
}

function settle<A, E extends { message: string }>(effect: Effect.Effect<A, E>) {
  return Effect.runPromise(
    effect.pipe(
      Effect.map((value) => ({ ok: true as const, value })),
      Effect.catch((error) => Effect.succeed({ ok: false as const, error: error.message })),
    ),
  );
}

process.stdout.on("error", () => undefined);
process.stderr.on("error", () => undefined);
app.setPath("userData", argument("user-data"));

app.whenReady().then(async () => {
  const proxied: string[] = [];
  const direct: string[] = [];
  const proxyPort = await listen(proxied, (request) => new URL(request.url ?? "/", `http://${PROXIED_HOST}`).pathname);
  const directPort = await listen(direct, (request) => request.url ?? "/");
  await session.defaultSession.setProxy({ proxyRules: `127.0.0.1:${proxyPort}` });
  const proxiedTarget = { baseUrl: `http://${PROXIED_HOST}/v1`, apiKey: null, headers: [] };
  const redirectTarget = { baseUrl: `http://${PROXIED_HOST}/redirect/v1`, apiKey: null, headers: [] };
  const reasoning = createReasoningProbe(sessionNetFetch);
  const report = {
    proxiedWithSessionFetch: await settle(probeModels(proxiedTarget, PROBE_TIMEOUT_MS, sessionNetFetch)),
    proxiedWithNodeFetch: await settle(probeModels(proxiedTarget, PROBE_TIMEOUT_MS)),
    redirectWithSessionFetch: await settle(probeModels(redirectTarget, PROBE_TIMEOUT_MS, sessionNetFetch)),
    redirectMessage: sourceText("error.provider.discoveryRedirect", { host: PROXIED_HOST }),
    loopbackWithSessionFetch: await settle(
      probeModels(
        { baseUrl: `http://127.0.0.1:${directPort}/v1`, apiKey: null, headers: [] },
        PROBE_TIMEOUT_MS,
        sessionNetFetch,
      ),
    ),
    reasoningThroughProxy: await Effect.runPromise(reasoning(proxiedTarget, ["proxied-model"])),
    reasoningAfterRedirect: await Effect.runPromise(reasoning(redirectTarget, ["proxied-model"])),
    proxied,
    direct,
  };
  writeFileSync(argument("result"), `${JSON.stringify(report, null, 2)}\n`);
  app.exit(0);
});
