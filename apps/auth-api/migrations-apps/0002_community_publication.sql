ALTER TABLE marketplace_agents ADD COLUMN community_sequence INTEGER NOT NULL DEFAULT 0 CHECK(community_sequence >= 0);
ALTER TABLE marketplace_skills ADD COLUMN community_sequence INTEGER NOT NULL DEFAULT 0 CHECK(community_sequence >= 0);
