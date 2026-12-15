ALTER TABLE hosted_servers ADD COLUMN delivery_host TEXT;
CREATE UNIQUE INDEX hosted_servers_delivery_host ON hosted_servers(delivery_host)
WHERE delivery_host IS NOT NULL AND desired_state = 'running' AND observed_state = 'awaiting_payment';
