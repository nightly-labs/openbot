import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Metafile } from "esbuild";
import type { Unstable_RawConfig } from "wrangler";
import {
  bindBuiltMainToObjects,
  builtConfigPath,
  deployObjectsWorker,
  OBJECT_CLASSES,
  objectSecrets,
  objectsWorkerConfig,
  objectsWrangler,
  type WranglerRun,
} from "./auth-api-objects-worker";

const root = resolve(import.meta.dirname, "..");
const output = join(root, ".openbot-build/cloudflare-objects-e2e");
mkdirSync(output, { recursive: true });
const api = mkdtempSync(join(output, "api-"));
const config = builtConfigPath(api);
const entry = join(api, "src/objects-entry.ts");
const built: Unstable_RawConfig = {
  name: "test-account",
  compatibility_date: "2026-01-01",
  durable_objects: { bindings: OBJECT_CLASSES.map((class_name) => ({ name: class_name, class_name })) },
};
const bundle = objectsWrangler(root, api, { ...process.env, WRANGLER_SEND_METRICS: "false" });
const version = { version_id: "00000000-0000-4000-8000-000000000001", percentage: 100 };
let versions = [version];
let activeTag: string | undefined;
let deployments = 0;
const checks: { name: string; deployed: boolean }[] = [];
const run: WranglerRun = async (args, label) => {
  if (args[0] === "deployments") {
    if (!versions.length) throw new Error("Cannot read the deployment.");
    return JSON.stringify({ versions });
  }
  if (args[0] === "versions") {
    assert.equal(args[2], version.version_id);
    return JSON.stringify({ annotations: { "workers/tag": activeTag } });
  }
  assert.equal(args[0], "deploy");
  if (args.includes("--dry-run")) return bundle(args, label);
  const path = args[args.indexOf("--config") + 1];
  assert.ok(path);
  const worker: Unstable_RawConfig = JSON.parse(readFileSync(path, "utf8"));
  assert.equal(worker.name, "test-account-objects");
  assert.ok(worker.migrations?.some((migration) => migration.tag === "objects-transfer-v1"));
  assert.ok(args.includes("--secrets-file"));
  if (args.includes("--var")) {
    assert.ok(!args.includes("--tag"));
    activeTag = undefined;
  } else {
    assert.ok(args.includes("--tag"));
    activeTag = args[args.indexOf("--tag") + 1];
    assert.ok(activeTag && !activeTag.includes("test-secret"));
  }
  deployments++;
  return "";
};

async function check(name: string, deployed: boolean, secret = "test-secret", args = ["--message", name]) {
  const count = deployments;
  writeFileSync(config, JSON.stringify(built));
  const secrets = objectSecrets((key) => (key.startsWith("APNS_") ? undefined : secret));
  await deployObjectsWorker(api, secrets, run, args);
  assert.equal(deployments - count, Number(deployed), name);
  bindBuiltMainToObjects(api);
  const main: Unstable_RawConfig = JSON.parse(readFileSync(config, "utf8"));
  const bindings = main.durable_objects?.bindings;
  assert.equal(bindings?.length, OBJECT_CLASSES.length);
  assert.ok(bindings?.every((binding) => binding.script_name === "test-account-objects"));
  checks.push({ name, deployed });
}

function writeWorker(status: number) {
  const classes = OBJECT_CLASSES.map((name) => `export class ${name} {}`);
  writeFileSync(
    entry,
    [...classes, `export default { fetch: () => new Response(null, {status:${status}}) }`].join("\n"),
  );
}

async function checkObjectImports() {
  const worker = objectsWorkerConfig({ ...built, compatibility_flags: ["nodejs_compat"] }, join(root, "apps/auth-api"));
  const path = join(api, "objects.json");
  const metadata = join(api, "metadata.json");
  writeFileSync(path, JSON.stringify(worker));
  await bundle(
    ["deploy", "--dry-run", "--config", path, "--outdir", join(api, "bundle"), "--metafile", metadata],
    "Check the objects Worker imports",
  );
  const { outputs }: Metafile = JSON.parse(readFileSync(metadata, "utf8"));
  const inputs = Object.values(outputs).flatMap((output) =>
    Object.entries(output.inputs).flatMap(([name, data]) => (data.bytesInOutput ? [name.replaceAll("\\", "/")] : [])),
  );
  assert.ok(inputs.some((name) => name.endsWith("apps/auth-api/src/objects-entry.ts")));
  const unrelated = [
    "packages/contracts/src/ipc-endpoints.ts",
    "packages/contracts/src/agent-providers.ts",
    "packages/i18n/src/messages/en/source.ts",
  ];
  assert.deepEqual(
    inputs.filter((name) => unrelated.some((path) => name.endsWith(path))),
    [],
  );
  return { inputs: inputs.length, excluded: unrelated };
}

try {
  mkdirSync(join(api, "dist/server"), { recursive: true });
  mkdirSync(join(api, "src"));
  const imports = await checkObjectImports();
  writeWorker(404);
  await check("First deployment without a tag", true);
  await check("Same bundle with a different commit", false);
  writeWorker(403);
  await check("Changed code", true);
  built.vars = { ROUTE: "changed" };
  await check("Changed configuration", true);
  await check("Rotated secret", true, "rotated-test-secret");
  versions = [
    { ...version, percentage: 50 },
    { ...version, percentage: 50 },
  ];
  await check("Split deployment", true, "rotated-test-secret");
  versions = [version];
  await check("Extra deployment option", true, "rotated-test-secret", ["--var", "ROUTE:other"]);
  await check("Return to standard options", true, "rotated-test-secret");
  versions = [];
  await check("Deployment status unavailable", true, "rotated-test-secret");
  writeFileSync(join(output, "report.json"), `${JSON.stringify({ checks, deployments, imports }, null, 2)}\n`);
  process.stdout.write("Objects Worker deployment checks passed.\n");
} finally {
  rmSync(api, { recursive: true, force: true });
}
