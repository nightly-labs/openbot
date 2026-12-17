import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { withStartModels } from "../src/backend/acp-client";
import type { AgentClient } from "../src/backend/agent-client";
import { decodeModelListResponse } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/acp-same-name-models-e2e");
const GLM = "GLM 5.3 Flash (Mistral Hosted)";

interface Report {
  passed: boolean;
  models?: { id: string; name: string }[];
}

const root = await mkdtemp(join(tmpdir(), "openbot-acp-same-name-models-e2e-"));
process.env.VIBE_HOME = join(root, "vibe");
const report: Report = { passed: false };
const clients: AgentClient[] = [];

try {
  const executable = join(root, "bin", "vibe-acp");
  await installFakeAgent(executable, "mistral-same-name-models");
  const client = requireProviderDriver("mistral").createClient(
    { executable, version: "3.2.1", source: "managed" },
    20_000,
    NO_PROVIDER_CREDENTIALS,
  );
  clients.push(client);
  client.start();
  const listed = await Effect.runPromise(client.request("model/list", withStartModels({}), decodeModelListResponse));
  report.models = listed.data.map((model) => ({ id: model.model ?? "", name: model.displayName ?? "" }));

  assert.deepEqual(
    report.models.map((model) => model.id),
    ["mistral-medium-latest", "glm-5.3-flash", "zai-glm-5-3-flash", "glm-flash-copy", "glm-flash-copy-2"],
    "Each model is listed once, also when the agent lists a model two times.",
  );
  const names = new Map(report.models.map((model) => [model.id, model.name]));
  assert.equal(names.get("mistral-medium-latest"), "Mistral Medium", "A name that is not repeated does not change.");
  assert.equal(names.get("glm-5.3-flash"), GLM, "The first model with a repeated name keeps its name.");
  assert.equal(
    names.get("zai-glm-5-3-flash"),
    `${GLM} (zai-glm-5-3-flash)`,
    "A later model with the same name shows its model ID.",
  );
  assert.equal(names.get("glm-flash-copy"), `${GLM} (glm-flash-copy-2)`, "A real name does not change.");
  assert.equal(
    names.get("glm-flash-copy-2"),
    `${GLM} (glm-flash-copy-2) 2`,
    "A label that another real name already uses is made different.",
  );
  assert.equal(
    new Set(report.models.map((model) => model.name)).size,
    report.models.length,
    "No two rows look the same.",
  );

  report.passed = true;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
