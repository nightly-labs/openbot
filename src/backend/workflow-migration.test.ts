// @vitest-environment node
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { CRM_TABLES_AFTER_MIGRATION } from "./crm/crm-schema";
import { THREAD_EVENT_COMPACTION_TABLES_AFTER_MIGRATION } from "./migrations/0065-thread-event-compaction";
import { LATEST_SCHEMA_VERSION, migrateOpenBotDatabase } from "./openbot-database-schema";

const databases: DatabaseSync[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});

const WORKFLOW_TABLES = [
  "workflow_edges",
  "workflow_github_actions",
  "workflow_github_deliveries",
  "workflow_github_runs",
  "workflow_nodes",
  "workflow_output_deliveries",
  "workflow_runs",
  "workflow_steps",
  "workflow_trigger_queue",
  "workflow_trigger_webhooks",
  "workflow_triggers",
  "workflow_versions",
  "workflow_webhook_receipts",
  "workflows",
];
const EMPTY_WORKFLOW_TABLES = {
  ...Object.fromEntries(WORKFLOW_TABLES.map((table) => [table, []])),
  projection_messaging_allowed_senders: [],
  projection_deleted_thread_messages: [],
  browser_proxies: [],
  browser_profile_proxies: [],
  agent_usage_skill_loads: [],
  projection_messaging_pings: [],
  projection_messaging_history: [],
  ...CRM_TABLES_AFTER_MIGRATION,
  ...THREAD_EVENT_COMPACTION_TABLES_AFTER_MIGRATION,
  thread_file_history: [],
  proactive_follow_ups: [],
  proactive_assistance: [],
  proactive_assistance_accounts: [],
  projection_pinned_thread_messages: [],
  sync_message_changes: [],

  projection_mailbox_idempotency: [],
};

function databaseAt(version: number): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  databases.push(db);
  db.exec("CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)");
  migrateUpTo(db, version);
  return db;
}

function migrateUpTo(db: DatabaseSync, version: number): void {
  db.exec(`CREATE TEMP TRIGGER stop_at_version BEFORE INSERT ON schema_migrations WHEN new.version > ${version}
    BEGIN SELECT RAISE(ABORT, 'fixture stop'); END;`);
  expect(() => migrateOpenBotDatabase(db)).toThrow(`migration to version ${version + 1} failed`);
  db.exec("DROP TRIGGER stop_at_version");
}

function seedConnection(db: DatabaseSync): void {
  db.prepare(`INSERT INTO projection_messaging_connections
    (connection_id, platform, workspace_id, workspace_name, enabled, bot_user_id, app_id, orchestrator_agent_id,
     last_error_code, created_at, updated_at)
    VALUES ('connection-1', 'discord', '100000000000000001', 'Server 界"\\', 1, '200', '300', 'chief', NULL,
      '2026-01-01', '2026-01-01')`).run();
}

function seed(db: DatabaseSync, version: number): void {
  db.prepare(`INSERT INTO projection_agent_memories
    (memory_id, agent_id, text, normalized_text, origin, source_turn_id, created_at, updated_at, last_event_sequence)
    VALUES ('memory-1', 'chief', 'The build runs at night.', 'the build runs at night.', 'manual', NULL,
      '2026-01-01', '2026-01-01', 2)`).run();
  if (version >= 25) seedConnection(db);
  if (version >= 44)
    db.prepare(`INSERT INTO projection_messaging_allowed_roles (connection_id, role_id, role_name, created_at)
      VALUES ('connection-1', '400', 'Maintainers', '2026-01-02')`).run();
  if (version >= 45)
    db.prepare(`INSERT INTO browser_profiles (profile_id, name, hue, created_at, updated_at)
      VALUES ('0123456789abcdef0123456789abcdef', 'Work', 30, '2026-01-02', '2026-01-02')`).run();
}

type Contents = Record<string, Record<string, SQLOutputValue>[]>;

function contents(db: DatabaseSync): Contents {
  const tables = db
    .prepare(
      `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'
       AND name <> 'schema_migrations' AND name NOT LIKE 'agent_memory_search%' AND name NOT LIKE 'thread_message_search%'
       AND name NOT IN ('projection_agent_tasks', 'projection_agent_threads') ORDER BY name`,
    )
    .all()
    .map((row) => String(row.name));
  return Object.fromEntries(tables.map((table) => [table, db.prepare(`SELECT * FROM "${table}"`).all()]));
}

function withLaterColumns(before: Contents): Contents {
  return {
    ...before,
    projection_agent_memories: (before.projection_agent_memories ?? []).map((row) => ({
      ...row,
      site: null,
      archived_at: null,
      last_used_at: null,
    })),
    ...(before.workflow_steps && {
      workflow_steps: before.workflow_steps.map((row) => ({ ...row, settings_json: null, sources_json: null })),
    }),
    ...(before.workflows && {
      workflows: before.workflows.map((row) => ({ ...row, paused: 0, concurrency_mode: "skip", concurrency_limit: 3 })),
    }),
    ...(before.projection_messaging_allowed_senders && {
      projection_messaging_allowed_senders: before.projection_messaging_allowed_senders.map((row) => ({
        ...row,
        mode: "reply",
        every_message: 0,
      })),
    }),
  };
}

