import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { type AgentCliInfo, cliPathEnvironment, cliSpawnTarget } from "./cli";
import { OPENCODE_GO_PROVIDER } from "./opencode-config";
import { readOpenCodeStoredKey } from "./opencode-usage";
import type { ProcessLaunch } from "./process-launch";
import { launchedProcessOutput } from "./process-launch-output";

const logger = createOpenBotLogger("opencode-credential");

const OPENCODE_AUTH_TIMEOUT_MS = 30_000;

const spawnLaunch: ProcessLaunch = (options) =>
  spawn(options.command, [...options.args], {
    cwd: options.cwd,
    env: options.env,
    stdio: "pipe",
    windowsHide: true,
    windowsVerbatimArguments: options.windowsVerbatimArguments,
  });

function savedKeyCredentialId(apiKey: string): string {
  return `cred_openbot_${createHash("sha256").update(apiKey).digest("hex").slice(0, 24)}`;
}

export const activateSavedOpenCodeGoKey = Effect.fn("OpenCode.activateSavedGoKey")(
  function* (cli: AgentCliInfo, apiKey: string | null, env: NodeJS.ProcessEnv, launch: ProcessLaunch | undefined) {
    if (!apiKey || env.OPENCODE_AUTH_CONTENT || Number.parseInt(cli.version, 10) < 2) return;
    const storedKey = yield* readOpenCodeStoredKey(OPENCODE_GO_PROVIDER, env);
    if (storedKey === null || storedKey === apiKey) return;
    const credentialId = savedKeyCredentialId(apiKey);
    const runAuth = (argv: readonly string[], input?: string) =>
      launchedProcessOutput(launch ?? spawnLaunch, {
        ...cliSpawnTarget(cli.executable, ["--standalone", "auth", ...argv]),
        cwd: tmpdir(),
        env: { ...env, ...cliPathEnvironment(cli) },
        input,
        timeoutMs: OPENCODE_AUTH_TIMEOUT_MS,
      });
    yield* runAuth(
      ["import"],
      JSON.stringify([
        {
          id: credentialId,
          integrationID: OPENCODE_GO_PROVIDER,
          label: "OpenBot",
          active: true,
          value: { type: "key", key: apiKey },
        },
      ]),
    );
    yield* runAuth(["switch", OPENCODE_GO_PROVIDER, credentialId]);
    logger.info("OpenCode now uses the OpenCode Go key saved in OpenBot.");
  },
  Effect.catch((failure) =>
    Effect.sync(() =>
      logger.warn("OpenBot could not make OpenCode use the OpenCode Go key saved in OpenBot.", {
        message: failure.cause instanceof Error ? failure.cause.message.slice(0, 500) : String(failure.cause),
      }),
    ),
  ),
);
