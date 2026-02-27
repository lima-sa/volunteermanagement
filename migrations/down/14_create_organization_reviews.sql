-- Drop constraint first
ALTER TABLE organization_reviews DROP CONSTRAINT IF EXISTS organization_reviews_volunteer_org_event_key;

-- Drop indexes
DROP INDEX IF EXISTS idx_organization_reviews_volunteer_id;
DROP INDEX IF EXISTS idx_organization_reviews_organization_id;
DROP INDEX IF EXISTS idx_organization_reviews_event_id;
DROP INDEX IF EXISTS idx_organization_reviews_rating;

-- Remove columns
ALTER TABLE organization_reviews DROP COLUMN IF EXISTS event_id;
ALTER TABLE organization_reviews DROP COLUMN IF EXISTS updated;