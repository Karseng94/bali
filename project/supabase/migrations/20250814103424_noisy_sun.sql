/*
  # Fix sales table RLS policy for INSERT operations

  1. Changes
    - Drop existing restrictive INSERT policy
    - Create new policy allowing authenticated users to insert sales records

  2. Security
    - Requires user authentication (auth.uid() IS NOT NULL)
    - Allows any authenticated user to create sales records
*/

-- Drop the existing restrictive INSERT policy
DROP POLICY IF EXISTS "Users with admin or manager roles can insert sales" ON sales;

-- Create a new policy that allows authenticated users to insert sales
CREATE POLICY "Authenticated users can insert sales"
  ON sales
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);