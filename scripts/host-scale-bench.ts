import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent, type ConversationMessage } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import {
  TEAM_APP_VERSION_HEADER,
  TEAM_PROTOCOL_V1_WEBSOCKET,
  TEAM_PROTOCOL_VERSION_HEADER,
} from "@openbot/contracts/team-protocol";
import {
  TEAM_CURRENT_CAPABILITIES,
  teamCapabilitiesForProtocol,
  teamCapabilityHeaders,
} from "@openbot/contracts/team-protocol/current";
import { providerAccountsEvent } from "@openbot/contracts/team-protocol/provider-accounts-events-v1";
import {
  AGENTS_SYNC_COLLECTION,
  CONVERSATION_READS_SYNC_COLLECTION,
  HIDDEN_AGENTS_SYNC_COLLECTION,
  QUEUE_SYNC_COLLECTION,
  ROUTINES_SYNC_COLLECTION,
} from "@openbot/contracts/team-protocol/sync-collections";
import { AGENT_MESSAGES_SYNC_LOG } from "@openbot/contracts/team-protocol/sync-logs";
import { syncName } from "@openbot/contracts/team-protocol/sync-v1";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import { createOpenBotLogger } from "@openbot/logging";
import {
  loadProviderAccountParts,
  type ProviderAccountPartsEntry,
  type ProviderAccountPartsStore,
  providerAccountPartLoaders,
} from "@openbot/team-client/team-admin-requests";
import type { TeamApiRequest } from "@openbot/team-client/team-api-requests";
import { Effect } from "effect";
import { build } from "esbuild";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { ConversationSearchHandle } from "../src/backend/conversation-search";
import type { AppServerNotification, AppServerRequest, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import { ProviderAccountsHost } from "../src/main/provider-accounts-host";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";
import { createAccountReloads } from "../src/renderer/src/features/agents/host-account-reloads";

type Scale = "full" | "small";

type AccountReloadMode = "parts" | "poll";

interface Options {
  scale: Scale;
  label: string;
  out: string;
  reseed: boolean;
  accountReload: AccountReloadMode;
}

interface Sizes {
  agents: number;
  accounts: number;
  history: number;
  mainMessages: number;
  bigMessages: readonly number[];
  taskMessages: number;
  routineAgents: number;
  openMain: number;
  openTask: number;
  turnLimit: number;
  members: number;
  iterationScale: number;
}

interface SeedMeta {
  scale: Scale;
  seed: number;
  createdAt: string;
  seedCommit: string;
  seedSeconds: number;
  agentIds: string[];
  bigAgentIds: string[];
  accountIds: string[];
  taskIds: Record<string, string[]>;
  members: { username: string; password: string }[];
  memberIds: string[];
  routines: number;
  openDeliveries: number;
  historyDeliveries: number;
  threadMessages: number;
  taskThreads: number;
  searchWords: string[];
}

interface ScenarioResult {
  name: string;
  iterations: number;
  medianMs: number;
  p95Ms: number;
  meanMs: number;
  minMs: number;
  maxMs: number;
  cpuMsPerIteration: number;
  wallMs: number;
  note?: string;
  error?: string;
}

interface OpenTurn {
  key: string;
  client: FakeCodexClient;
  threadId: string;
  turnId: string;
  startedAt: number;
}

interface ClientEvents {
  notification: [notification: AppServerNotification];
  request: [request: AppServerRequest];
  exit: [error: Error];
  diagnostic: [message: string, origin?: DiagnosticOrigin];
}

const SIZES: Record<Scale, Sizes> = {
  full: {
    agents: 190,
    accounts: 99,
    history: 30_000,
    mainMessages: 200,
    bigMessages: [3_200, 20_000],
    taskMessages: 20,
    routineAgents: 120,
    openMain: 190,
    openTask: 10,
    turnLimit: 60,
    members: 5,
    iterationScale: 1,
  },
  small: {
    agents: 30,
    accounts: 10,
    history: 1_500,
    mainMessages: 200,
    bigMessages: [800, 4_000],
    taskMessages: 20,
    routineAgents: 15,
    openMain: 25,
    openTask: 5,
    turnLimit: 10,
    members: 5,
    iterationScale: 0.25,
  },
};

const SEED = 20_261_204;
const LAG_TICK_MS = 10;
const RUN_ROOT = `/tmp/openbot-hsb-${createHash("sha256").update(process.cwd()).digest("hex").slice(0, 12)}`;
const ACCOUNTS_FILE = "openbot-provider-accounts-v1.json";
const TEAM_FILE = "openbot-team-server-v2.json";
const APP_VERSION = "0.82.0";
const CLIENT_VERSION = "0.82.0";
const HUES = [0, 30, 55, 100, 150, 185, 215, 245, 280, 320] as const;
const CATALOG = Array.from({ length: 12 }, (_, index) => ({
  model: `gpt-bench-${index + 1}`,
  displayName: `GPT Bench ${index + 1}`,
}));
const SYLLABLES = ["ka", "lo", "mi", "ren", "tor", "vel", "sa", "qui", "dan", "bor", "nep", "lix", "tra", "gol", "fen"];
const DEADLINE_MS = 20 * 60_000;

function parseOptions(argv: readonly string[]): Options {
  const options: Options = {
    scale: "full",
    label: "run",
    out: resolve(process.cwd(), ".openbot-build/host-scale-bench"),
    reseed: false,
    accountReload: "parts",
  };
  for (const argument of argv) {
    const [flag, value = ""] = argument.split(/=(.*)/s, 2);
    if (flag === "--scale" && (value === "full" || value === "small")) options.scale = value;
    else if (flag === "--label" && /^[\w.-]+$/.test(value)) options.label = value;
    else if (flag === "--out" && value) options.out = resolve(value);
    else if (flag === "--reseed") options.reseed = true;
    else if (flag === "--account-reload" && (value === "parts" || value === "poll")) options.accountReload = value;
    else
      throw new Error(
        `Unknown flag ${argument}. Use --scale=full|small, --label=<name>, --out=<dir>, --reseed or --account-reload=parts|poll.`,
      );
  }
  return options;
}

function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function vocabulary(): string[] {
  const words: string[] = [];
  for (const first of SYLLABLES) {
    for (const second of SYLLABLES) {
      words.push(`${first}${second}`);
      words.push(
        `${first}${second}${SYLLABLES[(first.length * 7 + second.length * 3 + words.length) % SYLLABLES.length]}`,
      );
    }
  }
  return words;
}

const WORDS = vocabulary();

function sentence(next: () => number): string {
  const long = next() < 0.05;
  const count = long ? 250 + Math.floor(next() * 150) : 8 + Math.floor(next() * 50);
  const parts: string[] = [];
  for (let index = 0; index < count; index += 1) parts.push(WORDS[Math.floor(next() * WORDS.length)] ?? "ka");
  return parts.join(" ");
}

function stats(name: string, samples: readonly number[], cpuMs: number, wallMs: number): ScenarioResult {
  const sorted = [...samples].sort((left, right) => left - right);
  const count = sorted.length;
  const round = (value: number) => Math.round(value * 1000) / 1000;
  const at = (fraction: number) => sorted[Math.min(count - 1, Math.max(0, Math.ceil(fraction * count) - 1))] ?? 0;
  const median =
    count === 0 ? 0 : count % 2 === 1 ? at(0.5) : ((sorted[count / 2 - 1] ?? 0) + (sorted[count / 2] ?? 0)) / 2;
  return {
    name,
    iterations: count,
    medianMs: round(median),
    p95Ms: round(at(0.95)),
    meanMs: round(count === 0 ? 0 : sorted.reduce((sum, value) => sum + value, 0) / count),
    minMs: round(sorted[0] ?? 0),
    maxMs: round(sorted[count - 1] ?? 0),
    cpuMsPerIteration: round(count === 0 ? 0 : cpuMs / count),
    wallMs: Math.round(wallMs),
  };
}

function cpuMs(since: NodeJS.CpuUsage): number {
  const used = process.cpuUsage(since);
  return (used.user + used.system) / 1000;
}

function tick(): Promise<void> {
  return new Promise((done) => setImmediate(done));
}

function sleep(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms));
}

