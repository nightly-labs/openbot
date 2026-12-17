import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { AcpAgentClient } from "../src/backend/acp-client";
import { type AcpFlavor, customAgentFlavor, HERMES_ACP_FLAVOR } from "../src/backend/acp-flavor";
import { isMissingProviderSessionError } from "../src/backend/agent/thread-items";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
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
  ["history-only", CUSTOM_AGENT_ONLY],
] as const;
type LoadError = (typeof LOAD_ERRORS)[number][0];

const PROMPT_ERRORS = [
  ["history-only", true],
  ["internal", false],
] as const;

interface PromptCaseResult {
  promptError: string;
  status: string | null;
  error: string | null;
  loadedAgain: boolean;
  missingSession: boolean;
}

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

interface Report {
  passed: boolean;
  cases: CaseResult[];
  promptCases: PromptCaseResult[];
  hermesEmptyReply: HermesCase[];
}

const root = await mkdtemp(join(tmpdir(), "openbot-acp-flavor-e2e-"));
const report: Report = { passed: false, cases: [], promptCases: [], hermesEmptyReply: [] };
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
    if (!CUSTOM_AGENT_ONLY[command]) continue;
    for (const [promptError] of PROMPT_ERRORS) {
      const id = `prompt-${promptError}`;
      await runCauseEffect(
        store.save({
          id,
          name: id,
          command: executable,
          args: ["acp"],
          env: [
            { name: "FAKE_PROMPT_ERROR", value: promptError },
            { name: "FAKE_LOG", value: join(root, `${id}.jsonl`) },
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

  for (const [promptError, ended] of PROMPT_ERRORS) {
    const id = `prompt-${promptError}`;
    const model = `${id}/default`;
    const threadId = await startThread(client, { model, cwd: workspace });
    const turn = await runTurn(client, threadId, { model, text: "Hello", timeoutMs: 30_000 });
    const resumed = await runCauseEffect(
      client.request("thread/resume", { threadId, model, cwd: workspace }, (v) => v),
    ).then(
      () => null,
      (error: unknown) => error,
    );
    const requests = await readJsonl<{ method: string }>(join(root, `${id}.jsonl`));
    const result: PromptCaseResult = {
      promptError,
      status: turn.status,
      error: turn.error,
      loadedAgain: requests.some((request) => request.method === "session/load"),
      missingSession: isMissingProviderSessionError(resumed, "acp"),
    };
    report.promptCases.push(result);
    const sendAgain = sourceText("error.provider.acpTurnStuck", { provider: id });
    assert.equal(result.status, "failed", `${id}: the refused prompt fails the turn.`);
    assert.equal(result.error === sendAgain, ended, `${id}: the turn error tells the user to send again.`);
    assert.equal(result.missingSession, ended, `${id}: the next send ${ended ? "opens a new" : "keeps the"} session.`);
    if (ended) assert.equal(result.loadedAgain, false, `${id}: OpenBot does not load the ended session again.`);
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

  report.passed = true;
} finally {
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
