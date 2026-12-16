CREATE TABLE apps_d1_changes (
  change_id INTEGER PRIMARY KEY,
  table_name TEXT NOT NULL,
  row_key TEXT NOT NULL
);

CREATE TABLE apps_d1_capture (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
  epoch INTEGER NOT NULL DEFAULT 0,
  copy_failures INTEGER NOT NULL DEFAULT 0,
  last_failure_at INTEGER,
  last_failure TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0,
  closed INTEGER NOT NULL DEFAULT 0 CHECK (closed IN (0, 1)),
  bypass INTEGER NOT NULL DEFAULT 0 CHECK (bypass IN (0, 1))
);
INSERT INTO apps_d1_capture (id) VALUES (1);

CREATE TABLE apps_host_changes (
  change_id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('transfer', 'remove')),
  host_id TEXT NOT NULL,
  from_user_id TEXT,
  to_user_id TEXT,
  created_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX apps_host_changes_created ON apps_host_changes(created_at);

CREATE VIEW apps_user_profiles AS SELECT id AS user_id, name, avatar_url FROM users;

CREATE TRIGGER apps_d1_user_profile_update AFTER UPDATE OF name, avatar_url ON users
WHEN (SELECT enabled = 1 OR closed = 1 FROM apps_d1_capture WHERE id = 1)
  AND (OLD.name IS NOT NEW.name OR OLD.avatar_url IS NOT NEW.avatar_url)
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('apps_user_profiles', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_user_profile_delete AFTER DELETE ON users
WHEN (SELECT enabled = 1 OR closed = 1 FROM apps_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('apps_user_profiles', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_hosted_sites_insert AFTER INSERT ON hosted_sites
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('hosted_sites', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_hosted_sites_update AFTER UPDATE ON hosted_sites
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('hosted_sites', json_array(NEW.id));
  INSERT INTO apps_d1_changes (table_name, row_key) SELECT 'hosted_sites', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER apps_d1_hosted_sites_delete AFTER DELETE ON hosted_sites
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('hosted_sites', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_site_deployments_insert AFTER INSERT ON site_deployments
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_deployments', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_site_deployments_update AFTER UPDATE ON site_deployments
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_deployments', json_array(NEW.id));
  INSERT INTO apps_d1_changes (table_name, row_key) SELECT 'site_deployments', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER apps_d1_site_deployments_delete AFTER DELETE ON site_deployments
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_deployments', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_site_upload_files_insert AFTER INSERT ON site_upload_files
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_upload_files', json_array(NEW.deployment_id, NEW.path));
END;

CREATE TRIGGER apps_d1_site_upload_files_update AFTER UPDATE ON site_upload_files
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_upload_files', json_array(NEW.deployment_id, NEW.path));
  INSERT INTO apps_d1_changes (table_name, row_key) SELECT 'site_upload_files', json_array(OLD.deployment_id, OLD.path) WHERE OLD.deployment_id IS NOT NEW.deployment_id OR OLD.path IS NOT NEW.path;
END;

CREATE TRIGGER apps_d1_site_upload_files_delete AFTER DELETE ON site_upload_files
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_upload_files', json_array(OLD.deployment_id, OLD.path));
END;

CREATE TRIGGER apps_d1_site_audit_log_insert AFTER INSERT ON site_audit_log
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_audit_log', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_site_audit_log_update AFTER UPDATE ON site_audit_log
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_audit_log', json_array(NEW.id));
  INSERT INTO apps_d1_changes (table_name, row_key) SELECT 'site_audit_log', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER apps_d1_site_audit_log_delete AFTER DELETE ON site_audit_log
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_audit_log', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_site_creation_events_insert AFTER INSERT ON site_creation_events
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_creation_events', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_site_creation_events_update AFTER UPDATE ON site_creation_events
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_creation_events', json_array(NEW.id));
  INSERT INTO apps_d1_changes (table_name, row_key) SELECT 'site_creation_events', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER apps_d1_site_creation_events_delete AFTER DELETE ON site_creation_events
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_creation_events', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_site_operation_receipts_insert AFTER INSERT ON site_operation_receipts
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_operation_receipts', json_array(NEW.user_id, NEW.idempotency_key));
END;

CREATE TRIGGER apps_d1_site_operation_receipts_update AFTER UPDATE ON site_operation_receipts
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_operation_receipts', json_array(NEW.user_id, NEW.idempotency_key));
  INSERT INTO apps_d1_changes (table_name, row_key) SELECT 'site_operation_receipts', json_array(OLD.user_id, OLD.idempotency_key) WHERE OLD.user_id IS NOT NEW.user_id OR OLD.idempotency_key IS NOT NEW.idempotency_key;
END;

CREATE TRIGGER apps_d1_site_operation_receipts_delete AFTER DELETE ON site_operation_receipts
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_operation_receipts', json_array(OLD.user_id, OLD.idempotency_key));
END;

CREATE TRIGGER apps_d1_site_hostname_reservations_insert AFTER INSERT ON site_hostname_reservations
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_hostname_reservations', json_array(NEW.hostname));
END;

CREATE TRIGGER apps_d1_site_hostname_reservations_update AFTER UPDATE ON site_hostname_reservations
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_hostname_reservations', json_array(NEW.hostname));
  INSERT INTO apps_d1_changes (table_name, row_key) SELECT 'site_hostname_reservations', json_array(OLD.hostname) WHERE OLD.hostname IS NOT NEW.hostname;
END;

CREATE TRIGGER apps_d1_site_hostname_reservations_delete AFTER DELETE ON site_hostname_reservations
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_hostname_reservations', json_array(OLD.hostname));
END;

CREATE TRIGGER apps_d1_site_reports_insert AFTER INSERT ON site_reports
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_reports', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_site_reports_update AFTER UPDATE ON site_reports
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_reports', json_array(NEW.id));
  INSERT INTO apps_d1_changes (table_name, row_key) SELECT 'site_reports', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER apps_d1_site_reports_delete AFTER DELETE ON site_reports
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('site_reports', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_server_site_limits_insert AFTER INSERT ON server_site_limits
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('server_site_limits', json_array(NEW.server_id));
END;

CREATE TRIGGER apps_d1_server_site_limits_update AFTER UPDATE ON server_site_limits
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('server_site_limits', json_array(NEW.server_id));
  INSERT INTO apps_d1_changes (table_name, row_key) SELECT 'server_site_limits', json_array(OLD.server_id) WHERE OLD.server_id IS NOT NEW.server_id;
END;

CREATE TRIGGER apps_d1_server_site_limits_delete AFTER DELETE ON server_site_limits
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('server_site_limits', json_array(OLD.server_id));
END;

CREATE TRIGGER apps_d1_marketplace_skills_insert AFTER INSERT ON marketplace_skills
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_skills', json_array(NEW.id));
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('apps_user_profiles', json_array(NEW.owner_user_id));
END;

CREATE TRIGGER apps_d1_marketplace_skills_update AFTER UPDATE ON marketplace_skills
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_skills', json_array(NEW.id));
  INSERT INTO apps_d1_changes (table_name, row_key) SELECT 'marketplace_skills', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('apps_user_profiles', json_array(NEW.owner_user_id));
END;

CREATE TRIGGER apps_d1_marketplace_skills_delete AFTER DELETE ON marketplace_skills
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_skills', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_marketplace_skill_versions_insert AFTER INSERT ON marketplace_skill_versions
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_skill_versions', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_marketplace_skill_versions_update AFTER UPDATE ON marketplace_skill_versions
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_skill_versions', json_array(NEW.id));
  INSERT INTO apps_d1_changes (table_name, row_key) SELECT 'marketplace_skill_versions', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER apps_d1_marketplace_skill_versions_delete AFTER DELETE ON marketplace_skill_versions
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_skill_versions', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_marketplace_skill_install_receipts_insert AFTER INSERT ON marketplace_skill_install_receipts
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_skill_install_receipts', json_array(NEW.receipt_id));
END;

CREATE TRIGGER apps_d1_marketplace_skill_install_receipts_update AFTER UPDATE ON marketplace_skill_install_receipts
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_skill_install_receipts', json_array(NEW.receipt_id));
  INSERT INTO apps_d1_changes (table_name, row_key) SELECT 'marketplace_skill_install_receipts', json_array(OLD.receipt_id) WHERE OLD.receipt_id IS NOT NEW.receipt_id;
END;

CREATE TRIGGER apps_d1_marketplace_skill_install_receipts_delete AFTER DELETE ON marketplace_skill_install_receipts
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_skill_install_receipts', json_array(OLD.receipt_id));
END;

CREATE TRIGGER apps_d1_marketplace_agents_insert AFTER INSERT ON marketplace_agents
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_agents', json_array(NEW.id));
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('apps_user_profiles', json_array(NEW.owner_user_id));
END;

CREATE TRIGGER apps_d1_marketplace_agents_update AFTER UPDATE ON marketplace_agents
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_agents', json_array(NEW.id));
  INSERT INTO apps_d1_changes (table_name, row_key) SELECT 'marketplace_agents', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('apps_user_profiles', json_array(NEW.owner_user_id));
END;

CREATE TRIGGER apps_d1_marketplace_agents_delete AFTER DELETE ON marketplace_agents
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_agents', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_marketplace_agent_versions_insert AFTER INSERT ON marketplace_agent_versions
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_agent_versions', json_array(NEW.id));
END;

CREATE TRIGGER apps_d1_marketplace_agent_versions_update AFTER UPDATE ON marketplace_agent_versions
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_agent_versions', json_array(NEW.id));
  INSERT INTO apps_d1_changes (table_name, row_key) SELECT 'marketplace_agent_versions', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER apps_d1_marketplace_agent_versions_delete AFTER DELETE ON marketplace_agent_versions
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_agent_versions', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_marketplace_agent_install_receipts_insert AFTER INSERT ON marketplace_agent_install_receipts
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_agent_install_receipts', json_array(NEW.receipt_id));
END;

CREATE TRIGGER apps_d1_marketplace_agent_install_receipts_update AFTER UPDATE ON marketplace_agent_install_receipts
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_agent_install_receipts', json_array(NEW.receipt_id));
  INSERT INTO apps_d1_changes (table_name, row_key) SELECT 'marketplace_agent_install_receipts', json_array(OLD.receipt_id) WHERE OLD.receipt_id IS NOT NEW.receipt_id;
END;

CREATE TRIGGER apps_d1_marketplace_agent_install_receipts_delete AFTER DELETE ON marketplace_agent_install_receipts
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('marketplace_agent_install_receipts', json_array(OLD.receipt_id));
END;

CREATE TRIGGER apps_d1_agent_templates_insert AFTER INSERT ON agent_templates
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('agent_templates', json_array(NEW.id));
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('apps_user_profiles', json_array(NEW.owner_user_id));
END;

CREATE TRIGGER apps_d1_agent_templates_update AFTER UPDATE ON agent_templates
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('agent_templates', json_array(NEW.id));
  INSERT INTO apps_d1_changes (table_name, row_key) SELECT 'agent_templates', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('apps_user_profiles', json_array(NEW.owner_user_id));
END;

CREATE TRIGGER apps_d1_agent_templates_delete AFTER DELETE ON agent_templates
WHEN (SELECT enabled FROM apps_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO apps_d1_changes (table_name, row_key) VALUES ('agent_templates', json_array(OLD.id));
END;

CREATE TRIGGER apps_d1_hosted_sites_fence_insert BEFORE INSERT ON hosted_sites
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_hosted_sites_fence_update BEFORE UPDATE ON hosted_sites
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_hosted_sites_fence_delete BEFORE DELETE ON hosted_sites
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_deployments_fence_insert BEFORE INSERT ON site_deployments
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_deployments_fence_update BEFORE UPDATE ON site_deployments
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_deployments_fence_delete BEFORE DELETE ON site_deployments
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_upload_files_fence_insert BEFORE INSERT ON site_upload_files
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_upload_files_fence_update BEFORE UPDATE ON site_upload_files
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_upload_files_fence_delete BEFORE DELETE ON site_upload_files
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_audit_log_fence_insert BEFORE INSERT ON site_audit_log
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_audit_log_fence_update BEFORE UPDATE ON site_audit_log
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_audit_log_fence_delete BEFORE DELETE ON site_audit_log
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_creation_events_fence_insert BEFORE INSERT ON site_creation_events
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_creation_events_fence_update BEFORE UPDATE ON site_creation_events
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_creation_events_fence_delete BEFORE DELETE ON site_creation_events
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_operation_receipts_fence_insert BEFORE INSERT ON site_operation_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_operation_receipts_fence_update BEFORE UPDATE ON site_operation_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_operation_receipts_fence_delete BEFORE DELETE ON site_operation_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_hostname_reservations_fence_insert BEFORE INSERT ON site_hostname_reservations
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_hostname_reservations_fence_update BEFORE UPDATE ON site_hostname_reservations
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_hostname_reservations_fence_delete BEFORE DELETE ON site_hostname_reservations
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_reports_fence_insert BEFORE INSERT ON site_reports
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_reports_fence_update BEFORE UPDATE ON site_reports
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_site_reports_fence_delete BEFORE DELETE ON site_reports
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_server_site_limits_fence_insert BEFORE INSERT ON server_site_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_server_site_limits_fence_update BEFORE UPDATE ON server_site_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_server_site_limits_fence_delete BEFORE DELETE ON server_site_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skills_fence_insert BEFORE INSERT ON marketplace_skills
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skills_fence_update BEFORE UPDATE ON marketplace_skills
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skills_fence_delete BEFORE DELETE ON marketplace_skills
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skill_versions_fence_insert BEFORE INSERT ON marketplace_skill_versions
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skill_versions_fence_update BEFORE UPDATE ON marketplace_skill_versions
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skill_versions_fence_delete BEFORE DELETE ON marketplace_skill_versions
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skill_install_receipts_fence_insert BEFORE INSERT ON marketplace_skill_install_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skill_install_receipts_fence_update BEFORE UPDATE ON marketplace_skill_install_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_skill_install_receipts_fence_delete BEFORE DELETE ON marketplace_skill_install_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agents_fence_insert BEFORE INSERT ON marketplace_agents
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agents_fence_update BEFORE UPDATE ON marketplace_agents
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agents_fence_delete BEFORE DELETE ON marketplace_agents
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agent_versions_fence_insert BEFORE INSERT ON marketplace_agent_versions
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agent_versions_fence_update BEFORE UPDATE ON marketplace_agent_versions
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agent_versions_fence_delete BEFORE DELETE ON marketplace_agent_versions
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agent_install_receipts_fence_insert BEFORE INSERT ON marketplace_agent_install_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agent_install_receipts_fence_update BEFORE UPDATE ON marketplace_agent_install_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_marketplace_agent_install_receipts_fence_delete BEFORE DELETE ON marketplace_agent_install_receipts
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_agent_templates_fence_insert BEFORE INSERT ON agent_templates
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_agent_templates_fence_update BEFORE UPDATE ON agent_templates
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;

CREATE TRIGGER apps_d1_agent_templates_fence_delete BEFORE DELETE ON agent_templates
WHEN (SELECT closed = 1 AND bypass = 0 FROM apps_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'apps_d1_moved');
END;
