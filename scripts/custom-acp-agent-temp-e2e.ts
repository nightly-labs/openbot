import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve, sep } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { checkAcpAgent } from "../src/backend/acp-agent-check";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { decodeModelListResponse } from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { CustomAgentStore } from "../src/main/custom-agent-store";
import { installFakeAgent, readJsonl, stopClients, xorCipher } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/custom-acp-agent-temp-e2e");
const WAIT_MS = 15_000;

interface StartEntry {
  event: "start";
  pid: number;
  TMP: string | null;
  TEMP: string | null;
  TMPDIR: string | null;
  unpacked: string;
}

interface RunReport {
  envInRoot: boolean;
  unpackedWhileRunning: boolean;
  leftAfterStop: string[];
}

interface Report {
  passed: boolean;
  error?: string;
  agentRun?: RunReport;
  agentCheck?: { agentName: string; envInRoot: boolean; leftAfterStop: string[] };
  lowDisk?: { message: string; starts: number };
}

const root = await mkdtemp(join(tmpdir(), "openbot-custom-acp-agent-temp-e2e-"));
const clients: AgentClient[] = [];
const report: Report = { passed: false };

async function entries(path: string): Promise<string[]> {
  return await readdir(path).catch(() => []);
}

async function exists(path: string): Promise<boolean> {
  return await stat(path).then(
    () => true,
    () => false,
  );
}

async function waitFor(label: string, check: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + WAIT_MS;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 50));
  }
}

async function starts(log: string): Promise<StartEntry[]> {
  return (await readJsonl<StartEntry>(log)).filter((entry) => entry.event === "start");
}

function inRoot(entry: StartEntry, tempRoot: string): boolean {
  return [entry.TMP, entry.TEMP, entry.TMPDIR].every((path) => path?.startsWith(`${tempRoot}${sep}`) === true);
}

try {
  const executable = join(root, "bin", "unpacking-agent");
  await installFakeAgent(executable, "unpacking-acp");
  const providerTempDirectory = join(root, "provider-temp");
  const tempRoot = join(providerTempDirectory, "acp");

  const runLog = join(root, "run.jsonl");
  const store = new CustomAgentStore({ path: join(root, "custom-agents.json"), cipher: xorCipher });
  await runCauseEffect(store.load());
  await runCauseEffect(
    store.save({
      id: "unpacking",
      name: "Unpacking",
      command: executable,
      args: [],
      env: [{ name: "FAKE_LOG", value: runLog }],
      usagePrompt: null,
    }),
  );
  const driver = requireProviderDriver("acp");
  const client = driver.createClient(
    await runCauseEffect(driver.resolveCli()),
    20_000,
    {
      apiKey: () => null,
      customProviders: () => [],
      mcpServers: () => [],
      customAgents: () => store.configs(),
      providerTempDirectory,
    },
    undefined,
  );
  clients.push(client);
  client.start();
  await runCauseEffect(client.request("model/list", {}, decodeModelListResponse, 10_000));
  await waitFor("the custom agent to start", async () => (await starts(runLog)).length > 0);
  const [run] = await starts(runLog);
  assert.ok(run);
  const runUnpacked = await exists(run.unpacked);
  await stopClients(clients.splice(0));
  await waitFor(
    "the custom agent's temporary folder to be removed",
    async () => (await entries(tempRoot)).length === 0,
  );
  report.agentRun = {
    envInRoot: inRoot(run, tempRoot),
    unpackedWhileRunning: runUnpacked,
    leftAfterStop: await entries(tempRoot),
  };
  assert.ok(report.agentRun.envInRoot, "TMP, TEMP and TMPDIR of a custom agent point into OpenBot's temporary root");
  assert.ok(report.agentRun.unpackedWhileRunning, "the agent unpacked into its private folder");
  assert.equal(await exists(run.unpacked), false, "the unpacked folder is gone after the stop");

  const checkLog = join(root, "check.jsonl");
  const checked = await runCauseEffect(
    checkAcpAgent({ executable, args: [], env: { FAKE_LOG: checkLog }, privateTemp: { root: tempRoot } }),
  );
  const [check] = await starts(checkLog);
  assert.ok(check);
  await waitFor("the agent check's temporary folder to be removed", async () => (await entries(tempRoot)).length === 0);
  report.agentCheck = {
    agentName: checked.agentName,
    envInRoot: inRoot(check, tempRoot),
    leftAfterStop: await entries(tempRoot),
  };
  assert.ok(report.agentCheck.envInRoot, "the agent check points TMP, TEMP and TMPDIR into OpenBot's temporary root");
  assert.equal(await exists(check.unpacked), false, "the agent check's unpacked folder is gone");

  const lowDiskLog = join(root, "low-disk.jsonl");
  const lowDisk = await Effect.runPromise(
    Effect.flip(
      checkAcpAgent({
        executable,
        args: [],
        env: { FAKE_LOG: lowDiskLog },
        privateTemp: { root: tempRoot, availableDiskBytes: () => 0 },
      }),
    ),
  );
  const lowDiskMessage = lowDisk.cause instanceof Error ? lowDisk.cause.message : String(lowDisk.cause);
  report.lowDisk = { message: lowDiskMessage, starts: (await starts(lowDiskLog)).length };
  assert.equal(
    report.lowDisk.message,
    sourceText("error.provider.tempDiskSpace", { provider: basename(executable) }),
    "the agent check says that the disk is too full",
  );
  assert.equal(report.lowDisk.starts, 0, "the agent does not start when the disk is too full");

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
