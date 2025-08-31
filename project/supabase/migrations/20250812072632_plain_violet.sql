/*
  # Add outlet support to transactions and walk-ins

  1. New Tables
    - `walk_ins` table for recording customer visits
      - `id` (uuid, primary key)
      - `outlet_id` (uuid, foreign key to outlets)
      - `customer_id` (uuid, optional foreign key to customers)
      - `customer_name` (text, for walk-ins not in system)
      - `customer_phone` (text, optional)
      - `service_product` (text, what they came for)
      - `staff_id` (uuid, foreign key to staff)
      - `notes` (text, optional)
      - `timestamp` (timestamptz)

  2. Schema Updates
    - Add `outlet_id` to sales table
    - Add `staff_id` to sales table for tracking who made the sale

  3. Security
    - Enable RLS on walk_ins table
    - Add policies for authenticated users
*/

-- Add outlet_id and staff_id to sales table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales' AND column_name = 'outlet_id'
  ) THEN
    ALTER TABLE sales ADD COLUMN outlet_id uuid REFERENCES outlets(id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales' AND column_name = 'staff_id'
  ) THEN
    ALTER TABLE sales ADD COLUMN staff_id uuid REFERENCES staff(id);
  END IF;
END $$;

-- Create walk_ins table
CREATE TABLE IF NOT EXISTS walk_ins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id uuid NOT NULL REFERENCES outlets(id),
  customer_id uuid REFERENCES customers(id),
  customer_name text,
  customer_phone text,
  service_product text NOT NULL,
  staff_id uuid REFERENCES staff(id),
  notes text,
  timestamp timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE walk_ins ENABLE ROW LEVEL SECURITY;

-- Add policies
CREATE POLICY "Authenticated users can manage walk_ins"
  ON walk_ins
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_walk_ins_outlet_id ON walk_ins(outlet_id);
CREATE INDEX IF NOT EXISTS idx_walk_ins_timestamp ON walk_ins(timestamp);
CREATE INDEX IF NOT EXISTS idx_sales_outlet_id ON sales(outlet_id);
CREATE INDEX IF NOT EXISTS idx_sales_staff_id ON sales(staff_id);