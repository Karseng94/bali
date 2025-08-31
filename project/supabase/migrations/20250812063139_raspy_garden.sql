/*
  # Create outlets and staff tables

  1. New Tables
    - `outlets`
      - `id` (uuid, primary key)
      - `name` (text, not null)
      - `address` (text, not null)
      - `phone` (text, not null)
      - `active` (boolean, default true)
      - `created_at` (timestamp)
    
    - `staff`
      - `id` (uuid, primary key)
      - `name` (text, not null)
      - `email` (text, unique, not null)
      - `role` (text, check constraint for admin/manager/cashier)
      - `outlet_id` (uuid, foreign key to outlets)
      - `active` (boolean, default true)
      - `created_at` (timestamp)

  2. Security
    - Enable RLS on both tables
    - Add policies for authenticated users to manage data

  3. Sample Data
    - Create sample outlets and staff members
*/

-- Create outlets table
CREATE TABLE IF NOT EXISTS public.outlets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  address text NOT NULL,
  phone text NOT NULL,
  active boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now()
);

-- Create staff table
CREATE TABLE IF NOT EXISTS public.staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text UNIQUE NOT NULL,
  role text NOT NULL CHECK (role IN ('admin', 'manager', 'cashier')),
  outlet_id uuid REFERENCES public.outlets(id) ON DELETE SET NULL,
  active boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.outlets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;

-- Create policies for outlets
CREATE POLICY "Authenticated users can manage outlets"
  ON public.outlets
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Create policies for staff
CREATE POLICY "Authenticated users can manage staff"
  ON public.staff
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Insert sample outlets
INSERT INTO public.outlets (name, address, phone) VALUES
  ('Main Branch', '123 Wellness Street, Downtown', '+1-555-0101'),
  ('Mall Location', 'Shopping Center Level 2, Unit 205', '+1-555-0102'),
  ('Beach Road Spa', '456 Ocean View Drive, Beachfront', '+1-555-0103');

-- Insert sample staff members
INSERT INTO public.staff (name, email, role, outlet_id) VALUES
  ('Sarah Johnson', 'sarah@massageshop.com', 'admin', (SELECT id FROM public.outlets WHERE name = 'Main Branch' LIMIT 1)),
  ('Mike Chen', 'mike@massageshop.com', 'manager', (SELECT id FROM public.outlets WHERE name = 'Main Branch' LIMIT 1)),
  ('Lisa Wong', 'lisa@massageshop.com', 'cashier', (SELECT id FROM public.outlets WHERE name = 'Mall Location' LIMIT 1)),
  ('David Kim', 'david@massageshop.com', 'manager', (SELECT id FROM public.outlets WHERE name = 'Beach Road Spa' LIMIT 1)),
  ('Emma Davis', 'emma@massageshop.com', 'cashier', (SELECT id FROM public.outlets WHERE name = 'Beach Road Spa' LIMIT 1));