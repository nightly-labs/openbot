import { type D1Split, type D1SplitTable, d1SplitQueryTables, d1SplitTable, primaryKeyMatch } from "./d1-split-tables";

const APPS_D1_CREATORS = `SELECT owner_user_id FROM marketplace_skills
 UNION SELECT owner_user_id FROM marketplace_agents
 UNION SELECT owner_user_id FROM agent_templates`;

const APPS_D1_USER_PROFILES: D1SplitTable = {
  name: "apps_user_profiles",
  columns: ["user_id", "name", "avatar_url"],
  key: ["user_id"],
  keyMatch: primaryKeyMatch(["user_id"]),
  primaryKey: true,
  copyOnly: true,
  mainPage: `SELECT rowid AS r, json_object('user_id', id, 'name', name, 'avatar_url', avatar_url) AS row
  FROM users
 WHERE rowid > ?1 AND id IN (${APPS_D1_CREATORS})
 ORDER BY rowid LIMIT ?2`,
};

export const APPS_D1_TABLES: readonly D1SplitTable[] = [
  d1SplitTable(
    "hosted_sites",
    ["id"],
    [
      "id",
      "user_id",
      "hostname",
      "title",
      "description",
      "framework",
      "spa_fallback",
      "status",
      "current_deployment_id",
      "created_at",
      "updated_at",
      "expires_at",
      "deleted_at",
      "blocked_at",
      "route_synced_at",
      "server_id",
    ],
  ),
  d1SplitTable(
    "site_deployments",
    ["id"],
    [
      "id",
      "site_id",
      "user_id",
      "status",
      "base_deployment_id",
      "file_count",
      "total_bytes",
      "manifest_json",
      "site_title",
      "site_description",
      "site_framework",
      "site_spa_fallback",
      "idempotency_key",
      "request_hash",
      "created_at",
      "upload_expires_at",
      "activated_at",
      "objects_deleted_at",
      "activation_authorized_at",
      "in_flight_uploads",
      "upload_claims",
      "upload_bytes_claimed",
      "last_upload_claim_at",
    ],
  ),
  d1SplitTable(
    "site_upload_files",
    ["deployment_id", "path"],
    ["deployment_id", "path", "size", "mime_type", "uploaded_at"],
  ),
  d1SplitTable("site_audit_log", ["id"], ["id", "user_id", "site_id", "operation", "created_at"]),
  d1SplitTable("site_creation_events", ["id"], ["id", "user_id", "created_at"]),
  d1SplitTable(
    "site_operation_receipts",
    ["user_id", "idempotency_key"],
    [
      "user_id",
      "idempotency_key",
      "operation",
      "resource_id",
      "status",
      "claim_token",
      "response_json",
      "created_at",
      "updated_at",
    ],
  ),
  d1SplitTable("site_hostname_reservations", ["hostname"], ["hostname", "created_at"]),
  d1SplitTable(
    "site_reports",
    ["id"],
    ["id", "hostname", "reason", "details", "source_ip_hash", "created_at", "status"],
  ),
  d1SplitTable(
    "server_site_limits",
    ["server_id"],
    ["server_id", "owner_user_id", "site_limit", "created_at", "updated_at"],
  ),
  d1SplitTable(
    "marketplace_skills",
    ["id"],
    [
      "id",
      "slug",
      "owner_user_id",
      "approved_version_id",
      "installs",
      "featured",
      "created_at",
      "updated_at",
      "show_creator_avatar",
      "verified",
      "community_sequence",
    ],
  ),
  d1SplitTable(
    "marketplace_skill_versions",
    ["id"],
    [
      "id",
      "skill_id",
      "version",
      "name",
      "description",
      "category",
      "status",
      "rejection_note",
      "bundle_key",
      "bundle_sha256",
      "files_json",
      "icon_key",
      "created_at",
      "reviewed_at",
      "card_key",
    ],
  ),
  d1SplitTable(
    "marketplace_skill_install_receipts",
    ["receipt_id"],
    ["receipt_id", "skill_id", "user_id", "created_at"],
  ),
  d1SplitTable(
    "marketplace_agents",
    ["id"],
    [
      "id",
      "owner_user_id",
      "approved_version_id",
      "installs",
      "featured",
      "created_at",
      "updated_at",
      "show_creator_avatar",
      "verified",
      "community_sequence",
    ],
  ),
  d1SplitTable(
    "marketplace_agent_versions",
    ["id"],
    [
      "id",
      "agent_id",
      "version",
      "name",
      "title",
      "description",
      "avatar_seed",
      "avatar_hue",
      "avatar_key",
      "skills_json",
      "routines_json",
      "status",
      "rejection_note",
      "created_at",
      "reviewed_at",
      "category",
      "card_key",
    ],
  ),
  d1SplitTable(
    "marketplace_agent_install_receipts",
    ["receipt_id"],
    ["receipt_id", "agent_id", "user_id", "created_at"],
  ),
  d1SplitTable(
    "agent_templates",
    ["id"],
    [
      "id",
      "owner_user_id",
      "source_agent_id",
      "snapshot_json",
      "avatar_key",
      "card_key",
      "unpublished_at",
      "created_at",
      "updated_at",
    ],
  ),
  APPS_D1_USER_PROFILES,
];

const APPS_D1_SUM_COLUMNS: Readonly<Record<string, readonly string[]>> = {
  site_deployments: ["file_count", "total_bytes", "upload_claims", "upload_bytes_claimed"],
  site_upload_files: ["size"],
  server_site_limits: ["site_limit"],
  marketplace_skills: ["installs", "featured", "verified"],
  marketplace_skill_versions: ["version"],
  marketplace_agents: ["installs", "featured", "verified"],
  marketplace_agent_versions: ["version"],
};

export const APPS_D1: D1Split = { prefix: "apps", tables: APPS_D1_TABLES, sumColumns: APPS_D1_SUM_COLUMNS };

const APPS_D1_TABLE_NAMES: ReadonlySet<string> = new Set(APPS_D1_TABLES.map((entry) => entry.name));

export function appsD1QueryTables(sql: string): readonly string[] | null {
  return d1SplitQueryTables(sql, APPS_D1_TABLE_NAMES);
}
