-- Create event_requests table
CREATE TABLE IF NOT EXISTS event_requests (
    id SERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    location VARCHAR(100) NOT NULL,
    event_date TIMESTAMP,
    requirements TEXT,
    organization_id INTEGER REFERENCES organizations(id) ON DELETE CASCADE,
    status VARCHAR(20) DEFAULT 'pending', -- pending, approved, rejected
    response TEXT,
    created TIMESTAMP NOT NULL,
    updated TIMESTAMP,
    updated_by INTEGER REFERENCES users(id)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_event_requests_organization_id ON event_requests(organization_id);
CREATE INDEX IF NOT EXISTS idx_event_requests_status ON event_requests(status);
