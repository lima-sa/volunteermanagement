-- Add moderator_message column to projects table
ALTER TABLE projects ADD COLUMN IF NOT EXISTS moderator_message TEXT;