function workflowTables(db: DatabaseSync) {
  return db.prepare("SELECT name FROM sqlite_master WHERE name LIKE 'workflow%' ORDER BY name").all();
}

function expectHealthy(db: DatabaseSync): void {
  expect(db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get()).toEqual({
    version: LATEST_SCHEMA_VERSION,
  });
  expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(db.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
}

function seedWorkflow(db: DatabaseSync): void {
  db.exec(`
    INSERT INTO workflows (workflow_id, title, created_at, updated_at)
      VALUES ('workflow-1', 'Competitor watch', '2026-01-03', '2026-01-03');
    INSERT INTO workflow_nodes (workflow_id, node_id, position, kind, agent_id, x, y, fields_json, schedule_json)
      VALUES ('workflow-1', 'trigger', 0, 'trigger', NULL, 0, 0, '{"trigger":"webhook"}', NULL),
             ('workflow-1', 'agent', 1, 'agent', 'chief', 320, 0, '{"agentId":"chief","task":"Read it"}', NULL),
             ('workflow-1', 'output', 2, 'output', NULL, 640, 0, '{"target":"channel"}', NULL);
    INSERT INTO workflow_edges (workflow_id, edge_id, position, from_node_id, to_node_id, port_type)
      VALUES ('workflow-1', 'edge-1', 0, 'trigger', 'agent', 'text'),
             ('workflow-1', 'edge-2', 1, 'agent', 'output', 'text');
    INSERT INTO workflow_triggers (workflow_id, node_id, kind, updated_at)
      VALUES ('workflow-1', 'trigger', 'webhook', '2026-01-03');
    INSERT INTO workflow_trigger_webhooks (workflow_id, node_id, route_id, secret_ciphertext, created_at, updated_at)
      VALUES ('workflow-1', 'trigger', 'route-1', 'ciphertext', '2026-01-03', '2026-01-03');
    INSERT INTO workflow_versions (version_id, workflow_id, graph_revision, kind, graph_json, created_at)
      VALUES ('version-1', 'workflow-1', 0, 'run', '{"nodes":[],"edges":[],"strokes":[]}', '2026-01-03');
    INSERT INTO workflow_runs (run_id, workflow_id, number, trigger_node_id, source, idempotency_key, graph_revision,
        graph_json, status, started_at, updated_at)
      VALUES ('run-1', 'workflow-1', 1, 'trigger', 'webhook', 'webhook:trigger:delivery-1', 0,
        '{"nodes":[],"edges":[],"strokes":[]}', 'running', '2026-01-03', '2026-01-03');
    INSERT INTO workflow_webhook_receipts (receipt_id, workflow_id, node_id, delivery_id, status, run_id, received_at)
      VALUES ('receipt-1', 'workflow-1', 'trigger', 'delivery-1', 'started', 'run-1', '2026-01-03');
    INSERT INTO workflow_steps (step_id, workflow_id, run_id, node_id, attempt, request_id, kind, agent_id, status,
        created_at, updated_at)
      VALUES ('step-1', 'workflow-1', 'run-1', 'output', 1, 'run-1:output:1', 'output', NULL, 'running',
        '2026-01-03', '2026-01-03'),
             ('step-2', 'workflow-1', NULL, 'agent', 1, 'request-2', 'agent', 'chief', 'done',
        '2026-01-03', '2026-01-03');
    INSERT INTO workflow_output_deliveries (step_id, connection_id, place_id, text, status, created_at, updated_at)
      VALUES ('step-1', 'connection-1', 'place-1', 'Answer', 'pending', '2026-01-03', '2026-01-03');
  `);
}

function count(db: DatabaseSync, table: string): number {
  return Number(db.prepare(`SELECT COUNT(*) AS count FROM "${table}"`).get()?.count);
}

describe("workflow migration", () => {
  it.each(Array.from({ length: 38 }, (_, index) => index + 8))(
    "preserves every row from released schema %i",
    (version) => {
      const db = databaseAt(version);
      seed(db, version);
      if (version < 45) migrateUpTo(db, 45);
      if (version < 25) seedConnection(db);
      const before = contents(db);
      migrateOpenBotDatabase(db);
      expect(contents(db)).toEqual({ ...withLaterColumns(before), ...EMPTY_WORKFLOW_TABLES });
      expectHealthy(db);
    },
  );

  it("rolls back the tables and the marker after a late failure, then retries", () => {
    const db = databaseAt(45);
    seed(db, 45);
    const before = contents(db);
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=46
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 46 failed");
    expect(contents(db)).toEqual(before);
    expect(workflowTables(db)).toEqual([]);
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version=46").all()).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db);
    expect(contents(db)).toEqual({ ...withLaterColumns(before), ...EMPTY_WORKFLOW_TABLES });
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it creates the tables", () => {
    const db = databaseAt(45);
    seed(db, 45);
    const before = contents(db);
    db.prepare("INSERT INTO schema_migrations VALUES (?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);
    db.exec("DELETE FROM schema_migrations WHERE version = 20");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 20");
    expect(contents(db)).toEqual(before);
    expect(workflowTables(db)).toEqual([]);
  });

  it("refuses rows that point to nothing", () => {
    const db = databaseAt(45);
    seed(db, 45);
    migrateOpenBotDatabase(db);
    seedWorkflow(db);
    const fails = (sql: string) => expect(() => db.exec(sql)).toThrow("constraint failed");
    fails(`INSERT INTO workflow_nodes (workflow_id, node_id, position, kind, x, y, fields_json)
      VALUES ('workflow-unknown', 'node', 0, 'prompt', 0, 0, '{}')`);
    fails(`INSERT INTO workflow_edges (workflow_id, edge_id, position, from_node_id, to_node_id, port_type)
      VALUES ('workflow-1', 'edge-3', 2, 'agent', 'node-unknown', 'text')`);
    fails(`INSERT INTO workflow_edges (workflow_id, edge_id, position, from_node_id, to_node_id, port_type)
      VALUES ('workflow-1', 'edge-3', 2, 'agent', 'agent', 'text')`);
    fails(`INSERT INTO workflow_triggers (workflow_id, node_id, kind, updated_at)
      VALUES ('workflow-1', 'node-unknown', 'manual', '2026-01-03')`);
    fails(`INSERT INTO workflow_output_deliveries (step_id, connection_id, place_id, text, status, created_at, updated_at)
      VALUES ('step-2', 'connection-unknown', 'place-1', 'Answer', 'pending', '2026-01-03', '2026-01-03')`);
    fails(`INSERT INTO workflow_nodes (workflow_id, node_id, position, kind, x, y, fields_json, schedule_json)
      VALUES ('workflow-1', 'prompt', 3, 'prompt', 0, 0, '{}', '{"type":"daily"}')`);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  });

  it("removes the edges and trigger of a deleted node, and every row of a deleted workflow", () => {
    const db = databaseAt(45);
    seed(db, 45);
    migrateOpenBotDatabase(db);
    seedWorkflow(db);
    db.exec("DELETE FROM workflow_nodes WHERE workflow_id='workflow-1' AND node_id='trigger'");
    expect(db.prepare("SELECT edge_id FROM workflow_edges").all()).toEqual([{ edge_id: "edge-2" }]);
    expect(count(db, "workflow_triggers")).toBe(0);
    expect(count(db, "workflow_trigger_webhooks")).toBe(0);
    expect(count(db, "workflow_runs")).toBe(1);

    db.exec("DELETE FROM workflows WHERE workflow_id='workflow-1'");
    for (const table of WORKFLOW_TABLES) expect(count(db, table)).toBe(0);
    expect(count(db, "projection_messaging_connections")).toBe(1);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  });

  it("keeps run and step keys unique in one workflow only, and refuses a step of an annotation", () => {
    const db = databaseAt(45);
    seed(db, 45);
    migrateOpenBotDatabase(db);
    seedWorkflow(db);
    db.exec(`INSERT INTO workflows (workflow_id, title, created_at, updated_at)
      VALUES ('workflow-2', 'Competitor watch copy', '2026-01-04', '2026-01-04')`);
    const run = (workflowId: string, runId: string, number: number) =>
      `INSERT INTO workflow_runs (run_id, workflow_id, number, source, idempotency_key, graph_revision, graph_json,
          status, started_at, updated_at)
        VALUES ('${runId}', '${workflowId}', ${number}, 'webhook', 'webhook:trigger:delivery-1', 0,
          '{"nodes":[],"edges":[],"strokes":[]}', 'running', '2026-01-04', '2026-01-04')`;
    const step = (workflowId: string, stepId: string, kind: string) =>
      `INSERT INTO workflow_steps (step_id, workflow_id, node_id, attempt, request_id, kind, status, created_at, updated_at)
        VALUES ('${stepId}', '${workflowId}', 'agent', 1, 'request-2', '${kind}', 'done', '2026-01-04', '2026-01-04')`;
    db.exec(run("workflow-2", "run-2", 1));
    db.exec(step("workflow-2", "step-3", "agent"));
    const fails = (sql: string) => expect(() => db.exec(sql)).toThrow("constraint failed");
    fails(run("workflow-1", "run-3", 2));
    fails(step("workflow-1", "step-4", "agent"));
    fails(step("workflow-2", "step-5", "note").replace("request-2", "request-5"));
    fails(step("workflow-2", "step-6", "agent").replace("request-2", "request-6").replace("'done'", "'waiting'"));
    expect(count(db, "workflow_runs")).toBe(2);
    expect(count(db, "workflow_steps")).toBe(3);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  });
});

const GITHUB_TABLES = ["workflow_github_actions", "workflow_github_deliveries", "workflow_github_runs"];
const EMPTY_GITHUB_TABLES = Object.fromEntries(GITHUB_TABLES.map((table) => [table, []]));
const EMPTY_V54_TABLES = {
  workflow_trigger_queue: [],
  projection_deleted_thread_messages: [],
  browser_proxies: [],
  browser_profile_proxies: [],
  agent_usage_skill_loads: [],
  projection_messaging_pings: [],
  projection_messaging_history: [],
  ...CRM_TABLES_AFTER_MIGRATION,
  ...THREAD_EVENT_COMPACTION_TABLES_AFTER_MIGRATION,
  thread_file_history: [],
  proactive_follow_ups: [],
  proactive_assistance: [],
  proactive_assistance_accounts: [],
  projection_pinned_thread_messages: [],
  sync_message_changes: [],

  projection_mailbox_idempotency: [],
};
const EMPTY_LATER_TABLES = { projection_messaging_allowed_senders: [], ...EMPTY_V54_TABLES };

function runSourceCheck(db: DatabaseSync): string {
  return String(db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='workflow_runs'").get()?.sql);
}

function githubRun(runId: string, number: number): string {
  return `INSERT INTO workflow_runs (run_id, workflow_id, number, trigger_node_id, source, idempotency_key,
      graph_revision, graph_json, status, started_at, updated_at)
    VALUES ('${runId}', 'workflow-1', ${number}, 'trigger', 'github', 'github:trigger:${runId}', 0,
      '{"nodes":[],"edges":[],"strokes":[]}', 'done', '2026-01-05', '2026-01-05')`;
}

function seedGitHub(db: DatabaseSync): void {
  db.exec(githubRun("run-2", 2));
  db.exec(`
    INSERT INTO workflow_github_runs (run_id, workflow_id, node_id, delivery_id, repository, number, pull_request,
        title, caused_by_bot, started_at)
      VALUES ('run-2', 'workflow-1', 'trigger', 'delivery-2', 'octo/repo', 7, 1, 'Fix 界', 0, '2026-01-05');
    INSERT INTO workflow_github_deliveries (workflow_id, node_id, delivery_id, event, repository, number,
        pull_request, title, received_at, outcome, reason, run_id, payload)
      VALUES ('workflow-1', 'trigger', 'delivery-2', 'pr.opened', 'octo/repo', 7, 1, 'Fix 界', '2026-01-05',
          'started', NULL, 'run-2', NULL),
        ('workflow-1', 'trigger', 'offline:2026-01-04', 'pr.opened', NULL, NULL, NULL, NULL, '2026-01-04',
          'skipped', 'offline', NULL, NULL);
    INSERT INTO workflow_github_actions (action_key, workflow_id, run_id, step_id, repository, number, action, status,
        object_id, created_at, updated_at)
      VALUES ('run-2:output:comment', 'workflow-1', 'run-2', 'step-9', 'octo/repo', 7, 'comment', 'done', '901',
        '2026-01-05', '2026-01-05');
  `);
}

describe("workflow GitHub migration", () => {
  it.each([46, 47, 48])("keeps every run, step and delivery from released schema %i", (version) => {
    const db = databaseAt(version);
    seed(db, version);
    seedWorkflow(db);
    const before = contents(db);
    expect(() => db.exec(githubRun("run-2", 2))).toThrow("constraint failed");

    migrateOpenBotDatabase(db);

    expect(contents(db)).toEqual({ ...withLaterColumns(before), ...EMPTY_GITHUB_TABLES, ...EMPTY_LATER_TABLES });
    expectHealthy(db);
    expect(runSourceCheck(db)).toContain("'github'");
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name LIKE '%_v49'").all()).toEqual([]);
    expect(
      db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='workflow_runs' ORDER BY name").all(),
    ).toEqual([
      { name: "sqlite_autoindex_workflow_runs_1" },
      { name: "sqlite_autoindex_workflow_runs_2" },
      { name: "sqlite_autoindex_workflow_runs_3" },
      { name: "workflow_runs_open_by_workflow" },
      { name: "workflow_runs_recent" },
    ]);
    db.exec("DELETE FROM workflow_runs WHERE run_id='run-1'");
    expect(count(db, "workflow_steps")).toBe(1);
    expect(count(db, "workflow_output_deliveries")).toBe(0);
  });

  it("rolls back the rebuild, the tables and the marker after a late failure, then retries", () => {
    const db = databaseAt(48);
    seed(db, 48);
    seedWorkflow(db);
    const before = contents(db);
    const schemaBefore = db.prepare("SELECT type, name, sql FROM sqlite_master ORDER BY type, name").all();
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=49
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 49 failed");
    expect(contents(db)).toEqual(before);
    expect(db.prepare("SELECT type, name, sql FROM sqlite_master ORDER BY type, name").all()).toEqual(schemaBefore);
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version=49").all()).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db);
    expect(contents(db)).toEqual({ ...withLaterColumns(before), ...EMPTY_GITHUB_TABLES, ...EMPTY_LATER_TABLES });
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it rebuilds the run table", () => {
    const db = databaseAt(48);
    seed(db, 48);
    seedWorkflow(db);
    const before = contents(db);
    const check = runSourceCheck(db);
    db.prepare("INSERT INTO schema_migrations VALUES (?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);
    db.exec("DELETE FROM schema_migrations WHERE version = 46");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 46");
    expect(contents(db)).toEqual(before);
    expect(runSourceCheck(db)).toBe(check);
  });

  it("refuses GitHub rows that point to nothing or contradict themselves", () => {
    const db = databaseAt(48);
    seed(db, 48);
    migrateOpenBotDatabase(db);
    seedWorkflow(db);
    seedGitHub(db);
    const fails = (sql: string) => expect(() => db.exec(sql)).toThrow("constraint failed");
    fails(`INSERT INTO workflow_github_runs (run_id, workflow_id, node_id, repository, number, pull_request, title,
        caused_by_bot, started_at)
      VALUES ('run-unknown', 'workflow-1', 'trigger', 'octo/repo', 7, 0, 'Title', 0, '2026-01-05')`);
    fails(`INSERT INTO workflow_github_deliveries (workflow_id, node_id, delivery_id, event, received_at, outcome)
      VALUES ('workflow-1', 'node-unknown', 'delivery-3', 'comment', '2026-01-05', 'started')`);
    const delivery = (values: string) =>
      `INSERT INTO workflow_github_deliveries (workflow_id, node_id, delivery_id, event, repository, number,
          pull_request, title, received_at, outcome, reason, payload)
        VALUES ('workflow-1', 'trigger', 'delivery-3', 'comment', ${values})`;
    fails(delivery("'octo/repo', NULL, 0, 'Title', '2026-01-05', 'started', NULL, NULL"));
    fails(delivery("'octo/repo', 8, 0, 'Title', '2026-01-05', 'skipped', NULL, NULL"));
    fails(delivery("'octo/repo', 8, 0, 'Title', '2026-01-05', 'started', 'filter', NULL"));
    fails(delivery("'octo/repo', 8, 0, 'Title', '2026-01-05', 'started', NULL, 'body'"));
    fails(delivery("'octo/repo', 8, 0, 'Title', '2026-01-05', 'queued', NULL, NULL"));
    db.exec(delivery("'octo/repo', 8, 0, 'Title', '2026-01-05', 'waiting', NULL, 'body'"));
    fails(delivery("'octo/repo', 8, 0, 'Title', '2026-01-06', 'waiting', NULL, 'body'"));
    fails(`INSERT INTO workflow_github_actions (action_key, workflow_id, run_id, step_id, repository, action, status,
        created_at, updated_at)
      VALUES ('run-unknown:output:comment', 'workflow-1', 'run-unknown', 'step-9', 'octo/repo', 'comment', 'done',
        '2026-01-05', '2026-01-05')`);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  });

  it("removes GitHub rows with their run, trigger node and workflow", () => {
    const db = databaseAt(48);
    seed(db, 48);
    migrateOpenBotDatabase(db);
    seedWorkflow(db);
    seedGitHub(db);

    db.exec("DELETE FROM workflow_runs WHERE run_id='run-2'");
    expect(count(db, "workflow_github_runs")).toBe(0);
    expect(count(db, "workflow_github_actions")).toBe(0);
    expect(count(db, "workflow_github_deliveries")).toBe(2);

    db.exec("DELETE FROM workflow_nodes WHERE workflow_id='workflow-1' AND node_id='trigger'");
    expect(count(db, "workflow_github_deliveries")).toBe(0);

    db.exec(`INSERT INTO workflow_nodes (workflow_id, node_id, position, kind, x, y, fields_json)
      VALUES ('workflow-1', 'trigger', 0, 'trigger', 0, 0, '{"trigger":"github"}')`);
    db.exec("DELETE FROM workflow_runs WHERE run_id='run-2'");
    seedGitHub(db);
    db.exec("DELETE FROM workflows WHERE workflow_id='workflow-1'");
    for (const table of WORKFLOW_TABLES) expect(count(db, table)).toBe(0);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  });
});

function discordRun(runId: string, number: number): string {
  return `INSERT INTO workflow_runs (run_id, workflow_id, number, trigger_node_id, source, idempotency_key,
      graph_revision, graph_json, payload, status, started_at, updated_at)
    VALUES ('${runId}', 'workflow-1', ${number}, 'trigger', 'discord', 'discord:trigger:${runId}', 0,
      '{"nodes":[],"edges":[],"strokes":[]}', 'Mention 界', 'done', '2026-01-06', '2026-01-06')`;
}

describe("workflow Discord migration", () => {
  it.each([46, 47, 48, 49])("keeps every run, step and delivery from released schema %i", (version) => {
    const db = databaseAt(version);
    seed(db, version);
    seedWorkflow(db);
    if (version >= 49) seedGitHub(db);
    const before = contents(db);
    expect(() => db.exec(discordRun("run-3", 3))).toThrow("constraint failed");

    migrateOpenBotDatabase(db);

    expect(contents(db)).toEqual(
      version >= 49
        ? { ...withLaterColumns(before), ...EMPTY_LATER_TABLES }
        : { ...withLaterColumns(before), ...EMPTY_GITHUB_TABLES, ...EMPTY_LATER_TABLES },
    );
    expectHealthy(db);
    expect(runSourceCheck(db)).toContain("'discord'");
    expect(runSourceCheck(db)).toContain("'github'");
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name LIKE '%_v50'").all()).toEqual([]);
    expect(
      db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='workflow_runs' ORDER BY name").all(),
    ).toEqual([
      { name: "sqlite_autoindex_workflow_runs_1" },
      { name: "sqlite_autoindex_workflow_runs_2" },
      { name: "sqlite_autoindex_workflow_runs_3" },
      { name: "workflow_runs_open_by_workflow" },
      { name: "workflow_runs_recent" },
    ]);
    db.exec(discordRun("run-3", 3));
    expect(count(db, "workflow_runs")).toBe(version >= 49 ? 3 : 2);
    db.exec("DELETE FROM workflow_runs WHERE run_id='run-1'");
    expect(count(db, "workflow_steps")).toBe(1);
    expect(count(db, "workflow_output_deliveries")).toBe(0);
    if (version < 49) return;
    db.exec("DELETE FROM workflow_runs WHERE run_id='run-2'");
    expect(count(db, "workflow_github_runs")).toBe(0);
    expect(count(db, "workflow_github_actions")).toBe(0);
  });

  it("rolls back the rebuild and the marker after a late failure, then retries", () => {
    const db = databaseAt(49);
    seed(db, 49);
    seedWorkflow(db);
    seedGitHub(db);
    const before = contents(db);
    const schemaBefore = db.prepare("SELECT type, name, sql FROM sqlite_master ORDER BY type, name").all();
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=50
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 50 failed");
    expect(contents(db)).toEqual(before);
    expect(db.prepare("SELECT type, name, sql FROM sqlite_master ORDER BY type, name").all()).toEqual(schemaBefore);
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version=50").all()).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db);
    expect(contents(db)).toEqual({ ...withLaterColumns(before), ...EMPTY_LATER_TABLES });
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it rebuilds the run table", () => {
    const db = databaseAt(49);
    seed(db, 49);
    seedWorkflow(db);
    const before = contents(db);
    const check = runSourceCheck(db);
    db.prepare("INSERT INTO schema_migrations VALUES (?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);
    db.exec("DELETE FROM schema_migrations WHERE version = 47");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 47");
    expect(contents(db)).toEqual(before);
    expect(runSourceCheck(db)).toBe(check);
  });
});

function telegramRun(runId: string, number: number): string {
  return `INSERT INTO workflow_runs (run_id, workflow_id, number, trigger_node_id, source, idempotency_key,
      graph_revision, graph_json, payload, status, started_at, updated_at)
    VALUES ('${runId}', 'workflow-1', ${number}, 'trigger', 'telegram', 'telegram:trigger:${runId}', 0,
      '{"nodes":[],"edges":[],"strokes":[]}', 'Mention 界', 'done', '2026-01-07', '2026-01-07')`;
}

describe("workflow Telegram migration", () => {
  it.each([46, 47, 48, 49, 50, 51])("keeps every run, step and delivery from released schema %i", (version) => {
    const db = databaseAt(version);
    seed(db, version);
    seedWorkflow(db);
    if (version >= 49) seedGitHub(db);
    if (version >= 50) db.exec(discordRun("run-4", 4));
    const before = contents(db);
    expect(() => db.exec(telegramRun("run-3", 3))).toThrow("constraint failed");

    migrateOpenBotDatabase(db);

    expect(contents(db)).toEqual({
      ...withLaterColumns(before),
      ...(version >= 49 ? {} : EMPTY_GITHUB_TABLES),
      ...(version >= 51 ? EMPTY_V54_TABLES : EMPTY_LATER_TABLES),
    });
    expectHealthy(db);
    expect(runSourceCheck(db)).toContain("'telegram'");
    expect(runSourceCheck(db)).toContain("'discord'");
    expect(runSourceCheck(db)).toContain("'github'");
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name LIKE '%_v5_'").all()).toEqual([]);
    expect(
      db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='workflow_runs' ORDER BY name").all(),
    ).toEqual([
      { name: "sqlite_autoindex_workflow_runs_1" },
      { name: "sqlite_autoindex_workflow_runs_2" },
      { name: "sqlite_autoindex_workflow_runs_3" },
      { name: "workflow_runs_open_by_workflow" },
      { name: "workflow_runs_recent" },
    ]);
    db.exec(telegramRun("run-3", 3));
    expect(count(db, "workflow_runs")).toBe((version >= 49 ? 3 : 2) + (version >= 50 ? 1 : 0));
    db.exec("DELETE FROM workflow_runs WHERE run_id='run-1'");
    expect(count(db, "workflow_steps")).toBe(1);
    expect(count(db, "workflow_output_deliveries")).toBe(0);
    if (version < 49) return;
    db.exec("DELETE FROM workflow_runs WHERE run_id='run-2'");
    expect(count(db, "workflow_github_runs")).toBe(0);
    expect(count(db, "workflow_github_actions")).toBe(0);
  });

  it("rolls back the rebuild and the marker after a late failure, then retries", () => {
    const db = databaseAt(51);
    seed(db, 51);
    seedWorkflow(db);
    seedGitHub(db);
    db.exec(discordRun("run-4", 4));
    const before = contents(db);
    const schemaBefore = db.prepare("SELECT type, name, sql FROM sqlite_master ORDER BY type, name").all();
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=52
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 52 failed");
    expect(contents(db)).toEqual(before);
    expect(db.prepare("SELECT type, name, sql FROM sqlite_master ORDER BY type, name").all()).toEqual(schemaBefore);
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version=52").all()).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db);
    expect(contents(db)).toEqual({ ...withLaterColumns(before), ...EMPTY_V54_TABLES });
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it rebuilds the run table", () => {
    const db = databaseAt(51);
    seed(db, 51);
    seedWorkflow(db);
    const before = contents(db);
    const check = runSourceCheck(db);
    db.prepare("INSERT INTO schema_migrations VALUES (?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);
    db.exec("DELETE FROM schema_migrations WHERE version = 48");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 48");
    expect(contents(db)).toEqual(before);
    expect(runSourceCheck(db)).toBe(check);
  });
});

function slackRun(runId: string, number: number): string {
  return `INSERT INTO workflow_runs (run_id, workflow_id, number, trigger_node_id, source, idempotency_key,
      graph_revision, graph_json, payload, status, started_at, updated_at)
    VALUES ('${runId}', 'workflow-1', ${number}, 'trigger', 'slack', 'slack:trigger:${runId}', 0,
      '{"nodes":[],"edges":[],"strokes":[]}', 'Mention 界', 'done', '2026-01-07', '2026-01-07')`;
}

const WHATSAPP_SENDER = `INSERT INTO projection_messaging_allowed_senders
    (connection_id, sender_id, kind, name, created_at) VALUES ('connection-1', '48600100200', 'contact', 'Ana', '2026-01-04')`;

describe("workflow Slack migration", () => {
  it.each([46, 47, 48, 49, 50, 51, 52])("keeps every run, step and delivery from released schema %i", (version) => {
    const db = databaseAt(version);
    seed(db, version);
    seedWorkflow(db);
    if (version >= 49) seedGitHub(db);
    if (version >= 50) db.exec(discordRun("run-4", 4));
    if (version >= 51) db.exec(WHATSAPP_SENDER);
    if (version >= 52) db.exec(telegramRun("run-3", 3));
    const before = contents(db);
    expect(() => db.exec(slackRun("run-5", 5))).toThrow("constraint failed");

    migrateOpenBotDatabase(db);

    expect(contents(db)).toEqual({
      ...withLaterColumns(before),
      ...(version >= 49 ? {} : EMPTY_GITHUB_TABLES),
      ...(version >= 51 ? EMPTY_V54_TABLES : EMPTY_LATER_TABLES),
    });
    expectHealthy(db);
    expect(runSourceCheck(db)).toContain("'slack'");
    expect(runSourceCheck(db)).toContain("'telegram'");
    expect(runSourceCheck(db)).toContain("'discord'");
    expect(runSourceCheck(db)).toContain("'github'");
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name LIKE '%_v5_'").all()).toEqual([]);
    expect(
      db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='workflow_runs' ORDER BY name").all(),
    ).toEqual([
      { name: "sqlite_autoindex_workflow_runs_1" },
      { name: "sqlite_autoindex_workflow_runs_2" },
      { name: "sqlite_autoindex_workflow_runs_3" },
      { name: "workflow_runs_open_by_workflow" },
      { name: "workflow_runs_recent" },
    ]);
    db.exec(slackRun("run-5", 5));
    expect(count(db, "workflow_runs")).toBe(
      (version >= 49 ? 3 : 2) + (version >= 50 ? 1 : 0) + (version >= 52 ? 1 : 0),
    );
    db.exec("DELETE FROM workflow_runs WHERE run_id='run-1'");
    expect(count(db, "workflow_steps")).toBe(1);
    expect(count(db, "workflow_output_deliveries")).toBe(0);
    if (version < 49) return;
    db.exec("DELETE FROM workflow_runs WHERE run_id='run-2'");
    expect(count(db, "workflow_github_runs")).toBe(0);
    expect(count(db, "workflow_github_actions")).toBe(0);
  });

  it("rolls back the rebuild and the marker after a late failure, then retries", () => {
    const db = databaseAt(52);
    seed(db, 52);
    seedWorkflow(db);
    seedGitHub(db);
    db.exec(discordRun("run-4", 4));
    db.exec(WHATSAPP_SENDER);
    db.exec(telegramRun("run-3", 3));
    const before = contents(db);
    const schemaBefore = db.prepare("SELECT type, name, sql FROM sqlite_master ORDER BY type, name").all();
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=53
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 53 failed");
    expect(contents(db)).toEqual(before);
    expect(db.prepare("SELECT type, name, sql FROM sqlite_master ORDER BY type, name").all()).toEqual(schemaBefore);
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version=53").all()).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db);
    expect(contents(db)).toEqual({ ...withLaterColumns(before), ...EMPTY_V54_TABLES });
    expectHealthy(db);
  });

  it("rejects newer and incomplete migration histories before it rebuilds the run table", () => {
    const db = databaseAt(52);
    seed(db, 52);
    seedWorkflow(db);
    const before = contents(db);
    const check = runSourceCheck(db);
    db.prepare("INSERT INTO schema_migrations VALUES (?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);
    db.exec("DELETE FROM schema_migrations WHERE version = 48");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 48");
    expect(contents(db)).toEqual(before);
    expect(runSourceCheck(db)).toBe(check);
  });
});

function emailRun(runId: string, number: number): string {
  return `INSERT INTO workflow_runs (run_id, workflow_id, number, trigger_node_id, source, idempotency_key,
      graph_revision, graph_json, payload, status, started_at, updated_at)
    VALUES ('${runId}', 'workflow-1', ${number}, 'trigger', 'email', 'email:trigger:${runId}', 0,
      '{"nodes":[],"edges":[],"strokes":[]}', 'Mail 界', 'done', '2026-01-08', '2026-01-08')`;
}

function seedEveryRunSource(db: DatabaseSync): void {
  seedWorkflow(db);
  seedGitHub(db);
  db.exec(discordRun("run-4", 4));
  db.exec(WHATSAPP_SENDER);
  db.exec(telegramRun("run-3", 3));
  db.exec(slackRun("run-5", 5));
}

const EMAIL_SOURCE_VERSIONS = Array.from({ length: 26 }, (_, index) => index + 53);

describe("workflow email migration", () => {
  it.each(EMAIL_SOURCE_VERSIONS)("keeps every run, step and delivery from schema %i", (version) => {
    const db = databaseAt(version);
    seed(db, version);
    seedEveryRunSource(db);
    const before = contents(db);
    expect(() => db.exec(emailRun("run-6", 6))).toThrow("constraint failed");

    migrateOpenBotDatabase(db);

    expect(contents(db)).toEqual({ ...withLaterColumns(before), ...EMPTY_V54_TABLES });
    expectHealthy(db);
    for (const source of ["email", "slack", "telegram", "discord", "github", "webhook", "schedule", "manual"])
      expect(runSourceCheck(db)).toContain(`'${source}'`);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name LIKE '%_v79'").all()).toEqual([]);
    expect(
      db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='workflow_runs' ORDER BY name").all(),
    ).toEqual([
      { name: "sqlite_autoindex_workflow_runs_1" },
      { name: "sqlite_autoindex_workflow_runs_2" },
      { name: "sqlite_autoindex_workflow_runs_3" },
      { name: "workflow_runs_open_by_workflow" },
      { name: "workflow_runs_recent" },
    ]);
    db.exec(emailRun("run-6", 6));
    expect(count(db, "workflow_runs")).toBe(6);
    expect(() => db.exec(emailRun("run-7", 6))).toThrow("constraint failed");
    db.exec("DELETE FROM workflow_runs WHERE run_id='run-1'");
    expect(count(db, "workflow_steps")).toBe(1);
    expect(count(db, "workflow_output_deliveries")).toBe(0);
    db.exec("DELETE FROM workflow_runs WHERE run_id='run-2'");
    expect(count(db, "workflow_github_runs")).toBe(0);
    expect(count(db, "workflow_github_actions")).toBe(0);
    db.exec("DELETE FROM workflows WHERE workflow_id='workflow-1'");
    expect(count(db, "workflow_runs")).toBe(0);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  });

  it("rolls back the rebuild and the marker after a late failure, then retries", () => {
    const db = databaseAt(78);
    seed(db, 78);
    seedEveryRunSource(db);
    const before = contents(db);
    const schemaBefore = db.prepare("SELECT type, name, sql FROM sqlite_master ORDER BY type, name").all();
    db.exec(`CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=79
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;`);
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 79 failed");
    expect(contents(db)).toEqual(before);
    expect(db.prepare("SELECT type, name, sql FROM sqlite_master ORDER BY type, name").all()).toEqual(schemaBefore);
    expect(db.prepare("SELECT version FROM schema_migrations WHERE version=79").all()).toEqual([]);
    expect(db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    expect(() => db.exec(emailRun("run-6", 6))).toThrow("constraint failed");
    db.exec("DROP TRIGGER fail_marker");
    migrateOpenBotDatabase(db);
    expect(contents(db)).toEqual({
      ...withLaterColumns(before),
      workflow_trigger_queue: [],
      proactive_follow_ups: [],
      proactive_assistance: [],
      proactive_assistance_accounts: [],
    });
    expectHealthy(db);
    db.exec(emailRun("run-6", 6));
    expect(count(db, "workflow_runs")).toBe(6);
  });

  it("rejects newer and incomplete migration histories before it rebuilds the run table", () => {
    const db = databaseAt(78);
    seed(db, 78);
    seedEveryRunSource(db);
    const before = contents(db);
    const check = runSourceCheck(db);
    db.prepare("INSERT INTO schema_migrations VALUES (?, 'now')").run(LATEST_SCHEMA_VERSION + 1);
    expect(() => migrateOpenBotDatabase(db)).toThrow("newer than this application supports");
    db.prepare("DELETE FROM schema_migrations WHERE version = ?").run(LATEST_SCHEMA_VERSION + 1);
    db.exec("DELETE FROM schema_migrations WHERE version = 48");
    expect(() => migrateOpenBotDatabase(db)).toThrow("missing version 48");
    expect(contents(db)).toEqual(before);
    expect(runSourceCheck(db)).toBe(check);
    expect(runSourceCheck(db)).not.toContain("'email'");
  });
});
