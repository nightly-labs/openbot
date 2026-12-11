import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Semaphore } from "effect";
import { type AgentCliInfo, cliPathEnvironment, cliSpawnTarget } from "./cli";
import { OPENCODE_GO_PROVIDER } from "./opencode-config";
import { openCodeDatabasePath, readOpenCodeDatabase, readOpenCodeStoredKey } from "./opencode-usage";
import type { ProcessLaunch } from "./process-launch";
import { launchedProcessOutput } from "./process-launch-output";

const logger = createOpenBotLogger("opencode-credential");

const OPENCODE_AUTH_TIMEOUT_MS = 30_000;
const OPENBOT_CREDENTIAL_PREFIX = "cred_openbot_";

const credentialChanges = Semaphore.makeUnsafe(1);

const spawnLaunch: ProcessLaunch = (options) =>
  spawn(options.command, [...options.args], {
    cwd: options.cwd,
    env: options.env,
    stdio: "pipe",
    windowsHide: true,
    windowsVerbatimArguments: options.windowsVerbatimArguments,
  });

function savedKeyCredentialId(apiKey: string): string {
  return `${OPENBOT_CREDENTIAL_PREFIX}${createHash("sha256").update(apiKey).digest("hex").slice(0, 24)}`;
}

const readOpenBotCredentialIds = Effect.fn("OpenCode.readOpenBotCredentialIds")(function* (env: NodeJS.ProcessEnv) {
  const databasePath = openCodeDatabasePath(env);
  if (!databasePath) return [];
  return yield* Effect.try(() =>
    readOpenCodeDatabase(databasePath, (database) =>
      database
        .prepare("SELECT id FROM credential WHERE integration_id = ? AND id GLOB ?")
        .all(OPENCODE_GO_PROVIDER, `${OPENBOT_CREDENTIAL_PREFIX}*`)
        .flatMap((row) => (typeof row.id === "string" ? [row.id] : [])),
    ),
  ).pipe(Effect.orElseSucceed((): string[] => []));
});

const useSavedOpenCodeGoKey = Effect.fn("OpenCode.useSavedGoKey")(function* (
  cli: AgentCliInfo,
  apiKey: string | null,
  env: NodeJS.ProcessEnv,
  launch: ProcessLaunch | undefined,
) {
  const runAuth = (argv: readonly string[], input?: string) =>
    launchedProcessOutput(launch ?? spawnLaunch, {
      ...cliSpawnTarget(cli.executable, ["--standalone", "auth", ...argv]),
      cwd: tmpdir(),
      env: { ...env, ...cliPathEnvironment(cli) },
      input,
      timeoutMs: OPENCODE_AUTH_TIMEOUT_MS,
    });
  const credentialId = apiKey ? savedKeyCredentialId(apiKey) : null;
  const copies = yield* readOpenBotCredentialIds(env);
  const storedKey = yield* readOpenCodeStoredKey(OPENCODE_GO_PROVIDER, env);
  if (apiKey && credentialId && storedKey !== null && storedKey !== apiKey) {
    if (!copies.includes(credentialId))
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
  }
  const earlierCopies = copies.filter((id) => id !== credentialId);
  for (const id of earlierCopies) yield* runAuth(["logout", OPENCODE_GO_PROVIDER, id]);
  if (earlierCopies.length > 0)
    logger.info("OpenBot removed its earlier OpenCode Go keys from OpenCode.", { count: earlierCopies.length });
});

export const activateSavedOpenCodeGoKey = Effect.fn("OpenCode.activateSavedGoKey")(
  function* (cli: AgentCliInfo, apiKey: string | null, env: NodeJS.ProcessEnv, launch: ProcessLaunch | undefined) {
    if (env.OPENCODE_AUTH_CONTENT || Number.parseInt(cli.version, 10) < 2) return;
    yield* credentialChanges.withPermit(useSavedOpenCodeGoKey(cli, apiKey, env, launch));
  },
  Effect.catch((failure) =>
    Effect.sync(() =>
      logger.warn("OpenBot could not make OpenCode use the OpenCode Go key saved in OpenBot.", {
        message: failure.cause instanceof Error ? failure.cause.message.slice(0, 500) : String(failure.cause),
      }),
    ),
  ),
);
