CREATE TABLE community_submissions (
  revision TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  request_id TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  base_revision TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('agent', 'skill', 'app', 'theme', 'dashboard')),
  version TEXT NOT NULL,
  definition TEXT NOT NULL CHECK(json_valid(definition)),
  created_at INTEGER NOT NULL,
  head_sha TEXT NOT NULL,
  blob_sha TEXT NOT NULL,
  pull_number INTEGER UNIQUE,
  status TEXT NOT NULL DEFAULT 'inReview' CHECK(status IN ('inReview', 'changesRequested', 'listed')),
  feedback TEXT,
  checked_at INTEGER NOT NULL DEFAULT 0,
  UNIQUE(owner_user_id, request_id),
  UNIQUE(listing_id, base_revision)
);

CREATE INDEX community_submissions_owner ON community_submissions(owner_user_id, created_at DESC);
CREATE INDEX community_submissions_review ON community_submissions(checked_at) WHERE status = 'inReview';
CREATE UNIQUE INDEX community_submissions_open ON community_submissions(listing_id) WHERE status = 'inReview';
CREATE UNIQUE INDEX community_submissions_first ON community_submissions(owner_user_id, request_hash)
  WHERE base_revision = '' AND status <> 'changesRequested';

CREATE TABLE community_publications (
  listing_id TEXT PRIMARY KEY,
  revision TEXT NOT NULL REFERENCES community_submissions(revision) ON DELETE CASCADE,
  active INTEGER NOT NULL CHECK(active IN (0, 1)),
  verified INTEGER NOT NULL CHECK(verified IN (0, 1)),
  catalog INTEGER NOT NULL CHECK(catalog IN (0, 1)),
  published_at INTEGER NOT NULL,
  sequence INTEGER NOT NULL,
  applied_sequence INTEGER NOT NULL DEFAULT 0,
  attempted_at INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX community_publications_catalog ON community_publications(published_at DESC, listing_id DESC)
  WHERE active = 1 AND catalog = 1;
CREATE INDEX community_publications_delivery ON community_publications(attempted_at)
  WHERE catalog = 0 AND sequence > applied_sequence;

CREATE TRIGGER hide_closed_account_community_listings
AFTER UPDATE OF deleted_at ON users
WHEN NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL
BEGIN
  UPDATE community_publications
  SET active = 0, verified = 0, sequence = sequence + 1, attempted_at = 0
  WHERE active = 1 AND listing_id IN (
    SELECT listing_id FROM community_submissions WHERE owner_user_id = NEW.id
  );
  UPDATE community_submissions
  SET definition = json_set(definition, '$.creator', 'OpenBot user'), feedback = NULL,
      status = CASE WHEN status = 'inReview' THEN 'changesRequested' ELSE status END
  WHERE owner_user_id = NEW.id;
END;
