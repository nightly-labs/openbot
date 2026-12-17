import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, PLAN_CONTINUATION_ITEM_TYPE, TURN_FAILURE_NOTICE_ITEM_TYPE } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { AcpAgentClient } from "../src/backend/acp-client";
import { type AcpFlavor, customAgentFlavor, HERMES_ACP_FLAVOR } from "../src/backend/acp-flavor";
import { isMissingProviderSessionError } from "../src/backend/agent/thread-items";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient } from "../src/backend/agent-client";
import { AgentService } from "../src/backend/agent-service";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { CustomAgentStore } from "../src/main/custom-agent-store";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients, xorCipher } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/acp-flavor-e2e");

const COMMANDS = ["omp", "other-agent"] as const;
type Command = (typeof COMMANDS)[number];
const CUSTOM_AGENT_ONLY: Readonly<Record<Command, boolean>> = { omp: false, "other-agent": true };
const LOAD_ERRORS = [
  ["unsupported", true],
  ["unsupported-other", false],
  ["not-found", true],
  ["session-not-found", true],
  ["session-not-found-other", false],
  ["internal", false],
  ["damaged-store", true],
  ["unreadable-store", true],
  ["other-31002", false],
  ["invalid-id", CUSTOM_AGENT_ONLY],
  ["invalid-id-other", false],
  ["unknown-id", CUSTOM_AGENT_ONLY],
  ["unknown-id-other", false],
] as const;
type LoadError = (typeof LOAD_ERRORS)[number][0];

interface CaseResult {
  command: (typeof COMMANDS)[number];
  loadError: LoadError;
  loaded: boolean;
  missingSession: boolean;
}

const HERMES_FLAVORS: readonly { name: string; provider: "hermes" | "acp"; flavor: AcpFlavor }[] = [
  { name: "built-in", provider: "hermes", flavor: HERMES_ACP_FLAVOR },
  { name: "custom", provider: "acp", flavor: customAgentFlavor("hermes") },
];
const HERMES_LABEL = "Hermes";
const NO_ANSWER = sourceText("error.provider.acpNoAnswer", { provider: HERMES_LABEL });
const PARTIAL_WITH_NOTICE =
  "The release notes\n\n⚠️ No reply: scripted didn't produce a reply this time, even after retries. Send `continue` to try again, or switch models with /model.";
const HERMES_TURNS = [
  { prompt: "NOTICE", answerOptional: false, status: "failed", reply: "", error: NO_ANSWER },
  { prompt: "GERMAN", answerOptional: false, status: "failed", reply: "", error: NO_ANSWER },
  { prompt: "PREFIXLESS", answerOptional: false, status: "failed", reply: "", error: NO_ANSWER },
  { prompt: "TOOL NOTICE", answerOptional: false, status: "failed", reply: "", error: NO_ANSWER },
  { prompt: "TOOL NOTICE", answerOptional: true, status: "completed", reply: "", error: null },
  { prompt: "TOOL ANSWER", answerOptional: false, status: "completed", reply: "Done.", error: null },
  { prompt: "PARTIAL", answerOptional: false, status: "completed", reply: PARTIAL_WITH_NOTICE, error: null },
] as const;

interface HermesCase {
  flavor: string;
  prompt: string;
  answerOptional: boolean;
  status: string | null;
  reply: string;
  error: string | null;
}

interface RelayPlanContinuation {
  status: string | null;
  prompts: number;
  errors: string[];
  notes: string[];
}

interface Report {
  passed: boolean;
  cases: CaseResult[];
  hermesEmptyReply: HermesCase[];
  relayPlanContinuation: RelayPlanContinuation | null;
}

const RELAY_AGENT_ID = "relay-agent";
const RELAY_MODEL = `${RELAY_AGENT_ID}/relay`;
const RELAY_REQUEST = "DISPATCH the report job";
const SETTLED = ["completed", "failed", "interrupted", "cancelled"];

const unusedBrowserCall = () => Effect.die(new Error("Not used by this check."));
const noBrowser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unusedBrowserCall,
  endTakeover: () => {},
  userControlTabFor: () => null,
  awaitUserControlRelease: unusedBrowserCall,
  resolveUploadTarget: unusedBrowserCall,
  handleDynamicTool: unusedBrowserCall,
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

