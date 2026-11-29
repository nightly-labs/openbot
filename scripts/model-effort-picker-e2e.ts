import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentModelOption, type ClientAgentModelOption } from "@openbot/contracts/ipc";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { teamHttpCodec } from "@openbot/contracts/team-protocol/http-codecs";
import solidPlugin from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { Effect } from "effect";
import { chromium, type Page } from "playwright-core";
import { createServer } from "vite";
import { ModelCatalog } from "../src/backend/agent/model-catalog";
import { requestedRuntime } from "../src/backend/agent/model-tools";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { decodeModelListResponse } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { parseUpdateAgent } from "../src/main/ipc/agent-inputs";
import { decodeAgentModelOptions } from "../src/main/remote-agent-decoding";
import { decodeAgent, decodeAgentModels } from "../src/preload/agent-decoding";
import { installFakeAgent, readJsonl, stopClients } from "./provider-fakes/host";

const CONFIGURABLE = "gemini-4-neon";
const RETIRED = "gemini-3-neon";
const FIXED = "gemini-pro-orchestrator-neon";
const repo = resolve(import.meta.dirname, "..");
const output = join(repo, ".openbot-build", "model-effort-picker-e2e", "after");
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
const root = await mkdtemp(join(repo, ".openbot-build", "model-effort-state-"));
const executable = join(root, "agy", "1.5.11", "bin", "antigravity");
process.env.GEMINI_HOME = join(root, "gemini");
process.env.OPENBOT_ANTIGRAVITY_PATH = executable;

const driver = requireProviderDriver("antigravity");
async function discover(path: string) {
  const log = join(root, `${path}.jsonl`);
  await installFakeAgent(executable, "antigravity-model-effort", { FAKE_EFFORT_DISCOVERY: path, FAKE_LOG: log });
  const client = driver.createClient(
    { executable, version: "1.5.11", source: "managed" },
    10_000,
    NO_PROVIDER_CREDENTIALS,
  );
  try {
    client.start();
    const catalog = new ModelCatalog({
      client: (provider) => (provider === "antigravity" ? client : undefined),
      isSignedOut: () => false,
      requestTimeoutMs: 10_000,
      recordProviderError: () => undefined,
      startSettingsChanged: () => Effect.void,
    });
    const { models } = await runCauseEffect(catalog.read(client, driver.catalog));
    if (path === "timeout") {
      const listing = await runCauseEffect(client.request("model/list", {}, decodeModelListResponse));
      assert.equal(listing.data.find((model) => model.model === FIXED)?.reasoningEffortConfigurable, false);
    }
    const probes = (await readJsonl<{ event: string; model: string }>(log)).map((entry) => entry.model);
    return { models, probes };
  } finally {
    await stopClients([client]);
  }
}

function throughTeamApi(protocol: number, models: readonly ClientAgentModelOption[]) {
  const codec = teamHttpCodec(protocol);
  const path = TEAM_API_ROUTES.agents.models;
  const response = codec.encodeResponse("GET", path, 200, models, {});
  return decodeAgentModelOptions(codec.decodeResponse("GET", path, 200, JSON.parse(response)));
}

const browserModule = `
import { ProviderModelPicker } from "@openbot/ui/components/ProviderModelPicker";
import { render } from "@solidjs/web";
import { createComponent, createSignal } from "solid-js";
import { StaticI18nProvider } from "/src/renderer/src/i18n-context.tsx";
import { createSettingsStore } from "/src/renderer/src/features/conversation/stores/settings-store.ts";
import "/src/renderer/src/styles.css";

const data = await fetch("/scenario" + location.search).then((response) => response.json());
render(() => createComponent(StaticI18nProvider, {
  locale: "en",
  get children() {
    const [agent, setAgent] = createSignal(data.agent);
    const [provider, setProvider] = createSignal(data.agent.provider);
    const [model, setModel] = createSignal(data.agent.model);
    const [effort, setEffort] = createSignal(data.agent.reasoningEffort);
    const store = createSettingsStore({
      props: { get agent() { return agent(); }, agentStatus: data.status, modelOptions: data.models },
      runtimeSettingsAttempts: new Map(),
      runtimeSettingsSaveTails: new Map(),
      settingsProvider: provider,
      setSettingsProvider: setProvider,
      settingsModel: model,
      setSettingsModel: setModel,
      settingsReasoning: effort,
      setSettingsReasoning: setEffort,
      setComposerError: (error) => { if (error) throw new Error(error); },
      viewIsMounted: () => true,
      saveAgentPatch: async (patch) => {
        const response = await fetch("/agent", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ agentId: agent().id, ...patch }),
        });
        if (!response.ok) throw new Error(await response.text());
        setAgent(await response.json());
        return true;
      },
    });
    return createComponent(ProviderModelPicker, {
      get provider() { return provider(); },
      get value() { return model(); },
      get reasoningEffort() { return effort(); },
      modelOptions: data.models,
      agentStatus: data.status,
      onChange: store.selectAndConfirmModel,
      onReasoningEffortChange: store.selectAndConfirmReasoning,
    });
  },
}), document.body);
`;

