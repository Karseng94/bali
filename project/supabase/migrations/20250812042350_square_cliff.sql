/*
  # Create Massage Shop Database Schema

  1. New Tables
    - `customers`
      - `id` (uuid, primary key)
      - `name` (text, required)
      - `phone` (text, required, unique)
      - `email` (text, optional)
      - `total_points` (integer, default 0)
      - `created_at` (timestamp)
      - `last_visit` (timestamp, optional)
    
    - `items` (products/services)
      - `id` (uuid, primary key)
      - `name` (text, required)
      - `category` (text, required)
      - `price` (numeric, required)
      - `points_earned` (integer, default 0)
      - `points_required` (integer, optional)
      - `active` (boolean, default true)
      - `created_at` (timestamp)
    
    - `sales` (transactions)
      - `id` (uuid, primary key)
      - `entity_id` (text, required)
      - `customer_id` (uuid, foreign key, optional)
      - `subtotal` (numeric, required)
      - `total` (numeric, required)
      - `points_earned` (integer, default 0)
      - `payment_method` (text, required)
      - `timestamp` (timestamp)
    
    - `sale_items` (transaction items)
      - `id` (uuid, primary key)
      - `sale_id` (uuid, foreign key)
      - `item_id` (uuid, foreign key)
      - `name` (text, required)
      - `price` (numeric, required)
      - `quantity` (integer, required)
      - `points_earned` (integer, default 0)
    
    - `point_transactions` (loyalty points history)
      - `id` (uuid, primary key)
      - `customer_id` (uuid, foreign key)
      - `entity_id` (text, required)
      - `type` (text, required)
      - `points` (integer, required)
      - `description` (text, required)
      - `sale_id` (uuid, foreign key, optional)
      - `timestamp` (timestamp)

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated users to manage data
*/

-- Create customers table
CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text UNIQUE NOT NULL,
  email text,
  total_points integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  last_visit timestamptz
);

-- Create items table (products/services)
CREATE TABLE IF NOT EXISTS items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL,
  price numeric NOT NULL,
  points_earned integer DEFAULT 0,
  points_required integer,
  active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Create sales table (transactions)
CREATE TABLE IF NOT EXISTS sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id text NOT NULL,
  customer_id uuid REFERENCES customers(id),
  subtotal numeric NOT NULL,
  total numeric NOT NULL,
  points_earned integer DEFAULT 0,
  payment_method text NOT NULL,
  timestamp timestamptz DEFAULT now()
);

-- Create sale_items table (transaction items)
CREATE TABLE IF NOT EXISTS sale_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid REFERENCES sales(id),
  item_id uuid REFERENCES items(id),
  name text NOT NULL,
  price numeric NOT NULL,
  quantity integer NOT NULL,
  points_earned integer DEFAULT 0
);

-- Create point_transactions table (loyalty points history)
CREATE TABLE IF NOT EXISTS point_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES customers(id),
  entity_id text NOT NULL,
  type text NOT NULL,
  points integer NOT NULL,
  description text NOT NULL,
  sale_id uuid REFERENCES sales(id),
  timestamp timestamptz DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE point_transactions ENABLE ROW LEVEL SECURITY;

-- Create policies for authenticated users
CREATE POLICY "Authenticated users can manage customers"
  ON customers
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can manage items"
  ON items
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can manage sales"
  ON sales
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can manage sale_items"
  ON sale_items
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can manage point_transactions"
  ON point_transactions
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Insert sample data for items (products/services)
INSERT INTO items (name, category, price, points_earned) VALUES
  ('Swedish Massage (60 min)', 'Massage Therapy', 120.00, 120),
  ('Deep Tissue Massage (90 min)', 'Massage Therapy', 180.00, 180),
  ('Hot Stone Massage (75 min)', 'Massage Therapy', 160.00, 160),
  ('Aromatherapy Massage (60 min)', 'Massage Therapy', 140.00, 140),
  ('Couples Massage (60 min)', 'Massage Therapy', 220.00, 220),
  ('Hydrating Facial', 'Facial Treatment', 80.00, 80),
  ('Anti-Aging Facial', 'Facial Treatment', 120.00, 120),
  ('Deep Cleansing Facial', 'Facial Treatment', 100.00, 100),
  ('Body Scrub', 'Body Treatment', 90.00, 90),
  ('Body Wrap', 'Body Treatment', 110.00, 110),
  ('Spa Package - Relax & Renew', 'Spa Package', 250.00, 250),
  ('Spa Package - Ultimate Luxury', 'Spa Package', 350.00, 350),
  ('Foot Reflexology (30 min)', 'Add-on Services', 50.00, 50),
  ('Scalp Treatment', 'Add-on Services', 40.00, 40),
  ('Essential Oil Upgrade', 'Add-on Services', 20.00, 20)
ON CONFLICT DO NOTHING;