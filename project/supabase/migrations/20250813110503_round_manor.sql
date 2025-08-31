/*
  # Add assigned_staff_id column to sale_items table

  1. New Columns
    - `assigned_staff_id` (uuid, nullable) - References staff member assigned to this sale item
  
  2. Changes
    - Add foreign key constraint to staff table
    - Add index for better query performance
  
  3. Security
    - No RLS changes needed as sale_items already has proper policies
*/

-- Add assigned_staff_id column to sale_items table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sale_items' AND column_name = 'assigned_staff_id'
  ) THEN
    ALTER TABLE sale_items ADD COLUMN assigned_staff_id uuid;
  END IF;
END $$;

-- Add foreign key constraint to staff table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'sale_items_assigned_staff_id_fkey'
  ) THEN
    ALTER TABLE sale_items 
    ADD CONSTRAINT sale_items_assigned_staff_id_fkey 
    FOREIGN KEY (assigned_staff_id) REFERENCES staff(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Add index for better query performance
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE indexname = 'idx_sale_items_assigned_staff_id'
  ) THEN
    CREATE INDEX idx_sale_items_assigned_staff_id ON sale_items(assigned_staff_id);
  END IF;
END $$;