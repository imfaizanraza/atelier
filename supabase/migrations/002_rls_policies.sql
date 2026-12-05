-- Atelier — Phase 3, Step 3
-- 002_rls_policies.sql
-- Row Level Security policies, transition guards, and atomic RPCs.

-- ---------------------------------------------------------------------------
-- Security helper functions (SECURITY DEFINER, locked search_path)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_verified_tailor_owner(p_studio_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tailor_studios
    WHERE id = p_studio_id
      AND owner_id = auth.uid()
      AND is_verified = true
      AND is_demo = false
  );
$$;

CREATE OR REPLACE FUNCTION public.is_privileged_db_session()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT
    auth.uid() IS NULL
    AND COALESCE(NULLIF(current_setting('role', true), ''), 'none') NOT IN ('anon', 'authenticated')
    AND pg_has_role(session_user, 'postgres', 'member');
$$;

-- ---------------------------------------------------------------------------
-- Defense-in-depth triggers (prevent privilege, status, and assignment tampering)
-- ---------------------------------------------------------------------------

-- 1) Prevent non-admins from changing profiles.role
CREATE OR REPLACE FUNCTION public.guard_profile_role_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role
     AND NOT (public.is_admin() OR public.is_privileged_db_session()) THEN
    RAISE EXCEPTION 'Only administrators may change user roles.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_role ON public.profiles;
CREATE TRIGGER trg_guard_profile_role
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_role_change();

-- 2) Prevent non-admins from approving, transferring, or toggling demo on tailor_studios
CREATE OR REPLACE FUNCTION public.guard_tailor_studio_admin_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_admin() OR public.is_privileged_db_session()) THEN
    IF NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
      RAISE EXCEPTION 'Only administrators may verify tailor studios.';
    END IF;
    IF NEW.is_demo IS DISTINCT FROM OLD.is_demo THEN
      RAISE EXCEPTION 'Only administrators may modify demo status.';
    END IF;
    IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
      RAISE EXCEPTION 'Studio ownership cannot be reassigned.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_tailor_studio_fields ON public.tailor_studios;
CREATE TRIGGER trg_guard_tailor_studio_fields
  BEFORE UPDATE ON public.tailor_studios
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_tailor_studio_admin_fields();

-- 3) Enforce tailoring_requests editability, preference, and status rules
CREATE OR REPLACE FUNCTION public.guard_tailoring_request_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_request_customer boolean;
  is_assigned_maker boolean;
BEGIN
  IF public.is_admin() OR public.is_privileged_db_session() THEN
    RETURN NEW;
  END IF;

  is_request_customer := (OLD.customer_id = auth.uid());
  is_assigned_maker := (
    OLD.assigned_tailor_id IS NOT NULL
    AND public.is_verified_tailor_owner(OLD.assigned_tailor_id)
  );

  -- Customer update rules:
  --   * Cannot change customer_id or assigned_tailor_id (admin-only assignment).
  --   * Editable fields & preferred_tailor_id allowed ONLY while status IN ('requested', 'under_review').
  --   * Cannot change status directly, EXCEPT transitioning to 'accepted' when backed by an accepted quotation
  --     (which is only writable via accept_quotation()).
  IF is_request_customer THEN
    IF NEW.customer_id IS DISTINCT FROM OLD.customer_id THEN
      RAISE EXCEPTION 'Customer ownership cannot be changed.';
    END IF;

    IF NEW.assigned_tailor_id IS DISTINCT FROM OLD.assigned_tailor_id THEN
      RAISE EXCEPTION 'Only administrators may assign a maker to a request.';
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NOT (
        OLD.status IN ('maker_assigned', 'quoted')
        AND NEW.status = 'accepted'
        AND EXISTS (
          SELECT 1
          FROM public.quotations q
          WHERE q.request_id = NEW.id
            AND q.status = 'accepted'
            AND q.studio_id = NEW.assigned_tailor_id
        )
      ) THEN
        RAISE EXCEPTION 'Customers cannot change request status directly.';
      END IF;
      RETURN NEW;
    END IF;

    IF OLD.status NOT IN ('requested', 'under_review') THEN
      RAISE EXCEPTION 'Requests can no longer be edited after a maker is assigned.';
    END IF;

    IF NEW.preferred_tailor_id IS NOT NULL THEN
      IF NOT EXISTS (
        SELECT 1
        FROM public.tailor_studios ts
        WHERE ts.id = NEW.preferred_tailor_id
          AND ts.is_verified = true
          AND (ts.owner_id IS NULL OR ts.owner_id <> auth.uid())
      ) THEN
        RAISE EXCEPTION 'Preferred maker must be a verified studio you do not own.';
      END IF;
    END IF;

    RETURN NEW;
  END IF;

  -- Assigned verified maker rules on tailoring_requests:
  --   * May only transition status from 'maker_assigned' -> 'quoted' when a pending quotation exists.
  --   * Cannot edit customer details, preferred_tailor_id, or assigned_tailor_id.
  IF is_assigned_maker THEN
    IF NEW.customer_id IS DISTINCT FROM OLD.customer_id
       OR NEW.preferred_tailor_id IS DISTINCT FROM OLD.preferred_tailor_id
       OR NEW.assigned_tailor_id IS DISTINCT FROM OLD.assigned_tailor_id
       OR NEW.catalog_look_id IS DISTINCT FROM OLD.catalog_look_id
       OR NEW.garment_title IS DISTINCT FROM OLD.garment_title
       OR NEW.category IS DISTINCT FROM OLD.category
       OR NEW.fit_preference IS DISTINCT FROM OLD.fit_preference
       OR NEW.budget_range IS DISTINCT FROM OLD.budget_range
       OR NEW.timeline IS DISTINCT FROM OLD.timeline
       OR NEW.notes IS DISTINCT FROM OLD.notes THEN
      RAISE EXCEPTION 'Makers cannot modify customer request details.';
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NOT (OLD.status = 'maker_assigned' AND NEW.status = 'quoted') THEN
        RAISE EXCEPTION 'Makers may only transition an assigned request to quoted.';
      END IF;
    END IF;

    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Unauthorized update to tailoring request.';
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_tailoring_request_update ON public.tailoring_requests;
CREATE TRIGGER trg_guard_tailoring_request_update
  BEFORE UPDATE ON public.tailoring_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_tailoring_request_update();

