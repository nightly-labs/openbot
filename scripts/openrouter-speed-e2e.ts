import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { OPENROUTER_TIER_ENDPOINTS_URL } from "../src/backend/openrouter-service-tiers";
import { completeLines } from "./complete-lines";
import { installFakeAgent } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/openrouter-speed-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-openrouter-speed-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const piDirectory = join(root, "pi-agent");
const executable = join(root, "bin", "pi");
const logPath = join(root, "pi.jsonl");
const PROVIDER = "openrouter";
const TIER_MODEL = "deepseek/deepseek-v4.1-flash-1214";
const PLAIN_MODEL = "fake/plain";

process.env.HOME = home;
process.env.OPENBOT_PI_PATH = executable;
process.env.PI_CODING_AGENT_DIR = piDirectory;
mkdirSync(home, { recursive: true });
mkdirSync(piDirectory, { recursive: true });
await installFakeAgent(executable, "pi-openrouter-speed", { FAKE_LOG: logPath, FAKE_DIR: root });

const tierReads: string[] = [];
const realFetch = globalThis.fetch;
const fakeFetch = async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
  const url = input instanceof Request ? input.url : String(input);
  if (url !== OPENROUTER_TIER_ENDPOINTS_URL) return realFetch(input, init);
  tierReads.push(url);
  return Response.json({
    data: [
      { model_id: TIER_MODEL, service_tier: null, provider_name: "DeepSeek" },
      { model_id: TIER_MODEL, service_tier: "priority", provider_name: "DeepSeek" },
      { model_id: TIER_MODEL, service_tier: "ultrafast", provider_name: "DeepSeek" },
      { model_id: PLAIN_MODEL, service_tier: null, provider_name: "Fake" },
      { model_id: null, service_tier: "priority", provider_name: "Fake" },
      "not an endpoint",
    ],
  });
};
globalThis.fetch = Object.assign(fakeFetch, { preconnect: realFetch.preconnect });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { requireProviderDriver } = await import("../src/backend/provider-drivers");

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

interface ProviderRequest {
  text: string;
  model: string;
  payload: { service_tier?: string; max_tokens?: number };
}

const requests = (): ProviderRequest[] =>
  existsSync(logPath)
    ? completeLines(readFileSync(logPath, "utf8"))
        .filter(Boolean)
        .map((line) => JSON.parse(line))
        .filter((entry) => entry.event === "request")
    : [];

const report: {
  models: Record<string, { fastServiceTier: string | null; ultrafastServiceTier: string | null }>;
  cases: Record<string, { model: string; serviceTier: string | null; maxTokens: number | null }>;
  tierReads: number;
  passed: boolean;
  failures: string[];
  error?: string;
} = { models: {}, cases: {}, tierReads: 0, passed: false, failures: [] };

const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: PROVIDER,
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== PROVIDER),
  clientFactory: (_provider, cli) =>
    requireProviderDriver(PROVIDER).createClient(cli, 10_000, {
      apiKey: () => "fake-key",
      customProviders: () => [],
      mcpServers: () => [],
    }),
  cacheExpiryCompaction: () => false,
});
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));

try {
  await runCauseEffect(agents.initialize());
  const listed = await waitFor("the OpenRouter models", () => {
    const models = agents.listModels().filter((model) => model.provider === PROVIDER);
    return models.length >= 2 ? models : null;
  });
  for (const model of listed)
    report.models[model.id] = {
      fastServiceTier: model.fastServiceTier ?? null,
      ultrafastServiceTier: model.ultrafastServiceTier ?? null,
    };
  const tierModel = listed.find((model) => model.fastServiceTier);
  const plainModel = listed.find((model) => !model.fastServiceTier);
  if (tierModel?.fastServiceTier !== "fast" || tierModel.ultrafastServiceTier !== "ultrafast")
    report.failures.push(`the tier model has no fast and ultrafast speeds: ${JSON.stringify(report.models)}.`);
  if (!plainModel || plainModel.ultrafastServiceTier)
    report.failures.push(`the model without tiers shows a speed: ${JSON.stringify(report.models)}.`);
  if (!tierModel || !plainModel) throw new Error("The model list is not as expected.");

  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Speed",
      description: "Checks the OpenRouter speed tiers.",
      avatarSeed: "speed",
      avatarHue: null,
      initialMessage: "FIRST",
      provider: PROVIDER,
      model: tierModel.id,
    }),
  );
  await waitFor(
    "the first turn to end",
    () => requests().some((entry) => entry.text.includes("FIRST")) && idle(agent.id),
  );

  const runCase = async (text: string, expectedModel: string, expectedTier: string | null) => {
    await runCauseEffect(agents.sendMessage({ agentId: agent.id, text }));
    const request = await waitFor(`the message "${text}"`, () =>
      idle(agent.id) ? requests().find((entry) => entry.text.includes(text)) : null,
    );
    const serviceTier = request.payload.service_tier ?? null;
    const maxTokens = request.payload.max_tokens ?? null;
    report.cases[text] = { model: request.model, serviceTier, maxTokens };
    if (request.model !== expectedModel)
      report.failures.push(`${text}: the request used ${request.model}, not ${expectedModel}.`);
    if (serviceTier !== expectedTier)
      report.failures.push(`${text}: the service tier is ${serviceTier}, not ${expectedTier}.`);
    if (maxTokens !== 128_000) report.failures.push(`${text}: max_tokens is ${maxTokens}, not 128000.`);
  };
  const update = (input: Omit<Parameters<typeof agents.updateAgent>[0], "agentId">) =>
    runCauseEffect(agents.updateAgent({ agentId: agent.id, ...input }));

  await runCase("STANDARD", TIER_MODEL, null);
  await update({ fastMode: true });
  await runCase("FAST", TIER_MODEL, "fast");
  await update({ fastMode: true, ultrafast: true });
  await runCase("ULTRAFAST", TIER_MODEL, "ultrafast");
  await update({ fastMode: false });
  await runCase("OFF-AGAIN", TIER_MODEL, null);
  await update({ fastMode: true });
  await runCase("FAST-AGAIN", TIER_MODEL, "fast");
  await update({ model: plainModel.id });
  await update({ fastMode: true });
  await runCase("NO-TIERS", PLAIN_MODEL, null);
  report.tierReads = tierReads.length;
  if (tierReads.length !== 1)
    report.failures.push(`the tier list was read ${tierReads.length} times, not once in its cache time.`);
  report.passed = report.failures.length === 0;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
