import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, utimes, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { basename, dirname, join, resolve } from "node:path";
import { PROVIDERS_V8_CAPABILITY, PROVIDERS_V8_ROUTES } from "@openbot/contracts/team-protocol/providers-v8";
import { TEAM_PROTOCOL_V9 } from "@openbot/contracts/team-protocol/v9";
import { plugin } from "bun";
import { Effect } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { ProviderRuntime } from "../src/backend/agent/provider-runtime";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { BUILT_IN_PROVIDER_DRIVERS, NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";
import { tarExecutable } from "../src/main/provider-runtime-archive";
import { INSTALL_RECORD } from "../src/main/provider-runtime-descriptors";
import { ProviderRuntimeManager } from "../src/main/provider-runtime-manager";
import type { TeamApiAdmin } from "../src/main/team-api/dependencies";
import { installFakeAgent, readJsonl } from "./provider-fakes/host";

plugin({
  name: "copilot-team-api-electron",
  setup(build) {
    build.module("electron", () => ({
      loader: "object",
      exports: {
        ipcMain: {},
        BrowserWindow: {},
        app: {},
        webContents: {},
        session: {},
        safeStorage: {},
        shell: {},
        nativeImage: {},
        clipboard: {},
        dialog: {},
        net: {},
        screen: {},
        systemPreferences: {},
        powerMonitor: {},
        Notification: {},
      },
    }));
  },
});
const { routeProviders } = await import("../src/main/team-api/route-providers");
const out = resolve(import.meta.dirname, "../.openbot-build/copilot-disconnected-e2e");
await mkdir(out, { recursive: true });
const root = await mkdtemp(join(out, "host-"));
const log = join(root, "launches.jsonl");
const home = join(root, "copilot-home");
const shared = join(root, "shared-cache");
const history = join(home, "session-state", "existing");
const allowed = join(home, "allowed");
process.env.COPILOT_HOME = home;
process.env.COPILOT_PKG_CACHE_HOME = shared;
delete process.env.OPENBOT_COPILOT_PATH;
const store = new AgentStore(join(root, "profile"), join(root, "home"), new OpenBotDatabase(join(root, "profile")));
const update = join(root, "copilot");
await installFakeAgent(update, "copilot-policy", { FAKE_LOG: log, FAKE_VERSION: "999.0.1" });
const archive = execFileSync(tarExecutable(), ["-czf", "-", "-C", root, "copilot"]);
const checksum = createHash("sha256").update(archive).digest("hex");
let downloads = 0;
const manager = new ProviderRuntimeManager({
  root: join(root, "runtimes"),
  isProviderOn: (id) => id === "copilot",
  fetchImpl: async (url) => {
    if (String(url).endsWith("github/copilot-cli/releases/latest"))
      return Response.json({
        tag_name: "v999.0.1",
        assets: [{ name: `copilot-${target}.tar.gz`, digest: `sha256:${checksum}`, size: archive.byteLength }],
      });
    if (String(url).includes("github/copilot-cli/releases/download/")) {
      downloads++;
      return new Response(new Uint8Array(archive));
    }
    return new Response(null, { status: 404 });
  },
});
const pinned = manager.executablePath("copilot");
assert.ok(pinned);
const directory = dirname(dirname(dirname(pinned)));
const target = basename(directory);
const current = join(directory, "999.0.0");
const executable = join(current, "bin", "copilot");
const cache = join(directory, ".999.0.0.copilot-pkg");
const oldCache = join(directory, ".998.0.0.copilot-pkg");
const old = join(directory, "998.0.0");
const orphan = join(directory, ".997.0.0.copilot-pkg");
const recent = join(directory, "998.0.1");
const recentCache = join(directory, ".998.0.1.copilot-pkg");
const runtime: ProviderRuntime = new ProviderRuntime({
  offProviders: BUILT_IN_PROVIDER_DRIVERS.map((driver) => driver.id).filter((id) => id !== "copilot"),
  conversation: new ConversationRuntime(
    store,
    () => undefined,
    () => store.list(),
  ),
  hooks: {
    bindClient: () => undefined,
    onProvidersReady: () => Effect.void,
    onProviderLost: () => undefined,
    onClientStopped: () => Effect.void,
    isStopping: () => false,
    isProviderBusy: () => false,
    isAgentBusy: () => false,
    isProviderAssigned: () => false,
    onAgentClientLost: () => Effect.void,
    sharedRoot: () => join(root, "shared"),
    onProviderResumed: () => undefined,
    onProviderActivated: () => Effect.void,
    captureConfigRevision: () => 0,
  },
  emit: (event) => {
    if (event.type === "status")
      manager.setCopilotState(event.status.providers?.find((row) => row.id === "copilot")?.state);
  },
  emitError: () => undefined,
  requestTimeoutMs: 5_000,
  preferredProvider: "copilot",
  clientFactory: null,
  bundledExecutables: { copilot: executable },
  credentials: NO_PROVIDER_CREDENTIALS,
  redactMcp: (text) => text,
});

const unused = (): never => {
  throw new Error("Unexpected provider operation");
};
const admin: TeamApiAdmin = {
  providers: {
    service: {
      startProviderCodeLogin: unused,
      submitProviderCodeLogin: unused,
      cancelProviderCodeLogin: unused,
      changeProviderCredential: unused,
      clearProviderCredential: unused,
      signInCodexWithApiKey: unused,
      getStatus: () => runtime.status(),
      setProviderOn: unused,
    },
    credentials: { status: () => "missing", set: () => Effect.void, clear: unused },
    runtimes: manager,
    customProviders: {
      list: unused,
      save: unused,
      peerUpdate: unused,
      peerHarnessUpdate: unused,
      peerModelSettingsUpdate: unused,
      remove: unused,
    },
    pasteSignIn: false,
  },
};
const server = createServer((request, response) => {
  const json = (status: number, body: object | null) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(body));
    return "handled" as const;
  };
  void routeProviders(
    {
      request,
      response,
      method: request.method ?? "GET",
      url: new URL(request.url ?? "/", "http://127.0.0.1"),
      protocol: TEAM_PROTOCOL_V9,
      capabilities: new Set([PROVIDERS_V8_CAPABILITY]),
      member: {
        id: "owner",
        username: "owner",
        email: "owner@example.com",
        name: "Owner",
        role: "owner",
        createdAt: new Date(0).toISOString(),
        disabled: false,
      },
      token: "test",
      sessionId: "test",
      sessionExpiresAt: new Date(Date.now() + 60_000).toISOString(),
      fromChrome: false,
      sentMessage: () => undefined,
      agentLevel: () => "manage",
      json,
      empty: (status) => json(status, null),
    },
    admin,
  ).catch(() => json(500, null));
});

