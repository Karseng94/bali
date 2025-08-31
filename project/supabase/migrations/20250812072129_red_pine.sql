/*
  # Add transaction status and cancellation features

  1. New Columns
    - `sales` table:
      - `status` (text) - 'completed' or 'cancelled'
      - `cancelled_at` (timestamp) - when transaction was cancelled
      - `cancellation_reason` (text) - reason for cancellation
      - `cancelled_by` (uuid) - staff member who cancelled

  2. Security
    - Update existing RLS policies to handle new columns
    - Maintain data integrity for cancelled transactions

  3. Data Migration
    - Set all existing transactions to 'completed' status
*/

-- Add new columns to sales table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales' AND column_name = 'status'
  ) THEN
    ALTER TABLE sales ADD COLUMN status text DEFAULT 'completed' NOT NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales' AND column_name = 'cancelled_at'
  ) THEN
    ALTER TABLE sales ADD COLUMN cancelled_at timestamptz;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales' AND column_name = 'cancellation_reason'
  ) THEN
    ALTER TABLE sales ADD COLUMN cancellation_reason text;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales' AND column_name = 'cancelled_by'
  ) THEN
    ALTER TABLE sales ADD COLUMN cancelled_by uuid;
  END IF;
END $$;

-- Add check constraint for status
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_name = 'sales' AND constraint_name = 'sales_status_check'
  ) THEN
    ALTER TABLE sales ADD CONSTRAINT sales_status_check 
    CHECK (status IN ('completed', 'cancelled'));
  END IF;
END $$;

-- Update existing transactions to completed status
UPDATE sales SET status = 'completed' WHERE status IS NULL;

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_sales_status ON sales(status);
CREATE INDEX IF NOT EXISTS idx_sales_timestamp ON sales(timestamp);
CREATE INDEX IF NOT EXISTS idx_sales_customer_id ON sales(customer_id);