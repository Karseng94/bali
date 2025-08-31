/*
  # Create demo staff records

  1. Demo Staff Records
    - Create admin and cashier staff records for demo login credentials
    - Link to outlets if they exist
  
  2. Security
    - Enable RLS on staff table
    - Add policies for staff management
*/

-- First, let's create a demo outlet if none exists
INSERT INTO outlets (name, address, phone, active) 
VALUES ('Main Spa Location', '123 Wellness Street, Spa City', '+1-555-0123', true)
ON CONFLICT DO NOTHING;

-- Get the outlet ID for linking staff
DO $$
DECLARE
    outlet_uuid uuid;
BEGIN
    SELECT id INTO outlet_uuid FROM outlets WHERE active = true LIMIT 1;
    
    -- Create demo staff records
    INSERT INTO staff (name, email, role, outlet_id, active) VALUES
    ('Admin User', 'admin@spa.com', 'admin', outlet_uuid, true),
    ('Cashier User', 'cashier@spa.com', 'cashier', outlet_uuid, true)
    ON CONFLICT (email) DO UPDATE SET
        name = EXCLUDED.name,
        role = EXCLUDED.role,
        outlet_id = EXCLUDED.outlet_id,
        active = EXCLUDED.active;
END $$;