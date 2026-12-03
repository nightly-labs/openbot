import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import type { AgentModelOption } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { startCliCodeLogin } from "../src/backend/agent/cli-code-login";
import { generateTextWithoutTools } from "../src/backend/agent/profile-generation";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { mcodeLoginArgs } from "../src/backend/mcode-region";
import { requireProviderDriver } from "../src/backend/provider-drivers";

const execFileAsync = promisify(execFile);
const OUT = resolve(import.meta.dirname, "../.openbot-build/mcode-provider-e2e");
const PROMPT = "Reply with exactly the 4-character string PONG and nothing else.";

function redact(value: string): string {
  return value.replace(/[A-Za-z0-9_\-+/=]{20,}/g, "***");
}

function listedModels(value: unknown): string[] {
  if (!value || typeof value !== "object" || !("data" in value) || !Array.isArray(value.data)) {
    throw new Error("model/list did not return a model list.");
  }
  const ids: string[] = [];
  for (const row of value.data) {
    if (row && typeof row === "object" && "model" in row && typeof row.model === "string" && row.model.length > 0) {
      ids.push(row.model);
    }
  }
  return ids;
}

function modelOption(id: string): AgentModelOption {
  return {
    provider: "mcode",
    id,
    name: id,
    description: "",
    defaultReasoningEffort: "medium",
    supportedReasoningEfforts: ["medium"],
  };
}

const report: {
  passed: boolean;
  cli?: { version: string; executable: string };
  deviceLogin?: { flow: string; host: string; userCodeShape: string; hasCompleteUrl: boolean };
  turn?: { answer: string; model: string };
  error?: string;
} = { passed: false };

const roots: string[] = [];

try {
  const key = process.env.MINIMAX_API_KEY?.trim();
  assert.ok(key, "MINIMAX_API_KEY must be set for the live MiniMax Code turn.");

  const driver = requireProviderDriver("mcode");
  const cli = await runCauseEffect(driver.resolveCli());
  report.cli = { version: cli.version, executable: cli.executable };
  assert.match(cli.version, /^0\.7\.\d+$|^[1-9]\d*\./, "resolveMcodeCli returns a MiniMax Code version.");
  assert.ok(cli.executable.length > 0, "resolveMcodeCli finds an executable.");

  const loginHome = await mkdtemp(join(tmpdir(), "openbot-mcode-login-home-"));
  const loginData = await mkdtemp(join(tmpdir(), "openbot-mcode-login-data-"));
  roots.push(loginHome, loginData);
  const prompt = await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const login = yield* startCliCodeLogin({
          flow: "device",
          executable: cli.executable,
          argv: [...mcodeLoginArgs("global", true)],
          env: { HOME: loginHome, MINIMAX_DATA_DIR: loginData, MAVIS_DATA_DIR: loginData },
          timeoutMs: 20_000,
          closeInput: true,
        });
        return yield* login.prompt;
      }),
    ),
  );
  assert.ok(prompt && prompt.flow === "device", "mcode login --no-browser is a device-code prompt.");
  assert.ok(prompt.userCode.length >= 3, "The device prompt has a user code.");
  assert.equal(
    prompt.verificationUrl.startsWith("https://account.minimax.io"),
    true,
    "The global login page is on account.minimax.io.",
  );
  report.deviceLogin = {
    flow: prompt.flow,
    host: new URL(prompt.verificationUrl).host,
    userCodeShape: prompt.userCode.replace(/[A-Z0-9]/g, "X"),
    hasCompleteUrl: Boolean(prompt.verificationUrlComplete),
  };

  const home = await mkdtemp(join(tmpdir(), "openbot-mcode-home-"));
  const dataDir = await mkdtemp(join(tmpdir(), "openbot-mcode-data-"));
  const workspace = await mkdtemp(join(tmpdir(), "openbot-mcode-workspace-"));
  roots.push(home, dataDir, workspace);
  await mkdir(workspace, { recursive: true });
  await writeFile(join(workspace, "README.md"), "openbot mcode e2e workspace\n");
  await execFileAsync(cli.executable, ["provider", "set-minimax-key", "--api-key-env", "MINIMAX_API_KEY"], {
    env: { ...process.env, HOME: home, MINIMAX_DATA_DIR: dataDir, MAVIS_DATA_DIR: dataDir, MINIMAX_API_KEY: key },
    timeout: 30_000,
  });

  const context = {
    apiKey: () => null,
    customProviders: () => [],
    mcpServers: () => [],
    agentEnvironment: () => ({
      HOME: home,
      MINIMAX_DATA_DIR: dataDir,
      MAVIS_DATA_DIR: dataDir,
    }),
  };
  const createProfileClient = driver.createProfileClient;
  assert.ok(createProfileClient, "The MiniMax Code driver has a profile client.");
  const listing = createProfileClient(cli, 120_000, context);
  listing.start();
  const models = await runCauseEffect(listing.request("model/list", {}, listedModels));
  await runCauseEffect(listing.stop()).catch(() => undefined);
  const modelId = models[0];
  assert.ok(modelId, "MiniMax Code lists at least one model over ACP.");
  const client = createProfileClient(cli, 120_000, context);
  const model = modelOption(modelId);
  const answer = await runCauseEffect(generateTextWithoutTools(client, model, PROMPT));
  const text = answer?.trim() ?? "";
  report.turn = { answer: redact(text), model: model.id };
  assert.match(text, /PONG/, "The MiniMax Code ACP session answers PONG.");

  report.passed = true;
} catch (error) {
  report.error = redact(error instanceof Error ? (error.stack ?? error.message) : String(error));
  throw error;
} finally {
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(`${OUT}.json`, `${JSON.stringify(report, null, 2)}\n`);
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
}
