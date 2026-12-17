import { spawn } from "node:child_process";
import { mkdir, mkdtemp } from "node:fs/promises";
import { join } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { redactText } from "@openbot/logging";
import { Effect } from "effect";
import { automaticApiReference } from "../src/backend/agent/api-reference";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient } from "../src/backend/agent-client";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { ProcessLaunch } from "../src/backend/process-launch";
import { getRecord, getString } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import type { RequestUsage } from "./codex-agent-harness";
import type { LiveProvider } from "./provider-live/targets";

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

export const apiBenchConfig = `web_search="live"
[features]
shell_tool=false
unified_exec=false
apply_patch_freeform=false
apps=false
plugins=false
hooks=false
multi_agent=false
js_repl=false
browser_use=false
computer_use=false
image_generation=false
`;

const launchGrok: ProcessLaunch = ({ command, args, env, cwd }) =>
  spawn(
    command,
    [
      "--tools=web_search,web_fetch",
      "--no-subagents",
      ...["registry.npmjs.org", "unpkg.com", "cdn.jsdelivr.net", "raw.githubusercontent.com"].flatMap((domain) => [
        "--allow",
        `WebFetch(domain:${domain})`,
      ]),
      ...args,
    ],
    { env, cwd, stdio: "pipe" },
  );

export async function openbotAttempt(
  root: string,
  target: LiveProvider,
  model: string,
  initialMessage: string,
  direct: boolean,
) {
  const { AgentService } = await import("../src/backend/agent-service");
  const { AgentStore } = await import("../src/backend/agent-store");
  const { MailboxStore } = await import("../src/backend/mailbox-store");
  const { OpenBotDatabase } = await import("../src/backend/openbot-database");
  const temp = await mkdtemp(join(root, "case-"));
  const home = join(temp, "home");
  await mkdir(home);
  const database = new OpenBotDatabase(join(temp, "data"));
  const store = new AgentStore(database.userDataPath, home, database);
  const mailbox = new MailboxStore(database.userDataPath, store.sharedRoot, database);
  const requests: RequestUsage[] = [];
  let nativeSearches = 0;
  let declinedRequests = 0;
  let reply = "";
  let started = 0;
  let ended = 0;
  let referenceMs = 0;
  let source: string | null = null;
  const service = new AgentService({
    apiReference: (client, text) =>
      Effect.gen(function* () {
        if (!direct) return null;
        const before = Date.now();
        const reference = yield* automaticApiReference(client, text);
        referenceMs = Date.now() - before;
        source = reference?.url ?? null;
        return reference;
      }),
    store,
    mailbox,
    browser,
    preferredProvider: target,
    offProviders: AGENT_PROVIDERS.filter((p) => p !== target),
    clientFactory(provider, cli, confinement) {
      if (provider !== target) throw new Error("Unexpected provider.");
      const client: AgentClient =
        provider !== "codex"
          ? requireProviderDriver(provider).createClient(
              cli,
              120000,
              provider === "grok" ? { ...NO_PROVIDER_CREDENTIALS, launchProcess: launchGrok } : NO_PROVIDER_CREDENTIALS,
              confinement,
            )
          : new CodexAppServerClient(
              cli.executable,
              120000,
              undefined,
              undefined,
              [],
              undefined,
              undefined,
              cli.version,
            );
      client.on("notification", ({ method, params }) => {
        if (method === "turn/started" && !started) started = Date.now();
        if (method === "turn/completed") ended = Date.now();
        if (provider === "codex" && method === "thread/tokenUsage/updated") {
          const last = getRecord(getRecord(params, "tokenUsage"), "last");
          if (last)
            requests.push({
              input: Number(last.inputTokens),
              cachedInput: Number(last.cachedInputTokens),
              output: Number(last.outputTokens),
            });
        }
        if (method !== "item/completed") return;
        const item = getRecord(params, "item");
        const type = getString(item, "type");
        if (type === "agentMessage" && getString(item, "phase") !== "commentary") reply = getString(item, "text") ?? "";
        if (provider === "codex" && type === "webSearch") nativeSearches++;
      });
      return client;
    },
  });
  service.on("event", (event) => {
    if (event.type === "approval") {
      declinedRequests++;
      process.stdout.write(`Declined a ${event.approval.kind} request.\n`);
      void runCauseEffect(service.respondToApproval({ requestId: event.approval.requestId, decision: "decline" }));
    }
  });
  try {
    await runCauseEffect(service.initialize());
    const agent = await runCauseEffect(
      service.createAgent({
        name: "Ada",
        description: "Writes code.",
        avatarSeed: "ada",
        avatarHue: null,
        provider: target,
        model,
        ...(target === "codex" ? { reasoningEffort: "low" as const } : {}),
        initialMessage,
      }),
    );
    if (agent.model !== model || (target === "codex" && agent.reasoningEffort !== "low"))
      throw new Error("Unexpected model or reasoning effort.");
    const deadline = Date.now() + 240000;
    for (;;) {
      const deliveries = service.listQueue(agent.id).deliveries;
      if (deliveries.length && deliveries.every((d) => d.status === "completed")) break;
      if (declinedRequests && deliveries.some((d) => d.status === "interrupted")) {
        reply = "";
        break;
      }
      if (deliveries.some((d) => d.status === "failed" || d.status === "interrupted"))
        throw new Error(redactText(deliveries.find((d) => d.error)?.error ?? "OpenBot delivery failed."));
      if (Date.now() > deadline) throw new Error("OpenBot turn timed out.");
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (!started || ended < started || (target === "codex" && (!reply || !requests.length)))
      throw new Error("Missing OpenBot turn data.");
    return {
      effort: agent.reasoningEffort,
      declinedRequests,
      reply,
      requests,
      nativeSearches: target === "codex" ? nativeSearches : null,
      ms: ended - started,
      referenceMs,
      source,
    };
  } finally {
    await runCauseEffect(service.stop());
    database.close();
  }
}
