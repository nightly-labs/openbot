import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { getPlatformProxy } from "wrangler";
import type { AuthUser, WorkerBindings } from "../src/server/types";

const root = resolve(import.meta.dirname, "../../..");
const wrangler = join(root, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");

function account(id: string, name: string): AuthUser {
  return { id, name, email: `${id}@example.test`, avatarUrl: null, analyticsEnabled: null, chatColor: null };
}

export async function createCommunityFixture(persist?: "live") {
  const work = persist
    ? join(root, ".openbot-build", "community-marketplace", persist)
    : await mkdtemp(join(tmpdir(), "openbot-marketplace-"));
  const state = join(work, "state");
  const configPath = join(work, "wrangler.jsonc");
  const cleanup = async () => {
    if (!persist) await rm(work, { recursive: true, force: true });
  };
  await mkdir(work, { recursive: true });
  const open = async () => {
    await writeFile(
      configPath,
      JSON.stringify({
        name: "community-marketplace-e2e",
        compatibility_date: "2026-08-18",
        compatibility_flags: ["nodejs_compat"],
        d1_databases: [
          {
            binding: "DB",
            database_name: "community-marketplace",
            database_id: "community-marketplace",
            migrations_dir: join(root, "apps", "auth-api", "migrations"),
          },
          {
            binding: "APPS_DB",
            database_name: "community-apps",
            database_id: "community-apps",
            migrations_dir: join(root, "apps", "auth-api", "migrations-apps"),
          },
        ],
        r2_buckets: [{ binding: "SKILLS", bucket_name: "community-skills" }],
      }),
    );
    for (const name of ["community-marketplace", "community-apps"]) {
      await promisify(execFile)(
        wrangler,
        ["d1", "migrations", "apply", name, "--local", "--persist-to", state, "-c", configPath],
        { cwd: work, env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" }, maxBuffer: 64 * 1024 * 1024 },
      );
    }
    return getPlatformProxy<Pick<WorkerBindings, "DB" | "SKILLS"> & { APPS_DB: D1Database }>({
      configPath,
      persist: { path: join(state, "v3") },
      envFiles: [],
    });
  };
  const proxy = await open().catch(async (error) => {
    await cleanup();
    throw error;
  });
  const close = async () => {
    await proxy.dispose();
    await cleanup();
  };
  const bindings = proxy.env;
  const database = bindings.DB;
  const user = account("marketplace-owner", "Marketplace Author");
  const otherUser = account("marketplace-other", "Second Author");
  try {
    await database.batch(
      [user, otherUser].map((owner) =>
        database
          .prepare(`INSERT INTO users (id, identity_key, email, name, created_at, updated_at)
        VALUES (?, ?, ?, ?, 1, 1) ON CONFLICT(id) DO NOTHING`)
          .bind(owner.id, `email:${owner.email}`, owner.email, owner.name),
      ),
    );
    return { database, bindings, user, otherUser, close };
  } catch (error) {
    await close();
    throw error;
  }
}
