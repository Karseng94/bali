/*
  # Create reward items table for loyalty program

  1. New Tables
    - `reward_items`
      - `id` (uuid, primary key)
      - `item_id` (uuid, foreign key to items table)
      - `name` (text, reward item name)
      - `category` (text, category from items table)
      - `point_cost` (integer, points required to redeem)
      - `description` (text, optional description)
      - `image_url` (text, optional image URL)
      - `active` (boolean, default true)
      - `created_at` (timestamp)

  2. Security
    - Enable RLS on `reward_items` table
    - Add policy for authenticated users to manage reward items
*/

CREATE TABLE IF NOT EXISTS reward_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid REFERENCES items(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NOT NULL,
  point_cost integer NOT NULL CHECK (point_cost > 0),
  description text,
  image_url text,
  active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE reward_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage reward items"
  ON reward_items
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Insert some sample reward items based on existing products
INSERT INTO reward_items (item_id, name, category, point_cost, description)
SELECT 
  id,
  name,
  category,
  CASE 
    WHEN price >= 100 THEN CAST(price * 1.5 AS INTEGER)
    WHEN price >= 50 THEN CAST(price * 2 AS INTEGER)
    ELSE CAST(price * 3 AS INTEGER)
  END as point_cost,
  'Redeem this ' || name || ' with your loyalty points!'
FROM items 
WHERE active = true
LIMIT 5;