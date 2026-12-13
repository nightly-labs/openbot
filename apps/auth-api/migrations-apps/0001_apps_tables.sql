CREATE TABLE hosted_sites (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  hostname TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  framework TEXT NOT NULL CHECK (framework IN ('vanilla', 'astro')),
  spa_fallback INTEGER NOT NULL DEFAULT 0 CHECK (spa_fallback IN (0, 1)),
  status TEXT NOT NULL CHECK (status IN ('uploading', 'active', 'deleted', 'expired', 'blocked')),
  current_deployment_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  expires_at INTEGER,
  deleted_at INTEGER,
  blocked_at INTEGER,
  route_synced_at INTEGER
, server_id TEXT);

CREATE INDEX hosted_sites_owner_status ON hosted_sites(user_id, status, expires_at);

CREATE INDEX hosted_sites_expiry ON hosted_sites(status, expires_at);

CREATE INDEX hosted_sites_server_status ON hosted_sites(server_id, status, expires_at);

CREATE INDEX hosted_sites_route_unsynced
  ON hosted_sites(updated_at, id)
  WHERE route_synced_at IS NULL;

CREATE TABLE site_deployments (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('uploading', 'activating', 'active', 'superseded', 'abandoned')),
  base_deployment_id TEXT,
  file_count INTEGER NOT NULL,
  total_bytes INTEGER NOT NULL,
  manifest_json TEXT NOT NULL,
  site_title TEXT NOT NULL,
  site_description TEXT NOT NULL,
  site_framework TEXT NOT NULL CHECK (site_framework IN ('vanilla', 'astro')),
  site_spa_fallback INTEGER NOT NULL CHECK (site_spa_fallback IN (0, 1)),
  idempotency_key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  upload_expires_at INTEGER NOT NULL,
  activated_at INTEGER,
  objects_deleted_at INTEGER,
  activation_authorized_at INTEGER,
  in_flight_uploads INTEGER NOT NULL DEFAULT 0,
  upload_claims INTEGER NOT NULL DEFAULT 0 CHECK (upload_claims >= 0),
  upload_bytes_claimed INTEGER NOT NULL DEFAULT 0 CHECK (upload_bytes_claimed >= 0), last_upload_claim_at INTEGER,
  UNIQUE(user_id, idempotency_key)
);

CREATE INDEX site_deployments_site ON site_deployments(site_id, created_at);

CREATE INDEX site_deployments_upload_expiry ON site_deployments(status, upload_expires_at);

CREATE INDEX site_deployments_object_cleanup ON site_deployments(status, objects_deleted_at);

CREATE INDEX site_deployments_activation_rate ON site_deployments(user_id, activation_authorized_at);

CREATE INDEX site_deployments_site_status ON site_deployments(site_id, status, upload_expires_at);

CREATE TABLE site_upload_files (
  deployment_id TEXT NOT NULL,
  path TEXT NOT NULL,
  size INTEGER NOT NULL,
  mime_type TEXT NOT NULL,
  uploaded_at INTEGER NOT NULL,
  PRIMARY KEY(deployment_id, path)
);

CREATE TABLE site_audit_log (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  site_id TEXT,
  operation TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX site_audit_created_at ON site_audit_log(created_at);

CREATE TABLE site_creation_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX site_creation_events_owner_time ON site_creation_events(user_id, created_at);

CREATE INDEX site_creation_events_created_at ON site_creation_events(created_at);

CREATE TABLE site_operation_receipts (
  user_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  operation TEXT NOT NULL,
  resource_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'completed')),
  claim_token TEXT,
  response_json TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK (
    (status = 'pending' AND claim_token IS NOT NULL AND response_json IS NULL) OR
    (status = 'completed' AND claim_token IS NULL AND response_json IS NOT NULL)
  ),
  PRIMARY KEY(user_id, idempotency_key)
);

CREATE INDEX site_operation_receipts_created_at ON site_operation_receipts(created_at);

CREATE TABLE site_hostname_reservations (
  hostname TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);

CREATE TABLE site_reports (
  id TEXT PRIMARY KEY,
  hostname TEXT NOT NULL,
  reason TEXT NOT NULL,
  details TEXT,
  source_ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'closed'))
);

CREATE INDEX site_reports_status_created_at ON site_reports(status, created_at);

