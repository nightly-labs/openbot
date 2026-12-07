import { spawnSync } from "node:child_process";
import { Schema } from "effect";

export type AppsD1Truth = "main" | "apps";

export const APPS_D1_DATABASE = "openbot-apps";
export const APPS_D1_TEST_DATABASE = "openbot-apps-test";

const TRUTH_SQL = "SELECT truth FROM apps_d1_state WHERE id = 1";

const decodeTruthOutput = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Array(Schema.Struct({ results: Schema.Array(Schema.Struct({ truth: Schema.NullOr(Schema.String) })) })),
  ),
);

function parseTruth(output: string): AppsD1Truth {
  return decodeTruthOutput(output)[0]?.results[0]?.truth === "apps" ? "apps" : "main";
}

export function readAppsD1Truth(input: {
  wrangler: string;
  cwd: string;
  location: "--local" | "--remote";
  database?: string;
  extraArgs?: readonly string[];
  env?: NodeJS.ProcessEnv;
}): AppsD1Truth {
  const result = spawnSync(
    input.wrangler,
    [
      "d1",
      "execute",
      input.database ?? APPS_D1_DATABASE,
      input.location,
      ...(input.extraArgs ?? []),
      "--json",
      "--command",
      TRUTH_SQL,
    ],
    { cwd: input.cwd, encoding: "utf8", env: input.env ?? process.env },
  );
  if (result.status !== 0) return "main";
  try {
    return parseTruth(result.stdout);
  } catch {
    return "main";
  }
}

export function requireAppsD1TruthOnMain(truth: AppsD1Truth, task: string): void {
  if (truth === "main") return;
  throw new Error(
    `${task} writes the apps tables on the main D1, but the apps truth is APPS_DB. Set APPS_D1_MODE to read, wait for truth = main, then run it again.`,
  );
}
