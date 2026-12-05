-- Atelier — Phase 3, Step 3
-- 001_initial_schema.sql
-- Core PostgreSQL schema for Atelier marketplace:
--   profiles, maker_applications, tailor_studios, maker_portfolio_items,
--   catalog_looks, saved_looks, measurements, tailoring_requests,
--   request_images, quotations, orders.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- Domain enum types (idempotent creation)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE public.user_role AS ENUM ('customer', 'tailor', 'admin');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'application_status') THEN
    CREATE TYPE public.application_status AS ENUM ('pending', 'approved', 'rejected');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'request_status') THEN
    CREATE TYPE public.request_status AS ENUM (
      'requested',
      'under_review',
      'maker_assigned',
      'quoted',
      'accepted',
      'rejected',
      'cancelled'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'quotation_status') THEN
    CREATE TYPE public.quotation_status AS ENUM (
      'pending',
      'accepted',
      'rejected',
      'withdrawn'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_status') THEN
    CREATE TYPE public.order_status AS ENUM (
      'confirmed',
      'in_production',
      'trial',
      'ready',
      'completed',
      'cancelled'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'measurement_unit') THEN
    CREATE TYPE public.measurement_unit AS ENUM ('in', 'cm');
  END IF;
END
$$;

-- ---------------------------------------------------------------------------
-- Shared trigger helper: keep updated_at current on row modification
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 1. profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  role public.user_role NOT NULL DEFAULT 'customer',
  display_name text NOT NULL DEFAULT '',
  neighborhood text NOT NULL DEFAULT '',
  avatar_path text,
  style_preferences text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles (role);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Automatically provision a customer profile on auth.users signup.
-- Never trust client-supplied user metadata for role assignment.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, role, display_name)
  VALUES (
    NEW.id,
    'customer',
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'display_name'), ''), '')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 2. maker_applications (user application to join Atelier as a maker)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.maker_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  applicant_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  studio_name text NOT NULL CHECK (char_length(trim(studio_name)) >= 2),
  specialty text NOT NULL DEFAULT '',
  neighborhood text NOT NULL DEFAULT '',
  starting_price_inr integer NOT NULL CHECK (starting_price_inr > 0),
  tags text[] NOT NULL DEFAULT '{}',
  portfolio_notes text NOT NULL DEFAULT '',
  status public.application_status NOT NULL DEFAULT 'pending',
  reviewed_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  rejection_reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_maker_applications_one_pending_per_user
  ON public.maker_applications (applicant_id)
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_maker_applications_status_created
  ON public.maker_applications (status, created_at DESC);

