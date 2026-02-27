-- Добавляем колонки в существующую таблицу organization_reviews
-- Add columns to existing organization_reviews table

-- Добавляем колонку event_id, если её не существует
-- Add event_id column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT FROM information_schema.columns 
        WHERE table_name = 'organization_reviews' AND column_name = 'event_id'
    ) THEN
        ALTER TABLE organization_reviews 
        ADD COLUMN event_id INTEGER REFERENCES event_requests(id) ON DELETE CASCADE;
    END IF;
END
$$;

-- Добавляем колонку updated, если её не существует
-- Add updated column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT FROM information_schema.columns 
        WHERE table_name = 'organization_reviews' AND column_name = 'updated'
    ) THEN
        ALTER TABLE organization_reviews 
        ADD COLUMN updated TIMESTAMP;
    END IF;
END
$$;

-- Добавляем ограничение уникальности (если есть event_id)
-- Add uniqueness constraint (if event_id exists)
DO $$
BEGIN
    IF EXISTS (
        SELECT FROM information_schema.columns 
        WHERE table_name = 'organization_reviews' AND column_name = 'event_id'
    ) AND NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'organization_reviews_volunteer_org_event_key'
    ) THEN
        ALTER TABLE organization_reviews
        ADD CONSTRAINT organization_reviews_volunteer_org_event_key
        UNIQUE (volunteer_id, organization_id, event_id);
    END IF;
END
$$;

-- Создаем индексы для улучшения производительности поиска
-- Create indexes to improve search performance
CREATE INDEX IF NOT EXISTS idx_organization_reviews_volunteer_id ON organization_reviews(volunteer_id);
CREATE INDEX IF NOT EXISTS idx_organization_reviews_organization_id ON organization_reviews(organization_id);
CREATE INDEX IF NOT EXISTS idx_organization_reviews_event_id ON organization_reviews(event_id);
CREATE INDEX IF NOT EXISTS idx_organization_reviews_rating ON organization_reviews(rating);