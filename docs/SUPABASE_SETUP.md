# Supabase Setup & Migration Verification Guide

This guide covers setting up a local or hosted Supabase environment for Atelier and testing the SQL migrations in `supabase/`.

## 1. Authentication Configuration (Phase 3 Initial)

- **Enabled Provider**: Email / Password.
- **Deferred Providers**: Google OAuth (planned next), Phone OTP (disabled initially).
- **Guest Browsing**: `catalog_looks`, verified `tailor_studios`, and published `maker_portfolio_items` allow `anon` `SELECT`. Uploading while signed out continues using browser-local `localStorage` + `IndexedDB`; local data must not be cleared until cloud migration succeeds.

## 2. Environment Variables (When Connecting Frontend)

Use only the project URL and publishable/anon key in client-exposed variables:

```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-anon-or-publishable-key>
```

Never expose `SUPABASE_SERVICE_ROLE_KEY` with a `VITE_` prefix or in client bundles.

## 3. Applying Migrations Locally

With the [Supabase CLI](https://supabase.com/docs/guides/cli) (`3.5.0+`, configured via `supabase/config.jsonc`) and Docker running:

```sh
supabase start
supabase db reset
```

`supabase db reset` applies `001_initial_schema.sql`, `002_rls_policies.sql`, `003_storage_policies.sql`, and `supabase/seed.sql` (which seeds 6 catalog looks, 3 demo studios with `is_demo = true`, and 2 demo portfolio items without creating fake `auth.users` rows).

## 4. Hosted Supabase Setup & Migration

When ready to connect a fresh hosted Supabase project (with Email/Password auth enabled in the Dashboard):

```sh
# 1. Authenticate CLI and link your hosted project
supabase login
supabase link --project-ref <your-project-ref>

# 2. Preview migrations that will be applied remotely
supabase db push --remote --dry-run

# 3. Apply migrations 001–003 and seed.sql to the linked hosted project
supabase db push --remote --include-seed
```

> **Note (Supabase CLI 3.5.0+)**: `supabase db push` targets the local stack by default; `--remote` is required to push to the linked hosted database, and `--include-seed` applies `supabase/seed.sql` (`db.seed.sql_paths` in `supabase/config.jsonc`).

### Hosted Post-Migration Verification

In the Supabase Dashboard **SQL Editor**, confirm the schema, RLS, buckets, and demo seed data:

```sql
-- Verify all 11 public tables have RLS enabled
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- Verify storage buckets
SELECT id, public, file_size_limit, allowed_mime_types
FROM storage.buckets
ORDER BY id;

-- Verify seeded catalog looks (6), demo studios (3), and demo portfolio items (2)
SELECT count(*) AS catalog_looks FROM public.catalog_looks;
SELECT count(*) AS demo_studios FROM public.tailor_studios WHERE is_demo = true;
SELECT count(*) AS demo_portfolio_items FROM public.maker_portfolio_items WHERE is_demo = true;
```

## 5. Provisioning Initial Admin & Approving Makers

Because `handle_new_user()` always assigns `role = 'customer'` on signup, promote the first admin using a privileged SQL session (Supabase SQL Editor or `psql` as `postgres`):

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE id = '<admin-auth-user-uuid>';
```

Once an admin account exists, maker applications submitted to `public.maker_applications` are approved atomically via:

```sql
SELECT * FROM public.approve_maker_application('<application-uuid>');
```

## 6. Verification Tests (Requires Local Supabase + `psql`)

After `supabase db reset`, verify these invariants by impersonating `authenticated` JWT claims (`SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub = '<user-uuid>';`):

1. **Role & Maker Self-Approval**:
   - Customer `UPDATE public.profiles SET role = 'admin'` must fail (`Only administrators may change user roles.`).
   - Customer `SELECT public.approve_maker_application(...)` must fail (`Only administrators may approve maker applications.`).
2. **Assignment & Status Locks**:
   - Customer `UPDATE public.tailoring_requests SET assigned_tailor_id = ...` must fail (`Only administrators may assign a maker to a request.`).
   - Customer `UPDATE public.tailoring_requests SET status = 'accepted'` directly must fail (`Customers cannot change request status directly.`).
3. **Max 4 Images**:
   - Inserting a 5th `public.request_images` row for the same `request_id` must fail (`A maximum of 4 inspiration images is allowed per request.`).
4. **Concurrent Quotation Acceptance**:
   - Calling `public.accept_quotation(quote_id)` twice (or concurrently on two quotes for the same request) must create exactly one row in `public.orders` and reject the second call.
5. **Demo Maker Isolation**:
   - Verify demo studios (`is_demo = true`, `owner_id IS NULL`) cannot be updated by any non-admin and cannot receive `accept_quotation()` orders.
6. **Storage Boundaries**:
   - Uploading to `inspiration-images/{other-uid}/...` or `catalog-assets/studios/{other-studio-id}/...` must fail RLS.
   - Uploading to `catalog-assets/studios/{own-verified-studio-id}/piece.jpg` as the verified maker must succeed.
