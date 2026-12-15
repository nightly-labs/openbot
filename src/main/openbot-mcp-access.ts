import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { request } from "node:http";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { McpManagementInput, McpManagementState } from "@openbot/contracts/openbot-mcp";
import { redactText, registerSecretValue, toLogValue } from "@openbot/logging";
import { Effect, Semaphore } from "effect";
import { z } from "zod";
import {
  grantSchema,
  type McpTaskGrant,
  mcpActions,
  mcpEligible,
  mcpTaskSenderId,
} from "../backend/agent/mcp-task-access";
import { writeFileAtomically } from "../backend/atomic-json-file";
import { mcpCall, mcpFailure, mcpSync, toMcpOperationError } from "../backend/mcp-effects";
import { OpenBotMcpRemote, redeemOpenBotMcpInvite } from "./openbot-mcp-remote";
import type { OpenBotMcpOptions } from "./openbot-mcp-tools";

export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
type Approval = McpManagementState["approvals"][number] & { key: string; decision?: boolean };
const eventSchema = z.object({ at: z.string(), name: z.string(), action: z.string(), outcome: z.string() });
const privateFile = { mode: 0o600, flag: "wx" };
const invalid = () => mcpFailure(new Error("MCP access denied"));

function optionalFile(path: string) {
  return mcpCall(async () => {
    try {
      return await readFile(path, "utf8");
    } catch (cause) {
      if (cause instanceof Error && "code" in cause && cause.code === "ENOENT") return null;
      throw cause;
    }
  });
}

function probe(port: number, token: string, origin?: string) {
  return Effect.callback<boolean>((resume) => {
    const finish = (ok: boolean) => resume(Effect.succeed(ok));
    const req = request(
      {
        host: "127.0.0.1",
        port,
        path: "/mcp",
        method: "POST",
        headers: {
          host: origin ? new URL(origin).host : `127.0.0.1:${port}`,
          authorization: `Bearer ${token}`,
          accept: "application/json, text/event-stream",
          "content-type": "application/json",
        },
      },
      (response) => {
        const chunks: Buffer[] = [];
        response.on("error", () => finish(false));
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () => {
          try {
            const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
            finish(response.statusCode === 200 && Array.isArray(body.result?.tools) && body.result.tools.length > 0);
          } catch {
            finish(false);
          }
        });
      },
    );
    req.on("error", () => finish(false));
    req.end(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }));
    return Effect.sync(() => {
      req.destroy();
    });
  }).pipe(Effect.timeoutOrElse({ duration: 5000, orElse: () => Effect.succeed(false) }));
}

export class McpAccess {
  readonly writes = Semaphore.makeUnsafe(1);
  readonly #logWrites = Semaphore.makeUnsafe(1);
  readonly #approvals = new Map<string, Approval>();
  readonly remote?: OpenBotMcpRemote;
  readonly root: string;
  readonly options: OpenBotMcpOptions;

