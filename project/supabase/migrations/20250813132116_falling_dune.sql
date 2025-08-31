/*
  # Add Initial Outlets

  1. New Data
    - Insert sample outlets for the massage shop system
    - Provides initial outlets so users can log in and use the system
  
  2. Sample Outlets
    - Main Branch (Downtown location)
    - North Branch (Shopping mall location)
    - South Branch (Residential area location)
*/

-- Insert initial outlets
INSERT INTO outlets (name, address, phone, active) VALUES
  ('Main Branch', '123 Downtown Street, City Center, 12345', '+1-555-0101', true),
  ('North Branch', '456 Mall Avenue, Shopping District, 12346', '+1-555-0102', true),
  ('South Branch', '789 Residential Road, Suburb Area, 12347', '+1-555-0103', true)
ON CONFLICT (id) DO NOTHING;