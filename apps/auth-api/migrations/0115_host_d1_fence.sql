-- Guard auth_session_revokes_remote_sessions so revoking an auth_sessions row does not hit the remote_sessions fence after cutover.
DROP TRIGGER auth_session_revokes_remote_sessions;
CREATE TRIGGER auth_session_revokes_remote_sessions
AFTER UPDATE OF revoked_at ON auth_sessions
WHEN OLD.revoked_at IS NULL AND NEW.revoked_at IS NOT NULL
  AND (SELECT closed = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at)
  SELECT lower(hex(randomblob(16))),
    json_object('type', 'remote-session-ended', 'hostId', host_id, 'sessionId', session_id),
    NEW.revoked_at, 0, NEW.revoked_at
  FROM remote_sessions WHERE user_id = NEW.user_id AND ended_at IS NULL
    AND (auth_session_hash = NEW.token_hash OR auth_session_hash IS NULL);
  UPDATE remote_sessions SET ended_at = NEW.revoked_at
  WHERE user_id = NEW.user_id AND ended_at IS NULL
    AND (auth_session_hash = NEW.token_hash OR auth_session_hash IS NULL);
END;

CREATE TRIGGER host_d1_remote_hosts_fence_insert BEFORE INSERT ON remote_hosts
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_hosts_fence_update BEFORE UPDATE ON remote_hosts
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_hosts_fence_delete BEFORE DELETE ON remote_hosts
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_memberships_fence_insert BEFORE INSERT ON remote_memberships
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_memberships_fence_update BEFORE UPDATE ON remote_memberships
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_memberships_fence_delete BEFORE DELETE ON remote_memberships
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_invites_fence_insert BEFORE INSERT ON remote_invites
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_invites_fence_update BEFORE UPDATE ON remote_invites
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_invites_fence_delete BEFORE DELETE ON remote_invites
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_owner_transfers_fence_insert BEFORE INSERT ON remote_owner_transfers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_owner_transfers_fence_update BEFORE UPDATE ON remote_owner_transfers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_owner_transfers_fence_delete BEFORE DELETE ON remote_owner_transfers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_host_key_handovers_fence_insert BEFORE INSERT ON remote_host_key_handovers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_host_key_handovers_fence_update BEFORE UPDATE ON remote_host_key_handovers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_host_key_handovers_fence_delete BEFORE DELETE ON remote_host_key_handovers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_sessions_fence_insert BEFORE INSERT ON remote_sessions
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_sessions_fence_update BEFORE UPDATE ON remote_sessions
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_remote_sessions_fence_delete BEFORE DELETE ON remote_sessions
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_mobile_connect_links_fence_insert BEFORE INSERT ON mobile_connect_links
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_mobile_connect_links_fence_update BEFORE UPDATE ON mobile_connect_links
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

-- Allow ON DELETE CASCADE from auth_sessions retention on main while still fencing direct deletes.
CREATE TRIGGER host_d1_mobile_connect_links_fence_delete BEFORE DELETE ON mobile_connect_links
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
  AND EXISTS (SELECT 1 FROM auth_sessions WHERE id = OLD.desktop_session_id)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_connections_fence_insert BEFORE INSERT ON company_sign_in_connections
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_connections_fence_update BEFORE UPDATE ON company_sign_in_connections
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_connections_fence_delete BEFORE DELETE ON company_sign_in_connections
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_domains_fence_insert BEFORE INSERT ON company_sign_in_domains
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_domains_fence_update BEFORE UPDATE ON company_sign_in_domains
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_domains_fence_delete BEFORE DELETE ON company_sign_in_domains
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_users_fence_insert BEFORE INSERT ON company_sign_in_users
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_users_fence_update BEFORE UPDATE ON company_sign_in_users
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_company_sign_in_users_fence_delete BEFORE DELETE ON company_sign_in_users
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_slack_workspace_routes_fence_insert BEFORE INSERT ON slack_workspace_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_slack_workspace_routes_fence_update BEFORE UPDATE ON slack_workspace_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_slack_workspace_routes_fence_delete BEFORE DELETE ON slack_workspace_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_discord_guild_routes_fence_insert BEFORE INSERT ON discord_guild_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_discord_guild_routes_fence_update BEFORE UPDATE ON discord_guild_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_discord_guild_routes_fence_delete BEFORE DELETE ON discord_guild_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_telegram_chat_routes_fence_insert BEFORE INSERT ON telegram_chat_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_telegram_chat_routes_fence_update BEFORE UPDATE ON telegram_chat_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_telegram_chat_routes_fence_delete BEFORE DELETE ON telegram_chat_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_telegram_link_codes_fence_insert BEFORE INSERT ON telegram_link_codes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_telegram_link_codes_fence_update BEFORE UPDATE ON telegram_link_codes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_telegram_link_codes_fence_delete BEFORE DELETE ON telegram_link_codes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_webhook_routes_fence_insert BEFORE INSERT ON webhook_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_webhook_routes_fence_update BEFORE UPDATE ON webhook_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_webhook_routes_fence_delete BEFORE DELETE ON webhook_routes
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_servers_fence_insert BEFORE INSERT ON hosted_servers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_servers_fence_update BEFORE UPDATE ON hosted_servers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_servers_fence_delete BEFORE DELETE ON hosted_servers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosting_webhook_deliveries_fence_insert BEFORE INSERT ON hosting_webhook_deliveries
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosting_webhook_deliveries_fence_update BEFORE UPDATE ON hosting_webhook_deliveries
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosting_webhook_deliveries_fence_delete BEFORE DELETE ON hosting_webhook_deliveries
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_operator_hosts_fence_insert BEFORE INSERT ON operator_hosts
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_operator_hosts_fence_update BEFORE UPDATE ON operator_hosts
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_operator_hosts_fence_delete BEFORE DELETE ON operator_hosts
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_server_archives_fence_insert BEFORE INSERT ON hosted_server_archives
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_server_archives_fence_update BEFORE UPDATE ON hosted_server_archives
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_server_archives_fence_delete BEFORE DELETE ON hosted_server_archives
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_pool_refill_lease_fence_insert BEFORE INSERT ON hosted_pool_refill_lease
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_pool_refill_lease_fence_update BEFORE UPDATE ON hosted_pool_refill_lease
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_hosted_pool_refill_lease_fence_delete BEFORE DELETE ON hosted_pool_refill_lease
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_custom_server_offers_fence_insert BEFORE INSERT ON custom_server_offers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_custom_server_offers_fence_update BEFORE UPDATE ON custom_server_offers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_custom_server_offers_fence_delete BEFORE DELETE ON custom_server_offers
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_server_member_limits_fence_insert BEFORE INSERT ON server_member_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_server_member_limits_fence_update BEFORE UPDATE ON server_member_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_server_member_limits_fence_delete BEFORE DELETE ON server_member_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_host_truth_sweep_fence_insert BEFORE INSERT ON host_truth_sweep
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_host_truth_sweep_fence_update BEFORE UPDATE ON host_truth_sweep
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;

CREATE TRIGGER host_d1_host_truth_sweep_fence_delete BEFORE DELETE ON host_truth_sweep
WHEN (SELECT closed = 1 AND bypass = 0 FROM host_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'host_d1_moved');
END;
