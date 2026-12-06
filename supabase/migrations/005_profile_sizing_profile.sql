-- Atelier — Cloud-persisted customer sizing profiles
-- 005_profile_sizing_profile.sql
-- Adds nullable sizing_profile JSONB column to public.profiles.
-- Existing RLS policies on public.profiles (profiles_select_own_or_admin and
-- profiles_update_own_or_admin) enforce authenticated self-only / admin access.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS sizing_profile jsonb NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'chk_profiles_sizing_profile_is_object'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT chk_profiles_sizing_profile_is_object
      CHECK (sizing_profile IS NULL OR jsonb_typeof(sizing_profile) = 'object');
  END IF;
END
$$;

COMMENT ON COLUMN public.profiles.sizing_profile IS
  'Customer-owned sizing guide and manual measurements (JSONB). Nullable; NULL until saved or imported.';
