-- Atelier — Phase 3, Step 3
-- seed.sql
-- Idempotent seed for catalog_looks, clearly labelled demo tailor_studios,
-- and demo maker_portfolio_items.
-- Does NOT create fake auth.users, fake customers, or fake transactions.

-- 1. Curated catalog looks
INSERT INTO public.catalog_looks (slug, title, category, price_inr, image_path, is_published)
VALUES
  ('draped-coord', 'Draped Silk Co-ord', 'Co-ords', 4200, 'looks/draped-coord.jpg', true),
  ('seoul-oversized', 'Seoul Oversized Shirt', 'Shirts', 3100, 'looks/seoul-oversized.jpg', true),
  ('linen-coord', 'Relaxed Linen Co-ord', 'Co-ords', 2800, 'looks/linen-coord.jpg', true),
  ('tailored-blazer', 'Tailored Linen Blazer', 'Blazers', 5400, 'looks/tailored-blazer.jpg', true),
  ('textured-knit', 'Textured Knitwear', 'Knitwear', 3600, 'looks/textured-knit.jpg', true),
  ('modern-essentials', 'Modern Men''s Essentials', 'Trousers', 3500, 'looks/modern-essentials.jpg', true)
ON CONFLICT (slug) DO UPDATE
SET
  title = EXCLUDED.title,
  category = EXCLUDED.category,
  price_inr = EXCLUDED.price_inr,
  image_path = EXCLUDED.image_path,
  is_published = EXCLUDED.is_published;

-- 2. Clearly labelled demo maker studios (is_demo = true, owner_id = NULL)
INSERT INTO public.tailor_studios (
  slug,
  owner_id,
  studio_name,
  specialty,
  neighborhood,
  starting_price_inr,
  tags,
  is_verified,
  is_demo
)
VALUES
  (
    'demo-studio-kim',
    NULL,
    'Studio Kim',
    'Contemporary Silhouettes',
    'Indiranagar',
    2800,
    ARRAY['Co-ords', 'Blazers', 'Suits'],
    true,
    true
  ),
  (
    'demo-thread-and-form',
    NULL,
    'Thread & Form',
    'Western Formalwear',
    'HSR Layout',
    3200,
    ARRAY['Trousers', 'Shirts', 'Blazers'],
    true,
    true
  ),
  (
    'demo-maison-dartiste',
    NULL,
    'Maison d''Artiste',
    'Structured Tailoring',
    'Koramangala',
    4500,
    ARRAY['Blazers', 'Suits'],
    true,
    true
  )
ON CONFLICT (slug) DO UPDATE
SET
  studio_name = EXCLUDED.studio_name,
  specialty = EXCLUDED.specialty,
  neighborhood = EXCLUDED.neighborhood,
  starting_price_inr = EXCLUDED.starting_price_inr,
  tags = EXCLUDED.tags,
  is_verified = EXCLUDED.is_verified,
  is_demo = true,
  owner_id = NULL;

-- 3. Demo maker portfolio items linked to demo studios
INSERT INTO public.maker_portfolio_items (
  studio_id,
  slug,
  title,
  category,
  description,
  image_path,
  reference_image_path,
  starting_price_inr,
  is_published,
  is_demo,
  sort_order
)
SELECT
  ts.id,
  v.slug,
  v.title,
  v.category,
  v.description,
  v.image_path,
  v.reference_image_path,
  v.starting_price_inr,
  true,
  true,
  v.sort_order
FROM (
  VALUES
    (
      'demo-studio-kim',
      'demo-kim-linen-blazer',
      'Oversized Linen Blazer',
      'Blazers',
      'Relaxed drop-shoulder linen blazer recreated from editorial street-style reference.',
      'studios/demo-studio-kim/final-blazer.jpg',
      'studios/demo-studio-kim/ref-blazer.jpg',
      4800,
      0
    ),
    (
      'demo-thread-and-form',
      'demo-thread-mens-essentials',
      'Structured Wool-Blend Trousers',
      'Trousers',
      'High-waisted pleated trousers with clean drape and custom hem.',
      'studios/demo-thread-and-form/trousers.jpg',
      NULL,
      3500,
      0
    )
) AS v(studio_slug, slug, title, category, description, image_path, reference_image_path, starting_price_inr, sort_order)
JOIN public.tailor_studios ts ON ts.slug = v.studio_slug
ON CONFLICT (slug) DO UPDATE
SET
  studio_id = EXCLUDED.studio_id,
  title = EXCLUDED.title,
  category = EXCLUDED.category,
  description = EXCLUDED.description,
  image_path = EXCLUDED.image_path,
  reference_image_path = EXCLUDED.reference_image_path,
  starting_price_inr = EXCLUDED.starting_price_inr,
  is_published = EXCLUDED.is_published,
  is_demo = true,
  sort_order = EXCLUDED.sort_order;
