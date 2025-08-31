/*
  # User Profile Creation Trigger

  1. Function
    - Creates a trigger function to automatically create user profiles
    - Handles new user registration from Supabase Auth

  2. Trigger
    - Automatically creates user profile when new user signs up
    - Sets default role as 'manager'
    - Ensures every authenticated user has a profile
*/

-- Create function to handle new user creation
CREATE OR REPLACE FUNCTION create_user_profile()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.user_profiles (user_id, email, role, active)
  VALUES (NEW.id, NEW.email, 'manager', true);
  RETURN NEW;
EXCEPTION
  WHEN others THEN
    -- Log the error but don't fail the user creation
    RAISE LOG 'Error creating user profile: %', SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to automatically create user profile
DROP TRIGGER IF EXISTS create_user_profile_trigger ON auth.users;
CREATE TRIGGER create_user_profile_trigger
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION create_user_profile();

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON public.user_profiles TO authenticated;
GRANT ALL ON public.activity_logs TO authenticated;