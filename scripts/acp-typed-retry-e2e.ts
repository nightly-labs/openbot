import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { CustomAgentStore } from "../src/main/custom-agent-store";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients, xorCipher } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/acp-typed-retry-e2e");
const MODES = ["typed", "classic", "refusing"] as const;
const AGENT_NAMES = { typed: "Tagger", classic: "Plainer", refusing: "Gatekeeper" } as const;

interface LoggedRequest {
  method: string;
  types?: string[];
  type?: string;
  value?: string;
  refused: boolean;
}

interface Report {
  passed: boolean;
  requests?: Record<string, LoggedRequest[]>;
  refusal?: string | undefined;
}

const root = await mkdtemp(join(tmpdir(), "openbot-acp-typed-retry-e2e-"));
const report: Report = { passed: false };
const clients: AgentClient[] = [];

const stdioServer: McpServerConfig = {
  id: "tools",
  name: "tools",
  transport: "stdio",
  enabled: true,
  command: "/bin/sh",
  args: ["-c", "sleep 120"],
  env: [],
  envPassthrough: [],
  workingDirectory: "",
  url: "",
  headers: [],
};

function sentTyped(request: LoggedRequest): boolean {
  return request.method === "session/set_config_option"
    ? request.type === "id"
    : (request.types ?? []).every((type) => type === "stdio");
}

function sentUntyped(request: LoggedRequest): boolean {
  return request.method === "session/set_config_option"
    ? request.type === "none"
    : (request.types ?? []).every((type) => type === "none");
}

try {
  const executable = join(root, "bin", "fake-acp-agent");
  const workspace = join(root, "workspace");
  await mkdir(workspace);
  await installFakeAgent(executable, "typed-requests");

  const store = new CustomAgentStore({ path: join(root, "custom-agents.json"), cipher: xorCipher });
  await runCauseEffect(store.load());
  for (const mode of MODES)
    await runCauseEffect(
      store.save({
        id: mode,
        name: AGENT_NAMES[mode],
        command: executable,
        args: [],
        env: [
          { name: "FAKE_LOG", value: join(root, `${mode}.jsonl`) },
          { name: "FAKE_MODE", value: mode },
        ],
        usagePrompt: null,
      }),
    );

  const driver = requireProviderDriver("acp");
  const context = {
    apiKey: () => null,
    customProviders: () => [],
    mcpServers: () => [stdioServer],
    customAgents: () => store.configs(),
  };
  const client = driver.createClient(await runCauseEffect(driver.resolveCli()), 20_000, context, undefined);
  clients.push(client);
  client.start();

  for (const mode of ["typed", "classic"] as const) {
    for (const attempt of [1, 2]) {
      const thread = await startThread(client, { model: `${mode}/deep`, cwd: workspace });
      const turn = await runTurn(client, thread, { model: `${mode}/deep`, text: "Reply with OK only." });
      assert.equal(turn.error, null, `${mode} turn ${attempt} succeeds.`);
      assert.equal(turn.reply, "OK", `${mode} turn ${attempt} answers.`);
    }
  }
  const refusal = await startThread(client, { model: "refusing/deep", cwd: workspace }).then(
    () => null,
    (error: unknown) => (error instanceof Error ? error.message : String(error)),
  );
  report.refusal = refusal ?? undefined;

  const logged = (mode: (typeof MODES)[number]) => readJsonl<LoggedRequest>(join(root, `${mode}.jsonl`));
  const typed = await logged("typed");
  const classic = await logged("classic");
  const refusing = await logged("refusing");
  report.requests = { typed, classic, refusing };

  const accepted = typed.filter((request) => !request.refused && request.method !== "session/load");
  assert.ok(
    typed.some((request) => request.refused),
    "The typed agent refuses the first untyped request.",
  );
  assert.ok(
    accepted.some((request) => request.method === "session/new" && (request.types ?? []).includes("stdio")),
    "The typed agent gets a session request with a typed stdio server.",
  );
  assert.ok(
    accepted.some((request) => request.method === "session/set_config_option" && request.value === "deep"),
    "The typed agent gets the model change.",
  );
  assert.ok(accepted.every(sentTyped), "Every request that the typed agent accepts is typed.");
  const firstRefusal = typed.findIndex((request) => request.refused);
  assert.ok(
    typed.slice(firstRefusal + 1).every((request) => !request.refused),
    "After one typed request succeeds, OpenBot sends typed requests first.",
  );

  assert.ok(classic.length > 0, "The classic agent gets requests.");
  assert.ok(classic.every(sentUntyped), "An agent that accepts untyped requests never gets a type field.");

  assert.ok(refusal, "A refused session start fails.");
  assert.equal(
    refusal,
    "Gatekeeper did not accept the session request from OpenBot. Update Gatekeeper, or change its command in Custom agents.",
    "The failure is plain text.",
  );
  assert.doesNotMatch(refusal, /must have required property/u, "The raw validator text stays out of the message.");
  assert.ok(
    refusing.some((request) => request.method === "session/new" && (request.types ?? []).includes("stdio")),
    "OpenBot retries the refused session request once with types.",
  );

  report.passed = true;
} finally {
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
