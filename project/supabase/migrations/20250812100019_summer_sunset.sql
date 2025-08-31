/*
  # Add Staff Commission Tracking

  1. New Tables
    - Update `staff` table with commission rate
    - Add `commission_transactions` table for tracking commission payments
    - Add staff_id to sales table for transaction tracking

  2. Security
    - Enable RLS on commission_transactions table
    - Add policies for authenticated users

  3. Indexes
    - Add indexes for better query performance
*/

-- Update staff table to include commission rate
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'staff' AND column_name = 'commission_rate'
  ) THEN
    ALTER TABLE staff ADD COLUMN commission_rate numeric(5,2) DEFAULT 0.00;
  END IF;
END $$;

-- Add staff_id to sales table if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales' AND column_name = 'staff_id'
  ) THEN
    ALTER TABLE sales ADD COLUMN staff_id uuid REFERENCES staff(id);
  END IF;
END $$;

-- Create commission_transactions table
CREATE TABLE IF NOT EXISTS commission_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES staff(id),
  sale_id uuid NOT NULL REFERENCES sales(id),
  commission_amount numeric(10,2) NOT NULL,
  commission_rate numeric(5,2) NOT NULL,
  sale_amount numeric(10,2) NOT NULL,
  calculated_at timestamptz DEFAULT now(),
  paid_at timestamptz,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'cancelled'))
);

-- Enable RLS
ALTER TABLE commission_transactions ENABLE ROW LEVEL SECURITY;

-- Add RLS policies
CREATE POLICY "Authenticated users can manage commission transactions"
  ON commission_transactions
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_commission_transactions_staff_id ON commission_transactions(staff_id);
CREATE INDEX IF NOT EXISTS idx_commission_transactions_sale_id ON commission_transactions(sale_id);
CREATE INDEX IF NOT EXISTS idx_commission_transactions_calculated_at ON commission_transactions(calculated_at);
CREATE INDEX IF NOT EXISTS idx_sales_staff_id ON sales(staff_id);

-- Add constraint to ensure commission rate is between 0 and 100
ALTER TABLE staff ADD CONSTRAINT staff_commission_rate_check CHECK (commission_rate >= 0 AND commission_rate <= 100);