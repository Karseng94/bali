/*
  # Complete fix for user_profiles RLS infinite recursion

  This migration completely removes all existing policies that cause infinite recursion
  and creates simple, safe policies for the user_profiles table.

  ## Changes
  1. Drop all existing policies on user_profiles table
  2. Create simple, non-recursive policies
  3. Ensure no circular dependencies

  ## Security
  - Users can only access their own profile data
  - Service role has full access for system operations
*/

-- Drop all existing policies on user_profiles table to start fresh
DROP POLICY IF EXISTS "Allow profile management" ON user_profiles;
DROP POLICY IF EXISTS "Service role can manage all profiles" ON user_profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can view their own profile" ON user_profiles;

-- Create simple, non-recursive policies
CREATE POLICY "Users can view own profile"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own profile"
  ON user_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own profile"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Service role needs full access for system operations
CREATE POLICY "Service role full access"
  ON user_profiles
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);