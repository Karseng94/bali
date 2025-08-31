/*
  # Create customer name validation function

  1. New Functions
    - `check_customer_name_exists` - Checks if a customer name already exists
    - `normalize_customer_name` - Normalizes customer names for case-insensitive comparison
  
  2. Security
    - Functions are accessible to authenticated users
    - Case-insensitive name checking
  
  3. Features
    - Supports excluding a customer ID (for edit scenarios)
    - Trims whitespace and converts to lowercase for comparison
*/

-- Function to normalize customer names (trim and lowercase)
CREATE OR REPLACE FUNCTION normalize_customer_name(name TEXT)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
AS $$
  SELECT LOWER(TRIM(name));
$$;

-- Function to check if customer name exists
CREATE OR REPLACE FUNCTION check_customer_name_exists(
  customer_name TEXT, 
  exclude_customer_id UUID DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 
    FROM customers 
    WHERE normalize_customer_name(name) = normalize_customer_name(customer_name)
    AND (exclude_customer_id IS NULL OR id != exclude_customer_id)
  );
END;
$$;

-- Grant execute permissions to authenticated users
GRANT EXECUTE ON FUNCTION check_customer_name_exists(TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION normalize_customer_name(TEXT) TO authenticated;