  constructor(root: string, options: OpenBotMcpOptions) {
    this.root = root;
    this.options = options;
    const origin = options.publicOrigin;
    if (origin)
      this.remote = OpenBotMcpRemote.configure(origin, (grant, current) =>
        this.writes.withPermit(Effect.suspend(() => (current() ? this.#exchange(grant) : Effect.fail(invalid())))),
      );
  }

  readonly #exchange = Effect.fn("McpAccess.exchange")(function* (this: McpAccess, grant: McpTaskGrant) {
    const previous = yield* this.#existing(grant.name);
    if (!previous || !isDeepStrictEqual(grant, previous.grant) || Date.parse(grant.expiresAt) <= Date.now())
      return yield* invalid();
    const token = randomBytes(32).toString("base64url");
    registerSecretValue(token);
    yield* mcpCall(() => unlink(previous.path));
    yield* writeFileAtomically(join(this.root, "clients", grant.name), token).pipe(toMcpOperationError);
    yield* mcpCall(() =>
      writeFile(
        join(this.root, "grants", `${digest(token)}.json`),
        JSON.stringify({ ...grant, remote: true, remoteOrigin: this.remote?.origin }),
        privateFile,
      ),
    );
    return token;
  }).bind(this);

  readonly #existing = Effect.fn("McpAccess.existing")(function* (this: McpAccess, name: string) {
    if (!grantSchema.shape.name.safeParse(name).success) return yield* invalid();
    const token = (yield* optionalFile(join(this.root, "clients", name)))?.trim();
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
    const key = digest(token);
    const path = join(this.root, "grants", `${key}.json`);
    const file = yield* optionalFile(path);
    if (!file) return null;
    const grant = yield* mcpSync(() => grantSchema.parse(JSON.parse(file)));
    if (grant.name !== name) return yield* invalid();
    return { path, grant, senderId: mcpTaskSenderId(key), token };
  }).bind(this);

  usage(senderId: string) {
    const deliveries = this.options.mailbox.deliveriesForMember(senderId);
    let used = 0,
      active = 0,
      costUsd = 0;
    let unknown = false;
    const turns = new Set<string>();
    for (const entry of deliveries) {
      if (Date.now() - Date.parse(entry.createdAt) < 3600000) used++;
      if (["queued", "starting", "running"].includes(entry.status)) active++;
      if (!entry.turnId) continue;
      const key = JSON.stringify([entry.recipientAgentId, entry.turnId]);
      if (turns.has(key)) continue;
      turns.add(key);
      const cost = this.options.cost?.(entry.recipientAgentId, entry.turnId, entry.createdAt);
      if (cost == null) unknown = true;
      else costUsd += cost;
    }
    return { used, active, costUsd, unknown };
  }

  review(name: string, action: string, key: string, input: unknown) {
    for (const [id, entry] of this.#approvals) {
      if (Date.parse(entry.expiresAt) <= Date.now()) {
        this.#approvals.delete(id);
        continue;
      }
      if (entry.key !== key) continue;
      if (entry.decision === true) {
        this.#approvals.delete(id);
        return null;
      }
      return entry.decision === false ? "denied" : "approval_required";
    }
    if (this.#approvals.size >= 100) return "too_many_requests";
    const summary = JSON.stringify(toLogValue(input));
    if (summary.length > 32000) return "request_too_large";
    const id = randomUUID();
    this.#approvals.set(id, { id, key, name, action, summary, expiresAt: new Date(Date.now() + 600000).toISOString() });
    return "approval_required";
  }

  readonly #activity = Effect.fn("McpAccess.activity")(function* (this: McpAccess) {
    const file = yield* optionalFile(join(this.root, "activity.json"));
    return yield* mcpSync(() => z.array(eventSchema).parse(JSON.parse(file ?? "[]")));
  }).bind(this);

  audit(name: string, action: string, outcome: string) {
    const path = join(this.root, "activity.json");
    return this.#logWrites.withPermit(
      this.#activity().pipe(
        Effect.flatMap((events) => {
          events.unshift({
            at: new Date().toISOString(),
            name,
            action: redactText(action).slice(0, 128) || "unknown",
            outcome,
          });
          return writeFileAtomically(path, JSON.stringify(events.slice(0, 200)));
        }),
      ),
    );
  }

  readonly manage = Effect.fn("McpAccess.manage")(function* (
    this: McpAccess,
    input: McpManagementInput,
    start: () => Effect.Effect<number, unknown>,
  ) {
    const clients = join(this.root, "clients");
    const state: McpManagementState = {
      grants: [],
      actions: [...mcpActions],
      agents: this.options.agents
        .listAgents()
        .filter(mcpEligible)
        .map(({ id, name }) => ({ id, name: redactText(name) })),
      approvals: [],
      activity: [],
    };
    if (this.remote) state.publicOrigin = this.remote.origin;
    if (this.options.resources)
      state.resources = this.options
        .resources()
        .slice(0, 2000)
        .map((item) => ({ ...item, name: redactText(item.name || item.id).slice(0, 1024) }));
    if (input.action === "create") {
      const { action, redirectUri, ...settings } = input;
      const grant = yield* mcpSync(() => grantSchema.parse(settings));
      if (
        (redirectUri && !this.remote) ||
        Date.parse(grant.expiresAt) <= Date.now() ||
        grant.agentIds.some((id) => !state.agents.some((agent) => agent.id === id))
      )
        return yield* invalid();
      const grants = join(this.root, "grants");
      yield* mcpCall(async () => {
        for (const dir of [this.root, clients, grants]) await mkdir(dir, { recursive: true, mode: 0o700 });
        try {
          await writeFile(join(this.root, "port"), "28418", privateFile);
        } catch (error) {
          if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
        }
      });
      const port = yield* start();
      if (!port || (yield* this.#existing(grant.name))) return yield* invalid();
      const token = randomBytes(32).toString("base64url");
      const client = join(clients, grant.name);
      const file = join(grants, `${digest(token)}.json`);
      yield* mcpCall(() => writeFile(client, token, privateFile));
      yield* mcpCall(() => writeFile(file, JSON.stringify(grant), privateFile)).pipe(
        Effect.onError(() => mcpCall(() => unlink(client)).pipe(Effect.ignore)),
      );
      if (redirectUri && this.remote) {
        const remote = this.remote;
        const code = yield* mcpSync(() => remote.register(redirectUri, grant)).pipe(
          Effect.onError(() =>
            mcpCall(async () => {
              await unlink(file);
              await unlink(client);
            }).pipe(Effect.ignore),
          ),
        );
        state.config = JSON.stringify({ url: `${remote.origin}/mcp`, clientId: grant.name, code }, null, 2);
      } else {
        const cli = this.options.cli ?? resolve("resources/cli/openbot-mcp.mjs");
        state.config = JSON.stringify(
          {
            mcpServers: {
              [`openbot-${grant.name}`]: {
                command: "node",
                args: [cli, "serve", grant.name],
                env: { OPENBOT_MCP_DIR: this.root },
              },
            },
          },
          null,
          2,
        );
      }
    } else if (input.action === "redeem") {
      if (!this.options.savePeer) return yield* invalid();
      const config = yield* redeemOpenBotMcpInvite(input.invite, `peer-${randomUUID().slice(0, 8)}`);
      yield* this.options.savePeer(config);
    } else if (input.action === "decide") {
      const approval = this.#approvals.get(input.id);
      if (!approval || approval.decision !== undefined || Date.parse(approval.expiresAt) <= Date.now())
        return yield* invalid();
      approval.decision = input.approved;
      yield* this.audit(approval.name, approval.action, input.approved ? "approved" : "denied");
    } else if (input.action !== "list") {
      const entry = yield* this.#existing(input.name);
      if (!entry) return yield* invalid();
      const { path, grant } = entry;
      if (input.action === "test") {
        const port = yield* start();
        state.test =
          !!port &&
          (!grant.remote || (!!this.remote && grant.remoteOrigin === this.remote.origin)) &&
          grant.agentIds.every((id) => state.agents.some((agent) => agent.id === id)) &&
          (yield* probe(port, entry.token, grant.remoteOrigin));
      } else if (input.action === "invite") {
        const remote = this.remote;
        if (!remote || grant.remote || Date.parse(grant.expiresAt) <= Date.now()) return yield* invalid();
        state.invite = yield* mcpSync(() => remote.invite(grant));
      } else {
        this.remote?.invalidate(input.name);
        for (const [id, value] of this.#approvals) if (value.name === input.name) this.#approvals.delete(id);
        if (input.action === "renew") {
          if (Date.parse(input.expiresAt) <= Date.now()) return yield* invalid();
          const renewed = yield* mcpSync(() => grantSchema.parse({ ...grant, expiresAt: input.expiresAt }));
          yield* writeFileAtomically(path, JSON.stringify(renewed));
        } else {
          yield* mcpCall(() => unlink(path));
          yield* mcpCall(() => unlink(join(clients, input.name)));
        }
      }
    }
    if ("name" in input) yield* this.audit(input.name, input.action, "ok");
    const names = yield* mcpCall(async () => {
      try {
        return await readdir(clients);
      } catch (error) {
        if (error instanceof Error && "code" in error && error.code === "ENOENT") return [];
        throw error;
      }
    });
    for (const name of names) {
      if (!grantSchema.shape.name.safeParse(name).success) continue;
      const entry = yield* this.#existing(name);
      if (!entry) continue;
      const { used, costUsd, unknown } = this.usage(entry.senderId);
      const { remoteOrigin: _origin, ...grant } = entry.grant;
      state.grants.push({ ...grant, used, ...(unknown ? {} : { costUsd }) });
    }
    state.approvals = [...this.#approvals.values()]
      .filter((item) => item.decision === undefined && Date.parse(item.expiresAt) > Date.now())
      .map(({ key, ...item }) => item);
    state.activity = yield* this.#activity();
    return state;
  }).bind(this);

  readonly previous = Effect.fn("McpAccess.previous")(function* (this: McpAccess, key: string) {
    const value = yield* optionalFile(join(this.root, "requests", key));
    if (!value) return null;
    return yield* mcpSync(() =>
      z.object({ hash: z.string(), receipt: z.string().optional(), done: z.boolean() }).parse(JSON.parse(value)),
    );
  }).bind(this);

  record(key: string, hash: string, done: boolean, receipt?: string) {
    return writeFileAtomically(join(this.root, "requests", key), JSON.stringify({ hash, done, receipt }), {
      createDirectory: true,
    });
  }
}
