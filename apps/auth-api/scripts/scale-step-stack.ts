import { execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { build } from "esbuild";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import type { ScaleCounts } from "./scale-step-worker";

const execute = promisify(execFile);
export const ROOT = resolve(import.meta.dirname, "../../..");
export const APP = join(ROOT, "apps", "auth-api");
const ENTRY = join(APP, "scripts", "scale-step-worker.ts");
const FILE_ROUTE_SHIM = join(APP, "scripts", "file-route-shim.ts");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
export const ROUTE_HEADER = "X-Scale-Step-Route";
const SETTLE_POLL_MS = 250;
const SETTLE_LIMIT_MS = 15_000;
const NEUTRAL_HOST = "scale-step.invalid";
const HOST_VAR = /_(?:HOST|DOMAIN)$/u;
export const LOCAL_SECRET_VARS = new Set([
  "REMOTE_TICKET_PRIVATE_JWK",
  "REMOTE_TICKET_PUBLIC_JWKS",
  "SITE_REPORT_HASH_SECRET",
  "EMAIL_SMTP_PASSWORD",
  "SKILLS_ADMIN_TOKEN",
  "REMOTE_AUTH_WEBHOOK_SECRET",
  "STRIPE_SECRET_KEY",
]);

export function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

export function secretToken(): string {
  return randomBytes(32).toString("base64url");
}

export function quote(value: string | number): string {
  return typeof value === "number" ? String(value) : `'${value.replaceAll("'", "''")}'`;
}

export function insert(table: string, columns: string[], rows: (string | number)[][]): string {
  return rows
    .map((row) => `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${row.map(quote).join(", ")});`)
    .join("\n");
}

export interface WranglerConfig {
  readonly vars: Record<string, string>;
  readonly ratelimits: { name: string }[];
}

function isWranglerConfig(value: unknown): value is WranglerConfig {
  if (typeof value !== "object" || value === null || !("vars" in value) || !("ratelimits" in value)) return false;
  return typeof value.vars === "object" && value.vars !== null && Array.isArray(value.ratelimits);
}

export async function productionConfig(): Promise<WranglerConfig> {
  const parsed = JSON.parse(await readFile(join(APP, "wrangler.jsonc"), "utf8"));
  if (!isWranglerConfig(parsed)) throw new Error("apps/auth-api/wrangler.jsonc has no production vars.");
  return parsed;
}

export function neutralVars(vars: Record<string, string>): { vars: Record<string, string>; neutralized: string[] } {
  const neutralized: string[] = [];
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(vars)) {
    const local = HOST_VAR.test(key)
      ? NEUTRAL_HOST
      : String(value).replace(/\b(https?|wss?):\/\/[^/"\s,;]+/gu, `$1://${NEUTRAL_HOST}`);
    if (local !== String(value)) neutralized.push(key);
    result[key] = local;
  }
  return { vars: result, neutralized };
}

export async function ticketVars(): Promise<Record<string, string>> {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return {
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ ...privateJwk, kid: "scale-step" }),
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({ keys: [{ ...publicJwk, kid: "scale-step" }] }),
    REMOTE_TICKET_KEY_ID: "scale-step",
  };
}

export async function bundle(work: string): Promise<string> {
  const outfile = join(work, "bundle", "worker.js");
  await build({
    entryPoints: [ENTRY],
    bundle: true,
    format: "esm",
    platform: "neutral",
    target: "es2024",
    conditions: ["workerd", "worker"],
    mainFields: ["module", "main"],
    external: ["node:*", "cloudflare:*"],
    alias: { "@tanstack/solid-router": FILE_ROUTE_SHIM },
    define: { "import.meta.env.PROD": "false", "import.meta.env.DEV": "true", "import.meta.env.SSR": "true" },
    loader: { ".webp": "dataurl", ".png": "dataurl", ".jpg": "dataurl", ".svg": "dataurl" },
    plugins: [
      {
        name: "raw-text",
        setup(builder) {
          builder.onResolve({ filter: /\?raw$/ }, (args) => ({
            path: resolve(args.resolveDir, args.path.replace(/\?raw$/u, "")),
            namespace: "raw-text",
          }));
          builder.onLoad({ filter: /.*/, namespace: "raw-text" }, async (args) => ({
            contents: await readFile(args.path, "utf8"),
            loader: "text",
          }));
        },
      },
    ],
    outfile,
    logLevel: "silent",
  });
  return outfile;
}

export interface Stack {
  readonly origin: string;
  readonly worker: Unstable_DevWorker;
  readonly work: string;
}

