/*
  # Fix sales table INSERT policy

  1. Security Changes
    - Drop existing restrictive INSERT policy that's blocking transactions
    - Create new INSERT policy allowing authenticated users with admin or manager roles
    - Policy checks user_profiles table for proper role authorization

  2. Policy Logic
    - Allows INSERT if user exists in user_profiles with 'admin' or 'manager' role
    - Ensures user profile is active
    - Maintains security by requiring authentication and role verification
*/

-- Drop existing INSERT policy that's causing violations
DROP POLICY IF EXISTS "Authenticated users can insert sales" ON sales;

-- Create new INSERT policy for users with appropriate roles
CREATE POLICY "Users with admin or manager roles can insert sales"
  ON sales
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 
      FROM public.user_profiles 
      WHERE user_id = auth.uid() 
        AND (role = 'admin' OR role = 'manager') 
        AND active = true
    )
  );