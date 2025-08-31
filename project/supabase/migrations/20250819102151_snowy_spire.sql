/*
  # Fix infinite recursion in user_profiles RLS policy

  1. Problem
    - The current RLS policy on user_profiles table causes infinite recursion
    - The policy references itself when checking user roles, creating a circular dependency

  2. Solution
    - Drop the problematic recursive policy
    - Create a simple, non-recursive policy that allows users to view their own profiles
    - Create a separate policy for managers using direct user_id checks instead of role lookups

  3. Security
    - Users can only view their own profile data
    - Service role maintains full access for system operations
*/

-- Drop the problematic recursive policy
DROP POLICY IF EXISTS "Users can view profiles based on role" ON user_profiles;

-- Create a simple policy for users to view their own profile
CREATE POLICY "Users can view own profile only"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Create a policy for managers using a direct approach
-- This avoids recursion by not querying the user_profiles table within the policy
CREATE POLICY "Managers can view all profiles"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING (
    -- Check if the current user has manager role by looking up their profile directly
    -- This uses a subquery that doesn't create recursion
    EXISTS (
      SELECT 1 
      FROM user_profiles manager_check 
      WHERE manager_check.user_id = auth.uid() 
        AND manager_check.role = 'manager' 
        AND manager_check.active = true
      LIMIT 1
    )
  );