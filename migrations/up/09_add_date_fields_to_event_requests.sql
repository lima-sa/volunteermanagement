-- Add start_date and end_date fields to event_requests table
ALTER TABLE event_requests ADD COLUMN IF NOT EXISTS start_date TIMESTAMP;
ALTER TABLE event_requests ADD COLUMN IF NOT EXISTS end_date TIMESTAMP;

-- Migrate existing data - set start_date equal to event_date and end_date equal to event_date + 1 day
UPDATE event_requests SET start_date = event_date WHERE start_date IS NULL AND event_date IS NOT NULL;
UPDATE event_requests SET end_date = event_date + INTERVAL '1 day' WHERE end_date IS NULL AND event_date IS NOT NULL;