-- 4) Enforce orders status progression & immutability
CREATE OR REPLACE FUNCTION public.guard_order_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_admin() OR public.is_privileged_db_session() THEN
    IF NEW.status = 'completed' AND OLD.status <> 'completed' AND NEW.completed_at IS NULL THEN
      NEW.completed_at = now();
    END IF;
    RETURN NEW;
  END IF;

  -- Only the assigned verified maker may update order status / eta_label.
  IF NOT public.is_verified_tailor_owner(OLD.studio_id) THEN
    RAISE EXCEPTION 'Only the assigned verified maker or an admin may update this order.';
  END IF;

  IF NEW.request_id IS DISTINCT FROM OLD.request_id
     OR NEW.quotation_id IS DISTINCT FROM OLD.quotation_id
     OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.studio_id IS DISTINCT FROM OLD.studio_id
     OR NEW.agreed_price_inr IS DISTINCT FROM OLD.agreed_price_inr
     OR NEW.estimated_delivery_days IS DISTINCT FROM OLD.estimated_delivery_days
     OR NEW.confirmed_at IS DISTINCT FROM OLD.confirmed_at THEN
    RAISE EXCEPTION 'Order commercial terms cannot be altered.';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT (
      (OLD.status = 'confirmed' AND NEW.status IN ('in_production', 'cancelled'))
      OR (OLD.status = 'in_production' AND NEW.status IN ('trial', 'cancelled'))
      OR (OLD.status = 'trial' AND NEW.status = 'ready')
      OR (OLD.status = 'ready' AND NEW.status = 'completed')
    ) THEN
      RAISE EXCEPTION 'Invalid order status transition from % to %.', OLD.status, NEW.status;
    END IF;

    IF NEW.status = 'completed' AND NEW.completed_at IS NULL THEN
      NEW.completed_at = now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_order_update ON public.orders;
CREATE TRIGGER trg_guard_order_update
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_order_update();

-- ---------------------------------------------------------------------------
-- Atomic SECURITY DEFINER RPCs
-- ---------------------------------------------------------------------------