function gitCommit(): string {
  const result = spawnSync("git", ["rev-parse", "HEAD"], { cwd: process.cwd(), encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : "unknown";
}

function copyTree(from: string, to: string): void {
  rmSync(to, { recursive: true, force: true });
  mkdirSync(dirname(to), { recursive: true });
  const result = spawnSync("/bin/cp", ["-cR", from, to]);
  if (result.status !== 0) {
    const fallback = spawnSync("/bin/cp", ["-R", from, to]);
    if (fallback.status !== 0) throw new Error(`Copy ${from} to ${to} failed.`);
  }
}

const options = parseOptions(process.argv.slice(2));
const sizes = SIZES[options.scale];
const runDir = join(RUN_ROOT, options.scale);
const seedDir = join(options.out, `seed-${options.scale}`);
const paths = {
  userData: join(runDir, "u"),
  home: join(runDir, "h"),
  accountsRoot: join(runDir, "u", "provider-accounts"),
  codex: join(runDir, "codex"),
  side: join(runDir, "side"),
  meta: join(runDir, "seed-meta.json"),
};

process.env.HOME = paths.home;
process.env.CODEX_HOME = join(paths.home, ".codex");
process.env.OPENBOT_CODEX_PATH = paths.codex;
process.env.OPENBOT_LOG_LEVEL = "error";

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { ProviderAccountStore } = await import("../src/backend/agent/provider-account-store");
const { AgentThreadStore } = await import("../src/backend/agent-threads/agent-thread-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { createConversationSearch } = await import("../src/backend/conversation-search");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { NO_PROVIDER_CREDENTIALS } = await import("../src/backend/provider-drivers");
const { TeamApiServer } = await import("../src/main/team-api-server");
const { TeamStore } = await import("../src/main/team-store");

type Service = InstanceType<typeof AgentService>;
type Database = InstanceType<typeof OpenBotDatabase>;

class FakeHub {
  readonly open = new Map<string, OpenTurn>();
  readonly unknownMethods = new Map<string, number>();
  readonly clients = new Set<FakeCodexClient>();
  readonly homes = new Set<string>();
  created = 0;
  started = 0;
  completed = 0;
  #threads = 0;
  #turns = 0;
  #waiters: { count: number; done: () => void }[] = [];

  threadId(): string {
    this.#threads += 1;
    return `ext-thread-${this.#threads}`;
  }

  startTurn(client: FakeCodexClient, threadId: string): string {
    this.#turns += 1;
    const turnId = `ext-turn-${this.#turns}`;
    const key = `${threadId}/${turnId}`;
    this.open.set(key, { key, client, threadId, turnId, startedAt: performance.now() });
    setImmediate(() => {
      client.emit("notification", { method: "turn/started", params: { threadId, turn: { id: turnId } } });
      this.started += 1;
      this.#wake();
    });
    return turnId;
  }

  interrupt(client: FakeCodexClient, threadId: string, turnId: string): void {
    this.open.delete(`${threadId}/${turnId}`);
    setImmediate(() =>
      client.emit("notification", {
        method: "turn/completed",
        params: { threadId, turn: { id: turnId, status: "interrupted" } },
      }),
    );
  }

  oldest(): OpenTurn | null {
    for (const turn of this.open.values()) return turn;
    return null;
  }

  waitForStarted(count: number, timeoutMs: number): Promise<boolean> {
    if (this.started >= count) return Promise.resolve(true);
    return new Promise((done) => {
      const timer = setTimeout(() => {
        this.#waiters = this.#waiters.filter((waiter) => waiter !== entry);
        done(false);
      }, timeoutMs);
      const entry = {
        count,
        done: () => {
          clearTimeout(timer);
          done(true);
        },
      };
      this.#waiters.push(entry);
    });
  }

  #wake(): void {
    const ready = this.#waiters.filter((waiter) => this.started >= waiter.count);
    this.#waiters = this.#waiters.filter((waiter) => this.started < waiter.count);
    for (const waiter of ready) waiter.done();
  }

  async finish(turn: OpenTurn, deltas: number, gapMs: number): Promise<void> {
    if (!this.open.delete(turn.key)) return;
    const { client, threadId, turnId } = turn;
    const itemId = `item-${turnId}`;
    client.emit("notification", {
      method: "item/started",
      params: { threadId, turnId, item: { id: itemId, type: "agentMessage", phase: "final_answer" } },
    });
    let text = "";
    for (let index = 0; index < deltas; index += 1) {
      const delta = `${WORDS[(index * 13 + turnId.length) % WORDS.length]} `;
      text += delta;
      client.emit("notification", { method: "item/agentMessage/delta", params: { threadId, turnId, itemId, delta } });
      if (gapMs > 0) await sleep(gapMs);
      else await tick();
    }
    client.emit("notification", {
      method: "item/completed",
      params: {
        threadId,
        turnId,
        item: { type: "agentMessage", id: itemId, text: text.trim(), phase: "final_answer" },
      },
    });
    client.emit("notification", {
      method: "turn/completed",
      params: { threadId, turn: { id: turnId, status: "completed" } },
    });
    this.completed += 1;
  }
}

class FakeCodexClient extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = "codex";
  readonly contextCompaction = "events";
  readonly turnContext = true;
  readonly cliVersion = "0.160.1";
  readonly imageInput = (): boolean => true;
  readonly #hub: FakeHub;
  readonly #email: string;
  #running = false;

  constructor(hub: FakeHub, email: string) {
    super();
    this.#hub = hub;
    this.#email = email;
    hub.clients.add(this);
  }

  get running(): boolean {
    return this.#running;
  }

  start(): void {
    this.#running = true;
  }

  stop() {
    return Effect.sync(() => {
      this.#running = false;
      this.#hub.clients.delete(this);
    });
  }

  request<T>(method: string, params: unknown, decoder: ResponseDecoder<T>) {
    return providerSync(() => decoder(this.#answer(method, params)));
  }

  notify(): void {}

  respond(): void {}

  respondError(): void {}

  #answer(method: string, params: unknown): unknown {
    const input = isDynamicRecord(params) ? params : {};
    const threadId = typeof input.threadId === "string" ? input.threadId : "";
    switch (method) {
      case "initialize":
      case "config/batchWrite":
        return {};
      case "account/read":
        return { account: { type: "chatgpt", email: this.#email } };
      case "account/rateLimits/read":
        return { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null };
      case "model/list":
        return { data: CATALOG };
      case "plugin/list":
        return { marketplaces: [] };
      case "config/read":
        return {
          config: { mcp_servers: {} },
          layers: [
            {
              name: { type: "user", file: "/fake/.codex/config.toml", profile: null },
              version: "1",
              config: { mcp_servers: {} },
            },
          ],
        };
      case "thread/start":
        return { thread: { id: this.#hub.threadId(), turns: [] } };
      case "thread/resume":
      case "thread/read":
        return { thread: { id: threadId, turns: [] } };
      case "thread/unsubscribe":
        return { status: "Unsubscribed" };
      case "thread/turns/list":
      case "thread/items/list":
        return { data: [], nextCursor: null };
      case "turn/start":
        return { turn: { id: this.#hub.startTurn(this, threadId), status: "inProgress", items: [] } };
      case "turn/interrupt": {
        const turnId = typeof input.turnId === "string" ? input.turnId : "";
        this.#hub.interrupt(this, threadId, turnId);
        return {};
      }
      default:
        this.#hub.unknownMethods.set(method, (this.#hub.unknownMethods.get(method) ?? 0) + 1);
        return {};
    }
  }
}

const dieUnused = () => Effect.die(new Error("Not used by the host scale bench."));
const agentBrowser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: dieUnused,
  endTakeover: () => {},
  userControlTabFor: () => null,
  awaitUserControlRelease: dieUnused,
  resolveUploadTarget: dieUnused,
  handleDynamicTool: dieUnused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};

function unused(name: string): () => never {
  return () => {
    throw new Error(`${name} is not used by the host scale bench.`);
  };
}

const teamBrowser: TeamApiBrowser = {
  listTabs: () => [],
  getControlState: unused("getControlState"),
  open: unused("open"),
  activate: unused("activate"),
  navigate: unused("navigate"),
  reload: unused("reload"),
  stop: unused("stop"),
  clearSiteData: unused("clearSiteData"),
  answerPermission: unused("answerPermission"),
  takeUserControl: unused("takeUserControl"),
  releaseUserControl: unused("releaseUserControl"),
  startTeach: unused("startTeach"),
  stopTeach: unused("stopTeach"),
  releaseUserControlHeldBy: () => undefined,
  releaseUserControlRefused: () => undefined,
  close: unused("close"),
  capturePreview: unused("capturePreview"),
  setVisible: unused("setVisible"),
  getDisplayState: () => ({ tabs: [], activeTabId: null }),
  loadUrl: unused("loadUrl"),
  isPrivate: () => false,
  startView: unused("startView"),
  dispatchViewInput: unused("dispatchViewInput"),
  copyViewSelection: unused("copyViewSelection"),
  answerViewDialog: unused("answerViewDialog"),
  importSignIn: unused("importSignIn"),
  answerHttpSignIn: unused("answerHttpSignIn"),
  changeElementNotes: unused("changeElementNotes"),
  takeElementNotes: unused("takeElementNotes"),
};

function openStores() {
  const database = new OpenBotDatabase(paths.userData);
  const store = new AgentStore(paths.userData, paths.home, database, undefined, undefined, () => 500);
  const mailbox = new MailboxStore(paths.userData, store.sharedRoot, store.database);
  const accounts = new ProviderAccountStore(join(paths.userData, ACCOUNTS_FILE), paths.accountsRoot);
  return { database, store, mailbox, accounts };
}

function openService(
  stores: ReturnType<typeof openStores>,
  hub: FakeHub,
  conversationSearch?: ConversationSearchHandle,
): Service {
  return new AgentService({
    ...(conversationSearch ? { conversationSearch } : {}),
    store: stores.store,
    mailbox: stores.mailbox,
    browser: agentBrowser,
    providerAccounts: stores.accounts,
    preferredProvider: "codex",
    offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
    credentials: { ...NO_PROVIDER_CREDENTIALS },
    hostTurnLimits: { turnLimit: () => sizes.turnLimit, agentTaskLimit: () => 3 },
    clientFactory: (_provider, _cli, _confinement, accountEnvironment) => {
      const home = accountEnvironment?.CODEX_HOME;
      hub.created += 1;
      hub.homes.add(home ?? "default");
      return new FakeCodexClient(hub, `${home ? basename(home) : "default"}@bench.invalid`);
    },
  });
}

function writeFakeCodex(): void {
  writeFileSync(paths.codex, '#!/bin/sh\necho "codex-cli 0.160.1"\n');
  chmodSync(paths.codex, 0o755);
}

function message(id: string, author: "user" | "assistant", text: string, at: number): ConversationMessage {
  return { id, author, text, createdAt: new Date(at).toISOString(), status: "completed" };
}

function writeMessages(
  database: Database,
  agentId: string,
  threadId: string,
  prefix: string,
  count: number,
  startAt: number,
  next: () => number,
): string[] {
  const ids: string[] = [];
  let batch: ConversationMessage[] = [];
  for (let index = 0; index < count; index += 1) {
    const id = `${prefix}-${index}`;
    ids.push(id);
    batch.push(message(id, index % 2 === 0 ? "user" : "assistant", sentence(next), startAt + index));
    if (batch.length === 500 || index === count - 1) {
      database.persistConversationChanges({
        agentId,
        threadId,
        activeTurnId: null,
        changedMessages: batch,
        eventType: "thread.history-imported",
      });
      batch = [];
    }
  }
  return ids;
}

async function seedMembers(): Promise<{ username: string; password: string }[]> {
  const file = join(paths.userData, TEAM_FILE);
  const team = new TeamStore(file);
  await runCauseEffect(team.initialize());
  const ownerPassword = `bench-owner-${SEED}`;
  const viewerPassword = `bench-viewer-${SEED}`;
  await runCauseEffect(team.configure("Bench Host", "owner", ownerPassword));
  const members = [{ username: "owner", password: ownerPassword }];
  for (const username of ["viewer1", "viewer2"]) {
    const invite = await runCauseEffect(team.createInvite("member"));
    await runCauseEffect(team.acceptInvite(invite.token, username, viewerPassword));
    members.push({ username, password: viewerPassword });
  }
  const stored = JSON.parse(readFileSync(file, "utf8"));
  const host = isDynamicRecord(stored) && Array.isArray(stored.hosts) ? stored.hosts[0] : null;
  if (!isDynamicRecord(host) || !Array.isArray(host.members)) throw new Error("The team file has no host.");
  const template = host.members.find((member) => isDynamicRecord(member) && member.username === "viewer2");
  if (!isDynamicRecord(template)) throw new Error("The team file has no viewer2.");
  for (let index = 3; index < sizes.members; index += 1) {
    const username = `viewer${index}`;
    host.members.push({ ...template, id: randomUUID(), username, createdAt: new Date().toISOString() });
    members.push({ username, password: viewerPassword });
  }
  writeFileSync(file, `${JSON.stringify(stored, null, 2)}\n`);
  return members;
}

async function buildSeed(): Promise<void> {
  const seedStarted = performance.now();
  const next = random(SEED);
  rmSync(runDir, { recursive: true, force: true });
  mkdirSync(paths.home, { recursive: true });
  mkdirSync(paths.userData, { recursive: true });
  writeFakeCodex();
  const stores = openStores();
  const { database, store, mailbox, accounts } = stores;
  await runCauseEffect(store.initialize());
  await runCauseEffect(accounts.load());
  const accountIds: string[] = [];
  for (let index = 0; index < sizes.accounts; index += 1) {
    const account = await runCauseEffect(accounts.create("codex"));
    if (!account) break;
    accountIds.push(account.id);
  }
  await runCauseEffect(accounts.setPool("codex", { leftOut: [] }));
  progress(`seed: ${accountIds.length} provider accounts`);

  const agentIds: string[] = [];
  for (let index = 0; index < sizes.agents; index += 1) {
    const agent = await runCauseEffect(
      store.createAgent({
        name: `Bench agent ${index + 1}`,
        description: `Scale bench agent ${index + 1}.`,
        avatarSeed: `bench-${index + 1}`,
        avatarHue: HUES[index % HUES.length] ?? null,
      }),
    );
    await runCauseEffect(
      store.updateAgent({
        agentId: agent.id,
        provider: "codex",
        model: CATALOG[index % CATALOG.length]?.model ?? "gpt-bench-1",
        reasoningEffort: "medium",
        providerAccountId: accountIds[index % accountIds.length] ?? null,
      }),
    );
    await runCauseEffect(store.ensureThreadId(agent.id));
    agentIds.push(agent.id);
  }
  progress(`seed: ${agentIds.length} agents`);

  await runCauseEffect(mailbox.initialize());
  const historyStarted = performance.now();
  for (let index = 0; index < sizes.history; index += 1) {
    const agentId = agentIds[index % agentIds.length] ?? "";
    const receipt = await runCauseEffect(
      mailbox.enqueue({ sender: { kind: "user" }, recipientAgentIds: [agentId], text: `History ${index}` }),
    );
    const delivery = receipt.deliveries[0];
    if (!delivery) throw new Error("A history delivery was not stored.");
    await runCauseEffect(mailbox.markStarting(delivery.id));
    await runCauseEffect(mailbox.markRunning(delivery.id, `hist-turn-${index}`));
    await runCauseEffect(mailbox.markTerminal(delivery.id, "completed"));
    if (index > 0 && index % 5_000 === 0) progress(`seed: ${index} completed deliveries`);
  }
  progress(`seed: ${sizes.history} completed deliveries in ${Math.round(performance.now() - historyStarted)} ms`);

  const threads = new AgentThreadStore(database);
  const bigAgentIds = sizes.bigMessages.map((_, index) => agentIds[index] ?? "");
  const taskIds: Record<string, string[]> = {};
  let threadMessages = 0;
  let taskThreads = 0;
  const startAt = Date.now() + 1_000;
  let latest = startAt;
  for (const [index, agentId] of agentIds.entries()) {
    const agent = store.get(agentId);
    if (!agent?.threadId) throw new Error("A seeded agent has no thread.");
    const count = sizes.bigMessages[index] ?? sizes.mainMessages;
    writeMessages(database, agentId, agent.threadId, `m${index}`, count, startAt, next);
    threadMessages += count;
    latest = Math.max(latest, startAt + count);
    database.bindProviderSession({
      threadId: agent.threadId,
      provider: "codex",
      externalSessionId: `ext-${agentId}`,
      model: agent.model,
      effort: "medium",
    });
    const tasks = index % 4;
    taskIds[agentId] = [];
    for (let task = 0; task < tasks; task += 1) {
      const record = threads.create({ agentId, origin: "user", title: `Task ${task + 1}`, titleSource: "auto" });
      writeMessages(database, agentId, record.threadId, `t${index}-${task}`, sizes.taskMessages, startAt, next);
      threadMessages += sizes.taskMessages;
      taskThreads += 1;
      taskIds[agentId]?.push(record.taskId);
    }
    if (index > 0 && index % 50 === 0) progress(`seed: messages for ${index} agents`);
  }
  progress(`seed: ${threadMessages} messages in ${taskThreads + agentIds.length} threads`);

  const members = await seedMembers();
  const team = new TeamStore(join(paths.userData, TEAM_FILE));
  await runCauseEffect(team.initialize());
  const memberIds = members.map(
    (member) => team.listMembers().find((stored) => stored.username === member.username)?.id ?? "",
  );

  const hub = new FakeHub();
  const service = openService(stores, hub);
  await runCauseEffect(service.initialize());
  let routines = 0;
  for (let index = 0; index < sizes.routineAgents; index += 1) {
    const agentId = agentIds[(index * 7) % agentIds.length] ?? "";
    const count = index % 3 === 0 ? 2 : 1;
    for (let routine = 0; routine < count; routine += 1) {
      const hour = (new Date().getUTCHours() + 8 + ((index + routine) % 8)) % 24;
      service.createRoutine({
        agentId,
        name: `Routine ${index + 1}.${routine + 1}`,
        instruction: "Write the daily summary.",
        active: true,
        timezone: "UTC",
        schedule:
          routine === 0
            ? { kind: "daily", time: `${String(hour).padStart(2, "0")}:15` }
            : { kind: "weekly", weekday: index % 7, time: `${String(hour).padStart(2, "0")}:45` },
      });
      routines += 1;
    }
  }
  progress(`seed: ${routines} routines`);
  for (const [memberIndex, memberId] of memberIds.entries()) {
    for (const [index, agentId] of agentIds.entries()) {
      const count = sizes.bigMessages[index] ?? sizes.mainMessages;
      const mode = (index + memberIndex) % 3;
      if (mode === 2) continue;
      const through = mode === 0 ? count - 1 : Math.max(0, count - 20);
      await runCauseEffect(service.markConversationRead(agentId, memberId, `m${index}-${through}`));
    }
  }
  for (const agentId of agentIds) await runCauseEffect(service.readConversationPageFor(agentId, memberIds[0] ?? ""));
  progress("seed: read markers and first page reads");
  await runCauseEffect(service.stop());

  while (Date.now() <= latest + 1_000) await sleep(100);
  let openDeliveries = 0;
  for (let index = 0; index < sizes.openMain; index += 1) {
    const agentId = agentIds[index % agentIds.length] ?? "";
    await runCauseEffect(
      mailbox.enqueue({ sender: { kind: "user" }, recipientAgentIds: [agentId], text: sentence(next) }),
    );
    openDeliveries += 1;
  }
  const taskAgents = agentIds.filter((agentId) => (taskIds[agentId]?.length ?? 0) > 0);
  for (let index = 0; index < sizes.openTask; index += 1) {
    const agentId = taskAgents[index % taskAgents.length] ?? "";
    const taskId = taskIds[agentId]?.[0];
    if (!taskId) continue;
    await runCauseEffect(
      mailbox.enqueue({ sender: { kind: "user" }, recipientAgentIds: [agentId], text: sentence(next), taskId }),
    );
    openDeliveries += 1;
  }
  database.close();
  const meta: SeedMeta = {
    scale: options.scale,
    seed: SEED,
    createdAt: new Date().toISOString(),
    seedCommit: gitCommit(),
    seedSeconds: Math.round((performance.now() - seedStarted) / 1000),
    agentIds,
    bigAgentIds,
    accountIds,
    taskIds,
    members,
    memberIds,
    routines,
    openDeliveries,
    historyDeliveries: sizes.history,
    threadMessages,
    taskThreads,
    searchWords: [WORDS[3], WORDS[40], WORDS[77], WORDS[120], WORDS[201], WORDS[333]].filter(
      (word): word is string => typeof word === "string",
    ),
  };
  writeFileSync(paths.meta, `${JSON.stringify(meta, null, 2)}\n`);
  mkdirSync(options.out, { recursive: true });
  copyTree(runDir, seedDir);
  progress(`seed: saved in ${meta.seedSeconds} s`);
}

function progress(line: string): void {
  process.stdout.write(`${line}\n`);
}

interface Viewer {
  socket: WebSocket;
  token: string;
  memberId: string;
  messages: number;
  bytes: number;
  snapshots: number;
  barriers: Map<string, () => void>;
  accounts: AccountReloader | null;
}

interface AccountReloader {
  requests: Map<string, number>;
  reloads: number;
  message(type: string, data: string): void;
  stop(): void;
}

function accountReloader(port: number, token: string, mode: AccountReloadMode): AccountReloader {
  const requests = new Map<string, number>();
  let saved: ProviderAccountPartsEntry | null = null;
  const store: ProviderAccountPartsStore = {
    current: () => saved,
    save: (entry) => {
      saved = entry;
    },
  };
  const request: TeamApiRequest = async (method, path, decode, body) => {
    requests.set(path, (requests.get(path) ?? 0) + 1);
    const response = await fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      headers: { ...HTTP_HEADERS, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body === undefined ? null : JSON.stringify(body),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`${method} ${path} returned ${response.status}.`);
    return decode(JSON.parse(text));
  };
  const loaders = providerAccountPartLoaders(request, {
    models: true,
    pools: true,
    liveVoice: true,
    poolStrategy: true,
  });
  const reloads = createAccountReloads({
    load: async (reload) => {
      reloader.reloads += 1;
      await Effect.runPromise(loadProviderAccountParts(loaders, reload, store));
      return true;
    },
  });
  const reloader: AccountReloader = {
    requests,
    reloads: 0,
    message(type, data) {
      if (mode === "poll" && (type === "status" || type === "bots-changed")) {
        reloads.schedule();
        return;
      }
      if (mode !== "parts" || type !== "provider-accounts-changed") return;
      const event = providerAccountsEvent(JSON.parse(data));
      if (event) reloads.changed(event.parts);
    },
    stop: reloads.stop,
  };
  void reloads.restart().catch(() => undefined);
  return reloader;
}

let barrierCount = 0;

function barrier(viewer: Viewer, timeoutMs = 15_000): Promise<boolean> {
  barrierCount += 1;
  const id = `b${barrierCount}`;
  return new Promise((done) => {
    const timer = setTimeout(() => {
      viewer.barriers.delete(id);
      done(false);
    }, timeoutMs);
    viewer.barriers.set(id, () => {
      clearTimeout(timer);
      done(true);
    });
    viewer.socket.send(JSON.stringify({ type: "sync-barrier", id }));
  });
}

async function allBarriers(viewers: readonly Viewer[]): Promise<boolean> {
  const results = await Promise.all(viewers.map((viewer) => barrier(viewer)));
  return results.every(Boolean);
}

async function openViewer(
  port: number,
  token: string,
  memberId: string,
  busyAgentId: string,
  accounts: AccountReloadMode | null,
): Promise<Viewer> {
  const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
    TEAM_PROTOCOL_V1_WEBSOCKET,
    `openbot-token.${token}`,
  ]);
  const viewer: Viewer = {
    socket,
    token,
    memberId,
    messages: 0,
    bytes: 0,
    snapshots: 0,
    barriers: new Map(),
    accounts: accounts ? accountReloader(port, token, accounts) : null,
  };
  let firstSnapshot: (() => void) | null = null;
  socket.addEventListener("message", (event) => {
    const data = String(event.data);
    viewer.messages += 1;
    viewer.bytes += data.length;
    const type = /^\{"type":"([^"]+)"/.exec(data)?.[1];
    if (type) viewer.accounts?.message(type, data);
    if (data.startsWith('{"type":"runtime-snapshot"') || data.includes('"type":"runtime-snapshot"')) {
      viewer.snapshots += 1;
      firstSnapshot?.();
    }
    if (data.includes('"sync-barrier"')) {
      const id = /"id":"(b\d+)"/.exec(data)?.[1];
      if (id) {
        viewer.barriers.get(id)?.();
        viewer.barriers.delete(id);
      }
    }
  });
  await new Promise<void>((done, reject) => {
    socket.addEventListener("open", () => done(), { once: true });
    socket.addEventListener("error", () => reject(new Error("A viewer socket did not open.")), { once: true });
  });
  const snapshot = new Promise<void>((done) => {
    firstSnapshot = done;
  });
  socket.send(
    JSON.stringify({
      type: "agent-event-scope",
      includeConversations: true,
      capabilities: [...TEAM_CURRENT_CAPABILITIES],
    }),
  );
  await Promise.race([snapshot, sleep(30_000)]);
  firstSnapshot = null;
  for (const collection of [
    AGENTS_SYNC_COLLECTION.name,
    HIDDEN_AGENTS_SYNC_COLLECTION.name,
    CONVERSATION_READS_SYNC_COLLECTION.name,
    syncName(QUEUE_SYNC_COLLECTION.name, busyAgentId),
    syncName(ROUTINES_SYNC_COLLECTION.name, busyAgentId),
  ]) {
    socket.send(JSON.stringify({ type: "sync-subscribe", collection, have: [], more: false }));
  }
  socket.send(
    JSON.stringify({
      type: "sync-log-subscribe",
      log: syncName(AGENT_MESSAGES_SYNC_LOG.name, busyAgentId),
      after: null,
      limit: 50,
    }),
  );
  await barrier(viewer, 60_000);
  return viewer;
}

const HTTP_HEADERS = {
  Accept: "application/json",
  [TEAM_PROTOCOL_VERSION_HEADER]: String(TEAM_PROTOCOL_V10),
  [TEAM_APP_VERSION_HEADER]: CLIENT_VERSION,
  ...teamCapabilityHeaders(TEAM_PROTOCOL_V10, teamCapabilitiesForProtocol(TEAM_PROTOCOL_V10)),
};

async function http(port: number, token: string, method: "GET" | "POST", path: string, body?: unknown) {
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers: {
      ...HTTP_HEADERS,
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? null : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${path} returned ${response.status}.`);
  return text.length;
}

async function scenario(
  name: string,
  iterations: number,
  step: (index: number) => Promise<number | null> | number | null,
): Promise<ScenarioResult> {
  const samples: number[] = [];
  const cpuBefore = process.cpuUsage();
  const wallBefore = performance.now();
  try {
    for (let index = 0; index < iterations; index += 1) {
      const sample = await step(index);
      if (sample !== null) samples.push(sample);
    }
    return stats(name, samples, cpuMs(cpuBefore), performance.now() - wallBefore);
  } catch (error) {
    const result = stats(name, samples, cpuMs(cpuBefore), performance.now() - wallBefore);
    result.error = error instanceof Error ? error.message.slice(0, 300) : "failed";
    return result;
  }
}

interface SearchLoopLag {
  name: string;
  searches: number;
  concurrency: number;
  wallMs: number;
  searchMs: { median: number; p95: number; max: number };
  loopLagMs: { median: number; p95: number; max: number; samples: number };
}

function percentiles(samples: readonly number[]): { median: number; p95: number; max: number } {
  const sorted = [...samples].sort((left, right) => left - right);
  const at = (fraction: number) =>
    Math.round((sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(fraction * sorted.length) - 1))] ?? 0) * 10) /
    10;
  return { median: at(0.5), p95: at(0.95), max: at(1) };
}

async function searchUnderLoad(
  name: string,
  words: readonly string[],
  searches: number,
  concurrency: number,
  search: (query: string) => Promise<unknown> | unknown,
): Promise<SearchLoopLag> {
  const lags: number[] = [];
  const durations: number[] = [];
  let expectedAt = performance.now() + LAG_TICK_MS;
  const sampler = setInterval(() => {
    const now = performance.now();
    lags.push(Math.max(0, now - expectedAt));
    expectedAt = now + LAG_TICK_MS;
  }, LAG_TICK_MS);
  let nextIndex = 0;
  const lane = async () => {
    while (nextIndex < searches) {
      const index = nextIndex;
      nextIndex += 1;
      await tick();
      const started = performance.now();
      await search(words[index % words.length] ?? "kalo");
      durations.push(performance.now() - started);
    }
  };
  const started = performance.now();
  try {
    await Promise.all(Array.from({ length: concurrency }, lane));
    await sleep(LAG_TICK_MS * 2);
  } finally {
    clearInterval(sampler);
  }
  return {
    name,
    searches,
    concurrency,
    wallMs: Math.round(performance.now() - started),
    searchMs: percentiles(durations),
    loopLagMs: { ...percentiles(lags), samples: lags.length },
  };
}

async function buildSearchWorker(): Promise<string> {
  const outfile = join(runDir, "conversation-search-worker.cjs");
  await build({
    entryPoints: [resolve(import.meta.dirname, "../src/backend/database/conversation-search-worker.ts")],
    bundle: true,
    platform: "node",
    format: "cjs",
    outfile,
    logLevel: "silent",
  });
  return outfile;
}

async function timed(operation: () => unknown): Promise<number> {
  const started = performance.now();
  await operation();
  return performance.now() - started;
}

function iterations(full: number): number {
  return Math.max(3, Math.round(full * sizes.iterationScale));
}

async function measure(meta: SeedMeta): Promise<void> {
  const deadline = setTimeout(() => {
    process.stderr.write("The bench did not finish in its deadline.\n");
    process.exit(1);
  }, DEADLINE_MS);
  copyTree(seedDir, runDir);
  mkdirSync(paths.side, { recursive: true });
  for (const file of ["openbot.db", "openbot.db-wal", "openbot.db-shm"]) {
    const from = join(paths.userData, file);
    if (existsSync(from)) copyFileSync(from, join(paths.side, file));
  }
  const commit = gitCommit();
  const results: ScenarioResult[] = [];
  const errors: string[] = [];
  const indexedSearch = (query: string) =>
    runCauseEffect(service.searchConversationMessages(query, undefined, undefined, 20));
  const hostLines: string[] = [];
  const hub = new FakeHub();
  const stores = openStores();
  await runCauseEffect(stores.store.initialize());
  await runCauseEffect(stores.mailbox.initialize());
  await runCauseEffect(stores.accounts.load());
  const searchWorkerPath = await buildSearchWorker();
  const conversationSearch = await Effect.runPromise(
    createConversationSearch({ database: stores.database, workerPath: searchWorkerPath }),
  );
  const service = openService(stores, hub, conversationSearch);
  const bootStarted = performance.now();
  const bootCpu = process.cpuUsage();
  await runCauseEffect(service.initialize());
  const initializeMs = performance.now() - bootStarted;
  const expected = Math.min(sizes.turnLimit, meta.openDeliveries);
  const reached = await hub.waitForStarted(expected, 180_000);
  const boot = {
    initializeMs: Math.round(initializeMs),
    turnsStartedMs: Math.round(performance.now() - bootStarted),
    cpuMs: Math.round(cpuMs(bootCpu)),
    turnsStarted: hub.started,
    turnsExpected: expected,
    reached,
    providerClients: hub.clients.size,
    providerClientsCreated: hub.created,
    accountHomes: hub.homes.size,
  };
  progress(`boot: ${JSON.stringify(boot)}`);
  if (!reached) errors.push(`Only ${hub.started} of ${expected} turns started at boot.`);

  const team = new TeamStore(join(paths.userData, TEAM_FILE));
  await runCauseEffect(team.initialize());
  const providerAccounts = new ProviderAccountsHost({
    service,
    browser: { openPrivate: dieUnused, privateTab: () => null, close: dieUnused },
  });
  const server = new TeamApiServer({
    appVersion: APP_VERSION,
    store: team,
    agents: service,
    agentTasks: service,
    hiddenAgents: service,
    mailbox: stores.mailbox,
    browser: teamBrowser,
    providerAccounts,
    logger: createOpenBotLogger("host-scale-bench", (line) => hostLines.push(line), "warn"),
  });
  providerAccounts.watchChanges(service, () => server.providerAccountsListening());
  const signalPartCounts: Record<string, number> = {};
  service.on("event", (event: AgentEvent) => {
    if (event.type !== "provider-accounts-changed") return;
    for (const part of event.parts) signalPartCounts[part] = (signalPartCounts[part] ?? 0) + 1;
  });
  const port = await Effect.runPromise(server.start());
  const runningAgents = [...new Set(service.getRuntimeSnapshot().activeTurns.map((turn) => turn.agentId))];
  const viewers: Viewer[] = [];
  for (const [index, member] of meta.members.entries()) {
    const session = await runCauseEffect(team.login(member.username, member.password));
    const memberId = team.authenticate(session.sessionToken)?.id ?? meta.memberIds[index] ?? "";
    viewers.push(
      await openViewer(
        port,
        session.sessionToken,
        memberId,
        runningAgents[index] ?? meta.agentIds[index] ?? "",
        index === 0 ? options.accountReload : null,
      ),
    );
  }
  progress(`viewers: ${viewers.length} connected`);
  const owner = viewers[0];
  if (!owner) throw new Error("No viewer connected.");
  const normalAgents = meta.agentIds.filter((agentId) => !meta.bigAgentIds.includes(agentId));
  const [mediumAgent = "", largeAgent = ""] = meta.bigAgentIds;
  const queuedLanes = () =>
    meta.agentIds.filter((agentId) => {
      const deliveries = service.listQueue(agentId).deliveries;
      return (
        deliveries.some((delivery) => delivery.status === "queued") &&
        !deliveries.some((delivery) => delivery.status === "running" || delivery.status === "starting")
      );
    });

  const idleCpu = process.cpuUsage();
  const idleStarted = performance.now();
  await sleep(10_000);
  const idle = {
    seconds: Math.round((performance.now() - idleStarted) / 1000),
    cpuPercentOfCore: Math.round((cpuMs(idleCpu) / (performance.now() - idleStarted)) * 1000) / 10,
  };
  progress(`idle: ${idle.cpuPercentOfCore}% of one core`);

  results.push(await scenario("runtime-snapshot", iterations(60), () => timed(() => service.getRuntimeSnapshot())));
  results.push(await scenario("get-status", iterations(60), () => timed(() => service.getStatus())));
  results.push(await scenario("list-agents", iterations(100), () => timed(() => service.listAgents())));
  results.push(await scenario("list-hidden-agents", iterations(100), () => timed(() => service.listHiddenAgents())));
  results.push(
    await scenario("list-queue", iterations(100), (index) =>
      timed(() => service.listQueue(meta.agentIds[index % meta.agentIds.length] ?? "")),
    ),
  );
  results.push(
    await scenario("list-conversation-reads", iterations(60), (index) =>
      timed(() => service.listConversationReads(viewers[index % viewers.length]?.memberId ?? owner.memberId)),
    ),
  );
  results.push(
    await scenario("page-latest-200", iterations(60), (index) =>
      timed(() =>
        runCauseEffect(
          service.readConversationPageFor(normalAgents[index % normalAgents.length] ?? "", owner.memberId),
        ),
      ),
    ),
  );
  results.push(
    await scenario(`page-latest-${sizes.bigMessages[0]}`, iterations(30), () =>
      timed(() => runCauseEffect(service.readConversationPageFor(mediumAgent, owner.memberId))),
    ),
  );
  results.push(
    await scenario(`page-latest-${sizes.bigMessages[1]}`, iterations(30), () =>
      timed(() => runCauseEffect(service.readConversationPageFor(largeAgent, owner.memberId))),
    ),
  );
  let cursor: string | null = null;
  results.push(
    await scenario(`page-older-${sizes.bigMessages[1]}`, iterations(30), async () => {
      if (!cursor) {
        const latest = await runCauseEffect(service.readConversationPageFor(largeAgent, owner.memberId));
        cursor = latest.pageInfo.olderCursor ?? null;
        if (!cursor) throw new Error("The large chat has no older page.");
      }
      const before: string = cursor;
      const started = performance.now();
      const page = await runCauseEffect(
        service.readConversationPageFor(largeAgent, owner.memberId, { type: "before", cursor: before }),
      );
      const elapsed = performance.now() - started;
      cursor = page.pageInfo.olderCursor ?? null;
      return elapsed;
    }),
  );
  results.push(
    await scenario("http-page-200", iterations(40), (index) => {
      const viewer = viewers[index % viewers.length] ?? owner;
      const agentId = normalAgents[(index * 11) % normalAgents.length] ?? "";
      return timed(() =>
        http(port, viewer.token, "GET", `${TEAM_API_ROUTES.agent.conversationPage(agentId)}?limit=50`),
      );
    }),
  );
  const readTarget = normalAgents[3] ?? "";
  const readIndex = meta.agentIds.indexOf(readTarget);
  const readIds = [`m${readIndex}-${sizes.mainMessages - 1}`, `m${readIndex}-${sizes.mainMessages - 2}`];
  results.push(
    await scenario("http-mark-read+sync", iterations(30), async (index) => {
      const viewer = viewers[index % viewers.length] ?? owner;
      const started = performance.now();
      await http(port, viewer.token, "POST", TEAM_API_ROUTES.agent.conversationRead(readTarget), {
        throughMessageId: readIds[index % 2],
      });
      if (!(await allBarriers(viewers))) throw new Error("A viewer did not answer the barrier.");
      return performance.now() - started;
    }),
  );
  results.push(
    await scenario("search-indexed", iterations(20), (index) =>
      timed(() => indexedSearch(meta.searchWords[index % meta.searchWords.length] ?? "kalo")),
    ),
  );
  const side = new OpenBotDatabase(paths.side);
  await Effect.runPromise(side.initialize());
  side.connection.exec(
    `DELETE FROM thread_message_search_map;
     INSERT INTO thread_message_search(thread_message_search) VALUES('delete-all');
     INSERT INTO thread_message_search_state (id, backfilled, after_rowid) VALUES (1, 0, 0)
       ON CONFLICT(id) DO UPDATE SET backfilled = 0, after_rowid = 0;`,
  );
  const sideSearch = await Effect.runPromise(
    createConversationSearch({ database: side, workerPath: searchWorkerPath }),
  );
  const notIndexedSearch = (query: string) => runCauseEffect(sideSearch.messages({ query, limit: 20 }));
  results.push(
    await scenario("search-not-indexed", iterations(6), (index) =>
      timed(() => notIndexedSearch(meta.searchWords[index % meta.searchWords.length] ?? "kalo")),
    ),
  );
  const searchLoopLag = [
    await searchUnderLoad("search-indexed-x4", meta.searchWords, iterations(20), 4, indexedSearch),
    await searchUnderLoad("search-not-indexed-x4", meta.searchWords, iterations(8), 4, notIndexedSearch),
  ];
  for (const lag of searchLoopLag) {
    progress(
      `${lag.name}: search median ${lag.searchMs.median} ms, loop lag p95 ${lag.loopLagMs.p95} ms, max ${lag.loopLagMs.max} ms`,
    );
  }
  await Effect.runPromise(sideSearch.close());
  side.close();

  const lanes = queuedLanes();
  results.push(
    await scenario("send-drain-check", iterations(40), async (index) => {
      const agentId = lanes[index % Math.max(1, lanes.length)];
      if (!agentId) throw new Error("No queued lane is free of running turns.");
      const started = performance.now();
      const receipt = await runCauseEffect(service.sendMessage({ agentId, text: `Bench send ${index}` }));
      await tick();
      const elapsed = performance.now() - started;
      for (const delivery of receipt.deliveries) {
        if (delivery.status === "queued") await runCauseEffect(service.cancelQueuedMessage(agentId, delivery.id));
      }
      return elapsed;
    }),
  );
  const last = results[results.length - 1];
  if (last) last.note = `${lanes.length} queued lanes without a running turn`;

  const deltaTurn = hub.oldest();
  if (deltaTurn) {
    hub.open.delete(deltaTurn.key);
    const { client, threadId, turnId } = deltaTurn;
    const itemId = `item-${turnId}`;
    client.emit("notification", {
      method: "item/started",
      params: { threadId, turnId, item: { id: itemId, type: "agentMessage", phase: "final_answer" } },
    });
    let text = "";
    results.push(
      await scenario("delta-broadcast", iterations(300), async (index) => {
        const delta = `${WORDS[index % WORDS.length]} `;
        text += delta;
        const started = performance.now();
        client.emit("notification", { method: "item/agentMessage/delta", params: { threadId, turnId, itemId, delta } });
        await tick();
        return performance.now() - started;
      }),
    );
    client.emit("notification", {
      method: "item/completed",
      params: {
        threadId,
        turnId,
        item: { type: "agentMessage", id: itemId, text: text.trim(), phase: "final_answer" },
      },
    });
    client.emit("notification", {
      method: "turn/completed",
      params: { threadId, turn: { id: turnId, status: "completed" } },
    });
    await hub.waitForStarted(hub.started + 1, 10_000);
    await allBarriers(viewers);
  } else errors.push("No open turn for the delta scenario.");

  results.push(
    await scenario("turn-cycle", iterations(30), async () => {
      const turn = hub.oldest();
      if (!turn) throw new Error("No open turn to finish.");
      const before = hub.started;
      const started = performance.now();
      await hub.finish(turn, 10, 0);
      if (!(await hub.waitForStarted(before + 1, 15_000))) throw new Error("The next turn did not start.");
      if (!(await allBarriers(viewers))) throw new Error("A viewer did not answer the barrier.");
      return performance.now() - started;
    }),
  );

  const signalParts = (): Record<string, number> => ({ ...signalPartCounts });
  const accountRequests = (): Record<string, number> => Object.fromEntries(owner.accounts?.requests ?? []);
  const accountReloads = () => owner.accounts?.reloads ?? 0;
  const partsBefore = signalParts();
  const requestsBefore = accountRequests();
  const reloadsBefore = accountReloads();
  const mixed = await mixedMinute(service, hub, viewers, port, meta, normalAgents, queuedLanes);
  const difference = (after: Record<string, number>, before: Record<string, number>) =>
    Object.fromEntries(Object.entries(after).map(([key, value]) => [key, value - (before[key] ?? 0)]));
  const mixedAccountRequests = difference(accountRequests(), requestsBefore);
  const accountReloadReport = {
    mode: options.accountReload,
    viewer: "owner",
    mixedMinute: {
      signals: difference(signalParts(), partsBefore),
      reloads: accountReloads() - reloadsBefore,
      requests: mixedAccountRequests,
      requestTotal: Object.values(mixedAccountRequests).reduce((sum, value) => sum + value, 0),
    },
    run: { signals: signalParts(), reloads: accountReloads(), requests: accountRequests() },
  };
  progress(`account reload: ${JSON.stringify(accountReloadReport.mixedMinute)}`);
  progress(`mixed minute: ${mixed.cpuPercentOfCore}% of one core`);

  const report = {
    label: options.label,
    scale: options.scale,
    commit,
    cwd: process.cwd(),
    createdAt: new Date().toISOString(),
    bun: Bun.version,
    method:
      "Real OpenBotDatabase, AgentStore, MailboxStore, ProviderAccountStore, AgentService, TeamStore and TeamApiServer in one Bun process. Only the codex provider client is fake (in process). Viewers are real WebSocket and HTTP clients in the same process. CPU is process CPU, viewers and the fake provider included. Log level is error.",
    seed: {
      seed: meta.seed,
      seedCommit: meta.seedCommit,
      createdAt: meta.createdAt,
      agents: meta.agentIds.length,
      providerAccounts: meta.accountIds.length + 1,
      completedDeliveries: meta.historyDeliveries,
      openDeliveries: meta.openDeliveries,
      threadMessages: meta.threadMessages,
      mainChatMessages: sizes.mainMessages,
      bigChats: sizes.bigMessages,
      taskThreads: meta.taskThreads,
      routines: meta.routines,
      members: meta.members.length,
      turnLimit: sizes.turnLimit,
    },
    boot,
    idle,
    results,
    searchLoopLag,
    mixedMinute: mixed,
    accountReload: accountReloadReport,
    viewers: viewers.map((viewer) => ({ messages: viewer.messages, bytes: viewer.bytes, snapshots: viewer.snapshots })),
    fakeProvider: {
      turnsStarted: hub.started,
      turnsCompleted: hub.completed,
      turnsOpen: hub.open.size,
      clientsCreated: hub.created,
      accountHomes: hub.homes.size,
      clientsAlive: hub.clients.size,
      unknownMethods: Object.fromEntries(hub.unknownMethods),
    },
    hostWarnings: hostLines.length,
    errors: [...errors, ...results.flatMap((result) => (result.error ? [`${result.name}: ${result.error}`] : []))],
  };
  mkdirSync(options.out, { recursive: true });
  const reportPath = join(options.out, `${options.label}.json`);
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  printTable(report.results, mixed, idle);
  progress(`Report: ${reportPath}`);
  for (const viewer of viewers) {
    viewer.accounts?.stop();
    viewer.socket.close();
  }
  await Effect.runPromise(providerAccounts.close()).catch(() => undefined);
  await Effect.runPromise(server.stop()).catch(() => undefined);
  await runCauseEffect(service.stop()).catch(() => undefined);
  await Effect.runPromise(conversationSearch.close());
  stores.database.close();
  clearTimeout(deadline);
}

interface MixedResult {
  seconds: number;
  cpuMs: number;
  cpuPercentOfCore: number;
  actions: Record<string, number>;
  failedActions: number;
  loopLagMs: { median: number; p95: number; max: number };
  viewerMessages: number;
  viewerBytes: number;
  turnsCompleted: number;
  turnsStarted: number;
}

async function mixedMinute(
  service: Service,
  hub: FakeHub,
  viewers: readonly Viewer[],
  port: number,
  meta: SeedMeta,
  normalAgents: readonly string[],
  queuedLanes: () => string[],
): Promise<MixedResult> {
  const next = random(SEED + 60);
  const durationMs = 60_000;
  const plan: { at: number; kind: string }[] = [];
  const add = (kind: string, count: number) => {
    for (let index = 0; index < count; index += 1) plan.push({ at: Math.floor(next() * (durationMs - 2_000)), kind });
  };
  add("turn", 20);
  add("send", 20);
  add("page", 30);
  add("read", 10);
  add("snapshot", 12);
  add("status", 6);
  add("search", 3);
  plan.sort((left, right) => left.at - right.at);
  const lanes = queuedLanes();
  const actions: Record<string, number> = {};
  let failed = 0;
  const pending: Promise<unknown>[] = [];
  const lags: number[] = [];
  let expectedAt = performance.now() + 50;
  const sampler = setInterval(() => {
    const now = performance.now();
    lags.push(Math.max(0, now - expectedAt));
    expectedAt = now + 50;
  }, 50);
  const messagesBefore = viewers.reduce((sum, viewer) => sum + viewer.messages, 0);
  const bytesBefore = viewers.reduce((sum, viewer) => sum + viewer.bytes, 0);
  const completedBefore = hub.completed;
  const startedBefore = hub.started;
  const cpuBefore = process.cpuUsage();
  const started = performance.now();
  let sends = 0;
  for (const [index, item] of plan.entries()) {
    const wait = started + item.at - performance.now();
    if (wait > 0) await sleep(wait);
    actions[item.kind] = (actions[item.kind] ?? 0) + 1;
    const viewer = viewers[index % viewers.length];
    const run = async () => {
      switch (item.kind) {
        case "turn": {
          const turn = hub.oldest();
          if (turn) await hub.finish(turn, 30, 50);
          return;
        }
        case "send": {
          const agentId = lanes[sends % Math.max(1, lanes.length)] ?? meta.agentIds[sends % meta.agentIds.length] ?? "";
          sends += 1;
          await runCauseEffect(service.sendMessage({ agentId, text: `Mixed send ${index}` }));
          return;
        }
        case "page": {
          const agentId = normalAgents[(index * 17) % normalAgents.length] ?? "";
          if (viewer)
            await http(port, viewer.token, "GET", `${TEAM_API_ROUTES.agent.conversationPage(agentId)}?limit=50`);
          return;
        }
        case "read": {
          const agentIndex = (index * 5) % meta.agentIds.length;
          const agentId = meta.agentIds[agentIndex] ?? "";
          const count = sizes.bigMessages[agentIndex] ?? sizes.mainMessages;
          if (viewer)
            await http(port, viewer.token, "POST", TEAM_API_ROUTES.agent.conversationRead(agentId), {
              throughMessageId: `m${agentIndex}-${count - 1 - (index % 3)}`,
            });
          return;
        }
        case "snapshot":
          service.getRuntimeSnapshot();
          return;
        case "status":
          service.getStatus();
          return;
        case "search":
          await runCauseEffect(
            service.searchConversationMessages(
              meta.searchWords[index % meta.searchWords.length] ?? "kalo",
              undefined,
              undefined,
              20,
            ),
          );
          return;
      }
    };
    pending.push(
      run().catch(() => {
        failed += 1;
      }),
    );
  }
  const remaining = started + durationMs - performance.now();
  if (remaining > 0) await sleep(remaining);
  const elapsed = performance.now() - started;
  const cpu = cpuMs(cpuBefore);
  clearInterval(sampler);
  await Promise.all(pending);
  const sortedLags = [...lags].sort((left, right) => left - right);
  const lagAt = (fraction: number) =>
    Math.round((sortedLags[Math.min(sortedLags.length - 1, Math.ceil(fraction * sortedLags.length) - 1)] ?? 0) * 10) /
    10;
  return {
    seconds: Math.round(elapsed / 100) / 10,
    cpuMs: Math.round(cpu),
    cpuPercentOfCore: Math.round((cpu / elapsed) * 1000) / 10,
    actions,
    failedActions: failed,
    loopLagMs: { median: lagAt(0.5), p95: lagAt(0.95), max: lagAt(1) },
    viewerMessages: viewers.reduce((sum, viewer) => sum + viewer.messages, 0) - messagesBefore,
    viewerBytes: viewers.reduce((sum, viewer) => sum + viewer.bytes, 0) - bytesBefore,
    turnsCompleted: hub.completed - completedBefore,
    turnsStarted: hub.started - startedBefore,
  };
}

function printTable(results: readonly ScenarioResult[], mixed: MixedResult, idle: { cpuPercentOfCore: number }): void {
  const rows = [
    ["scenario", "n", "median ms", "p95 ms", "mean ms", "cpu ms/it"],
    ...results.map((result) => [
      result.error ? `${result.name} (error)` : result.name,
      String(result.iterations),
      result.medianMs.toFixed(2),
      result.p95Ms.toFixed(2),
      result.meanMs.toFixed(2),
      result.cpuMsPerIteration.toFixed(2),
    ]),
  ];
  const widths = rows[0]?.map((_, column) => Math.max(...rows.map((row) => (row[column] ?? "").length))) ?? [];
  for (const row of rows) {
    progress(
      row
        .map((cell, column) => (column === 0 ? cell.padEnd(widths[column] ?? 0) : cell.padStart(widths[column] ?? 0)))
        .join("  "),
    );
  }
  progress(`idle: ${idle.cpuPercentOfCore}% of one core`);
  progress(
    `mixed minute: ${mixed.cpuPercentOfCore}% of one core, loop lag p95 ${mixed.loopLagMs.p95} ms, max ${mixed.loopLagMs.max} ms`,
  );
}

if (options.reseed || !existsSync(join(seedDir, "seed-meta.json"))) {
  await buildSeed();
  const child = spawnSync(
    process.execPath,
    [
      "--preload",
      resolve(import.meta.dirname, "team-api-routes-e2e-electron.mjs"),
      import.meta.path,
      ...process.argv.slice(2).filter((argument) => argument !== "--reseed"),
    ],
    { stdio: "inherit", cwd: process.cwd() },
  );
  process.exit(child.status ?? 1);
}

const meta: SeedMeta = JSON.parse(readFileSync(join(seedDir, "seed-meta.json"), "utf8"));
try {
  await measure(meta);
  process.exit(0);
} catch (error) {
  process.stderr.write(`The bench failed: ${error instanceof Error ? error.message : "unknown error"}\n`);
  process.exit(1);
}
