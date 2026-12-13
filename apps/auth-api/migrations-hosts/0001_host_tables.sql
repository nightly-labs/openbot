CREATE TABLE remote_hosts (
  host_id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  logo_key TEXT,
  device_public_key TEXT,
  machine_token_hash TEXT,
  auth_epoch INTEGER NOT NULL DEFAULT 1 CHECK (auth_epoch >= 1),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
, signal_home TEXT, appearance_shape TEXT, appearance_color TEXT, signal_home_failed TEXT, signal_home_failed_at INTEGER, ingress_signal_home TEXT);

CREATE UNIQUE INDEX remote_hosts_machine_token_hash_unique
  ON remote_hosts(machine_token_hash)
  WHERE machine_token_hash IS NOT NULL;

CREATE INDEX remote_hosts_owner_user_id ON remote_hosts(owner_user_id);

CREATE TABLE remote_memberships (
  membership_id TEXT PRIMARY KEY,
  host_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'member')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL, removed_at INTEGER, hidden_at INTEGER,
  UNIQUE(host_id, user_id)
);

CREATE INDEX remote_memberships_user_status
  ON remote_memberships(user_id, status);

CREATE TABLE remote_invites (
  invite_id TEXT PRIMARY KEY,
  host_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  email TEXT,
  role TEXT NOT NULL CHECK (role IN ('admin', 'member')),
  created_by_user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  revoked_at INTEGER,
  created_at INTEGER NOT NULL
, max_uses INTEGER DEFAULT 1, use_count INTEGER NOT NULL DEFAULT 0);

CREATE INDEX remote_invites_expires_at ON remote_invites(expires_at);

CREATE INDEX remote_invites_host_id ON remote_invites(host_id);

CREATE INDEX remote_invites_revoked_at
  ON remote_invites(revoked_at)
  WHERE revoked_at IS NOT NULL;

CREATE INDEX remote_invites_used_at
  ON remote_invites(used_at)
  WHERE used_at IS NOT NULL;

CREATE TABLE remote_owner_transfers (
  transfer_id TEXT PRIMARY KEY,
  host_id TEXT NOT NULL,
  from_user_id TEXT NOT NULL,
  to_email TEXT NOT NULL,
  to_user_id TEXT,
  status TEXT NOT NULL CHECK(status IN ('pending', 'accepted', 'declined', 'cancelled')),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  host_session_id TEXT
);

CREATE INDEX remote_owner_transfers_accepted_host
  ON remote_owner_transfers(host_id, from_user_id) WHERE status = 'accepted';

CREATE INDEX remote_owner_transfers_pending_email
  ON remote_owner_transfers(to_email, expires_at) WHERE status = 'pending';

CREATE UNIQUE INDEX remote_owner_transfers_pending_host
  ON remote_owner_transfers(host_id) WHERE status = 'pending';

CREATE TABLE remote_host_key_handovers (
  handover_id TEXT PRIMARY KEY,
  host_id TEXT NOT NULL,
  issued_at INTEGER NOT NULL CHECK(issued_at >= 0),
  previous_public_key TEXT NOT NULL,
  public_key TEXT NOT NULL CHECK(public_key <> previous_public_key),
  previous_signature TEXT NOT NULL,
  signature TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(host_id, signature)
);

CREATE INDEX remote_host_key_handovers_host ON remote_host_key_handovers(host_id, issued_at);

CREATE TABLE remote_sessions (
  session_id TEXT PRIMARY KEY,
  host_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  membership_id TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  expires_at INTEGER NOT NULL
, auth_session_hash TEXT);

CREATE INDEX remote_sessions_active_host_user
  ON remote_sessions(host_id, user_id)
  WHERE ended_at IS NULL;

CREATE INDEX remote_sessions_ended_at
  ON remote_sessions(ended_at)
  WHERE ended_at IS NOT NULL;

CREATE INDEX remote_sessions_expires_at ON remote_sessions(expires_at);

CREATE INDEX remote_sessions_host_id ON remote_sessions(host_id);

CREATE INDEX remote_sessions_membership_id ON remote_sessions(membership_id);

CREATE UNIQUE INDEX remote_sessions_one_active_legacy_user_host
  ON remote_sessions(host_id, user_id)
  WHERE ended_at IS NULL AND auth_session_hash IS NULL;

CREATE UNIQUE INDEX remote_sessions_one_active_per_device_host
  ON remote_sessions(host_id, user_id, auth_session_hash)
  WHERE ended_at IS NULL AND auth_session_hash IS NOT NULL;

CREATE INDEX remote_sessions_user_id ON remote_sessions(user_id);