CREATE TABLE server_site_limits (
  server_id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  site_limit INTEGER NOT NULL CHECK(typeof(site_limit) = 'integer' AND site_limit BETWEEN 1 AND 1000),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX server_site_limits_owner ON server_site_limits(owner_user_id);

CREATE TABLE marketplace_skills (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  owner_user_id TEXT NOT NULL,
  approved_version_id TEXT,
  installs INTEGER NOT NULL DEFAULT 0,
  featured INTEGER NOT NULL DEFAULT 0 CHECK(featured IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
, show_creator_avatar INTEGER NOT NULL DEFAULT 0 CHECK(show_creator_avatar IN (0, 1)), verified INTEGER NOT NULL DEFAULT 0 CHECK(verified IN (0, 1)));

CREATE INDEX marketplace_skills_owner ON marketplace_skills(owner_user_id, updated_at DESC);

CREATE INDEX marketplace_skills_catalog_updated
ON marketplace_skills(featured DESC, updated_at DESC, id DESC)
WHERE approved_version_id IS NOT NULL;

CREATE INDEX marketplace_skills_catalog_installs
ON marketplace_skills(installs DESC, updated_at DESC, id DESC)
WHERE approved_version_id IS NOT NULL;

CREATE INDEX marketplace_skills_catalog_recent
ON marketplace_skills(updated_at DESC, id DESC)
WHERE approved_version_id IS NOT NULL;

CREATE TABLE marketplace_skill_versions (
  id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending', 'approved', 'rejected')),
  rejection_note TEXT,
  bundle_key TEXT NOT NULL UNIQUE,
  bundle_sha256 TEXT NOT NULL,
  files_json TEXT NOT NULL CHECK(json_valid(files_json)),
  icon_key TEXT,
  created_at INTEGER NOT NULL,
  reviewed_at INTEGER, card_key TEXT,
  UNIQUE(skill_id, version)
);

CREATE INDEX marketplace_skill_versions_review ON marketplace_skill_versions(status, created_at);

CREATE INDEX marketplace_skill_versions_skill ON marketplace_skill_versions(skill_id, version DESC);

CREATE TABLE marketplace_skill_install_receipts (
  receipt_id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX marketplace_install_receipts_skill ON marketplace_skill_install_receipts(skill_id);

CREATE TABLE marketplace_agents (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  approved_version_id TEXT,
  installs INTEGER NOT NULL DEFAULT 0,
  featured INTEGER NOT NULL DEFAULT 0 CHECK(featured IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
, show_creator_avatar INTEGER NOT NULL DEFAULT 0 CHECK(show_creator_avatar IN (0, 1)), verified INTEGER NOT NULL DEFAULT 0 CHECK(verified IN (0, 1)));

CREATE INDEX marketplace_agents_owner ON marketplace_agents(owner_user_id, updated_at DESC);

CREATE INDEX marketplace_agents_catalog_updated
ON marketplace_agents(featured DESC, updated_at DESC, id DESC)
WHERE approved_version_id IS NOT NULL;

CREATE INDEX marketplace_agents_catalog_installs
ON marketplace_agents(installs DESC, updated_at DESC, id DESC)
WHERE approved_version_id IS NOT NULL;

CREATE TABLE marketplace_agent_versions (
  id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  name TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  avatar_seed TEXT NOT NULL,
  avatar_hue INTEGER,
  avatar_key TEXT,
  skills_json TEXT NOT NULL CHECK(json_valid(skills_json)),
  routines_json TEXT NOT NULL CHECK(json_valid(routines_json)),
  status TEXT NOT NULL CHECK(status IN ('pending', 'approved', 'rejected')),
  rejection_note TEXT,
  created_at INTEGER NOT NULL,
  reviewed_at INTEGER, category TEXT NOT NULL DEFAULT 'other', card_key TEXT,
  UNIQUE(agent_id, version)
);

CREATE INDEX marketplace_agent_versions_review ON marketplace_agent_versions(status, created_at);

CREATE INDEX marketplace_agent_versions_agent ON marketplace_agent_versions(agent_id, version DESC);

CREATE INDEX marketplace_agent_versions_category ON marketplace_agent_versions(category, agent_id);

CREATE TABLE marketplace_agent_install_receipts (
  receipt_id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX marketplace_agent_install_receipts_agent ON marketplace_agent_install_receipts(agent_id);

CREATE TABLE agent_templates (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  source_agent_id TEXT NOT NULL,
  snapshot_json TEXT NOT NULL CHECK(json_valid(snapshot_json)),
  avatar_key TEXT,
  card_key TEXT,
  unpublished_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(owner_user_id, source_agent_id)
);

CREATE INDEX agent_templates_owner ON agent_templates(owner_user_id, updated_at DESC);

CREATE TABLE apps_user_profiles (
  user_id TEXT PRIMARY KEY,
  name TEXT,
  avatar_url TEXT
);

CREATE TABLE apps_d1_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  epoch INTEGER NOT NULL DEFAULT 0,
  lease_owner TEXT,
  lease_until INTEGER NOT NULL DEFAULT 0,
  drained_changes INTEGER NOT NULL DEFAULT 0,
  last_drain_at INTEGER,
  updated_at INTEGER NOT NULL DEFAULT 0,
  synced_at INTEGER,
  truth TEXT NOT NULL DEFAULT 'main' CHECK (truth IN ('main', 'apps')),
  closed INTEGER NOT NULL DEFAULT 0 CHECK (closed IN (0, 1)),
  bypass INTEGER NOT NULL DEFAULT 0 CHECK (bypass IN (0, 1)),
  reverse INTEGER NOT NULL DEFAULT 0 CHECK (reverse IN (0, 1)),
  hold TEXT
);
INSERT INTO apps_d1_state (id) VALUES (1);

CREATE TABLE apps_d1_backfill (
  table_name TEXT PRIMARY KEY,
  epoch INTEGER NOT NULL,
  phase TEXT NOT NULL CHECK (phase IN ('wipe', 'copy', 'done')),
  cursor INTEGER NOT NULL DEFAULT 0,
  copied INTEGER NOT NULL DEFAULT 0,
  done_at INTEGER,
  updated_at INTEGER NOT NULL
);

CREATE TABLE apps_d1_compare_pending (
  query_key TEXT PRIMARY KEY,
  sql TEXT NOT NULL,
  params TEXT NOT NULL CHECK (json_valid(params)),
  tables TEXT NOT NULL CHECK (json_valid(tables)),
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE apps_d1_compare_counts (
  day TEXT NOT NULL,
  table_name TEXT NOT NULL,
  same INTEGER NOT NULL DEFAULT 0,
  different INTEGER NOT NULL DEFAULT 0,
  unsettled INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, table_name)
);

CREATE TABLE apps_d1_compare_differences (
  difference_id INTEGER PRIMARY KEY,
  day TEXT NOT NULL,
  table_name TEXT NOT NULL,
  sql TEXT NOT NULL,
  params TEXT NOT NULL,
  main_rows INTEGER NOT NULL,
  apps_rows INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TRIGGER apps_d1_state_truth_epoch BEFORE UPDATE OF epoch ON apps_d1_state
WHEN OLD.truth = 'apps' AND NEW.epoch IS NOT OLD.epoch
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_truth');
END;

CREATE TABLE apps_d1_reverse_changes (
  change_id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_name TEXT NOT NULL,
  row_key TEXT NOT NULL,
  UNIQUE (table_name, row_key)
);

CREATE TRIGGER apps_d1_hosted_sites_fence_insert BEFORE INSERT ON hosted_sites
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_hosted_sites_fence_update BEFORE UPDATE ON hosted_sites
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_hosted_sites_fence_delete BEFORE DELETE ON hosted_sites
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_deployments_fence_insert BEFORE INSERT ON site_deployments
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_deployments_fence_update BEFORE UPDATE ON site_deployments
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_deployments_fence_delete BEFORE DELETE ON site_deployments
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_upload_files_fence_insert BEFORE INSERT ON site_upload_files
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_upload_files_fence_update BEFORE UPDATE ON site_upload_files
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_upload_files_fence_delete BEFORE DELETE ON site_upload_files
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_audit_log_fence_insert BEFORE INSERT ON site_audit_log
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_audit_log_fence_update BEFORE UPDATE ON site_audit_log
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_audit_log_fence_delete BEFORE DELETE ON site_audit_log
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_creation_events_fence_insert BEFORE INSERT ON site_creation_events
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_creation_events_fence_update BEFORE UPDATE ON site_creation_events
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_creation_events_fence_delete BEFORE DELETE ON site_creation_events
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_operation_receipts_fence_insert BEFORE INSERT ON site_operation_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_operation_receipts_fence_update BEFORE UPDATE ON site_operation_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_operation_receipts_fence_delete BEFORE DELETE ON site_operation_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_hostname_reservations_fence_insert BEFORE INSERT ON site_hostname_reservations
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_hostname_reservations_fence_update BEFORE UPDATE ON site_hostname_reservations
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_hostname_reservations_fence_delete BEFORE DELETE ON site_hostname_reservations
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_reports_fence_insert BEFORE INSERT ON site_reports
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_reports_fence_update BEFORE UPDATE ON site_reports
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_reports_fence_delete BEFORE DELETE ON site_reports
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_server_site_limits_fence_insert BEFORE INSERT ON server_site_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_server_site_limits_fence_update BEFORE UPDATE ON server_site_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_server_site_limits_fence_delete BEFORE DELETE ON server_site_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skills_fence_insert BEFORE INSERT ON marketplace_skills
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skills_fence_update BEFORE UPDATE ON marketplace_skills
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skills_fence_delete BEFORE DELETE ON marketplace_skills
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skill_versions_fence_insert BEFORE INSERT ON marketplace_skill_versions
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skill_versions_fence_update BEFORE UPDATE ON marketplace_skill_versions
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skill_versions_fence_delete BEFORE DELETE ON marketplace_skill_versions
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skill_install_receipts_fence_insert BEFORE INSERT ON marketplace_skill_install_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skill_install_receipts_fence_update BEFORE UPDATE ON marketplace_skill_install_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skill_install_receipts_fence_delete BEFORE DELETE ON marketplace_skill_install_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agents_fence_insert BEFORE INSERT ON marketplace_agents
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agents_fence_update BEFORE UPDATE ON marketplace_agents
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agents_fence_delete BEFORE DELETE ON marketplace_agents
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agent_versions_fence_insert BEFORE INSERT ON marketplace_agent_versions
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agent_versions_fence_update BEFORE UPDATE ON marketplace_agent_versions
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agent_versions_fence_delete BEFORE DELETE ON marketplace_agent_versions
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agent_install_receipts_fence_insert BEFORE INSERT ON marketplace_agent_install_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agent_install_receipts_fence_update BEFORE UPDATE ON marketplace_agent_install_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agent_install_receipts_fence_delete BEFORE DELETE ON marketplace_agent_install_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_agent_templates_fence_insert BEFORE INSERT ON agent_templates
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_agent_templates_fence_update BEFORE UPDATE ON agent_templates
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_agent_templates_fence_delete BEFORE DELETE ON agent_templates
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_hosted_sites_reverse_insert AFTER INSERT ON hosted_sites
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'hosted_sites' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('hosted_sites', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_hosted_sites_reverse_update AFTER UPDATE ON hosted_sites
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'hosted_sites' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('hosted_sites', json_array(NEW.id));
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'hosted_sites' AND row_key = json_array(OLD.id) AND (OLD.id IS NOT NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) SELECT 'hosted_sites', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER apps_d1_hosted_sites_reverse_delete AFTER DELETE ON hosted_sites
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'hosted_sites' AND row_key = json_array(OLD.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('hosted_sites', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_site_deployments_reverse_insert AFTER INSERT ON site_deployments
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_deployments' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_deployments', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_site_deployments_reverse_update AFTER UPDATE ON site_deployments
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_deployments' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_deployments', json_array(NEW.id));
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_deployments' AND row_key = json_array(OLD.id) AND (OLD.id IS NOT NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) SELECT 'site_deployments', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER apps_d1_site_deployments_reverse_delete AFTER DELETE ON site_deployments
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_deployments' AND row_key = json_array(OLD.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_deployments', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_site_upload_files_reverse_insert AFTER INSERT ON site_upload_files
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_upload_files' AND row_key = json_array(NEW.deployment_id, NEW.path);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_upload_files', json_array(NEW.deployment_id, NEW.path));
END;

CREATE TRIGGER apps_d1_site_upload_files_reverse_update AFTER UPDATE ON site_upload_files
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_upload_files' AND row_key = json_array(NEW.deployment_id, NEW.path);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_upload_files', json_array(NEW.deployment_id, NEW.path));
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_upload_files' AND row_key = json_array(OLD.deployment_id, OLD.path) AND (OLD.deployment_id IS NOT NEW.deployment_id OR OLD.path IS NOT NEW.path);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) SELECT 'site_upload_files', json_array(OLD.deployment_id, OLD.path) WHERE OLD.deployment_id IS NOT NEW.deployment_id OR OLD.path IS NOT NEW.path;
END;

CREATE TRIGGER apps_d1_site_upload_files_reverse_delete AFTER DELETE ON site_upload_files
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_upload_files' AND row_key = json_array(OLD.deployment_id, OLD.path);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_upload_files', json_array(OLD.deployment_id, OLD.path));
END;

CREATE TRIGGER apps_d1_site_audit_log_reverse_insert AFTER INSERT ON site_audit_log
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_audit_log' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_audit_log', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_site_audit_log_reverse_update AFTER UPDATE ON site_audit_log
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_audit_log' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_audit_log', json_array(NEW.id));
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_audit_log' AND row_key = json_array(OLD.id) AND (OLD.id IS NOT NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) SELECT 'site_audit_log', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER apps_d1_site_audit_log_reverse_delete AFTER DELETE ON site_audit_log
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_audit_log' AND row_key = json_array(OLD.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_audit_log', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_site_creation_events_reverse_insert AFTER INSERT ON site_creation_events
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_creation_events' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_creation_events', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_site_creation_events_reverse_update AFTER UPDATE ON site_creation_events
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_creation_events' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_creation_events', json_array(NEW.id));
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_creation_events' AND row_key = json_array(OLD.id) AND (OLD.id IS NOT NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) SELECT 'site_creation_events', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER apps_d1_site_creation_events_reverse_delete AFTER DELETE ON site_creation_events
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_creation_events' AND row_key = json_array(OLD.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_creation_events', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_site_operation_receipts_reverse_insert AFTER INSERT ON site_operation_receipts
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_operation_receipts' AND row_key = json_array(NEW.user_id, NEW.idempotency_key);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_operation_receipts', json_array(NEW.user_id, NEW.idempotency_key));
END;

CREATE TRIGGER apps_d1_site_operation_receipts_reverse_update AFTER UPDATE ON site_operation_receipts
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_operation_receipts' AND row_key = json_array(NEW.user_id, NEW.idempotency_key);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_operation_receipts', json_array(NEW.user_id, NEW.idempotency_key));
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_operation_receipts' AND row_key = json_array(OLD.user_id, OLD.idempotency_key) AND (OLD.user_id IS NOT NEW.user_id OR OLD.idempotency_key IS NOT NEW.idempotency_key);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) SELECT 'site_operation_receipts', json_array(OLD.user_id, OLD.idempotency_key) WHERE OLD.user_id IS NOT NEW.user_id OR OLD.idempotency_key IS NOT NEW.idempotency_key;
END;

