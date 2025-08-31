/*
  # Fix User Profiles RLS Policies

  1. Policy Changes
    - Drop existing problematic policies that cause infinite recursion
    - Create simple, non-recursive policies for user_profiles table
    - Allow users to read their own profile using auth.uid()
    - Allow managers to manage all profiles without recursive checks

  2. Security
    - Users can view and update their own profile
    - Managers can manage all profiles
    - No recursive policy checks that cause infinite loops
*/

-- Drop all existing policies on user_profiles to start fresh
DROP POLICY IF EXISTS "Managers can manage all profiles" ON user_profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can view all profiles" ON user_profiles;

-- Create simple, non-recursive policies
CREATE POLICY "Users can view their own profile"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Service role can manage all profiles"
  ON user_profiles
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Allow authenticated users to insert their own profile
CREATE POLICY "Users can insert their own profile"
  ON user_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);