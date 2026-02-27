-- Add verified_by column to organizations table
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS verified_by INTEGER REFERENCES users(id);
