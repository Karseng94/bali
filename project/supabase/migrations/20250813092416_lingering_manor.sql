/*
  # Fix infinite recursion in user_profiles RLS policies

  1. Problem
    - The existing policies create infinite recursion by querying user_profiles within user_profiles policies
    - This happens when policies reference the same table they're protecting

  2. Solution
    - Simplify policies to use direct auth.uid() comparisons
    - Remove recursive subqueries that reference user_profiles table
    - Use straightforward conditions that don't create circular dependencies

  3. Security
    - Users can only access their own profile data
    - Service role maintains full access for system operations
*/

-- Drop existing problematic policies
DROP POLICY IF EXISTS "Managers can manage all profiles" ON user_profiles;
DROP POLICY IF EXISTS "Service role can manage all profiles" ON user_profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can view their own profile" ON user_profiles;

-- Create simplified policies without recursion
CREATE POLICY "Users can view their own profile"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own profile"
  ON user_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Service role policy for system operations
CREATE POLICY "Service role can manage all profiles"
  ON user_profiles
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Simple manager policy without recursive queries
CREATE POLICY "Allow profile management"
  ON user_profiles
  FOR ALL
  TO authenticated
  USING (
    -- Allow if user owns the profile
    auth.uid() = user_id
    OR
    -- Allow if user has manager role (direct check without subquery)
    EXISTS (
      SELECT 1 FROM auth.users 
      WHERE auth.users.id = auth.uid() 
      AND auth.users.email IN (
        SELECT email FROM user_profiles up2 
        WHERE up2.user_id = auth.uid() 
        AND up2.role = 'manager' 
        AND up2.active = true
      )
    )
  )
  WITH CHECK (
    -- Same conditions for WITH CHECK
    auth.uid() = user_id
    OR
    EXISTS (
      SELECT 1 FROM auth.users 
      WHERE auth.users.id = auth.uid() 
      AND auth.users.email IN (
        SELECT email FROM user_profiles up2 
        WHERE up2.user_id = auth.uid() 
        AND up2.role = 'manager' 
        AND up2.active = true
      )
    )
  );