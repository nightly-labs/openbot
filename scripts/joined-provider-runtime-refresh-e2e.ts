import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentProviderStatus, AgentStatus, ProviderRuntimeSnapshot } from "@openbot/contracts/ipc";
import { plugin } from "bun";
import { Effect } from "effect";

const OUT = resolve(import.meta.dirname, "../.openbot-build/joined-provider-runtime-refresh-e2e");

if (!process.argv.includes("--browser-build")) {
  const child = Bun.spawn(
    [process.execPath, "--conditions=browser", import.meta.path, "--browser-build", ...process.argv.slice(2)],
    { stdout: "inherit", stderr: "inherit" },
  );
  process.exit(await child.exited);
}

plugin({
  name: "joined-provider-runtime-refresh-stubs",
  setup(build) {
    build.onLoad({ filter: /provider-updates[/\\]provider-update-toast\.tsx$/ }, () => ({
      loader: "object",
      exports: {
        showProviderUpdateToast: () => undefined,
        providerUpdateOfferClosed: () => false,
        hideProviderUpdateToast: () => undefined,
        reportProviderUpdateToast: () => undefined,
        dismissProviderUpdateToast: () => undefined,
      },
    }));
    build.onLoad({ filter: /renderer[/\\]src[/\\]analytics\.ts$/ }, () => ({
      loader: "object",
      exports: { desktopAnalytics: { scope: () => ({ track: () => undefined }) } },
    }));
  },
});

const RUNTIME_STORE_MODULE = "../src/renderer/src/features/provider-updates/provider-runtime-store";
const APP_DEFAULTS_MODULE = "../src/renderer/src/app-defaults";

interface JoinedRuntimeSource {
  getStatus: () => Promise<ProviderRuntimeSnapshot>;
  download: () => Promise<ProviderRuntimeSnapshot>;
  cancel: () => Promise<ProviderRuntimeSnapshot>;
  checkForUpdates: () => Promise<ProviderRuntimeSnapshot>;
  onEvent: () => () => void;
}

interface RuntimeStoreModule {
  createProviderRuntimeStore: (
    api: () => JoinedRuntimeSource,
    owners: {
      isLocalServer: () => boolean;
      managesRuntimes: () => boolean;
      hostConnection: () => number;
      hostProviders: () => AgentStatus["providers"];
    },
  ) => { providerRuntimeStatuses: () => ProviderRuntimeSnapshot["providers"] };
}

const { createRoot, createSignal, flush } = await import("solid-js");
const { HermesInstaller } = await import("../src/main/hermes-installer");
const { FALLBACK_PROVIDER_RUNTIMES }: { FALLBACK_PROVIDER_RUNTIMES: ProviderRuntimeSnapshot } = await import(
  APP_DEFAULTS_MODULE
);
const { createProviderRuntimeStore }: RuntimeStoreModule = await import(RUNTIME_STORE_MODULE);

const installed: AgentProviderStatus = { id: "hermes", state: "available", version: "0.23.3", message: null };
const removed: AgentProviderStatus = { id: "hermes", state: "not-installed", version: null, message: null };

const installer = new HermesInstaller({
  downloadRoot: join(tmpdir(), "joined-provider-runtime-refresh"),
  refreshProvider: () => Effect.void,
  platform: "linux",
});
let revision = 1;
installer.on("status", () => {
  revision += 1;
});
installer.setProvider(installed);

function hostSnapshot(): ProviderRuntimeSnapshot {
  const hermes = installer.status();
  return {
    revision,
    providers: hermes ? { ...FALLBACK_PROVIDER_RUNTIMES.providers, hermes } : FALLBACK_PROVIDER_RUNTIMES.providers,
    toolRuntimes: FALLBACK_PROVIDER_RUNTIMES.toolRuntimes,
  };
}

let hostReads = 0;
let lastHostRead: Promise<ProviderRuntimeSnapshot> = Promise.resolve(hostSnapshot());
const readHost = (): Promise<ProviderRuntimeSnapshot> => {
  hostReads += 1;
  lastHostRead = Promise.resolve(hostSnapshot());
  return lastHostRead;
};
const joinedServerRuntimes: JoinedRuntimeSource = {
  getStatus: readHost,
  download: readHost,
  cancel: readHost,
  checkForUpdates: readHost,
  onEvent: () => () => undefined,
};

const [hostProviders, setHostProviders] = createSignal<AgentStatus["providers"]>([installed]);

const report = await createRoot(async (dispose) => {
  try {
    const store = createProviderRuntimeStore(() => joinedServerRuntimes, {
      isLocalServer: () => false,
      managesRuntimes: () => true,
      hostConnection: () => 0,
      hostProviders: () => hostProviders(),
    });
    const hermesPhase = () => store.providerRuntimeStatuses().hermes?.phase;
    const appliedHostRead = async () => {
      await lastHostRead;
      await Promise.resolve();
      flush();
      return hermesPhase();
    };

    flush();
    assert.equal(await appliedHostRead(), "ready");
    const readsAtStart = hostReads;

    setHostProviders([{ ...installed }]);
    flush();
    const readsAfterSameStates = hostReads;
    assert.equal(readsAfterSameStates, readsAtStart, "an agent status event with the same states read the host again");

    installer.setProvider(removed);
    assert.equal(hostSnapshot().providers.hermes?.phase, "not-downloaded");
    setHostProviders([removed]);
    flush();
    const readsAfterRemoval = hostReads;
    assert.equal(readsAfterRemoval, readsAtStart + 1, "the client did not read the host status once after the change");
    assert.equal(await appliedHostRead(), "not-downloaded", "the client did not offer the Hermes download");

    return {
      readsAtStart,
      readsAfterSameStates,
      readsAfterRemoval,
      hermesPhase: hermesPhase(),
    };
  } finally {
    dispose();
  }
});

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`Joined provider runtime refresh E2E passed: ${JSON.stringify(report)}\n`);