CREATE TRIGGER apps_d1_site_operation_receipts_reverse_delete AFTER DELETE ON site_operation_receipts
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_operation_receipts' AND row_key = json_array(OLD.user_id, OLD.idempotency_key);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_operation_receipts', json_array(OLD.user_id, OLD.idempotency_key));
END;

CREATE TRIGGER apps_d1_site_hostname_reservations_reverse_insert AFTER INSERT ON site_hostname_reservations
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_hostname_reservations' AND row_key = json_array(NEW.hostname);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_hostname_reservations', json_array(NEW.hostname));
END;

CREATE TRIGGER apps_d1_site_hostname_reservations_reverse_update AFTER UPDATE ON site_hostname_reservations
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_hostname_reservations' AND row_key = json_array(NEW.hostname);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_hostname_reservations', json_array(NEW.hostname));
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_hostname_reservations' AND row_key = json_array(OLD.hostname) AND (OLD.hostname IS NOT NEW.hostname);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) SELECT 'site_hostname_reservations', json_array(OLD.hostname) WHERE OLD.hostname IS NOT NEW.hostname;
END;

CREATE TRIGGER apps_d1_site_hostname_reservations_reverse_delete AFTER DELETE ON site_hostname_reservations
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_hostname_reservations' AND row_key = json_array(OLD.hostname);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_hostname_reservations', json_array(OLD.hostname));
END;

