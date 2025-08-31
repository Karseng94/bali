/*
  # Fix user_profiles RLS policy for User Management

  1. Problem
    - Current RLS policy only allows users to view their own profile
    - This prevents managers from viewing all user profiles in User Management
    - Causes "Failed to fetch" errors when trying to load user list

  2. Solution
    - Drop existing restrictive SELECT policy
    - Create new policy allowing users to view own profile
    - Allow managers to view all profiles for user management functionality

  3. Security
    - Users can still only view their own profile
    - Managers get access to all profiles as required for user management
    - Maintains proper role-based access control
*/

-- Drop the existing restrictive SELECT policy
DROP POLICY IF EXISTS "Users can view their own profile" ON user_profiles;

-- Create new SELECT policy that allows managers to view all profiles
CREATE POLICY "Users can view profiles based on role"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING (
    -- Users can always view their own profile
    auth.uid() = user_id
    OR
    -- Managers can view all profiles
    EXISTS (
      SELECT 1 FROM user_profiles manager_profile
      WHERE manager_profile.user_id = auth.uid()
        AND manager_profile.role = 'manager'
        AND manager_profile.active = true
    )
  );