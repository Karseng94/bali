/*
  # Fix activity logs foreign key constraint

  1. Problem
    - Activity logs table has a strict foreign key constraint to users table
    - When users are deleted or don't exist, logging fails with constraint violation
    - This causes the application to crash with 409 errors

  2. Solution
    - Drop the existing foreign key constraint
    - Add a new constraint with ON DELETE SET NULL
    - This allows activity logs to persist even if users are deleted
    - User ID will be set to NULL instead of preventing the operation

  3. Security
    - Maintains data integrity while allowing graceful handling of deleted users
    - Activity logs are preserved for audit purposes
*/

-- Drop the existing foreign key constraint
ALTER TABLE activity_logs 
DROP CONSTRAINT IF EXISTS activity_logs_user_id_fkey;

-- Add the new constraint with ON DELETE SET NULL
ALTER TABLE activity_logs 
ADD CONSTRAINT activity_logs_user_id_fkey 
FOREIGN KEY (user_id) 
REFERENCES auth.users(id) 
ON DELETE SET NULL;

-- Verify the constraint was updated
SELECT 
  conname as constraint_name,
  confdeltype as delete_action
FROM pg_constraint 
WHERE conname = 'activity_logs_user_id_fkey';