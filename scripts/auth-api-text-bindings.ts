import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";

const logger = createOpenBotLogger("auth-api-text-bindings");

const TEXT_BINDINGS_LIMIT = 128;
const LIVE_SECRET_BINDINGS = 50;

const wranglerConfigPath = join(dirname(fileURLToPath(import.meta.url)), "..", "apps", "auth-api", "wrangler.jsonc");

function isWranglerConfig(value: unknown): value is { readonly vars: object } {
  if (typeof value !== "object" || value === null || !("vars" in value)) return false;
  return typeof value.vars === "object" && value.vars !== null;
}

function productionVarCount(configPath: string): number {
  const parsed = JSON.parse(readFileSync(configPath, "utf8"));
  if (!isWranglerConfig(parsed)) throw new Error(`${configPath} has no production vars.`);
  return Object.keys(parsed.vars).length;
}

export function assertTextBindings(configPath = wranglerConfigPath): void {
  const vars = productionVarCount(configPath);
  const total = vars + LIVE_SECRET_BINDINGS;
  logger.info("Auth API text bindings", { vars, encrypted: LIVE_SECRET_BINDINGS, total, limit: TEXT_BINDINGS_LIMIT });
  if (total <= TEXT_BINDINGS_LIMIT) return;
  throw new Error(
    `The production Worker needs ${total} text bindings (${vars} vars and ${LIVE_SECRET_BINDINGS} secrets). Cloudflare refuses a deploy above ${TEXT_BINDINGS_LIMIT} (code 10055, 2026-12-06). Remove a var that has the same effect when it is unset, or put several settings in one var.`,
  );
}

if (import.meta.main) {
  try {
    assertTextBindings();
  } catch (error) {
    logger.error("The Auth API text binding check failed.", toLogValue(error));
    process.exitCode = 1;
  }
}
