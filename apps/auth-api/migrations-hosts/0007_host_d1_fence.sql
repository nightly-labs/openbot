CREATE TRIGGER host_d1_remote_hosts_fence_insert BEFORE INSERT ON remote_hosts
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_hosts_fence_update BEFORE UPDATE ON remote_hosts
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_hosts_fence_delete BEFORE DELETE ON remote_hosts
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_memberships_fence_insert BEFORE INSERT ON remote_memberships
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_memberships_fence_update BEFORE UPDATE ON remote_memberships
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_memberships_fence_delete BEFORE DELETE ON remote_memberships
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_invites_fence_insert BEFORE INSERT ON remote_invites
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_invites_fence_update BEFORE UPDATE ON remote_invites
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_invites_fence_delete BEFORE DELETE ON remote_invites
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_owner_transfers_fence_insert BEFORE INSERT ON remote_owner_transfers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_owner_transfers_fence_update BEFORE UPDATE ON remote_owner_transfers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_owner_transfers_fence_delete BEFORE DELETE ON remote_owner_transfers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_host_key_handovers_fence_insert BEFORE INSERT ON remote_host_key_handovers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_host_key_handovers_fence_update BEFORE UPDATE ON remote_host_key_handovers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_host_key_handovers_fence_delete BEFORE DELETE ON remote_host_key_handovers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_sessions_fence_insert BEFORE INSERT ON remote_sessions
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_sessions_fence_update BEFORE UPDATE ON remote_sessions
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_sessions_fence_delete BEFORE DELETE ON remote_sessions
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_mobile_connect_links_fence_insert BEFORE INSERT ON mobile_connect_links
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_mobile_connect_links_fence_update BEFORE UPDATE ON mobile_connect_links
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_mobile_connect_links_fence_delete BEFORE DELETE ON mobile_connect_links
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_connections_fence_insert BEFORE INSERT ON company_sign_in_connections
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_connections_fence_update BEFORE UPDATE ON company_sign_in_connections
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_connections_fence_delete BEFORE DELETE ON company_sign_in_connections
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_domains_fence_insert BEFORE INSERT ON company_sign_in_domains
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_domains_fence_update BEFORE UPDATE ON company_sign_in_domains
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_domains_fence_delete BEFORE DELETE ON company_sign_in_domains
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_users_fence_insert BEFORE INSERT ON company_sign_in_users
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_users_fence_update BEFORE UPDATE ON company_sign_in_users
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_users_fence_delete BEFORE DELETE ON company_sign_in_users
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_slack_workspace_routes_fence_insert BEFORE INSERT ON slack_workspace_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_slack_workspace_routes_fence_update BEFORE UPDATE ON slack_workspace_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_slack_workspace_routes_fence_delete BEFORE DELETE ON slack_workspace_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_discord_guild_routes_fence_insert BEFORE INSERT ON discord_guild_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_discord_guild_routes_fence_update BEFORE UPDATE ON discord_guild_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_discord_guild_routes_fence_delete BEFORE DELETE ON discord_guild_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_telegram_chat_routes_fence_insert BEFORE INSERT ON telegram_chat_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_telegram_chat_routes_fence_update BEFORE UPDATE ON telegram_chat_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_telegram_chat_routes_fence_delete BEFORE DELETE ON telegram_chat_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_telegram_link_codes_fence_insert BEFORE INSERT ON telegram_link_codes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_telegram_link_codes_fence_update BEFORE UPDATE ON telegram_link_codes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_telegram_link_codes_fence_delete BEFORE DELETE ON telegram_link_codes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_webhook_routes_fence_insert BEFORE INSERT ON webhook_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_webhook_routes_fence_update BEFORE UPDATE ON webhook_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_webhook_routes_fence_delete BEFORE DELETE ON webhook_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_servers_fence_insert BEFORE INSERT ON hosted_servers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_servers_fence_update BEFORE UPDATE ON hosted_servers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_servers_fence_delete BEFORE DELETE ON hosted_servers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosting_webhook_deliveries_fence_insert BEFORE INSERT ON hosting_webhook_deliveries
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosting_webhook_deliveries_fence_update BEFORE UPDATE ON hosting_webhook_deliveries
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosting_webhook_deliveries_fence_delete BEFORE DELETE ON hosting_webhook_deliveries
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_operator_hosts_fence_insert BEFORE INSERT ON operator_hosts
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_operator_hosts_fence_update BEFORE UPDATE ON operator_hosts
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_operator_hosts_fence_delete BEFORE DELETE ON operator_hosts
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_server_archives_fence_insert BEFORE INSERT ON hosted_server_archives
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_server_archives_fence_update BEFORE UPDATE ON hosted_server_archives
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_server_archives_fence_delete BEFORE DELETE ON hosted_server_archives
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_pool_refill_lease_fence_insert BEFORE INSERT ON hosted_pool_refill_lease
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_pool_refill_lease_fence_update BEFORE UPDATE ON hosted_pool_refill_lease
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_pool_refill_lease_fence_delete BEFORE DELETE ON hosted_pool_refill_lease
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_custom_server_offers_fence_insert BEFORE INSERT ON custom_server_offers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_custom_server_offers_fence_update BEFORE UPDATE ON custom_server_offers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_custom_server_offers_fence_delete BEFORE DELETE ON custom_server_offers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_server_member_limits_fence_insert BEFORE INSERT ON server_member_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_server_member_limits_fence_update BEFORE UPDATE ON server_member_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_server_member_limits_fence_delete BEFORE DELETE ON server_member_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_host_truth_sweep_fence_insert BEFORE INSERT ON host_truth_sweep
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_host_truth_sweep_fence_update BEFORE UPDATE ON host_truth_sweep
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_host_truth_sweep_fence_delete BEFORE DELETE ON host_truth_sweep
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_hosts_reverse_insert AFTER INSERT ON remote_hosts
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_hosts' AND row_key = json_array(NEW.host_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_hosts', json_array(NEW.host_id));
END;

