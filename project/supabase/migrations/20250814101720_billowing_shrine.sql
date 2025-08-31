/*
  # Fix RLS Policy for Sales Table

  1. Policy Updates
    - Update the INSERT policy for sales table to allow authenticated users to insert sales
    - Ensure the policy checks are consistent with user roles and outlet assignments
    - Allow managers to insert sales for any outlet
    - Allow admins to insert sales for their assigned outlet or any outlet if no assignment

  2. Security
    - Maintain proper access control based on user roles
    - Ensure outlet-based restrictions are properly enforced for admin users
*/

-- Drop existing INSERT policy for sales
DROP POLICY IF EXISTS "Users can insert sales" ON sales;

-- Create new INSERT policy that properly handles user roles and outlet assignments
CREATE POLICY "Users can insert sales based on role and outlet access"
  ON sales
  FOR INSERT
  TO authenticated
  WITH CHECK (
    CASE
      -- Managers can insert sales for any outlet
      WHEN (EXISTS (
        SELECT 1 FROM user_profiles up
        WHERE up.user_id = auth.uid() 
        AND up.role = 'manager' 
        AND up.active = true
      )) THEN true
      -- Admins can insert sales for their assigned outlet, or any outlet if no assignment
      WHEN (EXISTS (
        SELECT 1 FROM user_profiles up
        WHERE up.user_id = auth.uid() 
        AND up.role = 'admin' 
        AND up.active = true 
        AND (up.assigned_outlet_id IS NULL OR up.assigned_outlet_id = outlet_id)
      )) THEN true
      ELSE false
    END
  );