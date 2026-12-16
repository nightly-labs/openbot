import { spawn } from "node:child_process";
import { createHash, createHmac } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createOpenBotLogger } from "@openbot/logging";
import { Schema } from "effect";
import type { Unstable_RawConfig } from "wrangler";

const logger = createOpenBotLogger("auth-api-objects-worker");

const TRANSFERRED_CLASSES = ["HostState", "AccountLive", "ApnsProviderToken"] as const;

export const OBJECT_CLASSES = [...TRANSFERRED_CLASSES, "TruthCounterSink", "HostCopySink"] as const;

const OBJECT_REQUIRED_SECRETS = [
  "REMOTE_TICKET_PRIVATE_JWK",
  "REMOTE_TICKET_PUBLIC_JWKS",
  "REMOTE_AUTH_WEBHOOK_SECRET",
] as const;

const OBJECT_OPTIONAL_SECRET_SET = ["APNS_PRIVATE_KEY", "APNS_KEY_ID"] as const;

type ObjectSecretName = (typeof OBJECT_REQUIRED_SECRETS)[number] | (typeof OBJECT_OPTIONAL_SECRET_SET)[number];

export type ObjectSecrets = Partial<Record<ObjectSecretName, string>>;

export type WranglerRun = (args: string[], label: string) => Promise<string>;

const readDeployment = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      versions: Schema.Array(
        Schema.Struct({ version_id: Schema.String.check(Schema.isUUID()), percentage: Schema.Number }),
      ),
    }),
  ),
);
const readVersion = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({ annotations: Schema.Struct({ "workers/tag": Schema.optionalKey(Schema.String) }) }),
  ),
);

export const OBJECTS_BUNDLE_BYTES_LIMIT = 3_000_000;

const TRANSFER_TAG = "objects-transfer-v1";

type DurableObjectBinding = NonNullable<NonNullable<Unstable_RawConfig["durable_objects"]>["bindings"]>[number];

function mainWorkerName(built: Unstable_RawConfig): string {
  if (!built.name) throw new Error("The built Worker config has no name.");
  return built.name;
}

export function objectsWorkerName(built: Unstable_RawConfig): string {
  return `${mainWorkerName(built)}-objects`;
}

export function builtConfigPath(apiRoot: string): string {
  return join(apiRoot, "dist", "server", "wrangler.json");
}

export function objectsWorkerConfig(built: Unstable_RawConfig, apiRoot: string): Unstable_RawConfig {
  const bindings = objectBindings(built);
  return {
    name: objectsWorkerName(built),
    main: join(apiRoot, "src", "objects-entry.ts"),
    compatibility_date: built.compatibility_date,
    compatibility_flags: built.compatibility_flags ?? [],
    minify: true,
    workers_dev: false,
    preview_urls: false,
    upload_source_maps: false,
    observability: { enabled: false },
    vars: built.vars ?? {},
    d1_databases: (built.d1_databases ?? []).map(({ migrations_dir: _dir, ...database }) => database),
    r2_buckets: built.r2_buckets ?? [],
    ratelimits: built.ratelimits ?? [],
    ...(built.version_metadata ? { version_metadata: built.version_metadata } : {}),
    durable_objects: { bindings: bindings.map(({ name, class_name }) => ({ name, class_name })) },
    migrations: [
      {
        tag: TRANSFER_TAG,
        transferred_classes: TRANSFERRED_CLASSES.map((className) => ({
          from: className,
          from_script: mainWorkerName(built),
          to: className,
        })),
      },
      { tag: "truth-counter-sink-v1", new_sqlite_classes: ["TruthCounterSink"] },
      { tag: "host-copy-sink-v1", new_sqlite_classes: ["HostCopySink"] },
    ],
  };
}

export function bindMainToObjects(built: Unstable_RawConfig): Unstable_RawConfig {
  const scriptName = objectsWorkerName(built);
  return {
    ...built,
    durable_objects: {
      ...built.durable_objects,
      bindings: objectBindings(built).map((binding) => ({ ...binding, script_name: scriptName })),
    },
  };
}

function objectBindings(built: Unstable_RawConfig): DurableObjectBinding[] {
  const bindings = built.durable_objects?.bindings ?? [];
  const classes = bindings.map((binding) => binding.class_name).sort();
  const expected = [...OBJECT_CLASSES].sort();
  if (classes.join(",") !== expected.join(",") || bindings.some((binding) => binding.script_name !== undefined)) {
    throw new Error(
      `The built Worker binds the Durable Objects ${classes.join(", ") || "(none)"}. The objects Worker takes exactly ${expected.join(", ")}, with no script_name. Update scripts/auth-api-objects-worker.ts with the new class.`,
    );
  }
  return bindings;
}

export function objectSecrets(read: (name: ObjectSecretName) => string | undefined): ObjectSecrets {
  const secrets: ObjectSecrets = {};
  for (const name of OBJECT_REQUIRED_SECRETS) {
    const value = read(name);
    if (!value) throw new Error(`${name} is missing. The objects Worker needs it.`);
    secrets[name] = value;
  }
  const present = OBJECT_OPTIONAL_SECRET_SET.filter((name) => read(name));
  if (present.length === 0) return secrets;
  if (present.length !== OBJECT_OPTIONAL_SECRET_SET.length) {
    throw new Error(`Set ${OBJECT_OPTIONAL_SECRET_SET.join(" and ")} together.`);
  }
  for (const name of OBJECT_OPTIONAL_SECRET_SET) {
    const value = read(name);
    if (value) secrets[name] = value;
  }
  return secrets;
}