CREATE TRIGGER host_d1_remote_hosts_reverse_update AFTER UPDATE ON remote_hosts
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_hosts' AND row_key = json_array(NEW.host_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_hosts', json_array(NEW.host_id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_hosts' AND row_key = json_array(OLD.host_id) AND (OLD.host_id IS NOT NEW.host_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'remote_hosts', json_array(OLD.host_id) WHERE OLD.host_id IS NOT NEW.host_id;
END;

CREATE TRIGGER host_d1_remote_hosts_reverse_delete AFTER DELETE ON remote_hosts
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_hosts' AND row_key = json_array(OLD.host_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_hosts', json_array(OLD.host_id));
END;

CREATE TRIGGER host_d1_remote_memberships_reverse_insert AFTER INSERT ON remote_memberships
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_memberships' AND row_key = json_array(NEW.membership_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_memberships', json_array(NEW.membership_id));
END;

CREATE TRIGGER host_d1_remote_memberships_reverse_update AFTER UPDATE ON remote_memberships
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_memberships' AND row_key = json_array(NEW.membership_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_memberships', json_array(NEW.membership_id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_memberships' AND row_key = json_array(OLD.membership_id) AND (OLD.membership_id IS NOT NEW.membership_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'remote_memberships', json_array(OLD.membership_id) WHERE OLD.membership_id IS NOT NEW.membership_id;
END;

CREATE TRIGGER host_d1_remote_memberships_reverse_delete AFTER DELETE ON remote_memberships
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_memberships' AND row_key = json_array(OLD.membership_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_memberships', json_array(OLD.membership_id));
END;

CREATE TRIGGER host_d1_remote_invites_reverse_insert AFTER INSERT ON remote_invites
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_invites' AND row_key = json_array(NEW.invite_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_invites', json_array(NEW.invite_id));
END;

CREATE TRIGGER host_d1_remote_invites_reverse_update AFTER UPDATE ON remote_invites
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_invites' AND row_key = json_array(NEW.invite_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_invites', json_array(NEW.invite_id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_invites' AND row_key = json_array(OLD.invite_id) AND (OLD.invite_id IS NOT NEW.invite_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'remote_invites', json_array(OLD.invite_id) WHERE OLD.invite_id IS NOT NEW.invite_id;
END;

CREATE TRIGGER host_d1_remote_invites_reverse_delete AFTER DELETE ON remote_invites
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_invites' AND row_key = json_array(OLD.invite_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_invites', json_array(OLD.invite_id));
END;

