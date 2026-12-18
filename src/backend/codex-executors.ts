import { lstatSync, readFileSync } from "node:fs";
import { createConnection, createServer, type Socket } from "node:net";
import { isAbsolute, join } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { getArray, getRecord, getString, isRecord, type ResponseDecoder } from "./protocol";
import { ProviderClientOperationError } from "./provider-client-effects";

type Send = <T>(
  method: string,
  params: unknown,
  decoder: ResponseDecoder<T>,
  timeoutMs: number,
) => Effect.Effect<T, ProviderClientOperationError>;
const unavailable = () =>
  new ProviderClientOperationError({ cause: new Error(sourceText("error.agent.executorUnavailable")) });
const raw = (value: unknown) => value;
const workspace = "/work";

function selected(thread: unknown, owner: string) {
  const choices = getArray(thread, "environments");
  if (choices.length !== 1) return false;
  const choice = choices[0];
  return (
    isRecord(choice) &&
    choice.environmentId === owner &&
    choice.cwd === workspace &&
    Array.isArray(choice.runtimeWorkspaceRoots) &&
    choice.runtimeWorkspaceRoots.length === 1 &&
    choice.runtimeWorkspaceRoots[0] === workspace
  );
}

export class CodexExecutors {
  readonly #owners = new Map<string, string | null>();
  readonly #registrations = new Map<string, Effect.Effect<void, ProviderClientOperationError>>();
  readonly #close = new Set<() => void>();
  #stopped = false;
  constructor(
    readonly directory: string,
    readonly version: string | undefined,
  ) {}
  forget(threadId: string) {
    this.#owners.delete(threadId);
  }
  stop() {
    this.#stopped = true;
    for (const close of this.#close) close();
    this.#close.clear();
  }
  readonly #listen = Effect.fn("CodexExecutors.listen")(function* (this: CodexExecutors, path: string) {
    return yield* Effect.callback<{ port: number; close: () => void }, ProviderClientOperationError>((resume) => {
      const connections = new Set<Socket>();
      const listener = createServer((client) => {
        const remote = createConnection(path);
        const end = () => {
          client.destroy();
          remote.destroy();
          connections.delete(client);
        };
        connections.add(client);
        client.on("error", end).on("close", end);
        remote.on("error", end).on("close", end);
        client.pipe(remote).pipe(client);
      });
      listener.maxConnections = 8;
      const close = () => {
        if (!this.#close.delete(close)) return;
        listener.close();
        for (const socket of connections) socket.destroy();
      };
      this.#close.add(close);
      listener.on("error", () => {
        close();
        resume(Effect.fail(unavailable()));
      });
      listener.listen(0, "127.0.0.1", () => {
        const address = listener.address();
        if (this.#stopped || !address || typeof address === "string") {
          close();
          resume(Effect.fail(unavailable()));
          return;
        }
        resume(Effect.succeed({ port: address.port, close }));
      });
      return Effect.sync(close);
    });
  });
  readonly #register = Effect.fn("CodexExecutors.register")(function* (
    this: CodexExecutors,
    owner: string,
    send: Send,
  ) {
    const local = yield* send("environment/status", { environmentId: "local" }, raw, 5000);
    if (getString(local, "status") !== "unknown" || this.#stopped) return yield* unavailable();
    const path = join(this.directory, owner);
    const token = yield* Effect.try({
      try: () => {
        const file = `${path}.token`;
        const folder = lstatSync(this.directory);
        if (!folder.isDirectory() || folder.uid !== 0 || (folder.mode & 0o027) !== 0) throw unavailable();
        const info = lstatSync(file);
        const socket = lstatSync(`${path}.sock`);
        if (
          info.uid !== process.getuid?.() ||
          !info.isFile() ||
          (info.mode & 0o077) !== 0 ||
          info.size !== 64 ||
          !socket.isSocket() ||
          socket.uid !== info.uid ||
          (socket.mode & 0o077) !== 0
        )
          throw unavailable();
        return readFileSync(file, "utf8");
      },
      catch: unavailable,
    });
    if (!/^[a-f0-9]{64}$/.test(token)) return yield* unavailable();
    const { port, close } = yield* this.#listen(`${path}.sock`);
    if (this.#stopped) return yield* unavailable();
    yield* send(
      "environment/add",
      { environmentId: owner, execServerUrl: `ws://127.0.0.1:${port}`, authBearerToken: token, connectTimeoutMs: 3000 },
      raw,
      8000,
    ).pipe(
      Effect.mapError(unavailable),
      Effect.onError(() => Effect.sync(close)),
    );
  });
  readonly request = Effect.fn("CodexExecutors.request")(function* <T>(
    this: CodexExecutors,
    method: string,
    params: unknown,
    decoder: ResponseDecoder<T>,
    timeout: number,
    send: Send,
  ) {
    if (!isRecord(params) || this.#stopped || !isAbsolute(this.directory) || this.version !== "0.174.0")
      return yield* unavailable();
    const { executorAgentId: owner, cwd: _cwd, runtimeWorkspaceRoots: _roots, ...rest } = params;
    const id = getString(params, "threadId");
    if (
      method === "thread/start" &&
      params.ephemeral === true &&
      params.sandbox === "read-only" &&
      params.approvalPolicy === "never" &&
      Array.isArray(params.dynamicTools) &&
      params.dynamicTools.length === 0
    ) {
      const result = yield* send(method, { ...rest, environments: [] }, raw, timeout);
      const thread = getRecord(result, "thread");
      const key = getString(thread, "id");
      if (!key || !thread || !Array.isArray(thread.environments) || thread.environments.length !== 0)
        return yield* unavailable();
      if (this.#owners.has(key)) return yield* unavailable();
      this.#owners.set(key, null);
      return yield* Effect.try({ try: () => decoder(result), catch: unavailable });
    }
    if (
      method === "turn/start" &&
      id &&
      this.#owners.get(id) === null &&
      owner === undefined &&
      params.sandboxPolicy === undefined
    ) {
      return yield* send(method, { ...rest, environments: [] }, decoder, timeout);
    }
    if (typeof owner !== "string" || !/^agent-[0-9a-f-]{36}$/.test(owner)) return yield* unavailable();
    const environments = [{ environmentId: owner, cwd: workspace, runtimeWorkspaceRoots: [workspace] }];
    if (id && this.#owners.has(id) && this.#owners.get(id) !== owner) return yield* unavailable();
    const read = Effect.fn("CodexExecutors.read")(function* (threadId: string) {
      const result = yield* send("thread/read", { threadId, includeTurns: false }, raw, 5000);
      const thread = getRecord(result, "thread");
      if (!selected(thread, owner) || getString(thread, "id") !== threadId) return yield* unavailable();
    });
    if (method === "turn/start") {
      if (!id || this.#owners.get(id) !== owner || getString(params.sandboxPolicy, "type") !== "workspaceWrite")
        return yield* unavailable();
      yield* read(id);
      if (this.#stopped || this.#owners.get(id) !== owner) return yield* unavailable();
      return yield* send(
        method,
        { ...rest, environments, sandboxPolicy: { type: "externalSandbox", networkAccess: "restricted" } },
        decoder,
        timeout,
      );
    }
    if (params.sandbox !== "workspace-write" || (method === "thread/resume" && !id)) return yield* unavailable();
    let registration = this.#registrations.get(owner);
    if (!registration) {
      registration = yield* Effect.cached(
        this.#register(owner, send).pipe(Effect.onError(() => Effect.sync(() => this.#registrations.delete(owner)))),
      );
      this.#registrations.set(owner, registration);
    }
    yield* registration;
    if (this.#stopped) return yield* unavailable();
    const result = yield* send(method, method === "thread/start" ? { ...rest, environments } : rest, raw, timeout);
    const thread = getRecord(result, "thread");
    const threadId = getString(thread, "id");
    if (!threadId || !thread || (id && threadId !== id) || this.#stopped) return yield* unavailable();
    if (method === "thread/resume") {
      if (!Array.isArray(thread.environments) || (thread.environments.length && !selected(thread, owner)))
        return yield* unavailable();
      yield* send("thread/settings/update", { threadId, environments }, raw, 5000);
      yield* read(threadId);
    } else if (!selected(thread, owner)) return yield* unavailable();
    if (this.#stopped || (this.#owners.has(threadId) && this.#owners.get(threadId) !== owner))
      return yield* unavailable();
    this.#owners.set(threadId, owner);
    return yield* Effect.try({ try: () => decoder(result), catch: unavailable });
  });
}