CREATE TRIGGER apps_d1_site_reports_reverse_insert AFTER INSERT ON site_reports
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_reports' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_reports', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_site_reports_reverse_update AFTER UPDATE ON site_reports
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_reports' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_reports', json_array(NEW.id));
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_reports' AND row_key = json_array(OLD.id) AND (OLD.id IS NOT NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) SELECT 'site_reports', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER apps_d1_site_reports_reverse_delete AFTER DELETE ON site_reports
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'site_reports' AND row_key = json_array(OLD.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('site_reports', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_server_site_limits_reverse_insert AFTER INSERT ON server_site_limits
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'server_site_limits' AND row_key = json_array(NEW.server_id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('server_site_limits', json_array(NEW.server_id));
END;

CREATE TRIGGER apps_d1_server_site_limits_reverse_update AFTER UPDATE ON server_site_limits
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'server_site_limits' AND row_key = json_array(NEW.server_id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('server_site_limits', json_array(NEW.server_id));
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'server_site_limits' AND row_key = json_array(OLD.server_id) AND (OLD.server_id IS NOT NEW.server_id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) SELECT 'server_site_limits', json_array(OLD.server_id) WHERE OLD.server_id IS NOT NEW.server_id;
END;

CREATE TRIGGER apps_d1_server_site_limits_reverse_delete AFTER DELETE ON server_site_limits
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'server_site_limits' AND row_key = json_array(OLD.server_id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('server_site_limits', json_array(OLD.server_id));
END;

CREATE TRIGGER apps_d1_marketplace_skills_reverse_insert AFTER INSERT ON marketplace_skills
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_skills' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_skills', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_marketplace_skills_reverse_update AFTER UPDATE ON marketplace_skills
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_skills' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_skills', json_array(NEW.id));
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_skills' AND row_key = json_array(OLD.id) AND (OLD.id IS NOT NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) SELECT 'marketplace_skills', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER apps_d1_marketplace_skills_reverse_delete AFTER DELETE ON marketplace_skills
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_skills' AND row_key = json_array(OLD.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_skills', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_marketplace_skill_versions_reverse_insert AFTER INSERT ON marketplace_skill_versions
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_skill_versions' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_skill_versions', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_marketplace_skill_versions_reverse_update AFTER UPDATE ON marketplace_skill_versions
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_skill_versions' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_skill_versions', json_array(NEW.id));
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_skill_versions' AND row_key = json_array(OLD.id) AND (OLD.id IS NOT NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) SELECT 'marketplace_skill_versions', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER apps_d1_marketplace_skill_versions_reverse_delete AFTER DELETE ON marketplace_skill_versions
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_skill_versions' AND row_key = json_array(OLD.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_skill_versions', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_marketplace_skill_install_receipts_reverse_insert AFTER INSERT ON marketplace_skill_install_receipts
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_skill_install_receipts' AND row_key = json_array(NEW.receipt_id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_skill_install_receipts', json_array(NEW.receipt_id));
END;

CREATE TRIGGER apps_d1_marketplace_skill_install_receipts_reverse_update AFTER UPDATE ON marketplace_skill_install_receipts
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_skill_install_receipts' AND row_key = json_array(NEW.receipt_id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_skill_install_receipts', json_array(NEW.receipt_id));
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_skill_install_receipts' AND row_key = json_array(OLD.receipt_id) AND (OLD.receipt_id IS NOT NEW.receipt_id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) SELECT 'marketplace_skill_install_receipts', json_array(OLD.receipt_id) WHERE OLD.receipt_id IS NOT NEW.receipt_id;
END;

CREATE TRIGGER apps_d1_marketplace_skill_install_receipts_reverse_delete AFTER DELETE ON marketplace_skill_install_receipts
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_skill_install_receipts' AND row_key = json_array(OLD.receipt_id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_skill_install_receipts', json_array(OLD.receipt_id));
END;

