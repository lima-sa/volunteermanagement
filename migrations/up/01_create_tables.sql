-- Create the database (run this separately if needed)
-- CREATE DATABASE volunteering;

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL, -- admin, moderator, volunteer, organization
    active BOOLEAN DEFAULT true,
    created TIMESTAMP NOT NULL,
    updated TIMESTAMP NOT NULL
);

-- Volunteers table
CREATE TABLE IF NOT EXISTS volunteers (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    email VARCHAR(100),
    phone VARCHAR(20),
    location VARCHAR(100),
    skills JSONB DEFAULT '[]',
    interests JSONB DEFAULT '[]',
    created TIMESTAMP NOT NULL,
    updated TIMESTAMP NOT NULL
);

-- Organizations table
CREATE TABLE IF NOT EXISTS organizations (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    phone VARCHAR(20),
    description TEXT,
    website VARCHAR(255),
    location VARCHAR(100),
    verified BOOLEAN DEFAULT false,
    created TIMESTAMP NOT NULL,
    updated TIMESTAMP NOT NULL
);

-- Projects table
CREATE TABLE IF NOT EXISTS projects (
    id SERIAL PRIMARY KEY,
    organization_id INTEGER REFERENCES organizations(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    location VARCHAR(100),
    category VARCHAR(50),
    start_date TIMESTAMP,
    end_date TIMESTAMP,
    requirements TEXT,
    volunteers_required INTEGER DEFAULT 1,
    verified BOOLEAN DEFAULT false,
    created TIMESTAMP NOT NULL,
    updated TIMESTAMP NOT NULL
);

-- Applications table
CREATE TABLE IF NOT EXISTS applications (
    id SERIAL PRIMARY KEY,
    volunteer_id INTEGER REFERENCES volunteers(id) ON DELETE CASCADE,
    project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
    status VARCHAR(20) DEFAULT 'pending', -- pending, approved, rejected, cancelled, completed
    message TEXT,
    created TIMESTAMP NOT NULL,
    updated TIMESTAMP NOT NULL
);

-- Organization reviews (left by volunteers)
CREATE TABLE IF NOT EXISTS organization_reviews (
    id SERIAL PRIMARY KEY,
    volunteer_id INTEGER REFERENCES volunteers(id) ON DELETE CASCADE,
    organization_id INTEGER REFERENCES organizations(id) ON DELETE CASCADE,
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created TIMESTAMP NOT NULL,
    UNIQUE (volunteer_id, organization_id)
);

-- Volunteer reviews (left by organizations)
CREATE TABLE IF NOT EXISTS volunteer_reviews (
    id SERIAL PRIMARY KEY,
    organization_id INTEGER REFERENCES organizations(id) ON DELETE CASCADE,
    volunteer_id INTEGER REFERENCES volunteers(id) ON DELETE CASCADE,
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created TIMESTAMP NOT NULL,
    UNIQUE (organization_id, volunteer_id)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_volunteers_user_id ON volunteers(user_id);
CREATE INDEX IF NOT EXISTS idx_organizations_user_id ON organizations(user_id);
CREATE INDEX IF NOT EXISTS idx_organizations_verified ON organizations(verified);
CREATE INDEX IF NOT EXISTS idx_projects_organization_id ON projects(organization_id);
CREATE INDEX IF NOT EXISTS idx_projects_verified ON projects(verified);
CREATE INDEX IF NOT EXISTS idx_projects_category ON projects(category);
CREATE INDEX IF NOT EXISTS idx_projects_location ON projects(location);
CREATE INDEX IF NOT EXISTS idx_applications_volunteer_id ON applications(volunteer_id);
CREATE INDEX IF NOT EXISTS idx_applications_project_id ON applications(project_id);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);
