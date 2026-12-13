ALTER TABLE marketplace_skills ADD COLUMN source_json TEXT;
ALTER TABLE marketplace_skills ADD COLUMN recommended INTEGER NOT NULL DEFAULT 0;
ALTER TABLE marketplace_skills ADD COLUMN recommended_rank INTEGER;
ALTER TABLE marketplace_skills ADD COLUMN tags_json TEXT;
ALTER TABLE marketplace_skills ADD COLUMN audit_source TEXT;
ALTER TABLE marketplace_skills ADD COLUMN audited_at INTEGER;
ALTER TABLE marketplace_skills ADD COLUMN retired_at INTEGER;
CREATE INDEX IF NOT EXISTS marketplace_skills_recommended ON marketplace_skills(recommended, recommended_rank);
