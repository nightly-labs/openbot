import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { createServer as createNetServer } from "node:net";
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

function canListen(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = createNetServer();
    probe.once("error", () => resolve(false));
    probe.listen(port, "127.0.0.1", () => probe.close(() => resolve(true)));
  });
}

async function freeLoopbackPort(first: number): Promise<number> {
  for (let port = first; port < first + 100; port++) if (await canListen(port)) return port;
  return first;
}
const eventSchema = z.object({ at: z.string(), name: z.string(), action: z.string(), outcome: z.string() });
const linkSchema = z.strictObject({
  hostId: z.string().regex(/^[A-Za-z0-9-]{1,64}$/),
  name: z.string().min(1).max(256),
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});
const linkActions = mcpActions.filter((action) => action !== "delegate");

const mcpLinkGrantName = (hostId: string) => `link-${digest(hostId).slice(0, 24)}`;

function linkServerName(name: string): string {
  const trimmed = name.trim().slice(0, 80);
  return trimmed.toLowerCase() === "openbot" || !trimmed ? "OpenBot server" : trimmed;
}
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

function grantAddress(url: string | null, config: string | null) {
  return { ...(url ? { url } : {}), ...(config ? { config } : {}) };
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

  readonly #prepare = Effect.fn("McpAccess.prepare")(function* (this: McpAccess) {
    yield* mcpCall(async () => {
      for (const dir of [this.root, join(this.root, "clients"), join(this.root, "grants")])
        await mkdir(dir, { recursive: true, mode: 0o700 });
      try {
        await writeFile(join(this.root, "port"), String(await freeLoopbackPort(28418)), privateFile);
      } catch (error) {
        if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
      }
    });
  }).bind(this);

  readonly #writeGrant = Effect.fn("McpAccess.writeGrant")(function* (this: McpAccess, grant: McpTaskGrant) {
    const token = randomBytes(32).toString("base64url");
    registerSecretValue(token);
    const client = join(this.root, "clients", grant.name);
    const file = join(this.root, "grants", `${digest(token)}.json`);
    yield* mcpCall(() => writeFile(client, token, privateFile));
    yield* mcpCall(() => writeFile(file, JSON.stringify(grant), privateFile)).pipe(
      Effect.onError(() => mcpCall(() => unlink(client)).pipe(Effect.ignore)),
    );
    return { token, client, file };
  }).bind(this);

  readonly #link = Effect.fn("McpAccess.link")(function* (this: McpAccess, hostId: string) {
    const file = yield* optionalFile(join(this.root, "links", `${hostId}.json`));
    if (!file) return null;
    return yield* mcpSync(() => linkSchema.parse(JSON.parse(file)));
  }).bind(this);

  readonly #links = Effect.fn("McpAccess.links")(function* (this: McpAccess) {
    const names = yield* mcpCall(async () => {
      try {
        return await readdir(join(this.root, "links"));
      } catch (error) {
        if (error instanceof Error && "code" in error && error.code === "ENOENT") return [];
        throw error;
      }
    });
    const links: z.output<typeof linkSchema>[] = [];
    for (const name of names) {
      if (!name.endsWith(".json")) continue;
      const link = yield* this.#link(name.slice(0, -5)).pipe(Effect.orElseSucceed(() => null));
      if (link) links.push(link);
    }
    return links;
  }).bind(this);

  linkToken(hostId: string) {
    return this.#link(hostId).pipe(
      Effect.map((link) => link?.token ?? null),
      Effect.orElseSucceed(() => null),
    );
  }

  linkGrant(hostId: string) {
    return this.#existing(mcpLinkGrantName(hostId)).pipe(
      Effect.map((entry) => (entry?.grant.peerHostId === hostId ? entry : null)),
      Effect.orElseSucceed(() => null),
    );
  }

  readonly #setLink = Effect.fn("McpAccess.setLink")(function* (
    this: McpAccess,
    input: Extract<McpManagementInput, { action: "link" | "unlink" }>,
    start: () => Effect.Effect<number, unknown>,
  ) {
    const own = this.options.hostId?.();
    const { savePeer, removeServer, listServers } = this.options;
    if (!own || own === input.peerHostId || !savePeer || !removeServer || !listServers || !this.options.linkRequest)
      return yield* invalid();
    const name = mcpLinkGrantName(input.peerHostId);
    const path = join(this.root, "links", `${input.peerHostId}.json`);
    const incoming = yield* this.#existing(name);
    const outgoing = yield* this.#link(input.peerHostId);
    if (input.action === "unlink") {
      if (incoming) {
        yield* mcpCall(() => unlink(incoming.path));
        yield* mcpCall(() => unlink(join(this.root, "clients", name)));
      }
      if (outgoing) {
        const marker = `/link/${input.peerHostId}/mcp`;
        for (const config of listServers().filter((item) => item.url.endsWith(marker)))
          yield* removeServer({ mcpServerId: config.id });
        yield* mcpCall(() => unlink(path));
      }
      return yield* this.#record(outgoing?.name ?? name, "unlink", "ok");
    }
    yield* this.#prepare();
    const port = yield* start();
    if (!port) return yield* invalid();
    if (!incoming)
      yield* this.#writeGrant(
        grantSchema.parse({
          name,
          agentIds: [],
          allAgents: true,
          actions: linkActions,
          resourceIds: [],
          runsPerHour: 1000,
          expiresAt: null,
          peerHostId: input.peerHostId,
        }),
      );
    if (!outgoing) {
      const token = randomBytes(32).toString("base64url");
      registerSecretValue(token);
      yield* mcpCall(() => mkdir(join(this.root, "links"), { recursive: true, mode: 0o700 }));
      yield* mcpCall(() =>
        writeFile(path, JSON.stringify({ hostId: input.peerHostId, name: input.peerName, token }), privateFile),
      );
      yield* savePeer({
        config: {
          id: "",
          name: linkServerName(input.peerName),
          transport: "http",
          enabled: true,
          command: "",
          args: [],
          env: [],
          envPassthrough: [],
          workingDirectory: "",
          url: `http://127.0.0.1:${port}/link/${input.peerHostId}/mcp`,
          headers: [{ key: "Authorization", value: `Bearer ${token}` }],
        },
      }).pipe(Effect.onError(() => mcpCall(() => unlink(path)).pipe(Effect.ignore)));
    }
    return yield* this.#record(input.peerName, "link", "ok");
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
    return this.linkName(name).pipe(Effect.flatMap((label) => this.#record(label ?? name, action, outcome)));
  }

  readonly linkName = Effect.fn("McpAccess.linkName")(function* (this: McpAccess, name: string) {
    if (!name.startsWith("link-")) return null;
    const links = yield* this.#links().pipe(Effect.orElseSucceed(() => []));
    return links.find((link) => mcpLinkGrantName(link.hostId) === name)?.name ?? null;
  }).bind(this);

  #record(name: string, action: string, outcome: string) {
    const path = join(this.root, "activity.json");
    return this.#logWrites.withPermit(
      this.#activity().pipe(
        Effect.flatMap((events) => {
          events.unshift({
            at: new Date().toISOString(),
            name: redactText(name).slice(0, 256),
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
      if (grant.name.startsWith("link-")) return yield* invalid();
      yield* this.#prepare();
      const port = yield* start();
      if (!port || (yield* this.#existing(grant.name))) return yield* invalid();
      const { token, client, file } = yield* this.#writeGrant(grant);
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
        state.connection = { url: this.#grantUrl(grant, port) ?? `http://127.0.0.1:${port}/mcp`, apiKey: token };
      }
      if (!redirectUri && !remoteKey) state.config = this.#stdioConfig(grant.name);
    } else if (input.action === "redeem") {
      if (!this.options.savePeer) return yield* invalid();
      const config = yield* redeemOpenBotMcpInvite(input.invite, `peer-${randomUUID().slice(0, 8)}`);
      yield* this.options.savePeer(config);
    } else if (input.action === "link" || input.action === "unlink") {
      yield* this.#setLink(input, start);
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
    const port = names.length ? yield* this.#savedPort() : null;
    for (const name of names) {
      if (!grantSchema.shape.name.safeParse(name).success) continue;
      const entry = yield* this.#existing(name);
      if (!entry || entry.grant.peerHostId) continue;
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
        ...grantAddress(
          this.#grantUrl(entry.grant, port),
          entry.grant.oauth || remote ? null : this.#stdioConfig(name),
        ),
      });
    }
    state.activity = yield* this.#activity();
    const own = this.options.hostId?.();
    if (own && this.options.linkRequest) {
      state.hostId = own;
      state.links = (yield* this.#links()).map(({ hostId, name }) => ({
        hostId,
        name: redactText(name).slice(0, 256),
      }));
    }
    return state;
  }).bind(this);

  #grantUrl(grant: McpTaskGrant, port: number | null): string | null {
    if (grant.remoteOrigin) return `${grant.remoteOrigin}/mcp`;
    if (grant.oauth) return this.remote ? `${this.remote.origin}/mcp` : null;
    return port ? `http://127.0.0.1:${port}/mcp` : null;
  }

  #stdioConfig(name: string): string {
    const cli = this.options.cli ?? resolve("resources/cli/openbot-mcp.mjs");
    return JSON.stringify(
      {
        mcpServers: {
          [`openbot-${name}`]: { command: "node", args: [cli, "serve", name], env: { OPENBOT_MCP_DIR: this.root } },
        },
      },
      null,
      2,
    );
  }

  readonly #savedPort = Effect.fn("McpAccess.savedPort")(function* (this: McpAccess) {
    const text = yield* optionalFile(join(this.root, "port"));
    const port = Number(text?.trim());
    return Number.isInteger(port) && port >= 1024 && port <= 65535 ? port : null;
  }).bind(this);

  readonly previous = Effect.fn("McpAccess.previous")(function* (this: McpAccess, key: string) {
    const value = yield* optionalFile(join(this.root, "requests", key));
    if (!value) return null;
    return yield* mcpSync(() =>
      z.object({ hash: z.string(), receipt: z.string().optional(), done: z.boolean() }).parse(JSON.parse(value)),
    );
  }).bind(this);

  forgetPending(key: string) {
    return mcpCall(() => unlink(join(this.root, "requests", key)));
  }

  record(key: string, hash: string, done: boolean, receipt?: string) {
    return writeFileAtomically(join(this.root, "requests", key), JSON.stringify({ hash, done, receipt }), {
      createDirectory: true,
    });
  }
}
