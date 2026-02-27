-- Remove required_skills from projects table
ALTER TABLE projects DROP COLUMN IF EXISTS required_skills;