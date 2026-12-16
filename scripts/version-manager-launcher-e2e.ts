import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { agentProviderName } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { ProviderRuntime } from "../src/backend/agent/provider-runtime";
import type { AgentProvider } from "../src/backend/agent-client";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { BUILT_IN_PROVIDER_DRIVERS, NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";

const OUT = resolve(import.meta.dirname, "../.openbot-build/version-manager-launcher-e2e");
const ROOT_VARIABLE = "OPENBOT_VERSION_MANAGER_LAUNCHER_E2E_ROOT";
const WAIT_MS = 60_000;
const CHECKED: readonly AgentProvider[] = ["copilot", "pi"];

if (process.env[ROOT_VARIABLE] === undefined) {
  const root = await mkdtemp(join(tmpdir(), "openbot-version-manager-launcher-e2e-"));
  const home = join(root, "home");
  const tools = join(home, "tools");
  await mkdir(tools, { recursive: true });
  await writeFile(join(home, ".bash_profile"), `export PATH="${tools}:/usr/bin:/bin"\n`);
  for (const name of [".zprofile", ".zshrc", ".profile"]) await writeFile(join(home, name), "");
  const mise = join(tools, "mise");
  await writeFile(
    mise,
    `#!/bin/sh\nprintf '%s %s\\n' "$(basename "$0")" "$*" >> "${join(root, "runs.log")}"\necho "1.2.3"\n`,
  );
  await chmod(mise, 0o755);
  await symlink(mise, join(tools, "copilot"));
  const pi = join(tools, "pi");
  await writeFile(pi, `#!/bin/sh\nexec mise x -- pi "$@"\n`);
  await chmod(pi, 0o755);
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    [ROOT_VARIABLE]: root,
    HOME: home,
    SHELL: "/bin/bash",
    PATH: `${tools}:/usr/bin:/bin`,
  };
  delete env.ZDOTDIR;
  const child = spawnSync(process.execPath, [import.meta.filename], { stdio: "inherit", env });
  await rm(root, { recursive: true, force: true });
  process.exit(child.status ?? 1);
}

const root = process.env[ROOT_VARIABLE];
const runsLog = join(root, "runs.log");

interface Report {
  passed: boolean;
  unused?: { rows: Record<string, string | null | undefined>; runsAfterStart: string[]; runsAfterRefresh: string[] };
  explicit?: { runs: string[]; runsAfterRefresh: string[] };
  referenced?: { runs: string[] };
  error?: string;
}

const report: Report = { passed: false };

async function runs(): Promise<string[]> {
  const text = await readFile(runsLog, "utf8").catch(() => "");
  return text.split("\n").filter((line) => line.length > 0);
}

async function waitFor(label: string, check: () => boolean | Promise<boolean>): Promise<void> {
  const deadline = Date.now() + WAIT_MS;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((resume) => setTimeout(resume, 50));
  }
}

async function withRuntime(referenced: boolean, run: (providers: ProviderRuntime) => Promise<void>): Promise<void> {
  const profile = await mkdtemp(join(root, "profile-"));
  await rm(runsLog, { force: true });
  const store = new AgentStore(
    join(profile, "data"),
    join(profile, "home"),
    new OpenBotDatabase(join(profile, "data")),
  );
  const providers = new ProviderRuntime({
    offProviders: BUILT_IN_PROVIDER_DRIVERS.map((driver) => driver.id).filter((id) => !CHECKED.includes(id)),
    conversation: new ConversationRuntime(
      store,
      () => undefined,
      () => store.list(),
    ),
    hooks: {
      bindClient: () => undefined,
      onProvidersReady: () => Effect.void,
      onProviderLost: () => undefined,
      onClientStopped: () => Effect.void,
      isStopping: () => false,
      isProviderBusy: () => false,
      isAgentBusy: () => false,
      isProviderAssigned: () => false,
      isProviderReferenced: () => referenced,
      onAgentClientLost: () => Effect.void,
      sharedRoot: () => join(profile, "shared"),
      onProviderResumed: () => undefined,
      onProviderActivated: () => Effect.void,
      captureConfigRevision: () => 0,
    },
    emit: () => undefined,
    emitError: () => undefined,
    requestTimeoutMs: 5_000,
    preferredProvider: "copilot",
    clientFactory: null,
    bundledExecutables: { copilot: join(profile, "runtime", "copilot", "bin", "copilot") },
    credentials: { ...NO_PROVIDER_CREDENTIALS, providerTempDirectory: join(profile, "temp") },
    redactMcp: (text) => text,
  });
  try {
    await run(providers);
  } finally {
    for (const client of await runCauseEffect(providers.dispose())) await runCauseEffect(client.stop());
  }
}

const skippedText = (provider: AgentProvider) =>
  sourceText("error.provider.launcherNotStarted", { provider: agentProviderName(provider) });

try {
  await withRuntime(false, async (providers) => {
    const row = (provider: AgentProvider) => providers.status().providers?.find((item) => item.id === provider);
    await runCauseEffect(providers.start().pipe(Effect.ignore));
    await waitFor("both rows to say that OpenBot did not start the launcher", () =>
      CHECKED.every((provider) => row(provider)?.message === skippedText(provider)),
    );
    const runsAfterStart = await runs();
    await runCauseEffect(providers.refreshProviders({ automatic: true }).pipe(Effect.ignore));
    await runCauseEffect(providers.refreshProviders({ automatic: false }).pipe(Effect.ignore));
    report.unused = {
      rows: Object.fromEntries(CHECKED.map((provider) => [provider, row(provider)?.message])),
      runsAfterStart,
      runsAfterRefresh: await runs(),
    };
    assert.deepEqual(runsAfterStart, [], "the start runs no launcher of an unused provider");
    assert.deepEqual(report.unused.runsAfterRefresh, [], "a refresh of all providers runs no launcher either");
    for (const provider of CHECKED) assert.equal(row(provider)?.state, "error");

    await runCauseEffect(providers.refreshProvider("copilot").pipe(Effect.ignore));
    await waitFor("the launcher to run after the user starts Copilot", async () =>
      (await runs()).some((line) => line.startsWith("copilot ")),
    );
    const runsAfterExplicit = await runs();
    await runCauseEffect(providers.refreshProviders({ automatic: true }).pipe(Effect.ignore));
    await waitFor(
      "the next refresh to run Copilot's launcher again",
      async () => (await runs()).length > runsAfterExplicit.length,
    );
    report.explicit = { runs: runsAfterExplicit, runsAfterRefresh: await runs() };
    assert.ok(
      report.explicit.runsAfterRefresh.every((line) => !line.startsWith("mise x -- pi")),
      "starting Copilot does not start Pi",
    );
    assert.equal(row("pi")?.message, skippedText("pi"), "Pi still waits for the user");
  });

  await withRuntime(true, async (providers) => {
    await runCauseEffect(providers.start().pipe(Effect.ignore));
    await waitFor("the launchers of providers that agents use, also as a backup model, to run", async () => {
      const lines = await runs();
      return lines.some((line) => line.startsWith("copilot ")) && lines.some((line) => line.startsWith("mise x -- pi"));
    });
    report.referenced = { runs: await runs() };
  });
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
