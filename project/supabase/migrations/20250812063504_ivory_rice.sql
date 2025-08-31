/*
  # Add total_spent column to customers table

  1. Changes
    - Add `total_spent` column to customers table with default value 0
    - Update existing customers to have 0 total_spent

  2. Security
    - No changes to RLS policies needed
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'customers' AND column_name = 'total_spent'
  ) THEN
    ALTER TABLE customers ADD COLUMN total_spent numeric DEFAULT 0;
  END IF;
END $$;