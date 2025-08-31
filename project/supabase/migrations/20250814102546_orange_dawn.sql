/*
  # Fix RLS policy for sales table INSERT operations

  1. Policy Changes
    - Drop the existing restrictive INSERT policy for sales table
    - Create a new simple policy that allows all authenticated users to insert sales records
  
  2. Security
    - Maintains authentication requirement
    - Allows POS system to function properly
    - Resolves "new row violates row-level security policy" error
*/

-- Drop the existing INSERT policy that's causing issues
DROP POLICY IF EXISTS "Authenticated users can insert sales" ON sales;

-- Create a new simple policy for authenticated users to insert sales
CREATE POLICY "Allow authenticated users to create sales"
  ON sales
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);