async function switchModels(page: Page, origin: string, name: string, legacy = false) {
  const configurable = page.getByRole("button", { name: /^Agent model: Gemini 4 \(Neon\)/u });
  const fixed = page.getByRole("button", { name: /^Agent model: Orchestrator \(Neon\)/u });
  const effort = page.getByRole("button", { name: /^Agent reasoning effort\b/u });
  const select = async (model: string) => {
    const [response] = await Promise.all([
      page.waitForResponse((response) => new URL(response.url()).pathname === "/agent"),
      page.getByRole("option", { name: model, exact: true }).click(),
    ]);
    assert.ok(response.ok(), await response.text());
    const saved = decodeAgent(await response.json());
    const patch = parseUpdateAgent(response.request().postDataJSON());
    return { patch, savedEffort: saved.reasoningEffort };
  };

  await page.goto(`${origin}/?case=${name}`);
  await configurable.click();
  await page.getByRole("button", { name: "Agent reasoning effort High", exact: true }).waitFor();
  await page.screenshot({ path: join(output, `${name}-configurable.png`) });
  const toFixed = await select("Orchestrator (Neon)");
  await fixed.waitFor();
  const trigger = await fixed.getAttribute("aria-label");
  assert.equal(trigger, `Agent model: Orchestrator (Neon)${legacy ? " · Medium" : ""}`, name);
  assert.equal(await effort.isVisible(), legacy, name);
  assert.equal(toFixed.patch.reasoningEffort, legacy ? "medium" : undefined, name);
  assert.equal(toFixed.savedEffort, "medium", name);
  await page.screenshot({ path: join(output, `${name}-orchestrator.png`) });
  const restored = await select("Gemini 4 (Neon)");
  const expected = legacy ? "Medium" : "Low";
  await page.getByRole("button", { name: `Agent reasoning effort ${expected}`, exact: true }).waitFor();
  assert.equal(restored.patch.reasoningEffort, expected.toLowerCase(), name);
  assert.equal(restored.savedEffort, expected.toLowerCase(), name);
  await page.screenshot({ path: join(output, `${name}-restored.png`) });
  return { trigger, toFixed, restored };
}

const report = {
  passed: false,
  discovery: new Map<string, Awaited<ReturnType<typeof discover>>>(),
  cases: new Map<string, Awaited<ReturnType<typeof switchModels>>>(),
  pickerEdges: false,
  retiredModelEffort: "",
  failure: "",
};

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const unused = () => {
  throw new Error("The model picker does not use the browser service.");
};
const browserHost: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => undefined,
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  onChanged: () => () => undefined,
  onControlChanged: () => () => undefined,
  onDocumentChanged: () => () => undefined,
  clearControls: () => undefined,
  endControl: () => undefined,
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};

const state = join(root, "state");
const database = new OpenBotDatabase(state);
const store = new AgentStore(state, join(root, "home"), database);
const mailbox = new MailboxStore(state, store.sharedRoot, store.database);
const service = new AgentService({
  store,
  mailbox,
  browser: browserHost,
  preferredProvider: "antigravity",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "antigravity"),
});

