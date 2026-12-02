CREATE TABLE operator_hosts_next (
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
);

INSERT INTO operator_hosts_next (host_id, location, product, added_at, removed_at, assign_token_hash, seen_at)
SELECT host_id, location, product, added_at, removed_at, assign_token_hash, seen_at FROM operator_hosts;

DROP TABLE operator_hosts;

ALTER TABLE operator_hosts_next RENAME TO operator_hosts;
