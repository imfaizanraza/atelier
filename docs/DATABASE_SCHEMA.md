# Atelier Database Schema

This document describes the PostgreSQL schema defined in:

- `supabase/migrations/001_initial_schema.sql`
- `supabase/migrations/002_rls_policies.sql`
- `supabase/migrations/003_storage_policies.sql`
- `supabase/seed.sql`

## Entity Relationship Overview

```text
auth.users (1) ──< (1) profiles
profiles   (1) ──< (0..N) maker_applications
profiles   (1) ──< (0..1) tailor_studios (owner_id nullable iff is_demo = true)
tailor_studios (1) ──< (0..N) maker_portfolio_items
profiles   (1) ──< (0..1) measurements
profiles   (1) ──< (0..N) saved_looks >── (1) catalog_looks
profiles   (1) ──< (0..N) tailoring_requests ──< (0..N) request_images (max 4)
tailoring_requests (1) ──< (0..N) quotations >── (1) tailor_studios
tailoring_requests (1) ──< (0..1) orders (UNIQUE request_id, UNIQUE quotation_id)
```

## Domain Enums

- `public.user_role`: `'customer' | 'tailor' | 'admin'`
- `public.application_status`: `'pending' | 'approved' | 'rejected'`
- `public.request_status`: `'requested' | 'under_review' | 'maker_assigned' | 'quoted' | 'accepted' | 'rejected' | 'cancelled'`
- `public.quotation_status`: `'pending' | 'accepted' | 'rejected' | 'withdrawn'`
- `public.order_status`: `'confirmed' | 'in_production' | 'trial' | 'ready' | 'completed' | 'cancelled'`
- `public.measurement_unit`: `'in' | 'cm'`

## Tables (11)

1. **`public.profiles`**: 1:1 with `auth.users`. Auto-created by `handle_new_user()` with `role = 'customer'`. `guard_profile_role_change()` blocks non-admin updates to `role`.
2. **`public.maker_applications`**: Allows authenticated users to apply (`status = 'pending'`, max 1 pending per user). Admins approve via `approve_maker_application(application_id)` or reject via `UPDATE`.
3. **`public.tailor_studios`**: Verified real studios (`is_demo = false`, `owner_id NOT NULL`) and clearly labelled demo studios (`is_demo = true`, `owner_id IS NULL`). Enforced by `chk_tailor_studio_owner_required` and `chk_tailor_studio_demo_no_owner`.
4. **`public.maker_portfolio_items`**: Showcase entries per studio. Verified real studio owners manage their own items; demo items (`is_demo = true`) are admin/seed-managed.
5. **`public.catalog_looks`**: Publicly browsable curated inspiration catalog (`price_inr integer > 0`).
6. **`public.saved_looks`**: Customer wishlist (`PRIMARY KEY (user_id, look_id)`).
7. **`public.measurements`**: Customer sizing profile (`user_id UNIQUE`).
8. **`public.tailoring_requests`**: Customer requests (`status = 'requested'` on insert). Separates `preferred_tailor_id` (customer preference, editable while `requested`/`under_review`) from `assigned_tailor_id` (admin-assigned only).
9. **`public.request_images`**: Metadata for private `inspiration-images` blobs. `storage_path` is constrained to `{owner_id}/{request_id}/%` and capped at 4 images per request by `enforce_max_request_images()`.
10. **`public.quotations`**: Maker quotes (`price_inr`, `estimated_delivery_days`, `scope_notes`, `status`). Multiple quotes per request are allowed; partial unique index `idx_quotations_one_accepted_per_request` guarantees at most one `'accepted'` quote per request.
11. **`public.orders`**: Confirmed tailoring orders (`UNIQUE(request_id)`, `UNIQUE(quotation_id)`). Direct `INSERT`/`DELETE` is revoked from `authenticated`/`anon`; rows are created exclusively by `public.accept_quotation(quotation_id)`.

## Request → Quotation → Order Workflow

1. **Request**: Customer submits `tailoring_requests` (`status = 'requested'`, `assigned_tailor_id = NULL`, optional `preferred_tailor_id`) and uploads up to 4 images into `inspiration-images/{uid}/{request_id}/`.
2. **Review & Assignment**: Admin reviews (`under_review`) and sets `assigned_tailor_id` + `status = 'maker_assigned'`.
3. **Quotation**: Assigned verified maker submits one or more `'pending'` `quotations` and transitions request to `'quoted'`.
4. **Acceptance**: Customer calls `public.accept_quotation(quotation_id)` (`SECURITY DEFINER`):
   - Locks quotation and request rows (`FOR UPDATE`) to prevent concurrent double-acceptance.
   - Verifies caller owns the request, quotation is `'pending'`, and studio is verified & non-demo.
   - Marks chosen quotation `'accepted'`, rejects competing `'pending'` quotations, updates request to `'accepted'`, and inserts exactly one `'confirmed'` row in `orders`.
5. **Production**: Assigned verified maker updates `orders.status` along `confirmed → in_production (| cancelled) → trial (| cancelled) → ready → completed` and `eta_label`.

## Access-Control Boundaries

- **Demo Makers**: `is_demo = true` requires `owner_id IS NULL`. `is_verified_tailor_owner()` explicitly requires `is_demo = false`, so no user can ever authenticate or act as a demo studio.
- **Measurements & Private Images**: Assigned verified makers can read a customer's `measurements`, `request_images`, and `inspiration-images` storage objects **only** during active requests (`status IN ('maker_assigned','quoted','accepted')`) or active orders (`status IN ('confirmed','in_production','trial','ready')`).
- **Storage**: `inspiration-images` is private (5 MB; JPEG, PNG, WebP). `catalog-assets` is public-read, with writes restricted to `admin` or verified studio owners under `studios/{studio_id}/`.
