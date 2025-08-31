/*
  # Add outlet association to customers

  1. Changes
    - Add `outlet_id` column to `customers` table
    - Add foreign key constraint to `outlets` table
    - Update existing customers to have null outlet_id (optional association)

  2. Security
    - Maintain existing RLS policies
    - No changes to access control
*/

-- Add outlet_id column to customers table
ALTER TABLE customers 
ADD COLUMN outlet_id uuid REFERENCES outlets(id) ON DELETE SET NULL;

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_customers_outlet_id ON customers(outlet_id);