export async function startStack(
  workRoot: string,
  label: string,
  vars: Record<string, string>,
  ratelimits: string[],
  seedSql: string,
) {
  const work = join(workRoot, label);
  await rm(work, { recursive: true, force: true });
  await mkdir(work, { recursive: true });
  const state = join(work, "state");
  const config = join(work, "wrangler.jsonc");
  const main = await bundle(work);
  await writeFile(
    config,
    JSON.stringify({
      name: `scale-step-${label.toLowerCase()}`,
      main,
      no_bundle: true,
      rules: [{ type: "ESModule", globs: ["**/*.js"] }],
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      d1_databases: [
        {
          binding: "DB",
          database_name: "openbot-auth",
          database_id: "scale-step-main",
          migrations_dir: join(APP, "migrations"),
        },
        {
          binding: "BILLING_DB",
          database_name: "openbot-billing",
          database_id: "scale-step-billing",
          migrations_dir: join(APP, "migrations-billing"),
        },
      ],
      durable_objects: {
        bindings: [
          { name: "HOST_STATE", class_name: "ScaleHostState" },
          { name: "ACCOUNT_LIVE", class_name: "ScaleAccountLive" },
          { name: "APNS_PROVIDER_TOKEN", class_name: "ScaleApnsProviderToken" },
          { name: "TRUTH_COUNTERS", class_name: "ScaleTruthCounterSink" },
          { name: "HOST_COPY_SINK", class_name: "ScaleHostCopySink" },
        ],
      },
      migrations: [
        {
          tag: "scale-step-v1",
          new_sqlite_classes: [
            "ScaleHostState",
            "ScaleAccountLive",
            "ScaleApnsProviderToken",
            "ScaleTruthCounterSink",
            "ScaleHostCopySink",
          ],
        },
      ],
      r2_buckets: ["AVATARS", "SKILLS", "SITES"].map((binding) => ({
        binding,
        bucket_name: `scale-step-${binding.toLowerCase()}`,
      })),
      ratelimits: ratelimits.map((name, index) => ({
        name,
        namespace_id: String(9_700 + index),
        simple: { limit: 1_000_000, period: 60 },
      })),
      vars,
    }),
  );
  const environment = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false", NO_D1_WARNING: "true" };
  const wrangler = (args: string[]) =>
    execute(WRANGLER, args, { cwd: work, env: environment, maxBuffer: 64 * 1024 * 1024 });
  for (const database of ["openbot-auth", "openbot-billing"]) {
    await wrangler(["d1", "migrations", "apply", database, "--local", "--persist-to", state, "-c", config]);
  }
  const seedFile = join(work, "seed.sql");
  await writeFile(seedFile, seedSql);
  await wrangler(["d1", "execute", "openbot-auth", "--local", "--persist-to", state, "-c", config, "--file", seedFile]);
  const worker = await unstable_dev(main, {
    config,
    persistTo: state,
    local: true,
    logLevel: "error",
    experimental: { disableExperimentalWarning: true },
  });
  return { origin: `http://${worker.address}:${worker.port}`, worker, work } satisfies Stack;
}

export async function forgetOwners(stack: Stack, tokens: readonly string[]): Promise<void> {
  const response = await fetch(`${stack.origin}/__scale/forget-owners`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ tokenHashes: tokens.map(tokenHash) }),
  });
  if (!response.ok) throw new Error(`The probe answered ${response.status} to forget-owners.`);
}

export async function control(stack: Stack, path: "counts" | "reset"): Promise<ScaleCounts> {
  const response = await fetch(`${stack.origin}/__scale/${path}`, { method: path === "reset" ? "POST" : "GET" });
  if (!response.ok) throw new Error(`The probe answered ${response.status} to ${path}.`);
  return response.json();
}

function countsKey(counts: ScaleCounts): string {
  return JSON.stringify([counts.requests, counts.d1, counts.objects, counts.outbound, counts.loggedErrors]);
}

export async function settledCounts(stack: Stack): Promise<ScaleCounts> {
  const deadline = Date.now() + SETTLE_LIMIT_MS;
  let last = await control(stack, "counts");
  while (Date.now() < deadline) {
    await new Promise((resolveWait) => setTimeout(resolveWait, SETTLE_POLL_MS));
    const next = await control(stack, "counts");
    if (countsKey(next) === countsKey(last)) return next;
    last = next;
  }
  return last;
}

export async function localVars(): Promise<Record<string, string>> {
  return {
    ...(await ticketVars()),
    SITE_REPORT_HASH_SECRET: `scale-step-${secretToken()}`,
    EMAIL_SMTP_PASSWORD: `scale-step-${secretToken()}`,
    SKILLS_ADMIN_TOKEN: `scale-step-${secretToken()}`,
    REMOTE_AUTH_WEBHOOK_SECRET: `scale-step-${secretToken()}`,
    STRIPE_SECRET_KEY: "sk_test_scale_step",
  };
}
