-- Add verified_by column to projects table
ALTER TABLE projects ADD COLUMN IF NOT EXISTS verified_by INTEGER REFERENCES users(id);
