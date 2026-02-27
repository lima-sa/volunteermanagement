-- Remove start_date and end_date fields from event_requests table
ALTER TABLE event_requests DROP COLUMN IF EXISTS start_date;
ALTER TABLE event_requests DROP COLUMN IF EXISTS end_date;