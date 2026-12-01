import { lstat } from "node:fs/promises";
import { request as httpRequest } from "node:http";
import { dirname, isAbsolute, join, resolve } from "node:path";
import type { TeamRole } from "@openbot/contracts/ipc";
import { Effect, Result } from "effect";
import { isLocalDevelopmentApi } from "./remote-server-urls";
import { RemoteWorkflowError, remoteCall, remoteDecode } from "./remote-service-effects";

const CONTROL_SOCKET_FILE = "control.sock";
const USER_DAEMON_RUNTIME_SUBDIR = "openbot";
const DEFAULT_PROBE_TIMEOUT_MS = 1_500;
const DEFAULT_CONNECT_TIMEOUT_MS = 15_000;
const MAX_RESPONSE_BYTES = 16_384;

export interface LocalDaemonClientEnvironment {
  socketPath: string;
  targetUserDataPath: string;
}

export interface LocalDaemonConnection {
  serverId: string;
  serverName: string;
  apiUrl: string;
  fingerprint: string;
  publicKey: string;
  username: string;
  sessionToken: string;
  role: TeamRole;
}

export interface ControlSocketResponse {
  status: number;
  lines: Record<string, string>;
}

export function localDaemonClientUserDataPath(userDataPath: string): string {
  return `${resolve(userDataPath)}-client`;
}

export function resolveLocalDaemonSocketCandidates(environment: NodeJS.ProcessEnv): string[] {
  const candidates: string[] = [];
  const add = (directory: string) => {
    const trimmed = directory.trim();
    if (!isAbsolute(trimmed)) return;
    const candidate = join(trimmed, CONTROL_SOCKET_FILE);
    if (!candidates.includes(candidate)) candidates.push(candidate);
  };
  const explicitDirectory = environment.OPENBOT_SERVER_CONTROL_DIR?.trim() ?? "";
  if (explicitDirectory) add(explicitDirectory);
  const runtimeDirectory = environment.XDG_RUNTIME_DIR?.trim() ?? "";
  if (isAbsolute(runtimeDirectory)) {
    add(join(runtimeDirectory, USER_DAEMON_RUNTIME_SUBDIR));
    add(runtimeDirectory);
  }
  return candidates;
}

export function parseServerControlLines(body: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const rawLine of body.split(/\r?\n/u)) {
    const separator = rawLine.indexOf("=");
    if (separator <= 0) continue;
    const key = rawLine.slice(0, separator).trim();
    const value = rawLine.slice(separator + 1).trim();
    if (key) result[key] = value;
  }
  return result;
}

async function verifyPrivateSocket(socketPath: string, uid: number | undefined): Promise<boolean> {
  try {
    const directory = await lstat(dirname(socketPath));
    if (!directory.isDirectory()) return false;
    if (uid !== undefined && directory.uid !== uid) return false;
    if ((directory.mode & 0o077) !== 0) return false;
    const socket = await lstat(socketPath);
    if (!socket.isSocket()) return false;
    if (uid !== undefined && socket.uid !== uid) return false;
    if ((socket.mode & 0o077) !== 0) return false;
    return true;
  } catch {
    return false;
  }
}

