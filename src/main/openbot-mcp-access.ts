import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { McpManagementInput, McpManagementState } from "@openbot/contracts/openbot-mcp";
import { redactText, registerSecretValue } from "@openbot/logging";
import { Effect, Semaphore } from "effect";
import { z } from "zod";
import {
  grantSchema,
  type McpTaskGrant,
  mcpActions,
  mcpEligible,
  mcpGrantExpired,
  mcpTaskSenderId,
} from "../backend/agent/mcp-task-access";
import { writeFileAtomically } from "../backend/atomic-json-file";
import { mcpCall, mcpFailure, mcpSync, toMcpOperationError } from "../backend/mcp-effects";
import { OpenBotMcpRemote, redeemOpenBotMcpInvite } from "./openbot-mcp-remote";
import type { OpenBotMcpOptions } from "./openbot-mcp-tools";

export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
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

export class McpAccess {
  readonly writes = Semaphore.makeUnsafe(1);
  readonly #logWrites = Semaphore.makeUnsafe(1);
  readonly remote: OpenBotMcpRemote | undefined;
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
    if (!previous || !isDeepStrictEqual(grant, previous.grant) || mcpGrantExpired(grant)) return yield* invalid();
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
    return { path, grant, senderId: mcpTaskSenderId(key) };
  }).bind(this);

  readonly upgradeKeys = Effect.fn("McpAccess.upgradeKeys")(function* (this: McpAccess) {
    const names = yield* mcpCall(() => readdir(join(this.root, "clients"))).pipe(Effect.orElseSucceed(() => []));
    for (const name of names) {
      const entry = yield* this.#existing(name).pipe(Effect.orElseSucceed(() => null));
      if (!entry) continue;
      const { grant, path } = entry;
      if (grant.expiresAt === null || grant.oauth || grant.actions.includes("review") || mcpGrantExpired(grant))
        continue;
      yield* writeFileAtomically(path, JSON.stringify({ ...grant, expiresAt: null }));
    }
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
      activity: [],
    };
    if (this.remote) state.publicOrigin = this.remote.origin;
    if (this.options.resources)
      state.resources = this.options
        .resources()
        .slice(0, 2000)
        .map((item) => ({ ...item, name: redactText(item.name || item.id).slice(0, 1024) }));
    if (input.action === "create") {
      const { action, redirectUri, remoteKey, ...settings } = input;
      if ((remoteKey && redirectUri) || ((remoteKey || redirectUri) && !this.remote)) return yield* invalid();
      const grant = yield* mcpSync(() =>
        grantSchema.parse({
          ...settings,
          ...(redirectUri
            ? { oauth: true, expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString() }
            : { expiresAt: null }),
          ...(remoteKey ? { remote: true, remoteOrigin: this.remote?.origin } : {}),
        }),
      );
      if (
        grant.actions.includes("review") ||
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
      registerSecretValue(token);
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
        state.connection = { url: `${grant.remoteOrigin ?? `http://127.0.0.1:${port}`}/mcp`, apiKey: token };
      }
      if (!redirectUri && !remoteKey) {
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
    } else if (input.action !== "list") {
      const entry = yield* this.#existing(input.name);
      if (!entry) return yield* invalid();
      const { path, grant } = entry;
      if (input.action === "invite") {
        const remote = this.remote;
        if (!remote || grant.remote || grant.expiresAt !== null) return yield* invalid();
        state.invite = yield* mcpSync(() => remote.invite(grant));
      } else if (input.action === "revoke") {
        this.remote?.invalidate(input.name);
        yield* mcpCall(() => unlink(path));
        yield* mcpCall(() => unlink(join(clients, input.name)));
      } else return yield* invalid();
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
      const { agentIds, actions, resourceIds, runsPerHour, expiresAt, remote, budgetUsd, maxConcurrent } = entry.grant;
      state.grants.push({
        name,
        agentIds,
        actions,
        resourceIds,
        runsPerHour,
        expiresAt,
        used,
        ...(remote ? { remote } : {}),
        ...(budgetUsd === undefined ? {} : { budgetUsd }),
        ...(maxConcurrent === undefined ? {} : { maxConcurrent }),
        ...(unknown ? {} : { costUsd }),
      });
    }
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
