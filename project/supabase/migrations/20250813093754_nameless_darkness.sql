/*
  # Add Outlet Access Restriction for Admin Roles

  1. Schema Changes
    - Add `assigned_outlet_id` field to `user_profiles` table
    - Add foreign key constraint to ensure valid outlet assignment
    - Update RLS policies to enforce outlet restrictions

  2. Security
    - Admin users can only access data from their assigned outlet
    - Manager users maintain full access to all outlets
    - Enforce restrictions at database level for security
*/

-- Add assigned_outlet_id column to user_profiles table
ALTER TABLE user_profiles 
ADD COLUMN assigned_outlet_id uuid REFERENCES outlets(id) ON DELETE SET NULL;

-- Create index for better performance
CREATE INDEX idx_user_profiles_assigned_outlet ON user_profiles(assigned_outlet_id);

-- Update RLS policies for outlet-specific tables to enforce admin restrictions

-- Sales table - restrict admin access to assigned outlet only
DROP POLICY IF EXISTS "Authenticated users can manage sales" ON sales;
CREATE POLICY "Users can manage sales based on role and outlet access" ON sales
  FOR ALL TO authenticated
  USING (
    CASE 
      WHEN EXISTS (
        SELECT 1 FROM user_profiles up 
        WHERE up.user_id = auth.uid() 
        AND up.role = 'manager' 
        AND up.active = true
      ) THEN true
      WHEN EXISTS (
        SELECT 1 FROM user_profiles up 
        WHERE up.user_id = auth.uid() 
        AND up.role = 'admin' 
        AND up.active = true 
        AND up.assigned_outlet_id = sales.outlet_id
      ) THEN true
      ELSE false
    END
  )
  WITH CHECK (
    CASE 
      WHEN EXISTS (
        SELECT 1 FROM user_profiles up 
        WHERE up.user_id = auth.uid() 
        AND up.role = 'manager' 
        AND up.active = true
      ) THEN true
      WHEN EXISTS (
        SELECT 1 FROM user_profiles up 
        WHERE up.user_id = auth.uid() 
        AND up.role = 'admin' 
        AND up.active = true 
        AND up.assigned_outlet_id = sales.outlet_id
      ) THEN true
      ELSE false
    END
  );

-- Walk-ins table - restrict admin access to assigned outlet only
DROP POLICY IF EXISTS "Authenticated users can manage walk_ins" ON walk_ins;
CREATE POLICY "Users can manage walk_ins based on role and outlet access" ON walk_ins
  FOR ALL TO authenticated
  USING (
    CASE 
      WHEN EXISTS (
        SELECT 1 FROM user_profiles up 
        WHERE up.user_id = auth.uid() 
        AND up.role = 'manager' 
        AND up.active = true
      ) THEN true
      WHEN EXISTS (
        SELECT 1 FROM user_profiles up 
        WHERE up.user_id = auth.uid() 
        AND up.role = 'admin' 
        AND up.active = true 
        AND up.assigned_outlet_id = walk_ins.outlet_id
      ) THEN true
      ELSE false
    END
  )
  WITH CHECK (
    CASE 
      WHEN EXISTS (
        SELECT 1 FROM user_profiles up 
        WHERE up.user_id = auth.uid() 
        AND up.role = 'manager' 
        AND up.active = true
      ) THEN true
      WHEN EXISTS (
        SELECT 1 FROM user_profiles up 
        WHERE up.user_id = auth.uid() 
        AND up.role = 'admin' 
        AND up.active = true 
        AND up.assigned_outlet_id = walk_ins.outlet_id
      ) THEN true
      ELSE false
    END
  );

-- Commission transactions - restrict admin access (they shouldn't see staff commissions anyway)
DROP POLICY IF EXISTS "Managers can manage commission transactions" ON commission_transactions;
CREATE POLICY "Only managers can manage commission transactions" ON commission_transactions
  FOR ALL TO authenticated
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

-- Staff table - restrict admin access (they shouldn't manage staff)
DROP POLICY IF EXISTS "Managers can manage staff" ON staff;
CREATE POLICY "Only managers can manage staff" ON staff
  FOR ALL TO authenticated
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

-- Update outlets policy to allow admins to see their assigned outlet
DROP POLICY IF EXISTS "Authenticated users can manage outlets" ON outlets;
CREATE POLICY "Users can view outlets based on role and assignment" ON outlets
  FOR SELECT TO authenticated
  USING (
    CASE 
      WHEN EXISTS (
        SELECT 1 FROM user_profiles up 
        WHERE up.user_id = auth.uid() 
        AND up.role = 'manager' 
        AND up.active = true
      ) THEN true
      WHEN EXISTS (
        SELECT 1 FROM user_profiles up 
        WHERE up.user_id = auth.uid() 
        AND up.role = 'admin' 
        AND up.active = true 
        AND up.assigned_outlet_id = outlets.id
      ) THEN true
      ELSE false
    END
  );

-- Only managers can modify outlets
CREATE POLICY "Only managers can modify outlets" ON outlets
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles up 
      WHERE up.user_id = auth.uid() 
      AND up.role = 'manager' 
      AND up.active = true
    )
  );

CREATE POLICY "Only managers can update outlets" ON outlets
  FOR UPDATE TO authenticated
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

CREATE POLICY "Only managers can delete outlets" ON outlets
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles up 
      WHERE up.user_id = auth.uid() 
      AND up.role = 'manager' 
      AND up.active = true
    )
  );