export async function deployObjectsWorker(
  apiRoot: string,
  secrets: ObjectSecrets,
  wrangler: WranglerRun,
  deployArgs: string[],
): Promise<void> {
  const built: Unstable_RawConfig = JSON.parse(readFileSync(builtConfigPath(apiRoot), "utf8"));
  const work = mkdtempSync(join(tmpdir(), "openbot-objects-"));
  try {
    const config = join(work, "wrangler.json");
    const worker = objectsWorkerConfig(built, apiRoot);
    writeFileSync(config, JSON.stringify(worker));
    const bundle = join(work, "bundle");
    await wrangler(["deploy", "--config", config, "--dry-run", "--outdir", bundle], "Objects Worker bundle");
    const tag = objectsVersionTag(bundle, worker, secrets);
    const canCompare = deployArgs.length === 0 || (deployArgs.length === 2 && deployArgs[0] === "--message");
    if (canCompare && tag === (await activeVersionTag(wrangler, config))) {
      logger.info("The objects Worker is current. Keep the live connections open.");
      return;
    }
    const secretsFile = join(work, "secrets.json");
    writeFileSync(secretsFile, JSON.stringify(secrets), { mode: 0o600 });
    await wrangler(
      [
        "deploy",
        "--config",
        config,
        "--secrets-file",
        secretsFile,
        ...(canCompare ? ["--tag", tag] : []),
        ...deployArgs,
      ],
      "Objects Worker deployment",
    );
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

export function bindBuiltMainToObjects(apiRoot: string): string {
  const original = readFileSync(builtConfigPath(apiRoot), "utf8");
  writeFileSync(builtConfigPath(apiRoot), JSON.stringify(bindMainToObjects(JSON.parse(original))));
  return original;
}

async function activeVersionTag(wrangler: WranglerRun, config: string): Promise<string | undefined> {
  const options = ["--config", config, "--json"];
  try {
    const { versions } = readDeployment(await wrangler(["deployments", "status", ...options], "Objects deployment"));
    const [active] = versions;
    if (versions.length !== 1 || active?.percentage !== 100) return undefined;
    const version = readVersion(await wrangler(["versions", "view", active.version_id, ...options], "Objects version"));
    return version.annotations["workers/tag"];
  } catch {
    logger.warn("Could not verify the active objects Worker. Deploy its current bundle.");
    return undefined;
  }
}

function objectsVersionTag(bundle: string, worker: Unstable_RawConfig, secrets: ObjectSecrets): string {
  const signature = createHmac("sha256", JSON.stringify(secrets));
  signature.update(JSON.stringify({ ...worker, main: "src/objects-entry.ts" }));
  let bytes = 0;
  const files = readdirSync(bundle, { recursive: true, encoding: "utf8", withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.endsWith(".map"))
    .map((entry) => relative(bundle, join(entry.parentPath, entry.name)).split(sep).join("/"))
    .sort();
  for (const path of files) {
    if (path === "README.md") continue;
    const data = readFileSync(join(bundle, path));
    if (path.endsWith(".js") || path.endsWith(".mjs")) bytes += data.length;
    signature.update(JSON.stringify([path, createHash("sha256").update(data).digest("hex")]));
  }
  logger.info("Objects Worker module size", { bytes, limit: OBJECTS_BUNDLE_BYTES_LIMIT });
  if (bytes > 0 && bytes <= OBJECTS_BUNDLE_BYTES_LIMIT) return `ob1${signature.digest("base64url").slice(0, 22)}`;
  throw new Error(
    `The objects Worker modules are ${bytes} bytes. The limit is ${OBJECTS_BUNDLE_BYTES_LIMIT}. A Durable Object starts in about 50 ms at 1 MB and in 1-2 s at 51 MB. Keep large packages, such as the translation catalogs, out of the object code.`,
  );
}

export function objectsWrangler(projectRoot: string, apiRoot: string, env: NodeJS.ProcessEnv): WranglerRun {
  const executable = join(
    projectRoot,
    "node_modules",
    ".bin",
    process.platform === "win32" ? "wrangler.exe" : "wrangler",
  );
  return (args, label) =>
    new Promise<string>((resolve, reject) => {
      const json = args.includes("--json");
      const child = spawn(executable, args, {
        cwd: apiRoot,
        env,
        stdio: json ? ["ignore", "pipe", "ignore"] : "inherit",
        shell: false,
      });
      let output = "";
      child.stdout?.setEncoding("utf8").on("data", (chunk: string) => {
        output += chunk;
      });
      child.once("error", reject);
      child.once("close", (code, signal) => {
        if (code === 0) resolve(output);
        else reject(new Error(`${label} failed with ${signal ? `signal ${signal}` : `code ${code ?? 1}`}.`));
      });
    });
}

if (import.meta.main) {
  const [secretsPath, ...deployArgs] = process.argv.slice(2);
  if (!secretsPath) {
    throw new Error(
      "Usage: bun scripts/auth-api-objects-worker.ts <Worker secrets JSON file> [wrangler deploy arguments]",
    );
  }
  const projectRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
  const apiRoot = join(projectRoot, "apps", "auth-api");
  const parsed = JSON.parse(readFileSync(secretsPath, "utf8"));
  if (typeof parsed !== "object" || parsed === null) throw new Error("The Worker secrets file is not a JSON object.");
  const source = new Map(Object.entries(parsed));
  const secrets = objectSecrets((name) => {
    const value = source.get(name);
    return typeof value === "string" && value.trim() ? value.trim() : undefined;
  });
  await deployObjectsWorker(apiRoot, secrets, objectsWrangler(projectRoot, apiRoot, process.env), deployArgs);
  bindBuiltMainToObjects(apiRoot);
  logger.info("The built main Worker config now binds the Durable Objects of the objects Worker.");
}
