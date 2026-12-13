CREATE TABLE host_d1_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  epoch INTEGER NOT NULL DEFAULT 0,
  lease_owner TEXT,
  lease_until INTEGER NOT NULL DEFAULT 0,
  drained_changes INTEGER NOT NULL DEFAULT 0,
  last_drain_at INTEGER,
  updated_at INTEGER NOT NULL DEFAULT 0,
  synced_at INTEGER,
  truth TEXT NOT NULL DEFAULT 'main' CHECK (truth IN ('main', 'host')),
  closed INTEGER NOT NULL DEFAULT 0 CHECK (closed IN (0, 1)),
  bypass INTEGER NOT NULL DEFAULT 0 CHECK (bypass IN (0, 1)),
  reverse INTEGER NOT NULL DEFAULT 0 CHECK (reverse IN (0, 1)),
  hold TEXT
);
INSERT INTO host_d1_state (id) VALUES (1);

CREATE TABLE host_d1_backfill (
  table_name TEXT PRIMARY KEY,
  epoch INTEGER NOT NULL,
  phase TEXT NOT NULL CHECK (phase IN ('wipe', 'copy', 'done')),
  cursor INTEGER NOT NULL DEFAULT 0,
  copied INTEGER NOT NULL DEFAULT 0,
  done_at INTEGER,
  updated_at INTEGER NOT NULL
);

CREATE TABLE host_d1_compare_pending (
  query_key TEXT PRIMARY KEY,
  sql TEXT NOT NULL,
  params TEXT NOT NULL CHECK (json_valid(params)),
  tables TEXT NOT NULL CHECK (json_valid(tables)),
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE host_d1_compare_counts (
  day TEXT NOT NULL,
  table_name TEXT NOT NULL,
  same INTEGER NOT NULL DEFAULT 0,
  different INTEGER NOT NULL DEFAULT 0,
  unsettled INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, table_name)
);

CREATE TABLE host_d1_compare_differences (
  difference_id INTEGER PRIMARY KEY,
  day TEXT NOT NULL,
  table_name TEXT NOT NULL,
  sql TEXT NOT NULL,
  params TEXT NOT NULL,
  main_rows INTEGER NOT NULL,
  host_rows INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TRIGGER host_d1_state_truth_epoch BEFORE UPDATE OF epoch ON host_d1_state
WHEN OLD.truth = 'host' AND NEW.epoch IS NOT OLD.epoch
BEGIN
  SELECT RAISE(ABORT, 'host_d1_truth');
END;

CREATE TABLE host_d1_reverse_changes (
  change_id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_name TEXT NOT NULL,
  row_key TEXT NOT NULL,
  UNIQUE (table_name, row_key)
);

CREATE TRIGGER remote_hosts_delete_children AFTER DELETE ON remote_hosts
WHEN (SELECT bypass FROM host_d1_state WHERE id = 1) = 0
BEGIN
  DELETE FROM remote_memberships WHERE host_id = OLD.host_id;
  DELETE FROM remote_invites WHERE host_id = OLD.host_id;
  DELETE FROM remote_host_key_handovers WHERE host_id = OLD.host_id;
  DELETE FROM remote_sessions WHERE host_id = OLD.host_id;
  DELETE FROM mobile_connect_links WHERE host_id = OLD.host_id;
  DELETE FROM company_sign_in_connections WHERE host_id = OLD.host_id;
  DELETE FROM slack_workspace_routes WHERE host_id = OLD.host_id;
  DELETE FROM discord_guild_routes WHERE host_id = OLD.host_id;
  DELETE FROM telegram_chat_routes WHERE host_id = OLD.host_id;
  DELETE FROM telegram_link_codes WHERE host_id = OLD.host_id;
END;

CREATE TRIGGER remote_memberships_delete_children AFTER DELETE ON remote_memberships
WHEN (SELECT bypass FROM host_d1_state WHERE id = 1) = 0
BEGIN
  DELETE FROM remote_sessions WHERE membership_id = OLD.membership_id;
END;

CREATE TRIGGER company_sign_in_connections_delete_children AFTER DELETE ON company_sign_in_connections
WHEN (SELECT bypass FROM host_d1_state WHERE id = 1) = 0
BEGIN
  DELETE FROM company_sign_in_domains WHERE host_id = OLD.host_id;
  DELETE FROM company_sign_in_users WHERE host_id = OLD.host_id;
END;
