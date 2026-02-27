-- Add required_skills to projects table
ALTER TABLE projects ADD COLUMN IF NOT EXISTS required_skills TEXT[];