CREATE TRIGGER apps_d1_marketplace_agents_reverse_insert AFTER INSERT ON marketplace_agents
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_agents' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_agents', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_marketplace_agents_reverse_update AFTER UPDATE ON marketplace_agents
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_agents' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_agents', json_array(NEW.id));
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_agents' AND row_key = json_array(OLD.id) AND (OLD.id IS NOT NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) SELECT 'marketplace_agents', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER apps_d1_marketplace_agents_reverse_delete AFTER DELETE ON marketplace_agents
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_agents' AND row_key = json_array(OLD.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_agents', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_marketplace_agent_versions_reverse_insert AFTER INSERT ON marketplace_agent_versions
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_agent_versions' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_agent_versions', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_marketplace_agent_versions_reverse_update AFTER UPDATE ON marketplace_agent_versions
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_agent_versions' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_agent_versions', json_array(NEW.id));
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_agent_versions' AND row_key = json_array(OLD.id) AND (OLD.id IS NOT NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) SELECT 'marketplace_agent_versions', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER apps_d1_marketplace_agent_versions_reverse_delete AFTER DELETE ON marketplace_agent_versions
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_agent_versions' AND row_key = json_array(OLD.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_agent_versions', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_marketplace_agent_install_receipts_reverse_insert AFTER INSERT ON marketplace_agent_install_receipts
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_agent_install_receipts' AND row_key = json_array(NEW.receipt_id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_agent_install_receipts', json_array(NEW.receipt_id));
END;

