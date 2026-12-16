ALTER TABLE users ADD COLUMN analytics_region_default INTEGER CHECK (analytics_region_default IN (0, 1));
