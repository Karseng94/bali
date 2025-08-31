/*
  # Fix RLS policy for sales table to handle user roles properly

  1. Security Changes
    - Drop existing restrictive INSERT policy that's causing violations
    - Create new INSERT policy that properly handles manager and admin roles
    - Managers get full access to insert sales for any outlet
    - Admins can insert sales for their assigned outlet or any outlet if no assignment
    - Maintains security by requiring authentication

  2. Policy Logic
    - Managers: Can insert sales for any outlet (full access)
    - Admins: Can insert sales if they have no outlet assignment OR if the sale is for their assigned outlet
    - All users must be authenticated and have an active profile
*/

-- Drop the existing restrictive INSERT policy
DROP POLICY IF EXISTS "Allow authenticated users to create sales" ON sales;

-- Create a new INSERT policy that properly handles user roles
CREATE POLICY "Users can insert sales based on role and outlet access"
  ON sales
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.user_id = auth.uid()
        AND up.active = true
        AND (
          -- Managers can insert sales for any outlet
          up.role = 'manager'
          OR
          -- Admins can insert sales if they have no outlet assignment
          -- OR if the sale is for their assigned outlet
          (up.role = 'admin' AND (
            up.assigned_outlet_id IS NULL
            OR up.assigned_outlet_id = sales.outlet_id
          ))
        )
    )
  );