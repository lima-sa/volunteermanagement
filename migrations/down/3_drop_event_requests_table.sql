-- Drop indexes
DROP INDEX IF EXISTS idx_event_requests_organization_id;
DROP INDEX IF EXISTS idx_event_requests_status;

-- Drop table
DROP TABLE IF EXISTS event_requests;