async function waitFor(condition: () => boolean) {
  const deadline = Date.now() + 10_000;
  while (!condition()) {
    assert.ok(Date.now() < deadline, "The expected provider state did not arrive.");
    await new Promise((done) => setTimeout(done, 50));
  }
}

const calls = () => readJsonl<{ method: string; cache: string }>(log);
try {
  for (const dir of [shared, history, oldCache, cache, old, orphan, recent, recentCache])
    await mkdir(dir, { recursive: true });
  await utimes(old, new Date(0), new Date(0));
  await utimes(orphan, new Date(0), new Date(0));
  await installFakeAgent(executable, "copilot-policy", { FAKE_LOG: log });
  const digest = createHash("sha256")
    .update(await readFile(executable))
    .digest("hex");
  await writeFile(
    join(current, INSTALL_RECORD),
    JSON.stringify({
      layoutVersion: 1,
      runtime: "copilot",
      version: "999.0.0",
      target,
      files: { "bin/copilot": digest },
    }),
  );
  await runCauseEffect(manager.initialize());
  assert.equal(manager.getStatus().providers.copilot.phase, "ready");
  await runCauseEffect(manager.removeOldVersions());
  await waitFor(() => !existsSync(old) && !existsSync(oldCache) && !existsSync(orphan));
  assert.ok(existsSync(cache) && existsSync(recent) && existsSync(recentCache));
  manager.setCopilotState("checking");
  manager.startUpdateChecks();
  await runCauseEffect(manager.checkForUpdates());
  assert.equal(manager.getStatus().providers.copilot.availableVersion, null);
  assert.equal(downloads, 0);
  await runCauseEffect(runtime.start());
  assert.ok(runtime.signInRequired("copilot"));
  const initial = await calls();
  assert.ok(initial.some((call) => call.method === "session/new"));
  assert.ok(initial.some((call) => call.method === "version"));
  assert.ok(initial.every((call) => call.cache === cache));
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const check = async () => {
    const response = await fetch(`http://127.0.0.1:${address.port}${PROVIDERS_V8_ROUTES.runtimesCheck}`, {
      method: "POST",
      body: "{}",
      headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(10000),
    });
    assert.equal(response.status, 200);
    await response.arrayBuffer();
  };
  for (let i = 0; i < 3; i++) {
    await runCauseEffect(runtime.refreshProviders({ automatic: true }));
    await check();
  }
  assert.equal(manager.getStatus().providers.copilot.availableVersion, null);
  assert.equal(manager.getStatus().providers.copilot.version, "999.0.0");
  assert.equal(downloads, 0);
  const afterRefresh = await calls();
  assert.deepEqual(afterRefresh, initial);
  await runCauseEffect(runtime.refreshProviders({ automatic: false }));
  assert.ok((await calls()).length > initial.length);
  assert.ok(runtime.signInRequired("copilot"));
  await writeFile(allowed, "");
  await writeFile(join(home, "config.json"), "{}");
  await waitFor(
    () => runtime.status().providers?.some((row) => row.id === "copilot" && row.state === "available") === true,
  );
  await waitFor(() => manager.getStatus().providers.copilot.version === "999.0.1");
  assert.equal(downloads, 1);
  const updatedCache = join(directory, ".999.0.1.copilot-pkg");
  await mkdir(updatedCache, { recursive: true });
  await writeFile(join(updatedCache, "package"), "cached");
  await runCauseEffect(manager.stop());
  const restarted = new ProviderRuntimeManager({
    root: join(root, "runtimes"),
    isProviderOn: (id) => id === "copilot",
  });
  try {
    const status = await runCauseEffect(restarted.initialize());
    assert.equal(status.providers.copilot.phase, "ready");
    assert.equal(status.providers.copilot.version, "999.0.1");
    assert.equal(await readFile(join(updatedCache, "package"), "utf8"), "cached");
  } finally {
    await runCauseEffect(restarted.stop());
  }
  const launches = await calls();
  assert.ok(launches.some((call) => call.cache === updatedCache));
  assert.ok(launches.every((call) => call.cache === cache || call.cache === updatedCache));
  assert.ok(existsSync(shared) && existsSync(history) && existsSync(cache));
  const report = {
    passed: true,
    automaticRefreshes: 3,
    extraSessionsWhileDisconnected: afterRefresh.slice(initial.length).filter((call) => call.method === "session/new")
      .length,
    downloadsAfterSignIn: downloads,
    updateOfferWhilePaused: false,
    restartVersion: "999.0.1",
    privateCache: true,
    oldCacheRemoved: true,
    sharedFilesPreserved: true,
  };
  await writeFile(join(out, "report.json"), JSON.stringify(report, null, 2));
  process.stdout.write(`${JSON.stringify(report)}\n`);
} finally {
  server.close();
  await runCauseEffect(manager.stop());
  for (const client of await runCauseEffect(runtime.dispose())) await runCauseEffect(client.stop());
  await rm(root, { recursive: true, force: true });
}
