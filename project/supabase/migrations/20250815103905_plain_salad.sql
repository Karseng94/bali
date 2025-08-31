/*
  # Create therapist appointments table

  1. New Tables
    - `therapist_appointments`
      - `id` (uuid, primary key)
      - `therapist_id` (uuid, foreign key to staff)
      - `customer_name` (text)
      - `service_name` (text)
      - `service_category` (text)
      - `start_time` (timestamptz)
      - `end_time` (timestamptz)
      - `duration` (integer, in minutes)
      - `status` (text, enum: scheduled, completed, cancelled)
      - `sale_id` (uuid, foreign key to sales, nullable)
      - `notes` (text, nullable)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on `therapist_appointments` table
    - Add policy for authenticated users to manage appointments

  3. Indexes
    - Index on therapist_id for efficient queries
    - Index on start_time for date-based filtering
    - Index on status for filtering by appointment status
*/

CREATE TABLE IF NOT EXISTS therapist_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  therapist_id uuid NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  customer_name text NOT NULL,
  service_name text NOT NULL,
  service_category text NOT NULL DEFAULT 'Service',
  start_time timestamptz NOT NULL,
  end_time timestamptz NOT NULL,
  duration integer NOT NULL DEFAULT 60,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
  sale_id uuid REFERENCES sales(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE therapist_appointments ENABLE ROW LEVEL SECURITY;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_therapist_appointments_therapist_id ON therapist_appointments(therapist_id);
CREATE INDEX IF NOT EXISTS idx_therapist_appointments_start_time ON therapist_appointments(start_time);
CREATE INDEX IF NOT EXISTS idx_therapist_appointments_status ON therapist_appointments(status);
CREATE INDEX IF NOT EXISTS idx_therapist_appointments_sale_id ON therapist_appointments(sale_id);

-- RLS Policies
CREATE POLICY "Authenticated users can manage therapist appointments"
  ON therapist_appointments
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);