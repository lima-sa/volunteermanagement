ALTER TABLE event_requests
ALTER COLUMN required_skills DROP DEFAULT,
ALTER COLUMN required_skills TYPE TEXT USING NULL;