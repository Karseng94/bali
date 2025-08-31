/*
  # Fix outlet access policy for all users

  1. Security Changes
    - Update RLS policy to allow all authenticated users to view outlets
    - Remove restrictive role-based access for outlet selection
    - Maintain security while allowing outlet selection for all users

  2. Changes
    - Drop existing restrictive policy
    - Create new policy allowing all authenticated users to select outlets
    - Keep other policies intact for insert/update/delete operations
*/

-- Drop the existing restrictive SELECT policy
DROP POLICY IF EXISTS "Users can view outlets based on role and assignment" ON outlets;

-- Create a new policy that allows all authenticated users to view outlets
CREATE POLICY "All authenticated users can view outlets"
  ON outlets
  FOR SELECT
  TO authenticated
  USING (active = true);

-- Verify the policy was created
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual
FROM pg_policies 
WHERE tablename = 'outlets' AND cmd = 'SELECT';