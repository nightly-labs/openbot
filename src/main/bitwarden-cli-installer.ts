import { randomBytes } from "node:crypto";
import { chmod, mkdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { causeHelpers } from "../backend/effect-boundary";
import { PasswordVaultError } from "../backend/password-vault";
import { runBitwardenCli } from "./bitwarden-connector-service";
import { downloadArchive } from "./onepassword-cli-installer";
import { extractZipFiles } from "./provider-runtime-archive";
import type { RuntimeTarget } from "./provider-runtime-descriptors";

const { io: vaultCall } = causeHelpers(PasswordVaultError);

const BITWARDEN_CLI_VERSION = "2026.11.1";

const ARCHIVES: Record<RuntimeTarget, { name: string; sha256: string }> = {
  "darwin-arm64": {
    name: "bw-bit-macos-arm64",
    sha256: "0447a5c94b5893deb3fbe4f4ac02e8d811e2f9815c27d567d08b4fc70486cff1",
  },
  "darwin-x64": {
    name: "bw-bit-macos",
    sha256: "3a6960251682d428ca35bb74ebb43f80ae061a5df21651141aa23a8e0b90d0c5",
  },
  "linux-x64": {
    name: "bw-bit-linux",
    sha256: "4c074b8d7a4365075d6628a224f65f29e6797d806b0896850973997464346622",
  },
  "linux-arm64": {
    name: "bw-bit-linux-arm64",
    sha256: "6e85ed7939414a768a58aa40fff53e2ba79584bb7de73e47b97b206bfb532497",
  },
  "win32-x64": {
    name: "bw-bit-windows",
    sha256: "23a3e34fdd11ec30ad0f5c9f3f89275f26567c64b2cbf7bb9b3d059805afedd4",
  },
};

function executableName(target: RuntimeTarget): "bw" | "bw.exe" {
  return target === "win32-x64" ? "bw.exe" : "bw";
}

function archiveUrl(target: RuntimeTarget): string {
  const { name } = ARCHIVES[target];
  return `https://github.com/bitwarden/clients/releases/download/cli-v${BITWARDEN_CLI_VERSION}/${name}-${BITWARDEN_CLI_VERSION}.zip`;
}

function managedCliPath(directory: string, target: RuntimeTarget): string {
  return join(directory, BITWARDEN_CLI_VERSION, executableName(target));
}

const startsHere = Effect.fn("BitwardenCli.startsHere")(function* (
  path: string,
  dataDirectory: string,
  signal: AbortSignal,
): Effect.fn.Return<boolean> {
  return yield* vaultCall((interrupted) =>
    runBitwardenCli(
      path,
      ["--version"],
      { BITWARDENCLI_APPDATA_DIR: dataDirectory },
      AbortSignal.any([signal, interrupted]),
    ),
  ).pipe(
    Effect.map((output) => output.trim() === BITWARDEN_CLI_VERSION),
    Effect.orElseSucceed(() => false),
  );
});

export const managedBitwardenCli = Effect.fn("BitwardenCli.managed")(function* (options: {
  directory: string;
  dataDirectory: string;
  target: RuntimeTarget;
  signal: AbortSignal;
}): Effect.fn.Return<string, PasswordVaultError> {
  const { directory, dataDirectory, target, signal } = options;
  const path = managedCliPath(directory, target);
  if (yield* startsHere(path, dataDirectory, signal)) return path;
  const failed = sourceText("error.connector.bitwardenCliInstallFailed");
  const destination = join(directory, BITWARDEN_CLI_VERSION);
  const staging = join(directory, `.staging-${randomBytes(6).toString("hex")}`);
  const archive = `${staging}.zip`;
  yield* vaultCall(() => mkdir(directory, { recursive: true }));
  return yield* Effect.gen(function* () {
    const digest = yield* vaultCall((interrupted) =>
      downloadArchive({
        url: archiveUrl(target),
        archive,
        failed,
        signal: AbortSignal.any([signal, interrupted]),
        fetch: (input, init) => fetch(input, init),
      }),
    );
    if (digest !== ARCHIVES[target].sha256) return yield* new PasswordVaultError({ cause: new Error(failed) });
    const executable = executableName(target);
    yield* vaultCall(() => mkdir(staging));
    yield* extractZipFiles(archive, staging, [executable], failed).pipe(
      Effect.mapError(({ cause }) => new PasswordVaultError({ cause })),
    );
    yield* vaultCall(async () => {
      await chmod(join(staging, executable), 0o755);
      await rm(destination, { recursive: true, force: true });
      await rename(staging, destination);
    });
    if (!(yield* startsHere(path, dataDirectory, signal)))
      return yield* new PasswordVaultError({
        cause: new Error(sourceText("error.connector.bitwardenCliCannotStart")),
      });
    return path;
  }).pipe(
    Effect.ensuring(
      vaultCall(async () => {
        await rm(archive, { force: true });
        await rm(staging, { recursive: true, force: true });
      }).pipe(Effect.ignore),
    ),
  );
});
