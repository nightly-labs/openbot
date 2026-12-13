CREATE TABLE host_d1_changes (
  change_id INTEGER PRIMARY KEY,
  table_name TEXT NOT NULL,
  row_key TEXT NOT NULL
);

CREATE TABLE host_d1_capture (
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
INSERT INTO host_d1_capture (id) VALUES (1);

CREATE TRIGGER host_d1_remote_hosts_insert AFTER INSERT ON remote_hosts
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_hosts', json_array(NEW.host_id));
END;

CREATE TRIGGER host_d1_remote_hosts_update AFTER UPDATE ON remote_hosts
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_hosts', json_array(NEW.host_id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'remote_hosts', json_array(OLD.host_id) WHERE OLD.host_id IS NOT NEW.host_id;
END;

CREATE TRIGGER host_d1_remote_hosts_delete AFTER DELETE ON remote_hosts
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_hosts', json_array(OLD.host_id));
END;

CREATE TRIGGER host_d1_remote_memberships_insert AFTER INSERT ON remote_memberships
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_memberships', json_array(NEW.membership_id));
END;

CREATE TRIGGER host_d1_remote_memberships_update AFTER UPDATE ON remote_memberships
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_memberships', json_array(NEW.membership_id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'remote_memberships', json_array(OLD.membership_id) WHERE OLD.membership_id IS NOT NEW.membership_id;
END;

CREATE TRIGGER host_d1_remote_memberships_delete AFTER DELETE ON remote_memberships
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_memberships', json_array(OLD.membership_id));
END;

CREATE TRIGGER host_d1_remote_invites_insert AFTER INSERT ON remote_invites
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_invites', json_array(NEW.invite_id));
END;

CREATE TRIGGER host_d1_remote_invites_update AFTER UPDATE ON remote_invites
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_invites', json_array(NEW.invite_id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'remote_invites', json_array(OLD.invite_id) WHERE OLD.invite_id IS NOT NEW.invite_id;
END;

CREATE TRIGGER host_d1_remote_invites_delete AFTER DELETE ON remote_invites
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_invites', json_array(OLD.invite_id));
END;

CREATE TRIGGER host_d1_remote_owner_transfers_insert AFTER INSERT ON remote_owner_transfers
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_owner_transfers', json_array(NEW.transfer_id));
END;

CREATE TRIGGER host_d1_remote_owner_transfers_update AFTER UPDATE ON remote_owner_transfers
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_owner_transfers', json_array(NEW.transfer_id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'remote_owner_transfers', json_array(OLD.transfer_id) WHERE OLD.transfer_id IS NOT NEW.transfer_id;
END;

CREATE TRIGGER host_d1_remote_owner_transfers_delete AFTER DELETE ON remote_owner_transfers
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_owner_transfers', json_array(OLD.transfer_id));
END;

CREATE TRIGGER host_d1_remote_host_key_handovers_insert AFTER INSERT ON remote_host_key_handovers
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_host_key_handovers', json_array(NEW.handover_id));
END;

CREATE TRIGGER host_d1_remote_host_key_handovers_update AFTER UPDATE ON remote_host_key_handovers
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_host_key_handovers', json_array(NEW.handover_id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'remote_host_key_handovers', json_array(OLD.handover_id) WHERE OLD.handover_id IS NOT NEW.handover_id;
END;

CREATE TRIGGER host_d1_remote_host_key_handovers_delete AFTER DELETE ON remote_host_key_handovers
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_host_key_handovers', json_array(OLD.handover_id));
END;

CREATE TRIGGER host_d1_remote_sessions_insert AFTER INSERT ON remote_sessions
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_sessions', json_array(NEW.session_id));
END;

CREATE TRIGGER host_d1_remote_sessions_update AFTER UPDATE ON remote_sessions
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_sessions', json_array(NEW.session_id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'remote_sessions', json_array(OLD.session_id) WHERE OLD.session_id IS NOT NEW.session_id;
END;

CREATE TRIGGER host_d1_remote_sessions_delete AFTER DELETE ON remote_sessions
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('remote_sessions', json_array(OLD.session_id));
END;

CREATE TRIGGER host_d1_mobile_connect_links_insert AFTER INSERT ON mobile_connect_links
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('mobile_connect_links', json_array(NEW.link_hash));
END;

CREATE TRIGGER host_d1_mobile_connect_links_update AFTER UPDATE ON mobile_connect_links
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('mobile_connect_links', json_array(NEW.link_hash));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'mobile_connect_links', json_array(OLD.link_hash) WHERE OLD.link_hash IS NOT NEW.link_hash;
END;

CREATE TRIGGER host_d1_mobile_connect_links_delete AFTER DELETE ON mobile_connect_links
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('mobile_connect_links', json_array(OLD.link_hash));
END;

CREATE TRIGGER host_d1_company_sign_in_connections_insert AFTER INSERT ON company_sign_in_connections
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('company_sign_in_connections', json_array(NEW.host_id));
END;

CREATE TRIGGER host_d1_company_sign_in_connections_update AFTER UPDATE ON company_sign_in_connections
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('company_sign_in_connections', json_array(NEW.host_id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'company_sign_in_connections', json_array(OLD.host_id) WHERE OLD.host_id IS NOT NEW.host_id;
END;

CREATE TRIGGER host_d1_company_sign_in_connections_delete AFTER DELETE ON company_sign_in_connections
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('company_sign_in_connections', json_array(OLD.host_id));
END;

CREATE TRIGGER host_d1_company_sign_in_domains_insert AFTER INSERT ON company_sign_in_domains
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('company_sign_in_domains', json_array(NEW.domain));
END;

CREATE TRIGGER host_d1_company_sign_in_domains_update AFTER UPDATE ON company_sign_in_domains
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('company_sign_in_domains', json_array(NEW.domain));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'company_sign_in_domains', json_array(OLD.domain) WHERE OLD.domain IS NOT NEW.domain;
END;

CREATE TRIGGER host_d1_company_sign_in_domains_delete AFTER DELETE ON company_sign_in_domains
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('company_sign_in_domains', json_array(OLD.domain));
END;

CREATE TRIGGER host_d1_company_sign_in_users_insert AFTER INSERT ON company_sign_in_users
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('company_sign_in_users', json_array(NEW.host_id, NEW.user_id));
END;

CREATE TRIGGER host_d1_company_sign_in_users_update AFTER UPDATE ON company_sign_in_users
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('company_sign_in_users', json_array(NEW.host_id, NEW.user_id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'company_sign_in_users', json_array(OLD.host_id, OLD.user_id) WHERE OLD.host_id IS NOT NEW.host_id OR OLD.user_id IS NOT NEW.user_id;
END;

CREATE TRIGGER host_d1_company_sign_in_users_delete AFTER DELETE ON company_sign_in_users
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('company_sign_in_users', json_array(OLD.host_id, OLD.user_id));
END;

CREATE TRIGGER host_d1_slack_workspace_routes_insert AFTER INSERT ON slack_workspace_routes
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('slack_workspace_routes', json_array(NEW.team_id));
END;

CREATE TRIGGER host_d1_slack_workspace_routes_update AFTER UPDATE ON slack_workspace_routes
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('slack_workspace_routes', json_array(NEW.team_id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'slack_workspace_routes', json_array(OLD.team_id) WHERE OLD.team_id IS NOT NEW.team_id;
END;

CREATE TRIGGER host_d1_slack_workspace_routes_delete AFTER DELETE ON slack_workspace_routes
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('slack_workspace_routes', json_array(OLD.team_id));
END;

CREATE TRIGGER host_d1_discord_guild_routes_insert AFTER INSERT ON discord_guild_routes
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('discord_guild_routes', json_array(NEW.guild_id));
END;

CREATE TRIGGER host_d1_discord_guild_routes_update AFTER UPDATE ON discord_guild_routes
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('discord_guild_routes', json_array(NEW.guild_id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'discord_guild_routes', json_array(OLD.guild_id) WHERE OLD.guild_id IS NOT NEW.guild_id;
END;

CREATE TRIGGER host_d1_discord_guild_routes_delete AFTER DELETE ON discord_guild_routes
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('discord_guild_routes', json_array(OLD.guild_id));
END;

CREATE TRIGGER host_d1_telegram_chat_routes_insert AFTER INSERT ON telegram_chat_routes
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('telegram_chat_routes', json_array(NEW.bot_id, NEW.chat_id));
END;

CREATE TRIGGER host_d1_telegram_chat_routes_update AFTER UPDATE ON telegram_chat_routes
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('telegram_chat_routes', json_array(NEW.bot_id, NEW.chat_id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'telegram_chat_routes', json_array(OLD.bot_id, OLD.chat_id) WHERE OLD.bot_id IS NOT NEW.bot_id OR OLD.chat_id IS NOT NEW.chat_id;
END;

CREATE TRIGGER host_d1_telegram_chat_routes_delete AFTER DELETE ON telegram_chat_routes
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('telegram_chat_routes', json_array(OLD.bot_id, OLD.chat_id));
END;

CREATE TRIGGER host_d1_telegram_link_codes_insert AFTER INSERT ON telegram_link_codes
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('telegram_link_codes', json_array(NEW.code_hash));
END;

CREATE TRIGGER host_d1_telegram_link_codes_update AFTER UPDATE ON telegram_link_codes
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('telegram_link_codes', json_array(NEW.code_hash));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'telegram_link_codes', json_array(OLD.code_hash) WHERE OLD.code_hash IS NOT NEW.code_hash;
END;

CREATE TRIGGER host_d1_telegram_link_codes_delete AFTER DELETE ON telegram_link_codes
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('telegram_link_codes', json_array(OLD.code_hash));
END;

CREATE TRIGGER host_d1_webhook_routes_insert AFTER INSERT ON webhook_routes
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('webhook_routes', json_array(NEW.route_id));
END;

CREATE TRIGGER host_d1_webhook_routes_update AFTER UPDATE ON webhook_routes
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('webhook_routes', json_array(NEW.route_id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'webhook_routes', json_array(OLD.route_id) WHERE OLD.route_id IS NOT NEW.route_id;
END;

CREATE TRIGGER host_d1_webhook_routes_delete AFTER DELETE ON webhook_routes
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('webhook_routes', json_array(OLD.route_id));
END;

CREATE TRIGGER host_d1_hosted_servers_insert AFTER INSERT ON hosted_servers
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('hosted_servers', json_array(NEW.server_id));
END;

CREATE TRIGGER host_d1_hosted_servers_update AFTER UPDATE ON hosted_servers
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('hosted_servers', json_array(NEW.server_id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'hosted_servers', json_array(OLD.server_id) WHERE OLD.server_id IS NOT NEW.server_id;
END;

CREATE TRIGGER host_d1_hosted_servers_delete AFTER DELETE ON hosted_servers
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('hosted_servers', json_array(OLD.server_id));
END;

CREATE TRIGGER host_d1_hosting_webhook_deliveries_insert AFTER INSERT ON hosting_webhook_deliveries
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('hosting_webhook_deliveries', json_array(NEW.delivery_id));
END;

CREATE TRIGGER host_d1_hosting_webhook_deliveries_update AFTER UPDATE ON hosting_webhook_deliveries
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('hosting_webhook_deliveries', json_array(NEW.delivery_id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'hosting_webhook_deliveries', json_array(OLD.delivery_id) WHERE OLD.delivery_id IS NOT NEW.delivery_id;
END;

CREATE TRIGGER host_d1_hosting_webhook_deliveries_delete AFTER DELETE ON hosting_webhook_deliveries
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('hosting_webhook_deliveries', json_array(OLD.delivery_id));
END;

CREATE TRIGGER host_d1_operator_hosts_insert AFTER INSERT ON operator_hosts
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('operator_hosts', json_array(NEW.host_id));
END;

CREATE TRIGGER host_d1_operator_hosts_update AFTER UPDATE ON operator_hosts
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('operator_hosts', json_array(NEW.host_id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'operator_hosts', json_array(OLD.host_id) WHERE OLD.host_id IS NOT NEW.host_id;
END;

CREATE TRIGGER host_d1_operator_hosts_delete AFTER DELETE ON operator_hosts
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('operator_hosts', json_array(OLD.host_id));
END;

CREATE TRIGGER host_d1_hosted_server_archives_insert AFTER INSERT ON hosted_server_archives
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('hosted_server_archives', json_array(NEW.object_key));
END;

CREATE TRIGGER host_d1_hosted_server_archives_update AFTER UPDATE ON hosted_server_archives
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('hosted_server_archives', json_array(NEW.object_key));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'hosted_server_archives', json_array(OLD.object_key) WHERE OLD.object_key IS NOT NEW.object_key;
END;

CREATE TRIGGER host_d1_hosted_server_archives_delete AFTER DELETE ON hosted_server_archives
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('hosted_server_archives', json_array(OLD.object_key));
END;

CREATE TRIGGER host_d1_hosted_pool_refill_lease_insert AFTER INSERT ON hosted_pool_refill_lease
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('hosted_pool_refill_lease', json_array(NEW.id));
END;

CREATE TRIGGER host_d1_hosted_pool_refill_lease_update AFTER UPDATE ON hosted_pool_refill_lease
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('hosted_pool_refill_lease', json_array(NEW.id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'hosted_pool_refill_lease', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER host_d1_hosted_pool_refill_lease_delete AFTER DELETE ON hosted_pool_refill_lease
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('hosted_pool_refill_lease', json_array(OLD.id));
END;

CREATE TRIGGER host_d1_custom_server_offers_insert AFTER INSERT ON custom_server_offers
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('custom_server_offers', json_array(NEW.host_id));
END;

CREATE TRIGGER host_d1_custom_server_offers_update AFTER UPDATE ON custom_server_offers
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('custom_server_offers', json_array(NEW.host_id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'custom_server_offers', json_array(OLD.host_id) WHERE OLD.host_id IS NOT NEW.host_id;
END;

CREATE TRIGGER host_d1_custom_server_offers_delete AFTER DELETE ON custom_server_offers
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('custom_server_offers', json_array(OLD.host_id));
END;

CREATE TRIGGER host_d1_server_member_limits_insert AFTER INSERT ON server_member_limits
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('server_member_limits', json_array(NEW.server_id));
END;

CREATE TRIGGER host_d1_server_member_limits_update AFTER UPDATE ON server_member_limits
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('server_member_limits', json_array(NEW.server_id));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'server_member_limits', json_array(OLD.server_id) WHERE OLD.server_id IS NOT NEW.server_id;
END;

CREATE TRIGGER host_d1_server_member_limits_delete AFTER DELETE ON server_member_limits
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('server_member_limits', json_array(OLD.server_id));
END;

CREATE TRIGGER host_d1_host_truth_sweep_insert AFTER INSERT ON host_truth_sweep
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('host_truth_sweep', json_array(NEW.slot));
END;

CREATE TRIGGER host_d1_host_truth_sweep_update AFTER UPDATE ON host_truth_sweep
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('host_truth_sweep', json_array(NEW.slot));
  INSERT INTO host_d1_changes (table_name, row_key) SELECT 'host_truth_sweep', json_array(OLD.slot) WHERE OLD.slot IS NOT NEW.slot;
END;

CREATE TRIGGER host_d1_host_truth_sweep_delete AFTER DELETE ON host_truth_sweep
WHEN (SELECT enabled = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO host_d1_changes (table_name, row_key) VALUES ('host_truth_sweep', json_array(OLD.slot));
END;
