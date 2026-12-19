import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { isRecord } from "../../../src/backend/protocol";
import { type AcpError, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

interface StoredSession {
  sessionId: string;
  cwd: string;
}

const state = process.env.FAKE_STATE ?? "";
const sessionsFile = join(state, "sessions.json");
const migrateSkipFile = join(state, "migrate-skip.json");
const refuseResumeFile = join(state, "refuse-resume.json");
const MODEL = "kimi-for-coding";
const KIMI_CODE_SESSION = /^(?:session|ses)_/u;

function readJsonArray(path: string): unknown[] {
  if (!existsSync(path)) return [];
  const value = JSON.parse(readFileSync(path, "utf8"));
  return Array.isArray(value) ? value : [];
}

function storedSession(value: unknown): StoredSession | null {
  if (!isRecord(value) || typeof value.sessionId !== "string" || typeof value.cwd !== "string") return null;
  return { sessionId: value.sessionId, cwd: value.cwd };
}

function sessions(): StoredSession[] {
  return readJsonArray(sessionsFile).flatMap((value) => storedSession(value) ?? []);
}

function saveSessions(next: readonly StoredSession[]): void {
  writeFileSync(sessionsFile, JSON.stringify(next));
}

const version = process.env.FAKE_KIMI_VERSION;
if (!version) throw new Error("Missing test Kimi version.");
const kimiCode = Number.parseInt(version, 10) >= 2;
const args = process.argv.slice(2);

function visibleSessions(): StoredSession[] {
  return sessions().filter((session) => KIMI_CODE_SESSION.test(session.sessionId) === kimiCode);
}

function kimiCodeCredentialsSaved(): boolean {
  return existsSync(join(process.env.KIMI_CODE_HOME ?? join(homedir(), ".kimi-code"), "credentials", "kimi-code.json"));
}

function migrate(): void {
  const skip = new Set(readJsonArray(migrateSkipFile).filter((value) => typeof value === "string"));
  const known = sessions();
  const ids = new Set(known.map((session) => session.sessionId));
  const moved = known
    .filter((session) => !KIMI_CODE_SESSION.test(session.sessionId) && !skip.has(session.sessionId))
    .map((session) => ({ ...session, sessionId: `ses_${session.sessionId}` }))
    .filter((session) => !ids.has(session.sessionId));
  saveSessions([...known, ...moved]);
  logEntry({ event: "migrate", version, moved: moved.map((session) => session.sessionId) });
}

function unknownSession(sessionId: string): AcpError {
  return kimiCode
    ? { code: -32602, message: `Invalid params: Unknown sessionId: ${sessionId}`, data: { sessionId } }
    : { code: -32602, message: "Invalid params", data: { session_id: "Session not found" } };
}

function models() {
  return { availableModels: [{ modelId: MODEL, name: "Kimi for Coding" }], currentModelId: MODEL };
}

function restore(request: AcpRequest, reply: (result: unknown) => void, fail: (error: AcpError) => void): void {
  const sessionId = request.params.sessionId ?? "";
  const refused = readJsonArray(refuseResumeFile).includes(sessionId);
  if (!refused && visibleSessions().some((session) => session.sessionId === sessionId)) reply({ models: models() });
  else fail(unknownSession(sessionId));
}

function promptText(request: AcpRequest): string {
  return (request.params.prompt ?? []).map((block) => block.text ?? "").join("\n");
}

if (args.includes("--version")) {
  process.stdout.write(kimiCode ? `${version}\n` : `kimi, version ${version}\n`);
  process.exit(0);
}

if (args[0] === "logout") {
  if (kimiCode) process.exit(2);
  logEntry({ event: "cli-logout", version });
  process.exit(0);
}

if (args[0] === "migrate") {
  if (!kimiCode || args[1] !== "--run") process.exit(2);
  if (existsSync(join(state, "migrate-fails"))) process.exit(1);
  migrate();
  process.exit(0);
}

logEntry({ event: "acp", version, kimiCodeCredentials: kimiCodeCredentialsSaved() });

serveFakeAcpAgent(
  {
    initialize: (request, peer) =>
      peer.reply(request, {
        protocolVersion: 1,
        agentInfo: { name: kimiCode ? "Kimi Code CLI" : "Kimi CLI", version },
        agentCapabilities: {
          ...(kimiCode ? { auth: { logout: {} } } : {}),
          loadSession: true,
          promptCapabilities: { image: true, audio: false, embeddedContext: true },
          sessionCapabilities: kimiCode ? { list: {}, resume: {}, close: {}, delete: {} } : { list: {}, resume: {} },
          mcpCapabilities: { http: true, sse: true },
        },
        authMethods: [],
      }),
    logout: (request, peer) => peer.reply(request, {}),
    "session/new": (request, peer) => {
      const sessionId = kimiCode ? `session_${randomUUID()}` : randomUUID();
      saveSessions([...sessions(), { sessionId, cwd: request.params.cwd ?? "" }]);
      peer.reply(request, { sessionId, models: models() });
    },
    "session/load": (request, peer) =>
      restore(
        request,
        (result) => peer.reply(request, result),
        (error) => peer.fail(request, error),
      ),
    "session/resume": (request, peer) =>
      restore(
        request,
        (result) => peer.reply(request, result),
        (error) => peer.fail(request, error),
      ),
    "session/list": (request, peer) =>
      peer.reply(request, {
        sessions: visibleSessions()
          .filter((session) => !request.params.cwd || session.cwd === request.params.cwd)
          .map((session) => ({ ...session, title: "Chat", updatedAt: new Date().toISOString() })),
        nextCursor: null,
      }),
    "session/prompt": (request, peer) => {
      peer.say(request.params.sessionId, "Done.");
      peer.reply(request, { stopReason: "end_turn" });
    },
  },
  {
    onRequest: (request) =>
      logEntry({
        event: "request",
        version,
        method: request.method,
        sessionId: request.params.sessionId ?? null,
        ...(request.method === "session/prompt" ? { prompt: promptText(request) } : {}),
      }),
  },
);