-- Atomic quotation acceptance:
--   1. Locks quotation and request rows (FOR UPDATE) to prevent concurrent double-acceptance.
--   2. Verifies caller is the request owner.
--   3. Verifies quotation belongs to request, is 'pending', and studio is verified & non-demo.
--   4. Marks chosen quotation 'accepted' and other pending quotations 'rejected'.
--   5. Updates request status -> 'accepted'.
--   6. Inserts exactly one order (enforced by UNIQUE(request_id)).
CREATE OR REPLACE FUNCTION public.accept_quotation(p_quotation_id uuid)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_quote public.quotations%ROWTYPE;
  v_request public.tailoring_requests%ROWTYPE;
  v_studio public.tailor_studios%ROWTYPE;
  v_order public.orders%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_quote
  FROM public.quotations
  WHERE id = p_quotation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quotation not found.';
  END IF;

  SELECT * INTO v_request
  FROM public.tailoring_requests
  WHERE id = v_quote.request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Associated tailoring request not found.';
  END IF;

  IF v_request.customer_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the request owner may accept a quotation.';
  END IF;

  IF v_request.status NOT IN ('maker_assigned', 'quoted') THEN
    RAISE EXCEPTION 'This request is not open for quotation acceptance (status: %).', v_request.status;
  END IF;

  IF v_quote.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending quotations can be accepted (status: %).', v_quote.status;
  END IF;

  SELECT * INTO v_studio
  FROM public.tailor_studios
  WHERE id = v_quote.studio_id;

  IF NOT FOUND OR v_studio.is_verified = false OR v_studio.is_demo = true THEN
    RAISE EXCEPTION 'Quotation must belong to a verified real maker studio.';
  END IF;

  -- Accept the chosen quotation and reject competing pending quotations.
  UPDATE public.quotations
  SET status = 'accepted'
  WHERE id = v_quote.id;

  UPDATE public.quotations
  SET status = 'rejected'
  WHERE request_id = v_request.id
    AND id <> v_quote.id
    AND status = 'pending';

  -- Mark request accepted (permitted by trg_guard_tailoring_request_update because accepted quotation exists).
  UPDATE public.tailoring_requests
  SET status = 'accepted'
  WHERE id = v_request.id;

  INSERT INTO public.orders (
    request_id,
    quotation_id,
    customer_id,
    studio_id,
    agreed_price_inr,
    estimated_delivery_days,
    status
  )
  VALUES (
    v_request.id,
    v_quote.id,
    v_request.customer_id,
    v_quote.studio_id,
    v_quote.price_inr,
    v_quote.estimated_delivery_days,
    'confirmed'
  )
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_quotation(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_quotation(uuid) TO authenticated;

-- Admin-only maker application approval RPC:
-- Atomically marks application 'approved', promotes profile role to 'tailor',
-- and creates the verified tailor_studios record.
CREATE OR REPLACE FUNCTION public.approve_maker_application(p_application_id uuid)
RETURNS public.tailor_studios
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_app public.maker_applications%ROWTYPE;
  v_studio public.tailor_studios%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators may approve maker applications.';
  END IF;

  SELECT * INTO v_app
  FROM public.maker_applications
  WHERE id = p_application_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Maker application not found.';
  END IF;

  IF v_app.status <> 'pending' THEN
    RAISE EXCEPTION 'Application has already been reviewed (status: %).', v_app.status;
  END IF;

  UPDATE public.maker_applications
  SET
    status = 'approved',
    reviewed_by = auth.uid(),
    reviewed_at = now()
  WHERE id = v_app.id;

  UPDATE public.profiles
  SET role = CASE WHEN role = 'admin' THEN 'admin' ELSE 'tailor'::public.user_role END
  WHERE id = v_app.applicant_id;

  INSERT INTO public.tailor_studios (
    owner_id,
    studio_name,
    specialty,
    neighborhood,
    starting_price_inr,
    tags,
    is_verified,
    is_demo
  )
  VALUES (
    v_app.applicant_id,
    v_app.studio_name,
    v_app.specialty,
    v_app.neighborhood,
    v_app.starting_price_inr,
    v_app.tags,
    true,
    false
  )
  ON CONFLICT (owner_id) DO UPDATE
  SET
    studio_name = EXCLUDED.studio_name,
    specialty = EXCLUDED.specialty,
    neighborhood = EXCLUDED.neighborhood,
    starting_price_inr = EXCLUDED.starting_price_inr,
    tags = EXCLUDED.tags,
    is_verified = true,
    is_demo = false
  RETURNING * INTO v_studio;

  RETURN v_studio;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_maker_application(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_maker_application(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- Restrict direct table privileges where RPCs are required
-- ---------------------------------------------------------------------------
-- Customers and makers must never INSERT/DELETE orders directly;
-- orders are created exclusively by accept_quotation().
REVOKE INSERT, DELETE ON public.orders FROM authenticated, anon;

-- ---------------------------------------------------------------------------
-- Enable Row Level Security on all 11 tables
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tailor_studios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_portfolio_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_looks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_looks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tailoring_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- 1. profiles policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "profiles_update_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_update_own_or_admin"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

-- ---------------------------------------------------------------------------
-- 2. maker_applications policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "maker_applications_select_own_or_admin" ON public.maker_applications;
CREATE POLICY "maker_applications_select_own_or_admin"
  ON public.maker_applications FOR SELECT
  TO authenticated
  USING (applicant_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "maker_applications_insert_customer" ON public.maker_applications;
CREATE POLICY "maker_applications_insert_customer"
  ON public.maker_applications FOR INSERT
  TO authenticated
  WITH CHECK (
    applicant_id = auth.uid()
    AND status = 'pending'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
  );

DROP POLICY IF EXISTS "maker_applications_update_admin_only" ON public.maker_applications;
CREATE POLICY "maker_applications_update_admin_only"
  ON public.maker_applications FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ---------------------------------------------------------------------------
-- 3. tailor_studios policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "tailor_studios_select_verified_or_owner_or_admin" ON public.tailor_studios;
CREATE POLICY "tailor_studios_select_verified_or_owner_or_admin"
  ON public.tailor_studios FOR SELECT
  TO anon, authenticated
  USING (
    is_verified = true
    OR owner_id = auth.uid()
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "tailor_studios_insert_admin_only" ON public.tailor_studios;
CREATE POLICY "tailor_studios_insert_admin_only"
  ON public.tailor_studios FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "tailor_studios_update_owner_or_admin" ON public.tailor_studios;
CREATE POLICY "tailor_studios_update_owner_or_admin"
  ON public.tailor_studios FOR UPDATE
  TO authenticated
  USING ((owner_id = auth.uid() AND is_demo = false) OR public.is_admin())
  WITH CHECK ((owner_id = auth.uid() AND is_demo = false) OR public.is_admin());

DROP POLICY IF EXISTS "tailor_studios_delete_admin_only" ON public.tailor_studios;
CREATE POLICY "tailor_studios_delete_admin_only"
  ON public.tailor_studios FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- ---------------------------------------------------------------------------
-- 4. maker_portfolio_items policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "maker_portfolio_select_published_or_owner_or_admin" ON public.maker_portfolio_items;
CREATE POLICY "maker_portfolio_select_published_or_owner_or_admin"
  ON public.maker_portfolio_items FOR SELECT
  TO anon, authenticated
  USING (
    (
      is_published = true
      AND EXISTS (
        SELECT 1 FROM public.tailor_studios ts
        WHERE ts.id = maker_portfolio_items.studio_id
          AND ts.is_verified = true
      )
    )
    OR public.is_verified_tailor_owner(studio_id)
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "maker_portfolio_insert_verified_owner_or_admin" ON public.maker_portfolio_items;
CREATE POLICY "maker_portfolio_insert_verified_owner_or_admin"
  ON public.maker_portfolio_items FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin()
    OR (is_demo = false AND public.is_verified_tailor_owner(studio_id))
  );

DROP POLICY IF EXISTS "maker_portfolio_update_verified_owner_or_admin" ON public.maker_portfolio_items;
CREATE POLICY "maker_portfolio_update_verified_owner_or_admin"
  ON public.maker_portfolio_items FOR UPDATE
  TO authenticated
  USING (public.is_admin() OR (is_demo = false AND public.is_verified_tailor_owner(studio_id)))
  WITH CHECK (public.is_admin() OR (is_demo = false AND public.is_verified_tailor_owner(studio_id)));

DROP POLICY IF EXISTS "maker_portfolio_delete_verified_owner_or_admin" ON public.maker_portfolio_items;
CREATE POLICY "maker_portfolio_delete_verified_owner_or_admin"
  ON public.maker_portfolio_items FOR DELETE
  TO authenticated
  USING (public.is_admin() OR (is_demo = false AND public.is_verified_tailor_owner(studio_id)));

-- ---------------------------------------------------------------------------
-- 5. catalog_looks policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "catalog_looks_select_published_or_admin" ON public.catalog_looks;
CREATE POLICY "catalog_looks_select_published_or_admin"
  ON public.catalog_looks FOR SELECT
  TO anon, authenticated
  USING (is_published = true OR public.is_admin());

DROP POLICY IF EXISTS "catalog_looks_insert_admin_only" ON public.catalog_looks;
CREATE POLICY "catalog_looks_insert_admin_only"
  ON public.catalog_looks FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "catalog_looks_update_admin_only" ON public.catalog_looks;
CREATE POLICY "catalog_looks_update_admin_only"
  ON public.catalog_looks FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "catalog_looks_delete_admin_only" ON public.catalog_looks;
CREATE POLICY "catalog_looks_delete_admin_only"
  ON public.catalog_looks FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- ---------------------------------------------------------------------------
-- 6. saved_looks policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "saved_looks_select_own" ON public.saved_looks;
CREATE POLICY "saved_looks_select_own"
  ON public.saved_looks FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "saved_looks_insert_own" ON public.saved_looks;
CREATE POLICY "saved_looks_insert_own"
  ON public.saved_looks FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "saved_looks_delete_own" ON public.saved_looks;
CREATE POLICY "saved_looks_delete_own"
  ON public.saved_looks FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 7. measurements policies
-- ---------------------------------------------------------------------------
-- Verified makers can read measurements ONLY while actively assigned to a
-- non-rejected/non-cancelled request or an active (non-completed/non-cancelled) order.
DROP POLICY IF EXISTS "measurements_select_own_active_maker_or_admin" ON public.measurements;
CREATE POLICY "measurements_select_own_active_maker_or_admin"
  ON public.measurements FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.tailoring_requests tr
      JOIN public.tailor_studios ts ON ts.id = tr.assigned_tailor_id
      WHERE tr.customer_id = measurements.user_id
        AND ts.owner_id = auth.uid()
        AND ts.is_verified = true
        AND ts.is_demo = false
        AND tr.status IN ('maker_assigned', 'quoted', 'accepted')
    )
    OR EXISTS (
      SELECT 1
      FROM public.orders o
      JOIN public.tailor_studios ts ON ts.id = o.studio_id
      WHERE o.customer_id = measurements.user_id
        AND ts.owner_id = auth.uid()
        AND ts.is_verified = true
        AND ts.is_demo = false
        AND o.status IN ('confirmed', 'in_production', 'trial', 'ready')
    )
  );

DROP POLICY IF EXISTS "measurements_insert_own" ON public.measurements;
CREATE POLICY "measurements_insert_own"
  ON public.measurements FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "measurements_update_own_or_admin" ON public.measurements;
CREATE POLICY "measurements_update_own_or_admin"
  ON public.measurements FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "measurements_delete_own_or_admin" ON public.measurements;
CREATE POLICY "measurements_delete_own_or_admin"
  ON public.measurements FOR DELETE
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

-- ---------------------------------------------------------------------------
-- 8. tailoring_requests policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "tailoring_requests_select_customer_assigned_maker_or_admin" ON public.tailoring_requests;
CREATE POLICY "tailoring_requests_select_customer_assigned_maker_or_admin"
  ON public.tailoring_requests FOR SELECT
  TO authenticated
  USING (
    customer_id = auth.uid()
    OR public.is_admin()
    OR (
      assigned_tailor_id IS NOT NULL
      AND public.is_verified_tailor_owner(assigned_tailor_id)
      AND status IN ('maker_assigned', 'quoted', 'accepted')
    )
  );

-- Customers create requests in status 'requested' with assigned_tailor_id NULL.
DROP POLICY IF EXISTS "tailoring_requests_insert_customer" ON public.tailoring_requests;
CREATE POLICY "tailoring_requests_insert_customer"
  ON public.tailoring_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    customer_id = auth.uid()
    AND status = 'requested'
    AND assigned_tailor_id IS NULL
    AND (
      preferred_tailor_id IS NULL
      OR EXISTS (
        SELECT 1
        FROM public.tailor_studios ts
        WHERE ts.id = preferred_tailor_id
          AND ts.is_verified = true
          AND (ts.owner_id IS NULL OR ts.owner_id <> auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "tailoring_requests_update_customer_assigned_maker_or_admin" ON public.tailoring_requests;
CREATE POLICY "tailoring_requests_update_customer_assigned_maker_or_admin"
  ON public.tailoring_requests FOR UPDATE
  TO authenticated
  USING (
    customer_id = auth.uid()
    OR public.is_admin()
    OR (assigned_tailor_id IS NOT NULL AND public.is_verified_tailor_owner(assigned_tailor_id))
  )
  WITH CHECK (
    customer_id = auth.uid()
    OR public.is_admin()
    OR (assigned_tailor_id IS NOT NULL AND public.is_verified_tailor_owner(assigned_tailor_id))
  );

DROP POLICY IF EXISTS "tailoring_requests_delete_unconfirmed_customer_or_admin" ON public.tailoring_requests;
CREATE POLICY "tailoring_requests_delete_unconfirmed_customer_or_admin"
  ON public.tailoring_requests FOR DELETE
  TO authenticated
  USING (
    (customer_id = auth.uid() AND status IN ('requested', 'under_review'))
    OR public.is_admin()
  );

-- ---------------------------------------------------------------------------
-- 9. request_images policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "request_images_select_owner_active_maker_or_admin" ON public.request_images;
CREATE POLICY "request_images_select_owner_active_maker_or_admin"
  ON public.request_images FOR SELECT
  TO authenticated
  USING (
    owner_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.tailoring_requests tr
      JOIN public.tailor_studios ts ON ts.id = tr.assigned_tailor_id
      WHERE tr.id = request_images.request_id
        AND ts.owner_id = auth.uid()
        AND ts.is_verified = true
        AND ts.is_demo = false
        AND tr.status IN ('maker_assigned', 'quoted', 'accepted')
    )
  );

DROP POLICY IF EXISTS "request_images_insert_own_editable" ON public.request_images;
CREATE POLICY "request_images_insert_own_editable"
  ON public.request_images FOR INSERT
  TO authenticated
  WITH CHECK (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.tailoring_requests tr
      WHERE tr.id = request_images.request_id
        AND tr.customer_id = auth.uid()
        AND tr.status IN ('requested', 'under_review')
    )
  );

DROP POLICY IF EXISTS "request_images_delete_own_editable_or_admin" ON public.request_images;
CREATE POLICY "request_images_delete_own_editable_or_admin"
  ON public.request_images FOR DELETE
  TO authenticated
  USING (
    public.is_admin()
    OR (
      owner_id = auth.uid()
      AND EXISTS (
        SELECT 1
        FROM public.tailoring_requests tr
        WHERE tr.id = request_images.request_id
          AND tr.customer_id = auth.uid()
          AND tr.status IN ('requested', 'under_review')
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 10. quotations policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "quotations_select_customer_maker_or_admin" ON public.quotations;
CREATE POLICY "quotations_select_customer_maker_or_admin"
  ON public.quotations FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR public.is_verified_tailor_owner(studio_id)
    OR EXISTS (
      SELECT 1
      FROM public.tailoring_requests tr
      WHERE tr.id = quotations.request_id
        AND tr.customer_id = auth.uid()
    )
  );

-- Assigned verified makers (or admins) may submit a pending quotation.
DROP POLICY IF EXISTS "quotations_insert_assigned_maker_or_admin" ON public.quotations;
CREATE POLICY "quotations_insert_assigned_maker_or_admin"
  ON public.quotations FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin()
    OR (
      status = 'pending'
      AND public.is_verified_tailor_owner(studio_id)
      AND EXISTS (
        SELECT 1
        FROM public.tailoring_requests tr
        WHERE tr.id = quotations.request_id
          AND tr.assigned_tailor_id = quotations.studio_id
          AND tr.status IN ('maker_assigned', 'quoted')
      )
    )
  );

-- Makers may only withdraw their own pending quotation; accept/reject happens via accept_quotation().
DROP POLICY IF EXISTS "quotations_update_maker_withdraw_or_admin" ON public.quotations;
CREATE POLICY "quotations_update_maker_withdraw_or_admin"
  ON public.quotations FOR UPDATE
  TO authenticated
  USING (
    public.is_admin()
    OR (status = 'pending' AND public.is_verified_tailor_owner(studio_id))
  )
  WITH CHECK (
    public.is_admin()
    OR (status = 'withdrawn' AND public.is_verified_tailor_owner(studio_id))
  );

-- ---------------------------------------------------------------------------
-- 11. orders policies
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "orders_select_customer_maker_or_admin" ON public.orders;
CREATE POLICY "orders_select_customer_maker_or_admin"
  ON public.orders FOR SELECT
  TO authenticated
  USING (
    customer_id = auth.uid()
    OR public.is_admin()
    OR public.is_verified_tailor_owner(studio_id)
  );

-- Only assigned verified maker or admin may update order status/eta (enforced by trg_guard_order_update).
DROP POLICY IF EXISTS "orders_update_assigned_maker_or_admin" ON public.orders;
CREATE POLICY "orders_update_assigned_maker_or_admin"
  ON public.orders FOR UPDATE
  TO authenticated
  USING (public.is_admin() OR public.is_verified_tailor_owner(studio_id))
  WITH CHECK (public.is_admin() OR public.is_verified_tailor_owner(studio_id));
