-- Atelier — Phase 3, Step 3
-- 003_storage_policies.sql
-- Storage bucket definitions and private/public access policies.

-- ---------------------------------------------------------------------------
-- 1. Create Storage buckets
-- ---------------------------------------------------------------------------
-- Private bucket for customer inspiration uploads (JPEG, PNG, WebP, max 5 MB)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'inspiration-images',
  'inspiration-images',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read-only bucket for curated catalog & verified studio portfolio imagery
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'catalog-assets',
  'catalog-assets',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- 2. inspiration-images policies (private bucket)
-- Path convention: {auth.uid()}/{request_id}/{image_uuid}.{ext}
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "inspiration_images_select_owner_active_maker_admin" ON storage.objects;
CREATE POLICY "inspiration_images_select_owner_active_maker_admin"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'inspiration-images'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
      OR EXISTS (
        SELECT 1
        FROM public.request_images ri
        JOIN public.tailoring_requests tr ON tr.id = ri.request_id
        JOIN public.tailor_studios ts ON ts.id = tr.assigned_tailor_id
        WHERE ri.storage_path = name
          AND ts.owner_id = auth.uid()
          AND ts.is_verified = true
          AND ts.is_demo = false
          AND tr.status IN ('maker_assigned', 'quoted', 'accepted')
      )
    )
  );

DROP POLICY IF EXISTS "inspiration_images_insert_own_request" ON storage.objects;
CREATE POLICY "inspiration_images_insert_own_request"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'inspiration-images'
    AND array_length(storage.foldername(name), 1) = 2
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND name ~* '\.(jpg|jpeg|png|webp)$'
    AND EXISTS (
      SELECT 1
      FROM public.tailoring_requests tr
      WHERE tr.id::text = (storage.foldername(name))[2]
        AND tr.customer_id = auth.uid()
        AND tr.status IN ('requested', 'under_review')
    )
  );

DROP POLICY IF EXISTS "inspiration_images_delete_own_editable" ON storage.objects;
CREATE POLICY "inspiration_images_delete_own_editable"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'inspiration-images'
    AND (
      public.is_admin()
      OR (
        (storage.foldername(name))[1] = auth.uid()::text
        AND EXISTS (
          SELECT 1
          FROM public.tailoring_requests tr
          WHERE tr.id::text = (storage.foldername(name))[2]
            AND tr.customer_id = auth.uid()
            AND tr.status IN ('requested', 'under_review')
        )
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 3. catalog-assets policies (public read; admin + scoped verified maker write)
-- Studio portfolio path convention: studios/{studio_id}/{image_uuid}.{ext}
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "catalog_assets_public_read" ON storage.objects;
CREATE POLICY "catalog_assets_public_read"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'catalog-assets');

DROP POLICY IF EXISTS "catalog_assets_admin_or_maker_insert" ON storage.objects;
CREATE POLICY "catalog_assets_admin_or_maker_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'catalog-assets'
    AND (
      public.is_admin()
      OR (
        array_length(storage.foldername(name), 1) = 2
        AND (storage.foldername(name))[1] = 'studios'
        AND name ~* '\.(jpg|jpeg|png|webp)$'
        AND EXISTS (
          SELECT 1
          FROM public.tailor_studios ts
          WHERE ts.id::text = (storage.foldername(name))[2]
            AND ts.owner_id = auth.uid()
            AND ts.is_verified = true
            AND ts.is_demo = false
        )
      )
    )
  );

DROP POLICY IF EXISTS "catalog_assets_admin_or_maker_update" ON storage.objects;
CREATE POLICY "catalog_assets_admin_or_maker_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'catalog-assets'
    AND (
      public.is_admin()
      OR (
        (storage.foldername(name))[1] = 'studios'
        AND EXISTS (
          SELECT 1
          FROM public.tailor_studios ts
          WHERE ts.id::text = (storage.foldername(name))[2]
            AND ts.owner_id = auth.uid()
            AND ts.is_verified = true
            AND ts.is_demo = false
        )
      )
    )
  )
  WITH CHECK (
    bucket_id = 'catalog-assets'
    AND (
      public.is_admin()
      OR (
        (storage.foldername(name))[1] = 'studios'
        AND EXISTS (
          SELECT 1
          FROM public.tailor_studios ts
          WHERE ts.id::text = (storage.foldername(name))[2]
            AND ts.owner_id = auth.uid()
            AND ts.is_verified = true
            AND ts.is_demo = false
        )
      )
    )
  );

DROP POLICY IF EXISTS "catalog_assets_admin_or_maker_delete" ON storage.objects;
CREATE POLICY "catalog_assets_admin_or_maker_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'catalog-assets'
    AND (
      public.is_admin()
      OR (
        (storage.foldername(name))[1] = 'studios'
        AND EXISTS (
          SELECT 1
          FROM public.tailor_studios ts
          WHERE ts.id::text = (storage.foldername(name))[2]
            AND ts.owner_id = auth.uid()
            AND ts.is_verified = true
            AND ts.is_demo = false
        )
      )
    )
  );
