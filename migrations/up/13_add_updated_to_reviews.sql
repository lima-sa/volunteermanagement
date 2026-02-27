-- Add updated column to volunteer_reviews if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT FROM information_schema.columns 
        WHERE table_name = 'volunteer_reviews' AND column_name = 'updated'
    ) THEN
        ALTER TABLE volunteer_reviews ADD COLUMN updated TIMESTAMP;
    END IF;
END $$;