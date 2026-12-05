-- Atelier — Phase 6
-- 004_profile_avatars_storage.sql
-- Private storage bucket and strict RLS policies for customer profile avatars.
-- Path convention: {auth.uid()}/avatar.{ext}

-- ---------------------------------------------------------------------------
-- 1. Create private profile-avatars bucket without overwriting existing config
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'profile-avatars',
  'profile-avatars',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Explicitly verify bucket configuration matches security expectations.
DO $$
DECLARE
  v_bucket RECORD;
  v_expected_mimes text[] := ARRAY['image/jpeg', 'image/png', 'image/webp'];
BEGIN
  SELECT id, public, file_size_limit, allowed_mime_types
  INTO v_bucket
  FROM storage.buckets
  WHERE id = 'profile-avatars';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bucket profile-avatars does not exist after creation.';
  END IF;

  IF v_bucket.public IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Bucket profile-avatars must be private (public = false).';
  END IF;

  IF v_bucket.file_size_limit IS DISTINCT FROM 5242880 THEN
    RAISE EXCEPTION 'Bucket profile-avatars must enforce file_size_limit = 5242880.';
  END IF;

  IF v_bucket.allowed_mime_types IS NULL
     OR NOT (v_bucket.allowed_mime_types @> v_expected_mimes AND v_bucket.allowed_mime_types <@ v_expected_mimes) THEN
    RAISE EXCEPTION 'Bucket profile-avatars must allow only image/jpeg, image/png, image/webp.';
  END IF;
END
$$;

-- ---------------------------------------------------------------------------
-- 2. storage.objects RLS policies for profile-avatars
-- All four operations enforce:
--   * Exactly one folder
--   * First folder equals auth.uid()::text
--   * Filename matches avatar.(jpg|jpeg|png|webp)
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "profile_avatars_select_own" ON storage.objects;
CREATE POLICY "profile_avatars_select_own"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'profile-avatars'
    AND array_length(storage.foldername(name), 1) = 1
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND storage.filename(name) ~* '^avatar\.(jpg|jpeg|png|webp)$'
  );

DROP POLICY IF EXISTS "profile_avatars_insert_own" ON storage.objects;
CREATE POLICY "profile_avatars_insert_own"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'profile-avatars'
    AND array_length(storage.foldername(name), 1) = 1
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND storage.filename(name) ~* '^avatar\.(jpg|jpeg|png|webp)$'
  );

DROP POLICY IF EXISTS "profile_avatars_update_own" ON storage.objects;
CREATE POLICY "profile_avatars_update_own"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'profile-avatars'
    AND array_length(storage.foldername(name), 1) = 1
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND storage.filename(name) ~* '^avatar\.(jpg|jpeg|png|webp)$'
  )
  WITH CHECK (
    bucket_id = 'profile-avatars'
    AND array_length(storage.foldername(name), 1) = 1
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND storage.filename(name) ~* '^avatar\.(jpg|jpeg|png|webp)$'
  );

DROP POLICY IF EXISTS "profile_avatars_delete_own" ON storage.objects;
CREATE POLICY "profile_avatars_delete_own"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'profile-avatars'
    AND array_length(storage.foldername(name), 1) = 1
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND storage.filename(name) ~* '^avatar\.(jpg|jpeg|png|webp)$'
  );