try {
  for (const path of ["sweep", "malformed", "timeout", "metadata"]) {
    const discovered = await discover(path);
    report.discovery.set(path, discovered);
    const fixed = discovered.models.find((model) => model.id === FIXED);
    assert.ok(fixed, path);
    assert.deepEqual(fixed.supportedReasoningEfforts, [], path);
    assert.equal(fixed.reasoningEffortConfigurable, false, path);
    assert.equal(fixed.defaultReasoningEffort, "medium", path);
    assert.equal(discovered.probes.includes(FIXED), path !== "metadata", path);
  }

  const retired = await runCauseEffect(
    Effect.gen(function* () {
      yield* store.initialize();
      const agent = yield* store.createAgent({
        name: "Retired model",
        description: "",
        avatarSeed: "retired-model-e2e",
        avatarHue: null,
      });
      return yield* store.updateAgent({
        agentId: agent.id,
        provider: "antigravity",
        model: RETIRED,
        reasoningEffort: "high",
      });
    }),
  );
  await runCauseEffect(service.initialize());
  await runCauseEffect(service.refreshProvider("antigravity"));
  const models = service.listModels().filter((model) => model.provider === "antigravity");
  const configurable = models.find((model) => model.id === CONFIGURABLE);
  const fixed = models.find((model) => model.id === FIXED);
  assert.ok(configurable && fixed);
  assert.deepEqual(configurable.supportedReasoningEfforts, ["low", "medium", "high"]);
  assert.ok(!models.some((model) => model.id === RETIRED));
  const upgraded = store.get(retired.id);
  assert.equal(upgraded?.model, CONFIGURABLE, "The catalog replaces the retired model with its newer family model.");
  assert.equal(upgraded.reasoningEffort, "high", "The family replacement keeps the saved effort it supports.");
  report.retiredModelEffort = upgraded.reasoningEffort;
  assert.equal(requestedRuntime(retired, { model: CONFIGURABLE }, models).reasoningEffort, "high");
  const target = { provider: "antigravity", model: FIXED, reasoningEffort: "medium" } as const;
  assert.equal(requestedRuntime(target, { model: CONFIGURABLE }, models).reasoningEffort, "low");
  assert.throws(
    () => requestedRuntime(target, { reasoningEffort: "medium" }, models),
    /has no reasoning effort setting/u,
  );

  const agent = await runCauseEffect(
    store.createAgent({ name: "Model effort", description: "", avatarSeed: "model-effort-e2e", avatarHue: null }),
  );
  const scenarios = new Map<string, ClientAgentModelOption[]>([
    ["local", decodeAgentModels(models)],
    ["ipc-fixed-medium", decodeAgentModels([configurable, legacyModel(fixed)])],
    ["team-v10", throughTeamApi(10, models)],
    ["team-v8", throughTeamApi(8, models)],
    ["legacy-fixed-medium", throughTeamApi(8, [configurable, legacyModel(fixed)])],
  ]);
  scenarios.set("cross-rail", [
    ...decodeAgentModels(models),
    { ...configurable, provider: "codex", id: "gpt-test", name: "Codex Test", defaultReasoningEffort: "high" },
  ]);
  await writeFile(join(root, "picker.js"), browserModule);
  const vite = await createServer({
    configFile: false,
    appType: "custom",
    root: repo,
    cacheDir: join(root, "vite"),
    plugins: [solidPlugin({ performanceTracks: false }), tailwindcss({ optimize: false })],
    resolve: { alias: [{ find: "solid-js/web", replacement: "@solidjs/web" }], dedupe: ["solid-js", "@solidjs/web"] },
    optimizeDeps: { entries: [join(root, "picker.js")], include: ["qrcode"] },
    server: { host: "127.0.0.1", port: 0, strictPort: true, hmr: false, watch: null },
  });
  try {
    vite.middlewares.use(async (request, response, next) => {
      const url = new URL(request.url ?? "/", "http://127.0.0.1");
      try {
        if (url.pathname === "/") {
          response.setHeader("Content-Type", "text/html");
          response.end(
            await vite.transformIndexHtml(
              "/",
              `<!doctype html><html lang="en"><body><script type="module" src="/.openbot-build/${basename(root)}/picker.js"></script></body></html>`,
            ),
          );
          return;
        }
        if (url.pathname === "/scenario") {
          const name = url.searchParams.get("case") ?? "";
          const modelOptions = scenarios.get(name);
          assert.ok(modelOptions);
          const status = service.getStatus();
          const providers =
            name === "cross-rail"
              ? [
                  ...(status.providers ?? []).filter((provider) => provider.id !== "codex"),
                  { id: "codex", state: "available", version: null, message: null },
                ]
              : status.providers;
          response.setHeader("Content-Type", "application/json");
          response.end(
            JSON.stringify({ agent: store.get(agent.id), status: { ...status, providers }, models: modelOptions }),
          );
          return;
        }
        if (url.pathname === "/agent" && request.method === "PATCH") {
          const chunks = [];
          for await (const chunk of request) chunks.push(chunk);
          const patch = parseUpdateAgent(JSON.parse(Buffer.concat(chunks).toString("utf8")));
          const saved = await runCauseEffect(service.updateAgent(patch));
          response.setHeader("Content-Type", "application/json");
          response.end(JSON.stringify(saved));
          return;
        }
        next();
      } catch (error) {
        process.stderr.write(`${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`);
        response.statusCode = 500;
        response.end(error instanceof Error ? error.message : String(error));
      }
    });
    await vite.listen();
    const address = vite.httpServer?.address();
    assert.ok(address && typeof address === "object");
    const origin = `http://127.0.0.1:${address.port}`;
    const browser = await chromium.launchPersistentContext(join(root, "chromium"), {
      executablePath: process.env.BROWSER_EXECUTABLE,
      viewport: { width: 1280, height: 900 },
    });
    try {
      const page = await browser.newPage();
      page.setDefaultTimeout(20_000);
      page.on("pageerror", (error) => process.stderr.write(`${error.stack ?? error.message}\n`));
      for (const name of scenarios.keys()) {
        if (name === "cross-rail") continue;
        const oldHost = name === "legacy-fixed-medium";
        await runCauseEffect(
          store.updateAgent({
            agentId: agent.id,
            provider: "antigravity",
            model: CONFIGURABLE,
            reasoningEffort: "high",
          }),
        );
        report.cases.set(name, await switchModels(page, origin, name, oldHost));
      }
      const saved = await runCauseEffect(
        service.updateAgent({ agentId: agent.id, model: FIXED, reasoningEffort: "none" }),
      );
      assert.equal(saved.reasoningEffort, "medium");
      const restored = await runCauseEffect(service.updateAgent({ agentId: agent.id, model: CONFIGURABLE }));
      assert.equal(restored.reasoningEffort, "low");

      await runCauseEffect(store.updateAgent({ agentId: agent.id, model: FIXED, reasoningEffort: "medium" }));
      await page.goto(`${origin}/?case=cross-rail`);
      await page.getByRole("button", { name: "Agent model: Orchestrator (Neon)", exact: true }).click();
      await page.getByRole("tab", { name: /Codex/u }).click();
      await page.getByRole("button", { name: "Agent reasoning effort High", exact: true }).waitFor();

      await runCauseEffect(store.updateAgent({ agentId: agent.id, model: CONFIGURABLE, reasoningEffort: "none" }));
      await page.goto(`${origin}/?case=local`);
      await page.getByRole("button", { name: "Agent model: Gemini 4 (Neon) · Low", exact: true }).click();
      await page.getByRole("button", { name: "Agent reasoning effort Low", exact: true }).click();
      const [repair] = await Promise.all([
        page.waitForResponse((response) => new URL(response.url()).pathname === "/agent"),
        page.getByRole("option", { name: "Low", exact: true }).click(),
      ]);
      assert.ok(repair.ok(), await repair.text());
      assert.equal(decodeAgent(await repair.json()).reasoningEffort, "low");
      report.pickerEdges = true;
    } finally {
      await browser.close();
    }
  } finally {
    await vite.close();
  }
  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  try {
    try {
      await runCauseEffect(service.stop());
    } finally {
      database.close();
      await rm(root, { recursive: true, force: true });
    }
  } catch (error) {
    report.passed = false;
    const cleanupFailure = error instanceof Error ? (error.stack ?? error.message) : String(error);
    report.failure = [report.failure, cleanupFailure].filter(Boolean).join("\n");
  }
  const file = join(output, "report.json");
  await writeFile(
    file,
    `${JSON.stringify(
      {
        ...report,
        discovery: Object.fromEntries(report.discovery),
        cases: Object.fromEntries(report.cases),
      },
      null,
      2,
    )}\n`,
  );
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${file}\n`);
  if (!report.passed) {
    process.stderr.write(`${report.failure}\n`);
    process.exitCode = 1;
  }
}

function legacyModel(model: AgentModelOption): AgentModelOption {
  return { ...model, supportedReasoningEfforts: ["medium"], reasoningEffortConfigurable: false };
}