CREATE TRIGGER host_d1_remote_owner_transfers_reverse_insert AFTER INSERT ON remote_owner_transfers
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_owner_transfers' AND row_key = json_array(NEW.transfer_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_owner_transfers', json_array(NEW.transfer_id));
END;

CREATE TRIGGER host_d1_remote_owner_transfers_reverse_update AFTER UPDATE ON remote_owner_transfers
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_owner_transfers' AND row_key = json_array(NEW.transfer_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_owner_transfers', json_array(NEW.transfer_id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_owner_transfers' AND row_key = json_array(OLD.transfer_id) AND (OLD.transfer_id IS NOT NEW.transfer_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'remote_owner_transfers', json_array(OLD.transfer_id) WHERE OLD.transfer_id IS NOT NEW.transfer_id;
END;

CREATE TRIGGER host_d1_remote_owner_transfers_reverse_delete AFTER DELETE ON remote_owner_transfers
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_owner_transfers' AND row_key = json_array(OLD.transfer_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_owner_transfers', json_array(OLD.transfer_id));
END;

CREATE TRIGGER host_d1_remote_host_key_handovers_reverse_insert AFTER INSERT ON remote_host_key_handovers
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_host_key_handovers' AND row_key = json_array(NEW.handover_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_host_key_handovers', json_array(NEW.handover_id));
END;

CREATE TRIGGER host_d1_remote_host_key_handovers_reverse_update AFTER UPDATE ON remote_host_key_handovers
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_host_key_handovers' AND row_key = json_array(NEW.handover_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_host_key_handovers', json_array(NEW.handover_id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_host_key_handovers' AND row_key = json_array(OLD.handover_id) AND (OLD.handover_id IS NOT NEW.handover_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'remote_host_key_handovers', json_array(OLD.handover_id) WHERE OLD.handover_id IS NOT NEW.handover_id;
END;

CREATE TRIGGER host_d1_remote_host_key_handovers_reverse_delete AFTER DELETE ON remote_host_key_handovers
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_host_key_handovers' AND row_key = json_array(OLD.handover_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_host_key_handovers', json_array(OLD.handover_id));
END;

CREATE TRIGGER host_d1_remote_sessions_reverse_insert AFTER INSERT ON remote_sessions
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_sessions' AND row_key = json_array(NEW.session_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_sessions', json_array(NEW.session_id));
END;

