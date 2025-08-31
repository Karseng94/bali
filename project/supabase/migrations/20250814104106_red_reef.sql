/*
  # Fix commission transactions RLS policy

  1. Security
    - Enable RLS on `commission_transactions` table (if not already enabled)
    - Add policy for authenticated users to insert commission transactions
    - Add policy for authenticated users to read commission transactions
    - Add policy for authenticated users to update commission transactions
*/

-- Ensure RLS is enabled on commission_transactions table
ALTER TABLE commission_transactions ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist to avoid conflicts
DROP POLICY IF EXISTS "Authenticated users can insert commission transactions" ON commission_transactions;
DROP POLICY IF EXISTS "Authenticated users can read commission transactions" ON commission_transactions;
DROP POLICY IF EXISTS "Authenticated users can update commission transactions" ON commission_transactions;

-- Create policy to allow authenticated users to insert commission transactions
CREATE POLICY "Authenticated users can insert commission transactions"
  ON commission_transactions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

-- Create policy to allow authenticated users to read commission transactions
CREATE POLICY "Authenticated users can read commission transactions"
  ON commission_transactions
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Create policy to allow authenticated users to update commission transactions
CREATE POLICY "Authenticated users can update commission transactions"
  ON commission_transactions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);