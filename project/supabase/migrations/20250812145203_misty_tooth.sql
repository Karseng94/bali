/*
  # Add duration field to items table

  1. Changes
    - Add `duration` column to items table with default value
    - Update existing records to have a default duration

  2. Notes
    - Duration is stored in minutes for easy calculation
    - Default duration is set to 60 minutes (1 hour)
*/

-- Add duration column to items table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'duration'
  ) THEN
    ALTER TABLE items ADD COLUMN duration integer DEFAULT 60;
  END IF;
END $$;

-- Update existing items to have default duration if they don't have one
UPDATE items SET duration = 60 WHERE duration IS NULL;