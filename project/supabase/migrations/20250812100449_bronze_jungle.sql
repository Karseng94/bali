/*
  # Update staff role constraint to include therapist

  1. Changes
    - Drop existing role check constraint
    - Add new constraint that includes 'therapist' role
    - This allows staff members to be assigned as therapists
*/

-- Drop the existing constraint
ALTER TABLE staff DROP CONSTRAINT IF EXISTS staff_role_check;

-- Add the updated constraint with therapist role
ALTER TABLE staff ADD CONSTRAINT staff_role_check 
  CHECK (role = ANY (ARRAY['admin'::text, 'manager'::text, 'cashier'::text, 'therapist'::text]));