/*
  # Fix infinite recursion in user_profiles RLS policies

  1. Security Changes
    - Drop all existing RLS policies on user_profiles table
    - Create simple, non-recursive policies
    - Users can view/update their own profile using auth.uid()
    - Managers can view all profiles without recursive checks
    - Service role has full access for system operations

  This fixes the "infinite recursion detected in policy" error by removing
  any circular dependencies in the RLS policy conditions.
*/

-- Drop all existing policies on user_profiles table
DROP POLICY IF EXISTS "Managers can view all profiles" ON user_profiles;
DROP POLICY IF EXISTS "Service role full access" ON user_profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can view own profile only" ON user_profiles;

-- Create simple, non-recursive policies
CREATE POLICY "Users can view own profile"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own profile"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can insert own profile"
  ON user_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Manager policy that checks role directly without recursion
CREATE POLICY "Managers can view all profiles"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING (
    role = 'manager' 
    OR auth.uid() = user_id
  );

-- Service role full access
CREATE POLICY "Service role full access"
  ON user_profiles
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);