CREATE TRIGGER host_d1_remote_sessions_reverse_update AFTER UPDATE ON remote_sessions
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_sessions' AND row_key = json_array(NEW.session_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_sessions', json_array(NEW.session_id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_sessions' AND row_key = json_array(OLD.session_id) AND (OLD.session_id IS NOT NEW.session_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'remote_sessions', json_array(OLD.session_id) WHERE OLD.session_id IS NOT NEW.session_id;
END;

CREATE TRIGGER host_d1_remote_sessions_reverse_delete AFTER DELETE ON remote_sessions
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'remote_sessions' AND row_key = json_array(OLD.session_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('remote_sessions', json_array(OLD.session_id));
END;

CREATE TRIGGER host_d1_mobile_connect_links_reverse_insert AFTER INSERT ON mobile_connect_links
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'mobile_connect_links' AND row_key = json_array(NEW.link_hash);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('mobile_connect_links', json_array(NEW.link_hash));
END;

CREATE TRIGGER host_d1_mobile_connect_links_reverse_update AFTER UPDATE ON mobile_connect_links
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'mobile_connect_links' AND row_key = json_array(NEW.link_hash);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('mobile_connect_links', json_array(NEW.link_hash));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'mobile_connect_links' AND row_key = json_array(OLD.link_hash) AND (OLD.link_hash IS NOT NEW.link_hash);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'mobile_connect_links', json_array(OLD.link_hash) WHERE OLD.link_hash IS NOT NEW.link_hash;
END;

CREATE TRIGGER host_d1_mobile_connect_links_reverse_delete AFTER DELETE ON mobile_connect_links
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'mobile_connect_links' AND row_key = json_array(OLD.link_hash);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('mobile_connect_links', json_array(OLD.link_hash));
END;

CREATE TRIGGER host_d1_company_sign_in_connections_reverse_insert AFTER INSERT ON company_sign_in_connections
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'company_sign_in_connections' AND row_key = json_array(NEW.host_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('company_sign_in_connections', json_array(NEW.host_id));
END;

CREATE TRIGGER host_d1_company_sign_in_connections_reverse_update AFTER UPDATE ON company_sign_in_connections
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'company_sign_in_connections' AND row_key = json_array(NEW.host_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('company_sign_in_connections', json_array(NEW.host_id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'company_sign_in_connections' AND row_key = json_array(OLD.host_id) AND (OLD.host_id IS NOT NEW.host_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'company_sign_in_connections', json_array(OLD.host_id) WHERE OLD.host_id IS NOT NEW.host_id;
END;

CREATE TRIGGER host_d1_company_sign_in_connections_reverse_delete AFTER DELETE ON company_sign_in_connections
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'company_sign_in_connections' AND row_key = json_array(OLD.host_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('company_sign_in_connections', json_array(OLD.host_id));
END;

CREATE TRIGGER host_d1_company_sign_in_domains_reverse_insert AFTER INSERT ON company_sign_in_domains
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'company_sign_in_domains' AND row_key = json_array(NEW.domain);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('company_sign_in_domains', json_array(NEW.domain));
END;

CREATE TRIGGER host_d1_company_sign_in_domains_reverse_update AFTER UPDATE ON company_sign_in_domains
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'company_sign_in_domains' AND row_key = json_array(NEW.domain);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('company_sign_in_domains', json_array(NEW.domain));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'company_sign_in_domains' AND row_key = json_array(OLD.domain) AND (OLD.domain IS NOT NEW.domain);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'company_sign_in_domains', json_array(OLD.domain) WHERE OLD.domain IS NOT NEW.domain;
END;

CREATE TRIGGER host_d1_company_sign_in_domains_reverse_delete AFTER DELETE ON company_sign_in_domains
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'company_sign_in_domains' AND row_key = json_array(OLD.domain);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('company_sign_in_domains', json_array(OLD.domain));
END;

CREATE TRIGGER host_d1_company_sign_in_users_reverse_insert AFTER INSERT ON company_sign_in_users
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'company_sign_in_users' AND row_key = json_array(NEW.host_id, NEW.user_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('company_sign_in_users', json_array(NEW.host_id, NEW.user_id));
END;

CREATE TRIGGER host_d1_company_sign_in_users_reverse_update AFTER UPDATE ON company_sign_in_users
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'company_sign_in_users' AND row_key = json_array(NEW.host_id, NEW.user_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('company_sign_in_users', json_array(NEW.host_id, NEW.user_id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'company_sign_in_users' AND row_key = json_array(OLD.host_id, OLD.user_id) AND (OLD.host_id IS NOT NEW.host_id OR OLD.user_id IS NOT NEW.user_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'company_sign_in_users', json_array(OLD.host_id, OLD.user_id) WHERE OLD.host_id IS NOT NEW.host_id OR OLD.user_id IS NOT NEW.user_id;
END;

CREATE TRIGGER host_d1_company_sign_in_users_reverse_delete AFTER DELETE ON company_sign_in_users
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'company_sign_in_users' AND row_key = json_array(OLD.host_id, OLD.user_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('company_sign_in_users', json_array(OLD.host_id, OLD.user_id));
END;

CREATE TRIGGER host_d1_slack_workspace_routes_reverse_insert AFTER INSERT ON slack_workspace_routes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'slack_workspace_routes' AND row_key = json_array(NEW.team_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('slack_workspace_routes', json_array(NEW.team_id));
END;

CREATE TRIGGER host_d1_slack_workspace_routes_reverse_update AFTER UPDATE ON slack_workspace_routes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'slack_workspace_routes' AND row_key = json_array(NEW.team_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('slack_workspace_routes', json_array(NEW.team_id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'slack_workspace_routes' AND row_key = json_array(OLD.team_id) AND (OLD.team_id IS NOT NEW.team_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'slack_workspace_routes', json_array(OLD.team_id) WHERE OLD.team_id IS NOT NEW.team_id;
END;

CREATE TRIGGER host_d1_slack_workspace_routes_reverse_delete AFTER DELETE ON slack_workspace_routes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'slack_workspace_routes' AND row_key = json_array(OLD.team_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('slack_workspace_routes', json_array(OLD.team_id));
END;

CREATE TRIGGER host_d1_discord_guild_routes_reverse_insert AFTER INSERT ON discord_guild_routes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'discord_guild_routes' AND row_key = json_array(NEW.guild_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('discord_guild_routes', json_array(NEW.guild_id));
END;

CREATE TRIGGER host_d1_discord_guild_routes_reverse_update AFTER UPDATE ON discord_guild_routes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'discord_guild_routes' AND row_key = json_array(NEW.guild_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('discord_guild_routes', json_array(NEW.guild_id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'discord_guild_routes' AND row_key = json_array(OLD.guild_id) AND (OLD.guild_id IS NOT NEW.guild_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'discord_guild_routes', json_array(OLD.guild_id) WHERE OLD.guild_id IS NOT NEW.guild_id;
END;

CREATE TRIGGER host_d1_discord_guild_routes_reverse_delete AFTER DELETE ON discord_guild_routes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'discord_guild_routes' AND row_key = json_array(OLD.guild_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('discord_guild_routes', json_array(OLD.guild_id));
END;

CREATE TRIGGER host_d1_telegram_chat_routes_reverse_insert AFTER INSERT ON telegram_chat_routes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'telegram_chat_routes' AND row_key = json_array(NEW.bot_id, NEW.chat_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('telegram_chat_routes', json_array(NEW.bot_id, NEW.chat_id));
END;

CREATE TRIGGER host_d1_telegram_chat_routes_reverse_update AFTER UPDATE ON telegram_chat_routes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'telegram_chat_routes' AND row_key = json_array(NEW.bot_id, NEW.chat_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('telegram_chat_routes', json_array(NEW.bot_id, NEW.chat_id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'telegram_chat_routes' AND row_key = json_array(OLD.bot_id, OLD.chat_id) AND (OLD.bot_id IS NOT NEW.bot_id OR OLD.chat_id IS NOT NEW.chat_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'telegram_chat_routes', json_array(OLD.bot_id, OLD.chat_id) WHERE OLD.bot_id IS NOT NEW.bot_id OR OLD.chat_id IS NOT NEW.chat_id;
END;

CREATE TRIGGER host_d1_telegram_chat_routes_reverse_delete AFTER DELETE ON telegram_chat_routes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'telegram_chat_routes' AND row_key = json_array(OLD.bot_id, OLD.chat_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('telegram_chat_routes', json_array(OLD.bot_id, OLD.chat_id));
END;

CREATE TRIGGER host_d1_telegram_link_codes_reverse_insert AFTER INSERT ON telegram_link_codes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'telegram_link_codes' AND row_key = json_array(NEW.code_hash);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('telegram_link_codes', json_array(NEW.code_hash));
END;

CREATE TRIGGER host_d1_telegram_link_codes_reverse_update AFTER UPDATE ON telegram_link_codes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'telegram_link_codes' AND row_key = json_array(NEW.code_hash);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('telegram_link_codes', json_array(NEW.code_hash));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'telegram_link_codes' AND row_key = json_array(OLD.code_hash) AND (OLD.code_hash IS NOT NEW.code_hash);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'telegram_link_codes', json_array(OLD.code_hash) WHERE OLD.code_hash IS NOT NEW.code_hash;
END;

CREATE TRIGGER host_d1_telegram_link_codes_reverse_delete AFTER DELETE ON telegram_link_codes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'telegram_link_codes' AND row_key = json_array(OLD.code_hash);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('telegram_link_codes', json_array(OLD.code_hash));
END;

CREATE TRIGGER host_d1_webhook_routes_reverse_insert AFTER INSERT ON webhook_routes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'webhook_routes' AND row_key = json_array(NEW.route_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('webhook_routes', json_array(NEW.route_id));
END;

CREATE TRIGGER host_d1_webhook_routes_reverse_update AFTER UPDATE ON webhook_routes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'webhook_routes' AND row_key = json_array(NEW.route_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('webhook_routes', json_array(NEW.route_id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'webhook_routes' AND row_key = json_array(OLD.route_id) AND (OLD.route_id IS NOT NEW.route_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'webhook_routes', json_array(OLD.route_id) WHERE OLD.route_id IS NOT NEW.route_id;
END;

CREATE TRIGGER host_d1_webhook_routes_reverse_delete AFTER DELETE ON webhook_routes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'webhook_routes' AND row_key = json_array(OLD.route_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('webhook_routes', json_array(OLD.route_id));
END;

CREATE TRIGGER host_d1_hosted_servers_reverse_insert AFTER INSERT ON hosted_servers
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'hosted_servers' AND row_key = json_array(NEW.server_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('hosted_servers', json_array(NEW.server_id));
END;

CREATE TRIGGER host_d1_hosted_servers_reverse_update AFTER UPDATE ON hosted_servers
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'hosted_servers' AND row_key = json_array(NEW.server_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('hosted_servers', json_array(NEW.server_id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'hosted_servers' AND row_key = json_array(OLD.server_id) AND (OLD.server_id IS NOT NEW.server_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'hosted_servers', json_array(OLD.server_id) WHERE OLD.server_id IS NOT NEW.server_id;
END;

CREATE TRIGGER host_d1_hosted_servers_reverse_delete AFTER DELETE ON hosted_servers
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'hosted_servers' AND row_key = json_array(OLD.server_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('hosted_servers', json_array(OLD.server_id));
END;

CREATE TRIGGER host_d1_hosting_webhook_deliveries_reverse_insert AFTER INSERT ON hosting_webhook_deliveries
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'hosting_webhook_deliveries' AND row_key = json_array(NEW.delivery_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('hosting_webhook_deliveries', json_array(NEW.delivery_id));
END;

CREATE TRIGGER host_d1_hosting_webhook_deliveries_reverse_update AFTER UPDATE ON hosting_webhook_deliveries
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'hosting_webhook_deliveries' AND row_key = json_array(NEW.delivery_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('hosting_webhook_deliveries', json_array(NEW.delivery_id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'hosting_webhook_deliveries' AND row_key = json_array(OLD.delivery_id) AND (OLD.delivery_id IS NOT NEW.delivery_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'hosting_webhook_deliveries', json_array(OLD.delivery_id) WHERE OLD.delivery_id IS NOT NEW.delivery_id;
END;

CREATE TRIGGER host_d1_hosting_webhook_deliveries_reverse_delete AFTER DELETE ON hosting_webhook_deliveries
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'hosting_webhook_deliveries' AND row_key = json_array(OLD.delivery_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('hosting_webhook_deliveries', json_array(OLD.delivery_id));
END;

CREATE TRIGGER host_d1_operator_hosts_reverse_insert AFTER INSERT ON operator_hosts
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'operator_hosts' AND row_key = json_array(NEW.host_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('operator_hosts', json_array(NEW.host_id));
END;

CREATE TRIGGER host_d1_operator_hosts_reverse_update AFTER UPDATE ON operator_hosts
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'operator_hosts' AND row_key = json_array(NEW.host_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('operator_hosts', json_array(NEW.host_id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'operator_hosts' AND row_key = json_array(OLD.host_id) AND (OLD.host_id IS NOT NEW.host_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'operator_hosts', json_array(OLD.host_id) WHERE OLD.host_id IS NOT NEW.host_id;
END;

CREATE TRIGGER host_d1_operator_hosts_reverse_delete AFTER DELETE ON operator_hosts
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'operator_hosts' AND row_key = json_array(OLD.host_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('operator_hosts', json_array(OLD.host_id));
END;

CREATE TRIGGER host_d1_hosted_server_archives_reverse_insert AFTER INSERT ON hosted_server_archives
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'hosted_server_archives' AND row_key = json_array(NEW.object_key);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('hosted_server_archives', json_array(NEW.object_key));
END;

CREATE TRIGGER host_d1_hosted_server_archives_reverse_update AFTER UPDATE ON hosted_server_archives
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'hosted_server_archives' AND row_key = json_array(NEW.object_key);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('hosted_server_archives', json_array(NEW.object_key));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'hosted_server_archives' AND row_key = json_array(OLD.object_key) AND (OLD.object_key IS NOT NEW.object_key);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'hosted_server_archives', json_array(OLD.object_key) WHERE OLD.object_key IS NOT NEW.object_key;
END;

CREATE TRIGGER host_d1_hosted_server_archives_reverse_delete AFTER DELETE ON hosted_server_archives
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'hosted_server_archives' AND row_key = json_array(OLD.object_key);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('hosted_server_archives', json_array(OLD.object_key));
END;

CREATE TRIGGER host_d1_hosted_pool_refill_lease_reverse_insert AFTER INSERT ON hosted_pool_refill_lease
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'hosted_pool_refill_lease' AND row_key = json_array(NEW.id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('hosted_pool_refill_lease', json_array(NEW.id));
END;

CREATE TRIGGER host_d1_hosted_pool_refill_lease_reverse_update AFTER UPDATE ON hosted_pool_refill_lease
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'hosted_pool_refill_lease' AND row_key = json_array(NEW.id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('hosted_pool_refill_lease', json_array(NEW.id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'hosted_pool_refill_lease' AND row_key = json_array(OLD.id) AND (OLD.id IS NOT NEW.id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'hosted_pool_refill_lease', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER host_d1_hosted_pool_refill_lease_reverse_delete AFTER DELETE ON hosted_pool_refill_lease
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'hosted_pool_refill_lease' AND row_key = json_array(OLD.id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('hosted_pool_refill_lease', json_array(OLD.id));
END;

CREATE TRIGGER host_d1_custom_server_offers_reverse_insert AFTER INSERT ON custom_server_offers
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'custom_server_offers' AND row_key = json_array(NEW.host_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('custom_server_offers', json_array(NEW.host_id));
END;

CREATE TRIGGER host_d1_custom_server_offers_reverse_update AFTER UPDATE ON custom_server_offers
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'custom_server_offers' AND row_key = json_array(NEW.host_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('custom_server_offers', json_array(NEW.host_id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'custom_server_offers' AND row_key = json_array(OLD.host_id) AND (OLD.host_id IS NOT NEW.host_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'custom_server_offers', json_array(OLD.host_id) WHERE OLD.host_id IS NOT NEW.host_id;
END;

CREATE TRIGGER host_d1_custom_server_offers_reverse_delete AFTER DELETE ON custom_server_offers
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'custom_server_offers' AND row_key = json_array(OLD.host_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('custom_server_offers', json_array(OLD.host_id));
END;

CREATE TRIGGER host_d1_server_member_limits_reverse_insert AFTER INSERT ON server_member_limits
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'server_member_limits' AND row_key = json_array(NEW.server_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('server_member_limits', json_array(NEW.server_id));
END;

CREATE TRIGGER host_d1_server_member_limits_reverse_update AFTER UPDATE ON server_member_limits
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'server_member_limits' AND row_key = json_array(NEW.server_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('server_member_limits', json_array(NEW.server_id));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'server_member_limits' AND row_key = json_array(OLD.server_id) AND (OLD.server_id IS NOT NEW.server_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'server_member_limits', json_array(OLD.server_id) WHERE OLD.server_id IS NOT NEW.server_id;
END;

CREATE TRIGGER host_d1_server_member_limits_reverse_delete AFTER DELETE ON server_member_limits
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'server_member_limits' AND row_key = json_array(OLD.server_id);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('server_member_limits', json_array(OLD.server_id));
END;

CREATE TRIGGER host_d1_host_truth_sweep_reverse_insert AFTER INSERT ON host_truth_sweep
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'host_truth_sweep' AND row_key = json_array(NEW.slot);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('host_truth_sweep', json_array(NEW.slot));
END;

CREATE TRIGGER host_d1_host_truth_sweep_reverse_update AFTER UPDATE ON host_truth_sweep
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'host_truth_sweep' AND row_key = json_array(NEW.slot);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('host_truth_sweep', json_array(NEW.slot));
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'host_truth_sweep' AND row_key = json_array(OLD.slot) AND (OLD.slot IS NOT NEW.slot);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) SELECT 'host_truth_sweep', json_array(OLD.slot) WHERE OLD.slot IS NOT NEW.slot;
END;

CREATE TRIGGER host_d1_host_truth_sweep_reverse_delete AFTER DELETE ON host_truth_sweep
WHEN (SELECT reverse = 1 AND bypass = 0 FROM host_d1_state WHERE id = 1)
BEGIN
  DELETE FROM host_d1_reverse_changes WHERE table_name = 'host_truth_sweep' AND row_key = json_array(OLD.slot);
  INSERT INTO host_d1_reverse_changes (table_name, row_key) VALUES ('host_truth_sweep', json_array(OLD.slot));
END;
