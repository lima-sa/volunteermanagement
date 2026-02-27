-- Add new fields to event_requests table
ALTER TABLE event_requests ADD COLUMN IF NOT EXISTS required_people INTEGER DEFAULT 1;
ALTER TABLE event_requests ADD COLUMN IF NOT EXISTS required_skills TEXT[];
ALTER TABLE event_requests ADD COLUMN IF NOT EXISTS gender_preference VARCHAR(20);