CREATE TRIGGER apps_d1_marketplace_agent_install_receipts_reverse_update AFTER UPDATE ON marketplace_agent_install_receipts
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_agent_install_receipts' AND row_key = json_array(NEW.receipt_id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_agent_install_receipts', json_array(NEW.receipt_id));
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_agent_install_receipts' AND row_key = json_array(OLD.receipt_id) AND (OLD.receipt_id IS NOT NEW.receipt_id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) SELECT 'marketplace_agent_install_receipts', json_array(OLD.receipt_id) WHERE OLD.receipt_id IS NOT NEW.receipt_id;
END;

CREATE TRIGGER apps_d1_marketplace_agent_install_receipts_reverse_delete AFTER DELETE ON marketplace_agent_install_receipts
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'marketplace_agent_install_receipts' AND row_key = json_array(OLD.receipt_id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('marketplace_agent_install_receipts', json_array(OLD.receipt_id));
END;

CREATE TRIGGER apps_d1_agent_templates_reverse_insert AFTER INSERT ON agent_templates
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'agent_templates' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('agent_templates', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_agent_templates_reverse_update AFTER UPDATE ON agent_templates
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'agent_templates' AND row_key = json_array(NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('agent_templates', json_array(NEW.id));
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'agent_templates' AND row_key = json_array(OLD.id) AND (OLD.id IS NOT NEW.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) SELECT 'agent_templates', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER apps_d1_agent_templates_reverse_delete AFTER DELETE ON agent_templates
WHEN (SELECT reverse = 1 AND bypass = 0 FROM apps_d1_state WHERE id = 1)
BEGIN
  DELETE FROM apps_d1_reverse_changes WHERE table_name = 'agent_templates' AND row_key = json_array(OLD.id);
  INSERT INTO apps_d1_reverse_changes (table_name, row_key) VALUES ('agent_templates', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_marketplace_skills_cascade_delete AFTER DELETE ON marketplace_skills
WHEN (SELECT bypass FROM apps_d1_state WHERE id = 1) = 0
BEGIN
  DELETE FROM marketplace_skill_versions WHERE skill_id = OLD.id;
  DELETE FROM marketplace_skill_install_receipts WHERE skill_id = OLD.id;
END;

CREATE TRIGGER apps_d1_marketplace_agents_cascade_delete AFTER DELETE ON marketplace_agents
WHEN (SELECT bypass FROM apps_d1_state WHERE id = 1) = 0
BEGIN
  DELETE FROM marketplace_agent_versions WHERE agent_id = OLD.id;
  DELETE FROM marketplace_agent_install_receipts WHERE agent_id = OLD.id;
END;

CREATE TRIGGER apps_d1_hosted_sites_cascade_delete AFTER DELETE ON hosted_sites
WHEN (SELECT bypass FROM apps_d1_state WHERE id = 1) = 0
BEGIN
  DELETE FROM site_deployments WHERE site_id = OLD.id;
END;

CREATE TRIGGER apps_d1_site_deployments_cascade_delete AFTER DELETE ON site_deployments
WHEN (SELECT bypass FROM apps_d1_state WHERE id = 1) = 0
BEGIN
  DELETE FROM site_upload_files WHERE deployment_id = OLD.id;
END;
