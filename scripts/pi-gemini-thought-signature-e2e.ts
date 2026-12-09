import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer as createHttpServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { connect } from "node:net";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import type { AgentClient } from "../src/backend/agent-client";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/pi-gemini-thought-signature-e2e");
const PI_VERSION = process.env.OPENBOT_REAL_PI_VERSION ?? "1.8.0";
const PI =
  process.env.OPENBOT_REAL_PI_PATH ??
  join(homedir(), `.config/OpenBot/provider-runtimes/pi/linux-x64/${PI_VERSION}/bin/pi`);
const GEMINI_HOST = "generativelanguage.googleapis.com";
const MODEL = "gemini-3.8-flash";
const API_KEY = "gemini-e2e-key";
const SIGNATURE = "c2lnbmF0dXJlLWUyZQ==";
const NOTE = "The note says hello.";

interface SeenRequest {
  readonly path: string;
  readonly apiKeyHeader: string | null;
  readonly authorization: string | null;
  readonly thinkingConfig: unknown;
  readonly replayedSignatures: readonly unknown[];
  readonly functionResponses: number;
}

const report: {
  pi: string;
  passed: boolean;
  turnStatus: string | null;
  turnError: string | null;
  reply: string;
  requests: SeenRequest[];
  failures: string[];
  error?: string;
} = { pi: PI, passed: false, turnStatus: null, turnError: null, reply: "", requests: [], failures: [] };

const root = await mkdtemp(join(tmpdir(), "openbot-pi-gemini-"));
const clients: AgentClient[] = [];

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((done, fail) => {
    let text = "";
    request.setEncoding("utf8");
    request.on("data", (part) => {
      text += part;
    });
    request.on("end", () => done(text));
    request.on("error", fail);
  });
}

function parts(body: DynamicRecord): DynamicRecord[] {
  const contents = Array.isArray(body.contents) ? body.contents : [];
  return contents.flatMap((content) =>
    isDynamicRecord(content) && Array.isArray(content.parts) ? content.parts.filter(isDynamicRecord) : [],
  );
}

function header(request: IncomingMessage, name: string): string | null {
  const value = request.headers[name];
  return typeof value === "string" ? value : null;
}

function sse(response: ServerResponse, modelParts: readonly DynamicRecord[]): void {
  response.writeHead(200, { "content-type": "text/event-stream" });
  const event = {
    candidates: [{ index: 0, content: { role: "model", parts: modelParts }, finishReason: "STOP" }],
    usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 2, totalTokenCount: 12 },
    modelVersion: MODEL,
  };
  response.end(`data: ${JSON.stringify(event)}\r\n\r\n`);
}

async function answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const text = await readBody(request);
  const path = request.url ?? "";
  const body = JSON.parse(text);
  if (request.method !== "POST" || !path.includes(":streamGenerateContent") || !isDynamicRecord(body)) {
    response.writeHead(404).end();
    return;
  }
  const sent = parts(body);
  const functionCalls = sent.filter((part) => isDynamicRecord(part.functionCall));
  const generationConfig = isDynamicRecord(body.generationConfig) ? body.generationConfig : {};
  const seen: SeenRequest = {
    path,
    apiKeyHeader: header(request, "x-goog-api-key"),
    authorization: header(request, "authorization"),
    thinkingConfig: generationConfig.thinkingConfig ?? null,
    replayedSignatures: functionCalls.map((part) => part.thoughtSignature ?? null),
    functionResponses: sent.filter((part) => isDynamicRecord(part.functionResponse)).length,
  };
  report.requests.push(seen);
  if (seen.functionResponses === 0) {
    sse(response, [{ functionCall: { name: "read", args: { path: "note.txt" } }, thoughtSignature: SIGNATURE }]);
    return;
  }
  if (!seen.replayedSignatures.every((signature) => signature === SIGNATURE)) {
    response.writeHead(400, { "content-type": "application/json" });
    response.end(
      JSON.stringify({
        error: { code: 400, message: "Function call is missing a thought_signature in functionCall parts." },
      }),
    );
    return;
  }
  sse(response, [{ text: "Done." }]);
}

function makeCertificates(directory: string): { ca: string; key: string; cert: string } {
  const file = (name: string) => join(directory, name);
  const openssl = (args: string[]) => execFileSync("openssl", args, { stdio: "ignore" });
  openssl([
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-days",
    "1",
    "-subj",
    "/CN=OpenBot e2e CA",
    "-addext",
    "basicConstraints=critical,CA:TRUE",
    "-addext",
    "keyUsage=critical,keyCertSign",
    "-keyout",
    file("ca.key"),
    "-out",
    file("ca.pem"),
  ]);
  openssl([
    "req",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-subj",
    `/CN=${GEMINI_HOST}`,
    "-keyout",
    file("leaf.key"),
    "-out",
    file("leaf.csr"),
  ]);
  execFileSync("sh", ["-c", `printf 'subjectAltName=DNS:${GEMINI_HOST}\\n' > "$1"`, "sh", file("leaf.ext")]);
  openssl([
    "x509",
    "-req",
    "-days",
    "1",
    "-in",
    file("leaf.csr"),
    "-CA",
    file("ca.pem"),
    "-CAkey",
    file("ca.key"),
    "-CAcreateserial",
    "-extfile",
    file("leaf.ext"),
    "-out",
    file("leaf.pem"),
  ]);
  return { ca: file("ca.pem"), key: file("leaf.key"), cert: file("leaf.pem") };
}

