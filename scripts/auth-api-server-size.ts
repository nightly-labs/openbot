import { readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";

const logger = createOpenBotLogger("auth-api-server-size");

const SERVER_MODULE_BYTES_LIMIT = 57_000_000;

const builtServerRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "apps", "auth-api", "dist", "server");

export function assertServerModuleSize(serverRoot = builtServerRoot): void {
  const bytes = readdirSync(serverRoot, { recursive: true, encoding: "utf8" })
    .filter((path) => path.endsWith(".js") || path.endsWith(".mjs"))
    .reduce((total, path) => total + statSync(join(serverRoot, path)).size, 0);
  logger.info("Auth API server module size", { bytes, limit: SERVER_MODULE_BYTES_LIMIT });
  if (bytes <= SERVER_MODULE_BYTES_LIMIT) return;
  throw new Error(
    `The Worker modules are ${bytes} bytes. The limit is ${SERVER_MODULE_BYTES_LIMIT}. Above about 60 MB, Durable Objects stop with exceededMemory (2026-12-01). Keep browser-only packages out of the server build.`,
  );
}

if (import.meta.main) {
  const serverRoot = process.argv[2];
  try {
    assertServerModuleSize(serverRoot ? resolve(serverRoot) : undefined);
  } catch (error) {
    logger.error("The Auth API server module size check failed.", toLogValue(error));
    process.exitCode = 1;
  }
}
