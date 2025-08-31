/*
  # Create categories table for product/service categorization

  1. New Tables
    - `categories`
      - `id` (uuid, primary key)
      - `name` (text, unique, not null)
      - `description` (text, optional)
      - `icon_url` (text, optional)
      - `active` (boolean, default true)
      - `created_at` (timestamp)

  2. Security
    - Enable RLS on `categories` table
    - Add policy for authenticated users to manage categories

  3. Changes
    - Add foreign key constraint to items table for category_id
    - Update items table to use proper category relationships
*/

-- Create categories table
CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  description text,
  icon_url text,
  active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

-- Create policy for authenticated users
CREATE POLICY "Authenticated users can manage categories"
  ON categories
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Add category_id column to items table if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'category_id'
  ) THEN
    ALTER TABLE items ADD COLUMN category_id uuid REFERENCES categories(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Insert default categories based on existing item categories
INSERT INTO categories (name, description) 
SELECT DISTINCT category, 'Auto-generated from existing items'
FROM items 
WHERE category IS NOT NULL AND category != ''
ON CONFLICT (name) DO NOTHING;

-- Update items to link to categories
UPDATE items 
SET category_id = (
  SELECT id FROM categories WHERE categories.name = items.category
)
WHERE category IS NOT NULL AND category != '';