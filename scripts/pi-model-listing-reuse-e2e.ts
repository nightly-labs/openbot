import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { PiAgentClient } from "../src/backend/pi-client";

const fakePiSource = String.raw`
const fs = require("node:fs");
const readline = require("node:readline");
const logPath = process.env.PI_FAKE_LOG;
const args = process.argv.slice(2);
fs.appendFileSync(logPath, args.join(" ") + "\n");
if (args[0] === "update") process.exit(0);
const send = (frame) => process.stdout.write(JSON.stringify(frame) + "\n");
const lines = readline.createInterface({ input: process.stdin });
lines.on("close", () => process.exit(0));
lines.on("line", (line) => {
  const message = JSON.parse(line);
  if (message.id === undefined) return;
  const data = message.type === "get_state"
    ? { thinkingLevel: "off" }
    : message.type === "get_available_models"
      ? { models: [{ provider: "fixture", id: "fixture-model", name: "Fixture model" }] }
      : {};
  send({ type: "response", id: message.id, command: message.type, success: true, data });
});
`;

const root = await mkdtemp(join(tmpdir(), "openbot-pi-listing-"));
const out = join(process.cwd(), ".openbot-build", "pi-model-listing-reuse");
await mkdir(out, { recursive: true });
const log = join(root, "starts.jsonl");
const executable = join(root, "pi");
await writeFile(join(root, "fake-pi.cjs"), fakePiSource);
await writeFile(executable, `#!/bin/sh\nexec "${process.execPath}" "${join(root, "fake-pi.cjs")}" "$@"\n`);
await chmod(executable, 0o700);
await writeFile(log, "");
const piAgentDirectory = join(root, "pi-agent");
await mkdir(piAgentDirectory);

const starts = async () =>
  (await readFile(log, "utf8"))
    .split("\n")
    .filter(Boolean)
    .map((line) => line.split(" "));
const listings = async () => (await starts()).filter((args) => args.includes("rpc")).length;
const catalogRefreshes = async () => (await starts()).filter((args) => args[0] === "update").length;

const client = new PiAgentClient(
  { executable, version: "fixture" },
  {
    requestTimeoutMs: 15_000,
    providerStateDirectory: root,
    extraEnv: () => ({ PI_FAKE_LOG: log, PI_CODING_AGENT_DIR: piAgentDirectory }),
  },
);
client.start();
const steps: { step: string; listings: number; catalogRefreshes: number }[] = [];
const record = async (step: string) =>
  steps.push({ step, listings: await listings(), catalogRefreshes: await catalogRefreshes() });
try {
  const account = await runCauseEffect(client.request("account/read", {}, (value) => value));
  assert.deepEqual(account, { account: { type: "pi", email: null }, requiresOpenaiAuth: false });
  await record("first account read");
  await runCauseEffect(client.request("account/read", {}, (value) => value));
  await record("second account read");
  const listed = await runCauseEffect(client.request("model/list", {}, (value) => value));
  assert.equal(JSON.stringify(listed).includes("fixture/fixture-model"), true);
  await record("first model list");
  const relisted = await runCauseEffect(client.request("model/list", {}, (value) => value));
  assert.deepEqual(relisted, listed);
  await record("second model list");
  await writeFile(join(piAgentDirectory, "auth.json"), "{}");
  const afterSignIn = await runCauseEffect(client.request("model/list", {}, (value) => value));
  assert.deepEqual(afterSignIn, listed);
  await record("model list after a Pi sign-in");
} finally {
  await runCauseEffect(client.stop());
}

const report = { steps };
await writeFile(join(out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
await rm(root, { recursive: true, force: true });

assert.deepEqual(
  steps.map(({ listings, catalogRefreshes }) => [listings, catalogRefreshes]),
  [
    [1, 0],
    [1, 0],
    [2, 1],
    [2, 1],
    [3, 1],
  ],
);
process.stdout.write(`ok: 5 reads started ${steps.at(-1)?.listings} Pi listings; report ${join(out, "report.json")}\n`);