DROP TRIGGER IF EXISTS trg_maker_applications_updated_at ON public.maker_applications;
CREATE TRIGGER trg_maker_applications_updated_at
  BEFORE UPDATE ON public.maker_applications
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. tailor_studios (admin-approved makers + clearly labelled demo studios)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tailor_studios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE CHECK (slug IS NULL OR slug ~ '^[a-z0-9-]+$'),
  owner_id uuid UNIQUE REFERENCES public.profiles (id) ON DELETE CASCADE,
  studio_name text NOT NULL CHECK (char_length(trim(studio_name)) >= 2),
  specialty text NOT NULL DEFAULT '',
  neighborhood text NOT NULL DEFAULT '',
  starting_price_inr integer NOT NULL CHECK (starting_price_inr > 0),
  tags text[] NOT NULL DEFAULT '{}',
  is_verified boolean NOT NULL DEFAULT false,
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Every real studio must have an owner; demo studios must never link to auth accounts.
  CONSTRAINT chk_tailor_studio_owner_required CHECK (is_demo = true OR owner_id IS NOT NULL),
  CONSTRAINT chk_tailor_studio_demo_no_owner CHECK (NOT (is_demo = true AND owner_id IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_tailor_studios_verified_demo
  ON public.tailor_studios (is_verified, is_demo);
CREATE INDEX IF NOT EXISTS idx_tailor_studios_neighborhood
  ON public.tailor_studios (neighborhood)
  WHERE is_verified = true;

DROP TRIGGER IF EXISTS trg_tailor_studios_updated_at ON public.tailor_studios;
CREATE TRIGGER trg_tailor_studios_updated_at
  BEFORE UPDATE ON public.tailor_studios
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. maker_portfolio_items (studio showcase & ref/stitched comparisons)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.maker_portfolio_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  studio_id uuid NOT NULL REFERENCES public.tailor_studios (id) ON DELETE CASCADE,
  slug text UNIQUE CHECK (slug IS NULL OR slug ~ '^[a-z0-9-]+$'),
  title text NOT NULL CHECK (char_length(trim(title)) >= 2),
  category text NOT NULL DEFAULT 'Other',
  description text NOT NULL DEFAULT '',
  image_path text NOT NULL,
  reference_image_path text,
  starting_price_inr integer CHECK (starting_price_inr IS NULL OR starting_price_inr > 0),
  is_published boolean NOT NULL DEFAULT true,
  is_demo boolean NOT NULL DEFAULT false,
  sort_order smallint NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_maker_portfolio_studio_published
  ON public.maker_portfolio_items (studio_id, sort_order)
  WHERE is_published = true;

DROP TRIGGER IF EXISTS trg_maker_portfolio_items_updated_at ON public.maker_portfolio_items;
CREATE TRIGGER trg_maker_portfolio_items_updated_at
  BEFORE UPDATE ON public.maker_portfolio_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. catalog_looks (curated fashion inspiration catalog)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.catalog_looks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL CHECK (slug ~ '^[a-z0-9-]+$'),
  title text NOT NULL CHECK (char_length(trim(title)) >= 2),
  category text NOT NULL CHECK (char_length(trim(category)) >= 2),
  price_inr integer NOT NULL CHECK (price_inr > 0),
  image_path text NOT NULL,
  tailor_id uuid REFERENCES public.tailor_studios (id) ON DELETE SET NULL,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_catalog_looks_published_category
  ON public.catalog_looks (category, created_at DESC)
  WHERE is_published = true;

DROP TRIGGER IF EXISTS trg_catalog_looks_updated_at ON public.catalog_looks;
CREATE TRIGGER trg_catalog_looks_updated_at
  BEFORE UPDATE ON public.catalog_looks
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 6. saved_looks (customer wishlist)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.saved_looks (
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  look_id uuid NOT NULL REFERENCES public.catalog_looks (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, look_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_looks_look_id ON public.saved_looks (look_id);

-- ---------------------------------------------------------------------------
-- 7. measurements (customer sizing profile)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.measurements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  bust text NOT NULL DEFAULT '',
  waist text NOT NULL DEFAULT '',
  hip text NOT NULL DEFAULT '',
  shoulder text NOT NULL DEFAULT '',
  sleeve text NOT NULL DEFAULT '',
  inseam text NOT NULL DEFAULT '',
  unit public.measurement_unit NOT NULL DEFAULT 'in',
  verified_by_tailor_id uuid REFERENCES public.tailor_studios (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_measurements_updated_at ON public.measurements;
CREATE TRIGGER trg_measurements_updated_at
  BEFORE UPDATE ON public.measurements
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 8. tailoring_requests (customer inspiration & tailoring request lifecycle)
-- Lifecycle: requested -> under_review -> maker_assigned -> quoted -> accepted / rejected / cancelled
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tailoring_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  preferred_tailor_id uuid REFERENCES public.tailor_studios (id) ON DELETE SET NULL,
  assigned_tailor_id uuid REFERENCES public.tailor_studios (id) ON DELETE SET NULL,
  catalog_look_id uuid REFERENCES public.catalog_looks (id) ON DELETE SET NULL,
  garment_title text NOT NULL CHECK (char_length(trim(garment_title)) >= 2),
  category text NOT NULL DEFAULT 'Other',
  fit_preference text NOT NULL DEFAULT 'Oversized · Tailored',
  budget_range text NOT NULL DEFAULT '₹3,000 – ₹6,000',
  timeline text NOT NULL DEFAULT '21 days',
  notes text NOT NULL DEFAULT '',
  status public.request_status NOT NULL DEFAULT 'requested',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tailoring_requests_customer_created
  ON public.tailoring_requests (customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tailoring_requests_assigned_status
  ON public.tailoring_requests (assigned_tailor_id, status)
  WHERE assigned_tailor_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tailoring_requests_status
  ON public.tailoring_requests (status);

DROP TRIGGER IF EXISTS trg_tailoring_requests_updated_at ON public.tailoring_requests;
CREATE TRIGGER trg_tailoring_requests_updated_at
  BEFORE UPDATE ON public.tailoring_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 9. request_images (metadata for private Supabase Storage inspiration blobs)
-- Enforces max 4 images per request via trigger.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.request_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.tailoring_requests (id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE
    CHECK (storage_path LIKE (owner_id::text || '/' || request_id::text || '/%')),
  file_name text NOT NULL CHECK (char_length(trim(file_name)) >= 1),
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes integer NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  sort_order smallint NOT NULL DEFAULT 0 CHECK (sort_order >= 0 AND sort_order < 4),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_request_images_request_sort
  ON public.request_images (request_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_request_images_owner
  ON public.request_images (owner_id);

CREATE OR REPLACE FUNCTION public.enforce_max_request_images()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  existing_count integer;
BEGIN
  -- Serialize inserts per request to prevent concurrent uploads exceeding 4 images.
  PERFORM 1 FROM public.tailoring_requests WHERE id = NEW.request_id FOR UPDATE;

  SELECT count(*) INTO existing_count
  FROM public.request_images
  WHERE request_id = NEW.request_id;

  IF existing_count >= 4 THEN
    RAISE EXCEPTION 'A maximum of 4 inspiration images is allowed per request.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_max_request_images ON public.request_images;
CREATE TRIGGER trg_enforce_max_request_images
  BEFORE INSERT ON public.request_images
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_max_request_images();

-- ---------------------------------------------------------------------------
-- 10. quotations (maker quotes for a tailoring request; multiple allowed)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.tailoring_requests (id) ON DELETE CASCADE,
  studio_id uuid NOT NULL REFERENCES public.tailor_studios (id) ON DELETE RESTRICT,
  price_inr integer NOT NULL CHECK (price_inr > 0),
  estimated_delivery_days integer NOT NULL CHECK (estimated_delivery_days > 0 AND estimated_delivery_days <= 365),
  scope_notes text NOT NULL CHECK (char_length(trim(scope_notes)) >= 5),
  status public.quotation_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_quotations_request_status
  ON public.quotations (request_id, status);
CREATE INDEX IF NOT EXISTS idx_quotations_studio_status
  ON public.quotations (studio_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_quotations_one_accepted_per_request
  ON public.quotations (request_id)
  WHERE status = 'accepted';

DROP TRIGGER IF EXISTS trg_quotations_updated_at ON public.quotations;
CREATE TRIGGER trg_quotations_updated_at
  BEFORE UPDATE ON public.quotations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 11. orders (confirmed tailoring orders created atomically from accepted quotes)
-- Lifecycle: confirmed -> in_production -> trial -> ready -> completed / cancelled
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid UNIQUE NOT NULL REFERENCES public.tailoring_requests (id) ON DELETE RESTRICT,
  quotation_id uuid UNIQUE NOT NULL REFERENCES public.quotations (id) ON DELETE RESTRICT,
  customer_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE RESTRICT,
  studio_id uuid NOT NULL REFERENCES public.tailor_studios (id) ON DELETE RESTRICT,
  agreed_price_inr integer NOT NULL CHECK (agreed_price_inr > 0),
  estimated_delivery_days integer NOT NULL CHECK (estimated_delivery_days > 0),
  status public.order_status NOT NULL DEFAULT 'confirmed',
  eta_label text NOT NULL DEFAULT '',
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_customer_created
  ON public.orders (customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_studio_status
  ON public.orders (studio_id, status);

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