function listen(server: { listen: (port: number, host: string, done: () => void) => unknown; address: () => unknown }) {
  return new Promise<number>((done, fail) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (address && typeof address === "object" && "port" in address && typeof address.port === "number")
        done(address.port);
      else fail(new Error("The server has no port."));
    });
  });
}

const certificateDirectory = join(root, "certificates");
await mkdir(certificateDirectory, { recursive: true });
const certificates = makeCertificates(certificateDirectory);
const gemini = createHttpsServer(
  { key: await readFile(certificates.key), cert: await readFile(certificates.cert) },
  (request, response) => {
    answer(request, response).catch((error: unknown) => {
      report.failures.push(`The fake Gemini API failed: ${String(error)}`);
      if (!response.headersSent) response.writeHead(500);
      response.end();
    });
  },
);
const proxy = createHttpServer((_request, response) => response.writeHead(405).end());

try {
  if (!existsSync(PI)) throw new Error(`No Pi binary at ${PI}. Set OPENBOT_REAL_PI_PATH.`);
  const geminiPort = await listen(gemini);
  proxy.on("connect", (request: IncomingMessage, socket, head: Buffer) => {
    if (request.url !== `${GEMINI_HOST}:443`) {
      socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
      return;
    }
    const upstream = connect(geminiPort, "127.0.0.1", () => {
      socket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      upstream.write(head);
      upstream.pipe(socket);
      socket.pipe(upstream);
    });
    upstream.on("error", () => socket.destroy());
    socket.on("error", () => upstream.destroy());
  });
  const proxyPort = await listen(proxy);
  const proxyUrl = `http://127.0.0.1:${proxyPort}`;
  process.env.HTTPS_PROXY = proxyUrl;
  process.env.https_proxy = proxyUrl;
  delete process.env.NO_PROXY;
  delete process.env.no_proxy;
  process.env.NODE_EXTRA_CA_CERTS = certificates.ca;
  process.env.HOME = join(root, "home");
  await mkdir(process.env.HOME, { recursive: true });
  const workspace = join(root, "workspace");
  await mkdir(join(workspace, "pi-agent"), { recursive: true });
  await writeFile(join(workspace, "note.txt"), `${NOTE}\n`);
  process.env.PI_CODING_AGENT_DIR = join(workspace, "pi-agent");

  const client = requireProviderDriver("pi").createClient(
    { executable: PI, version: PI_VERSION, source: "managed" },
    30_000,
    {
      apiKey: () => null,
      customProviders: () => [
        {
          id: "gemini",
          name: "Gemini",
          baseUrl: `https://${GEMINI_HOST}/v1beta/openai/`,
          apiKey: API_KEY,
          headers: [],
          harness: "pi",
          models: [{ id: MODEL, name: "Gemini Flash", reasoningEfforts: ["low", "high", "xhigh"] }],
        },
      ],
      mcpServers: () => [],
    },
  );
  clients.push(client);
  client.start();
  const thread = await startThread(client, { cwd: workspace });
  const turn = await runTurn(client, thread, {
    model: `gemini/${MODEL}`,
    effort: "xhigh",
    text: "Read note.txt.",
    timeoutMs: 120_000,
  });
  report.turnStatus = turn.status;
  report.turnError = turn.error;
  report.reply = turn.reply;

  const [first, second] = report.requests;
  if (!first) report.failures.push("Pi sent no request to the Gemini API address.");
  if (first && !first.path.startsWith(`/v1beta/models/${MODEL}:streamGenerateContent`))
    report.failures.push(`Pi used the path ${first.path}, not the native Gemini API.`);
  if (first && first.apiKeyHeader !== API_KEY) report.failures.push("Pi did not send the API key in x-goog-api-key.");
  if (first?.authorization) report.failures.push("Pi sent an Authorization header to the native Gemini API.");
  const thinkingLevel = isDynamicRecord(first?.thinkingConfig) ? first.thinkingConfig.thinkingLevel : null;
  if (first && thinkingLevel !== "HIGH")
    report.failures.push(`The xhigh effort became thinking level ${String(thinkingLevel)}, not HIGH.`);
  if (!second) report.failures.push("Pi sent no request after the tool call.");
  if (second && second.functionResponses === 0) report.failures.push("The second request has no tool result.");
  if (second && !second.replayedSignatures.includes(SIGNATURE))
    report.failures.push(`Pi replayed ${JSON.stringify(second.replayedSignatures)}, not the thought signature.`);
  if (turn.status !== "completed") report.failures.push(`The turn ended as ${turn.status}: ${turn.error ?? ""}`);
  if (!turn.reply.includes("Done.")) report.failures.push(`The reply is ${JSON.stringify(turn.reply)}.`);
  report.passed = report.failures.length === 0;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await stopClients(clients);
  proxy.close();
  gemini.close();
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
