import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentModelOption, AgentSummary } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentCliInfo } from "../src/backend/cli";
import { installFakeAgent, readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/openrouter-tool-only-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-openrouter-tool-only-"));
const home = join(root, "home");
const piDirectory = join(root, "pi-agent");
const executable = join(root, "bin", "pi");
const logPath = join(root, "pi.jsonl");
const TOOL_ONLY_FAST = "scaledown/toolcall-fast:free";
const TOOL_ONLY = "scaledown/toolcall:free";
const TEXT_MODEL = "deepseek/deepseek-v4.1-flash-1214";

process.env.HOME = home;
process.env.OPENBOT_PI_PATH = executable;
process.env.PI_CODING_AGENT_DIR = piDirectory;
mkdirSync(home, { recursive: true });
mkdirSync(piDirectory, { recursive: true });
await installFakeAgent(executable, "pi-summary-refused", { FAKE_LOG: logPath, FAKE_DIR: root });

const { openRouterToolOnlyModels } = await import("../src/backend/openrouter-tool-only-models");
const { ModelReleaseCatalog, ModelVisibility } = await import("../src/main/model-visibility");
const { requireProviderDriver } = await import("../src/backend/provider-drivers");

const failures: string[] = [];
function check(label: string, passed: boolean): void {
  if (!passed) failures.push(label);
}

function option(id: string): AgentModelOption {
  return {
    provider: "openrouter",
    id,
    name: id,
    description: "",
    defaultReasoningEffort: "none",
    supportedReasoningEfforts: [],
  };
}

const agentOnToolOnly: AgentSummary = {
  id: "agent-tool-only",
  name: "Ada",
  title: "Writer",
  description: "Writes short notes.",
  notifications: false,
  provider: "openrouter",
  model: TOOL_ONLY,
  reasoningEffort: "none",
  threadId: null,
  workspacePath: "/workspace",
  preview: "",
  updatedAt: null,
  avatarSeed: "agent-tool-only",
  avatarHue: null,
  avatarUrl: null,
};

function visibility(read?: () => Effect.Effect<ReadonlySet<string>>, agents: AgentSummary[] = [agentOnToolOnly]) {
  return new ModelVisibility({
    path: join(root, `visibility-${Math.random()}.json`),
    catalog: new ModelReleaseCatalog({ XDG_CACHE_HOME: join(root, "cache") }, home),
    listModels: () => [option(TOOL_ONLY_FAST), option(TOOL_ONLY), option(TEXT_MODEL)],
    listAgents: () => agents,
    customEndpoints: () => [],
    modelsChanged: () => {},
    ...(read ? { openRouterToolOnlyModels: read } : {}),
  });
}

const models = [option(TOOL_ONLY_FAST), option(TOOL_ONLY), option(TEXT_MODEL)];

const live = await Effect.runPromise(openRouterToolOnlyModels()());
check("the live OpenRouter list marks ScaleDown Toolcall Fast as tool-only", live.has(TOOL_ONLY_FAST));
check("the live OpenRouter list does not mark a text model as tool-only", !live.has(TEXT_MODEL));

const liveVisibility = visibility(openRouterToolOnlyModels());
const picked = (await Effect.runPromise(liveVisibility.picker(models))).map((model) => model.id);
check("the picker leaves out an unused tool-only model", !picked.includes(TOOL_ONLY_FAST));
check("the picker keeps a tool-only model that an agent uses", picked.includes(TOOL_ONLY));
check("the picker keeps a text model", picked.includes(TEXT_MODEL));
const settings = await Effect.runPromise(liveVisibility.settings("openrouter"));
check(
  "the Models settings list leaves out an unused tool-only model",
  !settings.models.some((model) => model.id === TOOL_ONLY_FAST),
);
check(
  "the Models settings list keeps a tool-only model that an agent uses",
  settings.models.some((model) => model.id === TOOL_ONLY),
);
await Effect.runPromise(liveVisibility.set({ provider: "openrouter", shown: [TEXT_MODEL, TOOL_ONLY] }));
const savedHidden = liveVisibility.hiddenModels().flatMap((entry) => entry.hidden);
check("a settings save does not mark an unused tool-only model as hidden", !savedHidden.includes(TOOL_ONLY_FAST));

const unreachable = openRouterToolOnlyModels("http://127.0.0.1:9/api/v1/models");
const offline = (await Effect.runPromise(visibility(unreachable, []).picker(models))).map((model) => model.id);
check("a failed read hides no model", offline.length === models.length);
const withoutReader = (await Effect.runPromise(visibility(undefined, []).picker(models))).map((model) => model.id);
check("a host with no reader hides no model", withoutReader.length === models.length);

const cli: AgentCliInfo = { executable, version: "1.6.0", source: "managed" };
const client = requireProviderDriver("openrouter").createClient(cli, 10_000, {
  apiKey: () => "sk-or-fake-e2e",
  customProviders: () => [],
  mcpServers: () => [],
});
client.start();
const decode = (value: unknown) => value;
const threadIdOf = (value: unknown): string =>
  isDynamicRecord(value) && isDynamicRecord(value.thread) && typeof value.thread.id === "string" ? value.thread.id : "";
const started = await Effect.runPromise(
  client.request("thread/start", { cwd: root, model: TOOL_ONLY_FAST }, threadIdOf).pipe(Effect.result),
);
check("the fake Pi thread starts", started._tag === "Success");
const compacted = await Effect.runPromise(
  Effect.gen(function* () {
    const threadId = started._tag === "Success" ? started.success : "";
    return yield* client.request("thread/compact/start", { threadId }, decode).pipe(Effect.result);
  }),
);
const compactError =
  compacted._tag === "Failure" && compacted.failure.cause instanceof Error ? compacted.failure.cause.message : null;
check("the refused summary fails the compaction", compacted._tag === "Failure");
check("the chat shows the plain summary text", compactError === sourceText("error.provider.piSummaryRefused"));
check("the chat does not show the provider body", !compactError?.includes("ScaleDown"));
const compactCalls = (await readJsonl<{ event: string }>(logPath)).filter((entry) => entry.event === "compact");
check("the fake Pi got one compact request", compactCalls.length === 1);
await Effect.runPromise(client.stop());

mkdirSync(OUT, { recursive: true });
const report = {
  passed: failures.length === 0,
  failures,
  liveToolOnly: [...live].sort(),
  picked,
  settingsModels: settings.models.map((model) => model.id),
  offline,
  compactError,
};
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
await rm(root, { recursive: true, force: true });
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (failures.length > 0) process.exit(1);