CREATE TABLE mobile_connect_links (
  link_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  desktop_session_id TEXT NOT NULL,
  host_id TEXT NOT NULL,
  host_fingerprint TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  revoked_at INTEGER,
  last_used_at INTEGER,
  use_count INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX mobile_connect_links_desktop_session ON mobile_connect_links(desktop_session_id);

CREATE INDEX mobile_connect_links_host ON mobile_connect_links(host_id);

CREATE INDEX mobile_connect_links_revoked_at ON mobile_connect_links(revoked_at) WHERE revoked_at IS NOT NULL;

CREATE INDEX mobile_connect_links_user_host ON mobile_connect_links(user_id, host_id);

CREATE TABLE company_sign_in_connections (
  host_id TEXT PRIMARY KEY,
  issuer TEXT NOT NULL,
  client_id TEXT NOT NULL,
  client_secret_ciphertext TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
  updated_by_user_id TEXT NOT NULL,
  tested_at INTEGER NOT NULL,
  scim_token_hash TEXT UNIQUE,
  scim_token_created_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE company_sign_in_domains (
  domain TEXT PRIMARY KEY,
  host_id TEXT NOT NULL
);

CREATE INDEX company_sign_in_domains_host ON company_sign_in_domains(host_id);

CREATE TABLE company_sign_in_users (
  host_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  external_id TEXT,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (host_id, user_id)
);

CREATE INDEX company_sign_in_users_user ON company_sign_in_users(user_id);

CREATE TABLE slack_workspace_routes (
  team_id TEXT PRIMARY KEY,
  host_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  app_id TEXT NOT NULL,
  bot_user_id TEXT NOT NULL,
  connected_at INTEGER NOT NULL
);

CREATE INDEX slack_workspace_routes_host ON slack_workspace_routes(host_id);

CREATE TABLE discord_guild_routes (
  guild_id TEXT PRIMARY KEY,
  host_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  connected_at INTEGER NOT NULL
);

CREATE INDEX discord_guild_routes_host ON discord_guild_routes(host_id);

CREATE TABLE telegram_chat_routes (
  bot_id TEXT NOT NULL,
  chat_id TEXT NOT NULL,
  host_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  linked_at INTEGER NOT NULL,
  PRIMARY KEY (bot_id, chat_id)
);

CREATE INDEX telegram_chat_routes_host ON telegram_chat_routes(host_id);

CREATE TABLE telegram_link_codes (
  code_hash TEXT PRIMARY KEY,
  bot_id TEXT NOT NULL,
  host_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  chat_id TEXT,
  linked_at INTEGER
);

CREATE INDEX telegram_link_codes_host ON telegram_link_codes(host_id, expires_at);

CREATE TABLE webhook_routes (
  route_id TEXT PRIMARY KEY,
  host_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  connected_at INTEGER NOT NULL,
  revoked_at INTEGER
);

CREATE INDEX webhook_routes_host ON webhook_routes(host_id) WHERE revoked_at IS NULL;

CREATE TABLE hosted_servers (
  server_id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'boat' CHECK(provider IN ('boat')),
  provider_sandbox_id TEXT UNIQUE,
  provider_template TEXT,
  size TEXT NOT NULL CHECK(size IN ('small', 'default', 'large')),
  pending_size TEXT CHECK(pending_size IS NULL OR pending_size IN ('small', 'default', 'large')),
  plan TEXT NOT NULL CHECK(plan IN ('starter', 'standard', 'pro')),
  billing_interval TEXT NOT NULL CHECK(billing_interval IN ('month', 'year')),
  currency TEXT NOT NULL CHECK(currency IN ('eur', 'usd', 'pln', 'brl')),
  checkout_session_id TEXT,
  desired_state TEXT NOT NULL CHECK(desired_state IN ('running', 'idle', 'stopped', 'deleted')),
  observed_state TEXT NOT NULL CHECK(
    observed_state IN (
      'awaiting_payment', 'creating', 'starting', 'running', 'stopping', 'stopped', 'waking', 'error', 'deleted'
    )
  ),
  observed_error TEXT CHECK(
    observed_error IS NULL OR
    observed_error IN ('provider_error', 'provider_billing', 'provider_limit', 'start_failed', 'plan_ended')
  ),
  provider_event_at INTEGER,
  last_wake_reason TEXT CHECK(last_wake_reason IS NULL OR last_wake_reason IN ('create', 'message', 'restart', 'schedule')),
  claim_token_hash TEXT UNIQUE,
  claim_expires_at INTEGER,
  claim_redeemed_at INTEGER,
  auth_session_id TEXT,
  last_active_at INTEGER,
  lease_until INTEGER,
  next_run_at INTEGER,
  idempotency_key TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  deletion_scheduled_at INTEGER,
  deletion_subscription_id TEXT,
  lifecycle_token TEXT,
  lifecycle_lease_until INTEGER,
  legacy_member_limits INTEGER NOT NULL DEFAULT 1 CHECK (legacy_member_limits IN (0, 1)),
  start_requested_at INTEGER,
  operator_host TEXT CHECK (operator_host IS NULL OR provider_sandbox_id IS NULL),
  retired_sandbox_id TEXT,
  plan_ended_at INTEGER, storage_tier INTEGER NOT NULL DEFAULT 0 CHECK (storage_tier IN (0, 1, 2)), move_started_at INTEGER, move_requested_at INTEGER, restore_failures INTEGER NOT NULL DEFAULT 0,
  UNIQUE(owner_user_id, idempotency_key)
);

CREATE UNIQUE INDEX hosted_servers_operator_host ON hosted_servers(operator_host)
  WHERE operator_host IS NOT NULL;

CREATE INDEX hosted_servers_owner ON hosted_servers(owner_user_id, created_at);

CREATE INDEX hosted_servers_scheduled_deletion ON hosted_servers(deletion_scheduled_at)
  WHERE deletion_scheduled_at IS NOT NULL;

CREATE TABLE hosting_webhook_deliveries (
  delivery_id TEXT PRIMARY KEY,
  received_at INTEGER NOT NULL
);

CREATE INDEX hosting_webhook_deliveries_received ON hosting_webhook_deliveries(received_at);

CREATE TABLE operator_hosts (
  host_id TEXT PRIMARY KEY CHECK (
    length(host_id) <= 64 AND (
      (host_id GLOB 'leaseweb:[0-9]*' AND host_id NOT GLOB 'leaseweb:*[^0-9]*')
      OR (host_id GLOB 'contabo:[0-9]*' AND host_id NOT GLOB 'contabo:*[^0-9]*')
    )
  ),
  location TEXT NOT NULL CHECK (location GLOB '[A-Z][A-Z][A-Z]-[0-9][0-9]'),
  product TEXT NOT NULL CHECK (product GLOB 'VPS[0-9][0-9]'),
  added_at INTEGER NOT NULL,
  removed_at INTEGER,
  assign_token_hash TEXT,
  seen_at INTEGER
, prepare_requested_at INTEGER);

CREATE TABLE hosted_server_archives (
  object_key TEXT PRIMARY KEY,
  server_id TEXT NOT NULL,
  region TEXT NOT NULL,
  bucket TEXT NOT NULL,
  version_id TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0),
  sha256 TEXT NOT NULL CHECK (length(sha256) = 64),
  wrapped_key TEXT,
  plan_ended_at INTEGER NOT NULL,
  delete_after INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  restored_at INTEGER,
  deleted_at INTEGER,
  CHECK ((deleted_at IS NULL) = (wrapped_key IS NOT NULL))
);

CREATE INDEX hosted_server_archives_due ON hosted_server_archives(delete_after) WHERE deleted_at IS NULL;

CREATE INDEX hosted_server_archives_server ON hosted_server_archives(server_id, created_at DESC);

CREATE TABLE hosted_pool_refill_lease (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  holder TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE custom_server_offers (
  host_id TEXT PRIMARY KEY,
  plan_name TEXT NOT NULL CHECK(length(trim(plan_name)) BETWEEN 1 AND 60),
  amount INTEGER NOT NULL CHECK(typeof(amount) = 'integer' AND amount BETWEEN 100 AND 10000000),
  currency TEXT NOT NULL CHECK(currency IN ('eur', 'usd', 'pln', 'brl')),
  billing_interval TEXT NOT NULL CHECK(billing_interval IN ('month', 'year')),
  vcpu INTEGER NOT NULL CHECK(typeof(vcpu) = 'integer' AND vcpu BETWEEN 1 AND 100000),
  memory_gb INTEGER NOT NULL CHECK(typeof(memory_gb) = 'integer' AND memory_gb BETWEEN 1 AND 100000),
  storage_gb INTEGER NOT NULL CHECK(typeof(storage_gb) = 'integer' AND storage_gb BETWEEN 1 AND 100000),
  personalized_support INTEGER NOT NULL CHECK(personalized_support IN (0, 1)),
  checkout_session_id TEXT,
  stripe_subscription_id TEXT,
  subscription_status TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX custom_server_offers_subscription
  ON custom_server_offers(stripe_subscription_id) WHERE stripe_subscription_id IS NOT NULL;

CREATE TABLE server_member_limits (
  server_id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  member_limit INTEGER NOT NULL CHECK(typeof(member_limit) = 'integer' AND member_limit BETWEEN 1 AND 100),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX server_member_limits_owner ON server_member_limits(owner_user_id);

CREATE TABLE host_truth_sweep (
  slot INTEGER PRIMARY KEY CHECK (slot = 1),
  cursor TEXT NOT NULL,
  passes INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TRIGGER remote_hosts_delete_children AFTER DELETE ON remote_hosts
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
BEGIN
  DELETE FROM remote_sessions WHERE membership_id = OLD.membership_id;
END;

CREATE TRIGGER company_sign_in_connections_delete_children AFTER DELETE ON company_sign_in_connections
BEGIN
  DELETE FROM company_sign_in_domains WHERE host_id = OLD.host_id;
  DELETE FROM company_sign_in_users WHERE host_id = OLD.host_id;
END;