async function runRelayPlanContinuation(root: string): Promise<RelayPlanContinuation> {
  const executable = join(root, "relay", "bin", "relay");
  const log = join(root, "relay.jsonl");
  const userData = join(root, "relay-user-data");
  await installFakeAgent(executable, "acp-plan-relay", { FAKE_LOG: log });
  const customAgents = new CustomAgentStore({ path: join(root, "relay-agents.json"), cipher: xorCipher });
  await runCauseEffect(customAgents.load());
  await runCauseEffect(
    customAgents.save({ id: RELAY_AGENT_ID, name: "Relay", command: executable, args: [], env: [], usagePrompt: null }),
  );
  const database = new OpenBotDatabase(userData);
  const store = new AgentStore(userData, join(root, "relay-home"), database);
  const agents = new AgentService({
    store,
    mailbox: new MailboxStore(userData, store.sharedRoot, store.database),
    browser: noBrowser,
    preferredProvider: "acp",
    offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "acp"),
    credentials: {
      apiKey: () => null,
      customProviders: () => [],
      mcpServers: () => [],
      customAgents: () => customAgents.configs(),
    },
    cacheExpiryCompaction: () => false,
  });
  const errors: string[] = [];
  agents.on("event", (event) => {
    if (event.type === "error") errors.push(event.message);
  });
  const idle = (agentId: string) =>
    !agents
      .listQueue(agentId)
      .deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
  const prompts = async () =>
    (await readJsonl<{ method: string; text?: string }>(log)).filter((entry) => entry.method === "session/prompt");
  try {
    await runCauseEffect(agents.initialize());
    const agent = await runCauseEffect(
      agents.createAgent({
        name: "Relay",
        description: "Sends work to a webhook.",
        avatarSeed: "relay",
        avatarHue: null,
        initialMessage: "ANSWER the first message",
        provider: "acp",
        model: RELAY_MODEL,
      }),
    );
    await waitFor("the first relay turn to end", () => idle(agent.id) && agents.listQueue(agent.id).deliveries.length);
    const threadId = store.list().find((item) => item.id === agent.id)?.threadId;
    if (!threadId) throw new Error("The relay agent has no chat thread.");
    const promptsBefore = (await prompts()).length;
    const errorsBefore = errors.length;
    await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: RELAY_REQUEST }));
    const delivery = await waitFor("the relay request to settle", () => {
      const found = agents.listQueue(agent.id).deliveries.find((item) => item.text === RELAY_REQUEST);
      return found && SETTLED.includes(found.status) && idle(agent.id) ? found : null;
    });
    const shown = database.readConversationPage(agent.id, threadId, { type: "latest" }, 200).messages;
    const turnStart = shown.findLastIndex((message) => message.author === "user" && message.text === RELAY_REQUEST);
    return {
      status: delivery.status,
      prompts: (await prompts()).length - promptsBefore,
      errors: errors.slice(errorsBefore),
      notes: shown
        .slice(turnStart + 1)
        .filter(
          (message) =>
            message.itemType === PLAN_CONTINUATION_ITEM_TYPE || message.itemType === TURN_FAILURE_NOTICE_ITEM_TYPE,
        )
        .map((message) => message.text),
    };
  } finally {
    await runCauseEffect(agents.stop()).catch(() => {});
    database.close();
  }
}

const root = await mkdtemp(join(tmpdir(), "openbot-acp-flavor-e2e-"));
const report: Report = { passed: false, cases: [], hermesEmptyReply: [], relayPlanContinuation: null };
const clients: AgentClient[] = [];

