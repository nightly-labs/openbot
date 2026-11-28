CREATE INDEX IF NOT EXISTS auth_sessions_revoked_at ON auth_sessions(revoked_at) WHERE revoked_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS team_auth_tickets_consumed_at ON team_auth_tickets(consumed_at) WHERE consumed_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS watch_sessions_revoked_at ON watch_sessions(revoked_at) WHERE revoked_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS mobile_connect_links_revoked_at ON mobile_connect_links(revoked_at) WHERE revoked_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS server_claims_redeemed_at ON server_claims(redeemed_at) WHERE redeemed_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS company_sign_in_codes_redeemed_at ON company_sign_in_codes(redeemed_at) WHERE redeemed_at IS NOT NULL;
