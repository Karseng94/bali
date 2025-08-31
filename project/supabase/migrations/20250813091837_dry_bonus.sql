/*
  # User Roles and Permissions Setup

  1. Tables
    - Updates user_profiles table structure
    - Ensures proper role constraints and defaults
  
  2. Security
    - RLS policies for user management
    - Proper access control based on roles
  
  3. Functions
    - User profile creation trigger
    - Role validation functions
*/

-- Update user_profiles table to ensure proper structure
ALTER TABLE user_profiles 
DROP CONSTRAINT IF EXISTS user_profiles_role_check;

ALTER TABLE user_profiles 
ADD CONSTRAINT user_profiles_role_check 
CHECK (role = ANY (ARRAY['admin'::text, 'manager'::text]));

-- Ensure default role is manager
ALTER TABLE user_profiles 
ALTER COLUMN role SET DEFAULT 'manager'::text;

-- Create or replace the user profile creation function
CREATE OR REPLACE FUNCTION create_user_profile()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO user_profiles (user_id, email, role, active)
  VALUES (
    NEW.id,
    NEW.email,
    'manager', -- Default role
    true
  );
  RETURN NEW;
EXCEPTION
  WHEN others THEN
    -- Log the error but don't fail the user creation
    RAISE LOG 'Error creating user profile: %', SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for automatic user profile creation
DROP TRIGGER IF EXISTS create_user_profile_trigger ON auth.users;
CREATE TRIGGER create_user_profile_trigger
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION create_user_profile();

-- Update RLS policies for user_profiles
DROP POLICY IF EXISTS "Service role can manage all profiles" ON user_profiles;
DROP POLICY IF EXISTS "Users can view their own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON user_profiles;
DROP POLICY IF EXISTS "Managers can manage all profiles" ON user_profiles;

-- Allow service role full access (for system operations)
CREATE POLICY "Service role can manage all profiles"
  ON user_profiles
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Allow users to view their own profile
CREATE POLICY "Users can view their own profile"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Allow users to update their own profile (limited fields)
CREATE POLICY "Users can update their own profile"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Allow users to insert their own profile (for registration)
CREATE POLICY "Users can insert their own profile"
  ON user_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Allow managers to manage all user profiles
CREATE POLICY "Managers can manage all profiles"
  ON user_profiles
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.user_id = auth.uid()
      AND up.role = 'manager'
      AND up.active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.user_id = auth.uid()
      AND up.role = 'manager'
      AND up.active = true
    )
  );

-- Create a function to check user permissions
CREATE OR REPLACE FUNCTION check_user_permission(required_role text)
RETURNS boolean AS $$
DECLARE
  user_role text;
BEGIN
  SELECT role INTO user_role
  FROM user_profiles
  WHERE user_id = auth.uid() AND active = true;
  
  -- Manager has access to everything
  IF user_role = 'manager' THEN
    RETURN true;
  END IF;
  
  -- Admin has access to everything except staff management
  IF user_role = 'admin' AND required_role != 'staff' THEN
    RETURN true;
  END IF;
  
  RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update staff table RLS policies to restrict admin access
DROP POLICY IF EXISTS "Authenticated users can manage staff" ON staff;

CREATE POLICY "Managers can manage staff"
  ON staff
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.user_id = auth.uid()
      AND up.role = 'manager'
      AND up.active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.user_id = auth.uid()
      AND up.role = 'manager'
      AND up.active = true
    )
  );

-- Update commission_transactions RLS policies
DROP POLICY IF EXISTS "Authenticated users can manage commission transactions" ON commission_transactions;

CREATE POLICY "Managers can manage commission transactions"
  ON commission_transactions
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.user_id = auth.uid()
      AND up.role = 'manager'
      AND up.active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.user_id = auth.uid()
      AND up.role = 'manager'
      AND up.active = true
    )
  );

-- Insert default admin user if it doesn't exist
-- Note: You'll need to create this user in Supabase Auth first
-- This is just to set up the profile once the user is created
DO $$
BEGIN
  -- Check if we have any manager users
  IF NOT EXISTS (SELECT 1 FROM user_profiles WHERE role = 'manager') THEN
    -- You can manually insert a manager profile here if needed
    -- But it's better to create the user through the Auth system first
    RAISE NOTICE 'No manager users found. Please create a manager user through the authentication system.';
  END IF;
END $$;