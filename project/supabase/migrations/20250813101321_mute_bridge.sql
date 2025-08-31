/*
  # Add Customer Deletion Permission Rules

  1. Security Changes
    - Update RLS policy on customers table to restrict DELETE operations
    - Only Manager role users can delete customer records
    - All other roles (Admin, Staff, Cashier) are blocked from deletion

  2. Policy Details
    - DELETE policy checks user_profiles table for Manager role
    - Ensures user is active and has Manager permissions
    - Provides database-level security enforcement
*/

-- Update the existing customers RLS policy to restrict DELETE operations
DROP POLICY IF EXISTS "Authenticated users can manage customers" ON customers;

-- Create separate policies for different operations
CREATE POLICY "Users can view customers"
  ON customers
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert customers"
  ON customers
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update customers"
  ON customers
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Restrict DELETE to Manager role only
CREATE POLICY "Only managers can delete customers"
  ON customers
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.user_id = auth.uid()
        AND up.role = 'manager'
        AND up.active = true
    )
  );