try {
  const workspace = join(root, "workspace");
  await mkdir(workspace);
  const stores: CustomAgentStore[] = [];
  const agents: {
    id: string;
    command: (typeof COMMANDS)[number];
    loadError: LoadError;
    missingSession: boolean;
    log: string;
  }[] = [];
  for (const command of COMMANDS) {
    const executable = join(root, "bin", command);
    await installFakeAgent(executable, "session-errors");
    const store = new CustomAgentStore({ path: join(root, `${command}-agents.json`), cipher: xorCipher });
    await runCauseEffect(store.load());
    stores.push(store);
    for (const [loadError, expected] of LOAD_ERRORS) {
      const agent = {
        id: `${command}-${loadError}`,
        command,
        loadError,
        missingSession: typeof expected === "boolean" ? expected : expected[command],
        log: join(root, `${command}-${loadError}.jsonl`),
      };
      agents.push(agent);
      await runCauseEffect(
        store.save({
          id: agent.id,
          name: agent.id,
          command: executable,
          args: ["acp"],
          env: [
            { name: "FAKE_LOAD_ERROR", value: loadError },
            { name: "FAKE_LOG", value: agent.log },
          ],
          usagePrompt: null,
        }),
      );
    }
  }

  const driver = requireProviderDriver("acp");
  const context = {
    apiKey: () => null,
    customProviders: () => [],
    mcpServers: () => [],
    customAgents: () => stores.flatMap((store) => store.configs()),
  };
  const cli = await runCauseEffect(driver.resolveCli());
  const open = () => {
    const client = driver.createClient(cli, 20_000, context, undefined);
    clients.push(client);
    client.start();
    return client;
  };

  let client = open();
  const threads = new Map<string, string>();
  for (const agent of agents) {
    threads.set(agent.id, await startThread(client, { model: `${agent.id}/default`, cwd: workspace }));
  }
  await runCauseEffect(client.stop());
  client = open();
  for (const agent of agents) {
    const threadId = threads.get(agent.id);
    const resumed = await runCauseEffect(
      client.request("thread/resume", { threadId, model: `${agent.id}/default`, cwd: workspace }, (v) => v),
    ).then(
      () => null,
      (error: unknown) => error,
    );
    const requests = await readJsonl<{ method: string }>(agent.log);
    const result: CaseResult = {
      command: agent.command,
      loadError: agent.loadError,
      loaded: requests.some((request) => request.method === "session/load"),
      missingSession: isMissingProviderSessionError(resumed, "acp"),
    };
    report.cases.push(result);
    assert.ok(resumed instanceof Error, `${agent.id}: the failed session/load fails thread/resume.`);
    assert.equal(result.loaded, true, `${agent.id}: the new process loads the saved session.`);
    assert.equal(
      result.missingSession,
      agent.missingSession,
      `${agent.id}: the ${agent.loadError} error ${agent.missingSession ? "replaces" : "keeps"} the session.`,
    );
  }

  const hermes = join(root, "hermes", "bin", "hermes");
  await installFakeAgent(hermes, "hermes-empty-reply", { FAKE_LOG: join(root, "hermes.jsonl") });
  for (const entry of HERMES_FLAVORS) {
    const hermesClient = new AcpAgentClient({ executable: hermes, version: "0.23.3", source: "managed" }, 20_000, {
      provider: entry.provider,
      flavor: entry.flavor,
      argv: ["acp"],
      env: {},
      label: HERMES_LABEL,
      signInMessage: "Sign in to the fake Hermes.",
    });
    clients.push(hermesClient);
    hermesClient.start();
    const threadId = await startThread(hermesClient, { cwd: workspace });
    for (const turn of HERMES_TURNS) {
      const result = await runTurn(hermesClient, threadId, {
        text: turn.prompt,
        answerOptional: turn.answerOptional,
        timeoutMs: 30_000,
      });
      report.hermesEmptyReply.push({
        flavor: entry.name,
        prompt: turn.prompt,
        answerOptional: turn.answerOptional,
        ...result,
      });
      const name = `${entry.name} Hermes, ${turn.prompt}${turn.answerOptional ? ", answer optional" : ""}`;
      assert.equal(result.status, turn.status, `${name}: the turn status.`);
      assert.equal(result.reply, turn.reply, `${name}: the Hermes empty-reply notice is not the agent's reply.`);
      assert.equal(result.error, turn.error, `${name}: the turn error.`);
    }
  }

  const relay = await runRelayPlanContinuation(root);
  report.relayPlanContinuation = relay;
  assert.equal(relay.status, "completed", "Relay plan: the request ends as completed.");
  assert.equal(relay.prompts, 2, "Relay plan: the relay gets the request and one automatic continuation.");
  assert.deepEqual(relay.errors, [], "Relay plan: the empty automatic continuation shows no error.");
  assert.deepEqual(
    relay.notes,
    [sourceText("status.agent.planContinues", { current: 1, limit: 30 }), sourceText("status.agent.planStopped")],
    "Relay plan: the chat shows the continuation and the plan stop, with no retry warning.",
  );

  report.passed = true;
} finally {
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