export async function requestControlSocket(
  socketPath: string,
  method: "GET" | "POST",
  path: string,
  options: { timeoutMs?: number; uid?: number } = {},
): Promise<ControlSocketResponse | null> {
  const uid = options.uid ?? process.getuid?.();
  if (!(await verifyPrivateSocket(socketPath, uid))) return null;
  const timeoutMs = options.timeoutMs ?? DEFAULT_PROBE_TIMEOUT_MS;
  return await new Promise<ControlSocketResponse | null>((resolvePromise) => {
    let settled = false;
    const finish = (value: ControlSocketResponse | null) => {
      if (settled) return;
      settled = true;
      resolvePromise(value);
    };
    const req = httpRequest(
      {
        socketPath,
        method,
        path,
        timeout: timeoutMs,
      },
      (res) => {
        const chunks: Buffer[] = [];
        let total = 0;
        res.on("data", (chunk: Buffer) => {
          total += chunk.length;
          if (total > MAX_RESPONSE_BYTES) {
            req.destroy();
            finish(null);
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          finish({ status: res.statusCode ?? 0, lines: parseServerControlLines(text) });
        });
        res.on("error", () => finish(null));
      },
    );
    req.on("timeout", () => {
      req.destroy();
      finish(null);
    });
    req.on("error", () => finish(null));
    req.end();
  });
}

export async function detectLocalDaemonClient(options: {
  environment: NodeJS.ProcessEnv;
  platform: NodeJS.Platform;
  targetUserDataPath: string;
  explicitConnect: boolean;
  uid?: number;
  timeoutMs?: number;
}): Promise<LocalDaemonClientEnvironment | null> {
  if (options.platform !== "linux") return null;
  const resolvedTarget = resolve(options.targetUserDataPath);
  const candidates = resolveLocalDaemonSocketCandidates(options.environment);
  for (const socketPath of candidates) {
    const response = await requestControlSocket(socketPath, "GET", "/v1/status", {
      timeoutMs: options.timeoutMs,
      uid: options.uid,
    });
    if (response?.status !== 200) continue;
    const daemonUserData = response.lines.user_data;
    if (options.explicitConnect || (daemonUserData && resolve(daemonUserData) === resolvedTarget)) {
      return { socketPath, targetUserDataPath: resolvedTarget };
    }
  }
  return null;
}

function parseTeamRole(value: string | undefined): TeamRole {
  if (value === "owner" || value === "admin" || value === "member") return value;
  return "owner";
}

export function decodeLocalDaemonConnection(lines: Record<string, string>): LocalDaemonConnection | null {
  const serverId = lines.server_id?.trim() ?? "";
  const serverName = lines.server_name?.trim() ?? "";
  const apiUrl = lines.api_url?.trim() ?? "";
  const fingerprint = lines.fingerprint?.trim() ?? "";
  const publicKeyB64 = lines.public_key_b64?.trim() ?? "";
  const publicKey = publicKeyB64
    ? Buffer.from(publicKeyB64, "base64").toString("utf8")
    : (lines.public_key?.trim() ?? "");
  const username = lines.username?.trim() ?? "";
  const sessionToken = lines.session_token?.trim() ?? "";
  if (!serverId || !serverName || !apiUrl || !fingerprint || !publicKey.trim() || !username || !sessionToken)
    return null;
  if (!isLocalDevelopmentApi(apiUrl)) return null;
  return {
    serverId,
    serverName,
    apiUrl,
    fingerprint,
    publicKey,
    username,
    sessionToken,
    role: parseTeamRole(lines.role),
  };
}

export const requestLocalDaemonConnection = Effect.fn("LocalDaemonClient.requestConnection")(function* (
  socketPath: string,
  options: { uid?: number; timeoutMs?: number } = {},
): Effect.fn.Return<LocalDaemonConnection, RemoteWorkflowError> {
  const response = yield* remoteCall(() => requestControlSocket(socketPath, "POST", "/v1/local-connect", options));
  if (!response)
    return yield* new RemoteWorkflowError({ cause: new Error("The local OpenBot daemon did not answer.") });
  if (response.status !== 200) {
    const message = response.lines.message || response.lines.error || `HTTP ${response.status}`;
    return yield* new RemoteWorkflowError({ cause: new Error(message) });
  }
  const connection = yield* remoteDecode(() => decodeLocalDaemonConnection(response.lines));
  if (!connection) {
    return yield* new RemoteWorkflowError({
      cause: new Error("The local OpenBot daemon returned an invalid loopback connection."),
    });
  }
  return connection;
});

export interface ConnectLocalDaemonOptions {
  socketPath: string;
  connect: (connection: LocalDaemonConnection) => Effect.Effect<unknown, RemoteWorkflowError>;
  uid?: number;
  timeoutMs?: number;
  pollIntervalMs?: number;
}

export const connectLocalDaemonWithRetry = Effect.fn("LocalDaemonClient.connectWithRetry")(function* (
  options: ConnectLocalDaemonOptions,
): Effect.fn.Return<LocalDaemonConnection, RemoteWorkflowError> {
  const deadline = Date.now() + (options.timeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS);
  const pollIntervalMs = options.pollIntervalMs ?? 300;
  let lastError: RemoteWorkflowError = new RemoteWorkflowError({
    cause: new Error("The local OpenBot daemon did not become ready in time."),
  });
  while (Date.now() < deadline) {
    const attempt = yield* Effect.gen(function* () {
      const connection = yield* requestLocalDaemonConnection(options.socketPath, { uid: options.uid });
      yield* options.connect(connection);
      return connection;
    }).pipe(Effect.result);
    if (Result.isSuccess(attempt)) return attempt.success;
    lastError = attempt.failure;
    yield* Effect.sleep(pollIntervalMs);
  }
  return yield* lastError;
});
