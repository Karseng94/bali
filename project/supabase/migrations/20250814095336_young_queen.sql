/*
  # Fix sales table RLS policy for POS transactions

  1. Security Changes
    - Update RLS policy for sales table to allow INSERT operations for authenticated users
    - Ensure users can insert sales for their assigned outlet or if they are managers
    - Maintain existing SELECT/UPDATE/DELETE restrictions based on role and outlet access

  2. Changes Made
    - Drop existing restrictive policy
    - Create separate policies for different operations (INSERT, SELECT, UPDATE, DELETE)
    - Allow INSERT for authenticated users with proper outlet access
*/

-- Drop the existing overly restrictive policy
DROP POLICY IF EXISTS "Users can manage sales based on role and outlet access" ON sales;

-- Create separate policies for better control

-- Allow INSERT for authenticated users (they can create sales for any outlet they have access to)
CREATE POLICY "Users can insert sales"
  ON sales
  FOR INSERT
  TO authenticated
  WITH CHECK (
    CASE
      -- Managers can insert sales for any outlet
      WHEN (EXISTS ( SELECT 1
         FROM user_profiles up
        WHERE ((up.user_id = auth.uid()) AND (up.role = 'manager'::text) AND (up.active = true)))) THEN true
      -- Admins can insert sales for their assigned outlet
      WHEN (EXISTS ( SELECT 1
         FROM user_profiles up
        WHERE ((up.user_id = auth.uid()) AND (up.role = 'admin'::text) AND (up.active = true) AND (up.assigned_outlet_id = sales.outlet_id)))) THEN true
      -- Default: no access
      ELSE false
    END
  );

-- Allow SELECT based on role and outlet access
CREATE POLICY "Users can view sales based on role and outlet access"
  ON sales
  FOR SELECT
  TO authenticated
  USING (
    CASE
      -- Managers can view all sales
      WHEN (EXISTS ( SELECT 1
         FROM user_profiles up
        WHERE ((up.user_id = auth.uid()) AND (up.role = 'manager'::text) AND (up.active = true)))) THEN true
      -- Admins can view sales for their assigned outlet
      WHEN (EXISTS ( SELECT 1
         FROM user_profiles up
        WHERE ((up.user_id = auth.uid()) AND (up.role = 'admin'::text) AND (up.active = true) AND (up.assigned_outlet_id = sales.outlet_id)))) THEN true
      -- Default: no access
      ELSE false
    END
  );

-- Allow UPDATE based on role and outlet access
CREATE POLICY "Users can update sales based on role and outlet access"
  ON sales
  FOR UPDATE
  TO authenticated
  USING (
    CASE
      -- Managers can update all sales
      WHEN (EXISTS ( SELECT 1
         FROM user_profiles up
        WHERE ((up.user_id = auth.uid()) AND (up.role = 'manager'::text) AND (up.active = true)))) THEN true
      -- Admins can update sales for their assigned outlet
      WHEN (EXISTS ( SELECT 1
         FROM user_profiles up
        WHERE ((up.user_id = auth.uid()) AND (up.role = 'admin'::text) AND (up.active = true) AND (up.assigned_outlet_id = sales.outlet_id)))) THEN true
      -- Default: no access
      ELSE false
    END
  )
  WITH CHECK (
    CASE
      -- Managers can update all sales
      WHEN (EXISTS ( SELECT 1
         FROM user_profiles up
        WHERE ((up.user_id = auth.uid()) AND (up.role = 'manager'::text) AND (up.active = true)))) THEN true
      -- Admins can update sales for their assigned outlet
      WHEN (EXISTS ( SELECT 1
         FROM user_profiles up
        WHERE ((up.user_id = auth.uid()) AND (up.role = 'admin'::text) AND (up.active = true) AND (up.assigned_outlet_id = sales.outlet_id)))) THEN true
      -- Default: no access
      ELSE false
    END
  );

-- Allow DELETE based on role and outlet access
CREATE POLICY "Users can delete sales based on role and outlet access"
  ON sales
  FOR DELETE
  TO authenticated
  USING (
    CASE
      -- Managers can delete all sales
      WHEN (EXISTS ( SELECT 1
         FROM user_profiles up
        WHERE ((up.user_id = auth.uid()) AND (up.role = 'manager'::text) AND (up.active = true)))) THEN true
      -- Admins can delete sales for their assigned outlet
      WHEN (EXISTS ( SELECT 1
         FROM user_profiles up
        WHERE ((up.user_id = auth.uid()) AND (up.role = 'admin'::text) AND (up.active = true) AND (up.assigned_outlet_id = sales.outlet_id)))) THEN true
      -- Default: no access
      ELSE false
    END
  );