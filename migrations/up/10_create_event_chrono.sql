-- Create event_chronology table
CREATE TABLE IF NOT EXISTS event_chronology (
    id SERIAL PRIMARY KEY,
    event_id INTEGER REFERENCES event_requests(id) ON DELETE CASCADE,
    actual_start_date DATE NOT NULL,
    actual_end_date DATE NOT NULL,
    actual_start_time TIME NOT NULL,
    actual_end_time TIME NOT NULL,
    actual_volunteers_count INTEGER DEFAULT 0,
    status VARCHAR(50) DEFAULT 'completed', -- completed, cancelled, postponed
    notes TEXT,
    created TIMESTAMP NOT NULL DEFAULT NOW(),
    updated TIMESTAMP,
    created_by INTEGER REFERENCES users(id)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_event_chronology_event_id ON event_chronology(event_id);

-- Create event_attendance table to track which volunteers attended
CREATE TABLE IF NOT EXISTS event_attendance (
    id SERIAL PRIMARY KEY,
    chronology_id INTEGER REFERENCES event_chronology(id) ON DELETE CASCADE,
    volunteer_id INTEGER REFERENCES volunteers(id) ON DELETE CASCADE,
    attended BOOLEAN DEFAULT FALSE,
    attendance_confirmed_at TIMESTAMP,
    notes TEXT,
    created TIMESTAMP NOT NULL DEFAULT NOW(),
    updated TIMESTAMP
);

-- Create indexes for event_attendance
CREATE INDEX IF NOT EXISTS idx_event_attendance_chronology_id ON event_attendance(chronology_id);
CREATE INDEX IF NOT EXISTS idx_event_attendance_volunteer_id ON event_attendance(volunteer_id);

-- Enhance volunteer_reviews table to link with events
ALTER TABLE volunteer_reviews ADD COLUMN IF NOT EXISTS event_id INTEGER REFERENCES event_requests(id);
CREATE INDEX IF NOT EXISTS idx_volunteer_reviews_event_id ON volunteer_reviews(event_id);