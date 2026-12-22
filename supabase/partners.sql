-- TripNest Partner & Homestay Inquiries Schema
-- Run this once in your Supabase SQL Editor to enable live partner lead storage.

CREATE TABLE IF NOT EXISTS public.partner_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_name text NOT NULL,
  contact_name text NOT NULL,
  email text NOT NULL,
  phone text,
  category text NOT NULL CHECK (category IN ('homestay', 'hotel', 'operator', 'cafe', 'other')),
  state_code text NOT NULL,
  city_destination text NOT NULL,
  message text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'approved')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.partner_inquiries ENABLE ROW LEVEL SECURITY;

-- Anyone may submit a partner inquiry (no public read access to protect contact details).
DROP POLICY IF EXISTS "partner_inquiries_insert_all" ON public.partner_inquiries;
CREATE POLICY "partner_inquiries_insert_all"
  ON public.partner_inquiries
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "partner_inquiries_admin_read" ON public.partner_inquiries;
CREATE POLICY "partner_inquiries_admin_read"
  ON public.partner_inquiries
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "partner_inquiries_admin_update" ON public.partner_inquiries;
CREATE POLICY "partner_inquiries_admin_update"
  ON public.partner_inquiries
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "partner_inquiries_admin_delete" ON public.partner_inquiries;
CREATE POLICY "partner_inquiries_admin_delete"
  ON public.partner_inquiries
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

GRANT INSERT ON public.partner_inquiries TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.partner_inquiries TO authenticated;
