import { readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { Effect } from "effect";
import { afterEach, describe, expect, it } from "vitest";
import { AgentMarketplace } from "../src/server/agent-marketplace";
import { runApiEffect } from "../src/server/effect-runtime";
import { SkillMarketplace } from "../src/server/skill-marketplace";

const databases: DatabaseSync[] = [];

afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

describe("marketplace catalog indexes migration", () => {
  it("preserves marketplace data and passes integrity checks", () => {
    const database = new DatabaseSync(":memory:");
    databases.push(database);
    database.exec("PRAGMA foreign_keys = ON; CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT);");
    database.exec(migration("0009_skills_marketplace.sql"));
    database.exec(migration("0010_agents_marketplace.sql"));
    seedMarketplace(database);

    database.exec("BEGIN");
    database.exec(migration("0011_marketplace_catalog_indexes.sql"));
    database.exec("COMMIT");
    database.exec(migration("0011_marketplace_catalog_indexes.sql"));

    expect(count(database, "marketplace_skills")).toBe(1);
    expect(count(database, "marketplace_skill_versions")).toBe(1);
    expect(count(database, "marketplace_agents")).toBe(1);
    expect(count(database, "marketplace_agent_versions")).toBe(1);
    expect(
      database
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'marketplace_%_catalog_%' ORDER BY name",
        )
        .all()
        .map((row) => row.name),
    ).toEqual([
      "marketplace_agents_catalog_installs",
      "marketplace_agents_catalog_updated",
      "marketplace_skills_catalog_installs",
      "marketplace_skills_catalog_updated",
    ]);
    expect(database.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(database.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
  });
});

describe("marketplace presentation migration", () => {
  it("preserves listings and supports inserts from the old Worker", () => {
    const database = presentationDatabase();
    expect(database.prepare("SELECT category, description FROM marketplace_agent_versions").get()).toEqual({
      category: "other",
      description: "Description",
    });
    expect(database.prepare("SELECT show_creator_avatar FROM marketplace_agents").get()).toEqual({
      show_creator_avatar: 0,
    });
    database.exec(
      "INSERT INTO marketplace_agents(id, owner_user_id, created_at, updated_at) VALUES ('old-worker', 'user-1', 2, 2)",
    );
    expect(
      database.prepare("SELECT show_creator_avatar FROM marketplace_agents WHERE id = 'old-worker'").get(),
    ).toEqual({ show_creator_avatar: 0 });
    expect(database.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  });

  it("stores the publisher's category and keeps consent when an older client submits a new version", async () => {
    const database = presentationDatabase();
    const agents = new AgentMarketplace({ DB: d1(database), SKILLS: unusedBucket() });
    const user = {
      id: "user-1",
      name: "Owner",
      email: "owner@example.com",
      avatarUrl: null,
      analyticsEnabled: null,
      chatColor: null,
    };
    const snapshot = {
      botId: "local",
      name: "Writer",
      title: "Writes",
      description: "Writes clear documents.",
      avatarSeed: "writer",
      avatarHue: null,
      avatarUrl: null,
      skills: [],
      routines: [],
    };
    const published = await runApiEffect(
      agents.submit({
        user,
        snapshot,
        avatar: null,
        category: "documents",
        showCreatorAvatar: true,
      }),
    );
    expect(published).toMatchObject({ category: "documents", showCreatorAvatar: true });
    await runApiEffect(agents.review(published.id, "approved", null));
    expect((await runApiEffect(agents.list({ category: "documents" }))).agents.map((item) => item.name)).toEqual([
      "Writer",
    ]);
    const next = await runApiEffect(agents.submit({ user, snapshot, avatar: null, agentId: published.agentId }));
    expect(next.showCreatorAvatar).toBe(true);
  });

  it("filters agent categories and publishes account photos only with the owner's consent", async () => {
    const database = presentationDatabase();
    const bindings = { DB: d1(database), SKILLS: unusedBucket() };
    const agents = new AgentMarketplace(bindings);
    const skills = new SkillMarketplace(bindings);
    expect((await runApiEffect(skills.list({ query: "Owner" }))).skills.map((item) => item.id)).toEqual(["skill-1"]);
    expect((await runApiEffect(agents.list({ query: "Owner" }))).agents.map((item) => item.id)).toEqual(["agent-1"]);
    database.exec("UPDATE users SET name = NULL");
    expect((await runApiEffect(skills.list({ query: "owner@example.com" }))).skills).toEqual([]);
    expect((await runApiEffect(agents.list({ query: "owner@example.com" }))).agents).toEqual([]);
    expect((await runApiEffect(skills.list({}))).skills.map((item) => item.creatorName)).toEqual(["OpenBot user"]);
    expect((await runApiEffect(agents.list({}))).agents.map((item) => item.creatorName)).toEqual(["OpenBot user"]);

    expect((await runApiEffect(agents.list({ category: "coding" }))).agents).toEqual([]);
    expect((await runApiEffect(agents.list({ category: "other" }))).agents.map((item) => item.id)).toEqual(["agent-1"]);
    database.exec("UPDATE marketplace_agent_versions SET category = 'coding'");
    expect((await runApiEffect(agents.list({ category: "coding" }))).agents.map((item) => item.id)).toEqual([
      "agent-1",
    ]);
    for (const [service, id] of [
      [agents, "agent-1"],
      [skills, "skill-1"],
    ] as const) {
      const read = async () =>
        service === agents
          ? (await runApiEffect(agents.list())).agents[0]?.creatorAvatarUrl
          : (await runApiEffect(skills.list({}))).skills[0]?.creatorAvatarUrl;
      expect(await read()).toBeNull();
      await expect(
        runApiEffect(
          Effect.gen(function* () {
            return yield* service.setCreatorAvatar("intruder", id, true);
          }),
        ),
      ).rejects.toMatchObject({ status: 404 });
      await runApiEffect(
        Effect.gen(function* () {
          return yield* service.setCreatorAvatar("user-1", id, true);
        }),
      );
      expect(await read()).toBe("/v1/avatars/user-1?v=one");
      database.exec("UPDATE users SET avatar_url = '/v1/avatars/user-1?v=two'");
      expect(await read()).toBe("/v1/avatars/user-1?v=two");
      database.exec("UPDATE users SET avatar_url = NULL");
      expect(await read()).toBeNull();
      database.exec("UPDATE users SET avatar_url = '/v1/avatars/user-1?v=one'");
      await runApiEffect(
        Effect.gen(function* () {
          return yield* service.setCreatorAvatar("user-1", id, false);
        }),
      );
      expect(await read()).toBeNull();
    }
  });
});

describe("marketplace verified agents and cards migration", () => {
  it("keeps listings and gives inserts from the old Worker no verified state and no card", () => {
    const database = presentationDatabase();
    expect(count(database, "marketplace_agents")).toBe(1);
    expect(count(database, "marketplace_agent_versions")).toBe(1);
    expect(count(database, "marketplace_skill_versions")).toBe(1);
    expect(database.prepare("SELECT verified, approved_version_id FROM marketplace_agents").get()).toEqual({
      verified: 0,
      approved_version_id: "agent-version-1",
    });
    database.exec(
      "INSERT INTO marketplace_agents(id, owner_user_id, created_at, updated_at) VALUES ('old-worker', 'user-1', 2, 2)",
    );
    database.exec(
      `INSERT INTO marketplace_agent_versions(
        id, agent_id, version, name, title, description, avatar_seed, avatar_hue, skills_json, routines_json, status, created_at
      ) VALUES ('old-version', 'old-worker', 1, 'Old', 'Title', 'Description', 'seed', NULL, '[]', '[]', 'pending', 2)`,
    );
    expect(database.prepare("SELECT verified FROM marketplace_agents WHERE id = 'old-worker'").get()).toEqual({
      verified: 0,
    });
    expect(database.prepare("SELECT card_key FROM marketplace_agent_versions WHERE id = 'old-version'").get()).toEqual({
      card_key: null,
    });
    expect(database.prepare("SELECT card_key FROM marketplace_skill_versions").get()).toEqual({ card_key: null });
    expect(() => database.exec("UPDATE marketplace_agents SET verified = 2")).toThrow();
    expect(database.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(database.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
  });

  it("shows a pending agent only by its link, and never a rejected one", async () => {
    const database = presentationDatabase();
    const agents = new AgentMarketplace({ DB: d1(database), SKILLS: unusedBucket() });
    database.exec(
      "INSERT INTO marketplace_agents(id, owner_user_id, created_at, updated_at) VALUES ('agent-2', 'user-1', 2, 2)",
    );
    database.exec(
      `INSERT INTO marketplace_agent_versions(
        id, agent_id, version, name, title, description, avatar_seed, avatar_hue, skills_json, routines_json, status, created_at
      ) VALUES ('agent-version-2', 'agent-2', 1, 'Pending', 'Title', 'Description', 'seed', NULL, '[]', '[]', 'pending', 2)`,
    );
    expect((await runApiEffect(agents.list())).agents.map((item) => item.id)).toEqual(["agent-1"]);
    await expect(runApiEffect(agents.get("agent-2"))).rejects.toMatchObject({ status: 404 });
    expect(await runApiEffect(agents.getListing("agent-2"))).toMatchObject({ name: "Pending", pending: true });
    expect(await runApiEffect(agents.getListing("agent-1"))).not.toHaveProperty("pending");

    database.exec("UPDATE marketplace_agent_versions SET status = 'rejected' WHERE id = 'agent-version-2'");
    await expect(runApiEffect(agents.getListing("agent-2"))).rejects.toMatchObject({ status: 404 });
  });

  it("filters and marks verified agents", async () => {
    const database = presentationDatabase();
    const agents = new AgentMarketplace({ DB: d1(database), SKILLS: unusedBucket() });
    expect((await runApiEffect(agents.list({ verified: true }))).agents).toEqual([]);
    await runApiEffect(agents.setVerified("agent-1", true));
    expect((await runApiEffect(agents.list({ verified: true }))).agents.map((item) => item.verified)).toEqual([true]);
    expect((await runApiEffect(agents.list({ verified: false }))).agents).toEqual([]);
    await expect(runApiEffect(agents.setVerified("missing", true))).rejects.toMatchObject({ status: 404 });
  });
});

describe("community marketplace migrations", () => {
  it("preserves approved versions and lets the old Worker insert listings", () => {
    const database = presentationDatabase();
    database.exec(`
      INSERT INTO marketplace_agents(id, owner_user_id, created_at, updated_at) VALUES ('old-agent', 'user-1', 2, 2);
      INSERT INTO marketplace_skills(id, slug, owner_user_id, created_at, updated_at) VALUES ('old-skill', 'old-skill', 'user-1', 2, 2);
    `);
    for (const kind of ["agent", "skill"]) {
      expect(
        database
          .prepare(`SELECT approved_version_id, community_sequence FROM marketplace_${kind}s ORDER BY created_at`)
          .all(),
      ).toEqual([
        { approved_version_id: `${kind}-version-1`, community_sequence: 0 },
        { approved_version_id: null, community_sequence: 0 },
      ]);
    }
    expect(database.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(database.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
  });

  it("keeps the previous schema and rows after a failed migration", () => {
    const database = new DatabaseSync(":memory:");
    databases.push(database);
    database.exec(
      "CREATE TABLE marketplace_agents(id TEXT PRIMARY KEY); INSERT INTO marketplace_agents VALUES ('agent-1');",
    );
    database.exec("BEGIN");
    expect(() => database.exec(migration("0117_community_publication.sql"))).toThrow();
    database.exec("ROLLBACK");
    expect(database.prepare("SELECT * FROM marketplace_agents").all()).toEqual([{ id: "agent-1" }]);
    expect(database.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
  });
});

function presentationDatabase(): DatabaseSync {
  const database = new DatabaseSync(":memory:");
  databases.push(database);
  database.exec(
    "PRAGMA foreign_keys = ON; CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT, avatar_url TEXT, deleted_at INTEGER);",
  );
  database.exec(migration("0009_skills_marketplace.sql"));
  database.exec(migration("0010_agents_marketplace.sql"));
  seedMarketplace(database);
  database.exec(migration("0019_marketplace_presentation.sql"));
  database.exec(migration("0042_marketplace_skill_verified.sql"));
  database.exec(migration("0045_marketplace_verified_agents_and_cards.sql"));
  database.exec(migration("0116_community_marketplace.sql"));
  database.exec(migration("0117_community_publication.sql"));
  database.exec(appsUserProfilesView());
  database.exec("UPDATE users SET avatar_url = '/v1/avatars/user-1?v=one'");
  return database;
}

function d1(database: DatabaseSync): D1Database {
  return {
    prepare(query) {
      return statement(database, query);
    },
    batch() {
      throw new Error("Unused batch");
    },
    exec() {
      throw new Error("Unused exec");
    },
    withSession() {
      throw new Error("Unused session");
    },
    dump() {
      throw new Error("Unused dump");
    },
  };
}

function statement(database: DatabaseSync, query: string, values: SQLInputValue[] = []): D1PreparedStatement {
  return {
    bind(...input) {
      return statement(
        database,
        query,
        input.map((value) => {
          if (value === null || typeof value === "string" || typeof value === "number") return value;
          throw new Error("Invalid binding");
        }),
      );
    },
    async first<T>(column?: string): Promise<T | null> {
      const row = database.prepare(query).get(...values);
      return row ? JSON.parse(JSON.stringify(column ? row[column] : row)) : null;
    },
    async all<T>(): Promise<D1Result<T>> {
      return result(JSON.parse(JSON.stringify(database.prepare(query).all(...values))), 0);
    },
    async run<T>(): Promise<D1Result<T>> {
      return result([], Number(database.prepare(query).run(...values).changes));
    },
    raw() {
      throw new Error("Unused raw");
    },
  };
}

function result<T>(results: T[], changes: number): D1Result<T> {
  return {
    success: true,
    results,
    meta: {
      changes,
      duration: 0,
      last_row_id: 0,
      changed_db: changes > 0,
      size_after: 0,
      rows_read: 0,
      rows_written: changes,
    },
  };
}

function unusedBucket(): R2Bucket {
  return {
    head() {
      throw new Error("Unused head");
    },
    get() {
      throw new Error("Unused get");
    },
    put() {
      throw new Error("Unused put");
    },
    delete() {
      throw new Error("Unused delete");
    },
    list() {
      throw new Error("Unused list");
    },
    createMultipartUpload() {
      throw new Error("Unused multipart");
    },
    resumeMultipartUpload() {
      throw new Error("Unused multipart");
    },
  };
}

function appsUserProfilesView(): string {
  const view = migration("0103_apps_d1_capture.sql")
    .split(";")
    .find((statement) => statement.includes("CREATE VIEW apps_user_profiles"));
  if (!view) throw new Error("Migration 0103 has no apps_user_profiles view");
  return view;
}

function migration(name: string): string {
  return readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8");
}

function seedMarketplace(database: DatabaseSync): void {
  database.prepare("INSERT INTO users(id, email, name) VALUES (?, ?, ?)").run("user-1", "owner@example.com", "Owner");
  database
    .prepare("INSERT INTO marketplace_skills(id, slug, owner_user_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
    .run("skill-1", "skill-one", "user-1", 1, 1);
  database
    .prepare(
      `INSERT INTO marketplace_skill_versions(
        id, skill_id, version, name, description, category, status, bundle_key, bundle_sha256, files_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'approved', ?, ?, '[]', ?)`,
    )
    .run("skill-version-1", "skill-1", 1, "Skill", "Description", "productivity", "bundle.zip", "hash", 1);
  database
    .prepare("UPDATE marketplace_skills SET approved_version_id = ? WHERE id = ?")
    .run("skill-version-1", "skill-1");
  database
    .prepare("INSERT INTO marketplace_agents(id, owner_user_id, created_at, updated_at) VALUES (?, ?, ?, ?)")
    .run("agent-1", "user-1", 1, 1);
  database
    .prepare(
      `INSERT INTO marketplace_agent_versions(
        id, agent_id, version, name, title, description, avatar_seed, avatar_hue, skills_json, routines_json, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '[]', '[]', 'approved', ?)`,
    )
    .run("agent-version-1", "agent-1", 1, "Agent", "Title", "Description", "seed", null, 1);
  database
    .prepare("UPDATE marketplace_agents SET approved_version_id = ? WHERE id = ?")
    .run("agent-version-1", "agent-1");
}

function count(database: DatabaseSync, table: string): number {
  return Number(database.prepare(`SELECT count(*) AS count FROM ${table}`).get()?.count ?? 0);
}
