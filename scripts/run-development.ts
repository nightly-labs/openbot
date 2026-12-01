import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  developmentChildEnvironment,
  developmentSettingsForService,
  loadDevelopmentEnvironment,
  loadTestDeploymentEnvironment,
  requireDevelopmentValues,
} from "./development-environment";

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));

/**
 * The real Node runtime, for Vite. Vite's config loader does not run under Bun: when `bun run` starts a
 * script, `node` on PATH is Bun's shim (a `bun-node-*` folder), and Vite fails there with
 * "Cannot find package 'vite-module-runner:import-meta-resolve'". `OPENBOT_DEV_NODE` overrides the search.
 */
export function realNodeRuntime(): string {
  const configured = process.env.OPENBOT_DEV_NODE?.trim();
  if (configured) return configured;
  const exe = process.platform === "win32" ? "node.exe" : "node";
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (!dir || /bun-node-/iu.test(dir)) continue;
    const candidate = join(dir, exe);
    if (existsSync(candidate)) return candidate;
  }
  throw new Error("Could not find a real Node runtime on PATH. Set OPENBOT_DEV_NODE to its node executable.");
}

async function main(): Promise<void> {
  const [mode, ...extra] = process.argv.slice(2).filter((argument) => argument !== "--");
  if (!mode || !["api", "remote", "stripe", "stripe-e2e", "deploy-test"].includes(mode)) {
    throw new Error("Choose api, remote, stripe, stripe-e2e, or deploy-test.");
  }
  const environment =
    mode === "deploy-test"
      ? await loadTestDeploymentEnvironment(projectRoot)
      : await loadDevelopmentEnvironment(projectRoot);
  let executable = process.execPath;
  let args: string[];
  let cwd = projectRoot;
  if (mode === "api") {
    // Vite runs under real Node (see `realNodeRuntime`), not through its `.cmd` shim, which calls `node`.
    executable = realNodeRuntime();
    args = [join(projectRoot, "node_modules", "vite", "bin", "vite.js"), "dev", ...extra];
    cwd = join(projectRoot, "apps/auth-api");
  } else if (mode === "remote") {
    args = ["run", "--cwd", join(projectRoot, "remote/api"), "dev", ...extra];
  } else if (mode === "deploy-test") {
    args = [join(projectRoot, "scripts/deploy-auth-api.ts"), "--env", "test", ...extra];
  } else {
    requireDevelopmentValues(environment, ["STRIPE_SECRET_KEY"]);
    args = [
      join(projectRoot, mode === "stripe" ? "scripts/stripe-bootstrap.ts" : "scripts/stripe-flows-e2e.ts"),
      ...extra,
    ];
  }
  const child = spawn(executable, args, {
    cwd,
    env:
      mode === "api" || mode === "remote"
        ? developmentChildEnvironment({ ...developmentSettingsForService(environment, mode), ...process.env }, mode)
        : environment,
    stdio: "inherit",
  });
  const terminate = () => child.kill("SIGTERM");
  process.once("SIGINT", terminate);
  process.once("SIGTERM", terminate);
  child.once("error", () => {
    process.stderr.write("Could not start the development command. Check the installed dependencies.\n");
    process.exitCode = 1;
  });
  child.once("exit", (code, signal) => {
    process.removeListener("SIGINT", terminate);
    process.removeListener("SIGTERM", terminate);
    process.exitCode = code ?? (signal ? 1 : 0);
  });
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Development command setup failed.";
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
  });
}
