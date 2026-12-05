import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import moodOldMoney from "@/assets/mood-oldmoney.jpg";
import tailor1Avatar from "@/assets/tailor1-avatar.jpg";
import tailor1Final from "@/assets/tailor1-final.jpg";
import tailor1Ref from "@/assets/tailor1-ref.jpg";
import tailor2Studio from "@/assets/tailor2-studio.jpg";

export type DemoPortfolioItem = {
  id: string;
  studio_id: string;
  slug: string | null;
  title: string;
  category: string;
  description: string;
  image_path: string;
  reference_image_path: string | null;
  starting_price_inr: number | null;
  is_published: boolean;
  is_demo: boolean;
  sort_order: number;
};

export type DemoStudio = {
  id: string;
  slug: string | null;
  studio_name: string;
  specialty: string;
  neighborhood: string;
  starting_price_inr: number;
  tags: string[];
  is_verified: boolean;
  is_demo: boolean;
  portfolio_items: DemoPortfolioItem[];
};

export type DemoStudiosResult = {
  studios: DemoStudio[];
  source: "supabase" | "fallback";
};

export type DemoStudioDetailResult = {
  studio: DemoStudio | null;
  source: "supabase" | "fallback";
};

export type DemoMatchReason = "preferred" | "category" | "illustrative";

export type DemoRecommendation = {
  studio: DemoStudio;
  matchReason: DemoMatchReason;
  matchLabel: string;
  isDemo: true;
};

export type DemoQuotation = {
  id: string;
  requestId: string;
  studioId: string;
  studioSlug: string;
  studioName: string;
  studioNeighborhood: string;
  priceInr: number;
  estimatedDays: number;
  scopeNotes: string;
  matchReason: DemoMatchReason;
  isDemo: true;
};

export type DemoRecommendationRequest = {
  id: string;
  garmentTitle: string;
  category: string;
  fitPreference?: string;
  budgetRange?: string;
  preferredTailorSlug?: string | null;
};

const SEEDED_ASSET_MAP: Record<string, string> = {
  "studios/demo-studio-kim/final-blazer.jpg": tailor1Final,
  "studios/demo-studio-kim/ref-blazer.jpg": tailor1Ref,
  "studios/demo-thread-and-form/trousers.jpg": tailor2Studio,
};

const STUDIO_AVATAR_MAP: Record<string, string> = {
  "demo-studio-kim": tailor1Avatar,
  "demo-thread-and-form": tailor2Studio,
  "demo-maison-dartiste": moodOldMoney,
};

export const FALLBACK_DEMO_STUDIOS: DemoStudio[] = [
  {
    id: "fallback-demo-studio-kim",
    slug: "demo-studio-kim",
    studio_name: "Studio Kim",
    specialty: "Contemporary Silhouettes",
    neighborhood: "Indiranagar",
    starting_price_inr: 2800,
    tags: ["Co-ords", "Blazers", "Suits"],
    is_verified: true,
    is_demo: true,
    portfolio_items: [
      {
        id: "fallback-demo-kim-linen-blazer",
        studio_id: "fallback-demo-studio-kim",
        slug: "demo-kim-linen-blazer",
        title: "Oversized Linen Blazer",
        category: "Blazers",
        description:
          "Relaxed drop-shoulder linen blazer recreated from editorial street-style reference.",
        image_path: "studios/demo-studio-kim/final-blazer.jpg",
        reference_image_path: "studios/demo-studio-kim/ref-blazer.jpg",
        starting_price_inr: 4800,
        is_published: true,
        is_demo: true,
        sort_order: 0,
      },
    ],
  },
  {
    id: "fallback-demo-thread-and-form",
    slug: "demo-thread-and-form",
    studio_name: "Thread & Form",
    specialty: "Western Formalwear",
    neighborhood: "HSR Layout",
    starting_price_inr: 3200,
    tags: ["Trousers", "Shirts", "Blazers"],
    is_verified: true,
    is_demo: true,
    portfolio_items: [
      {
        id: "fallback-demo-thread-mens-essentials",
        studio_id: "fallback-demo-thread-and-form",
        slug: "demo-thread-mens-essentials",
        title: "Structured Wool-Blend Trousers",
        category: "Trousers",
        description: "High-waisted pleated trousers with clean drape and custom hem.",
        image_path: "studios/demo-thread-and-form/trousers.jpg",
        reference_image_path: null,
        starting_price_inr: 3500,
        is_published: true,
        is_demo: true,
        sort_order: 0,
      },
    ],
  },
  {
    id: "fallback-demo-maison-dartiste",
    slug: "demo-maison-dartiste",
    studio_name: "Maison d'Artiste",
    specialty: "Structured Tailoring",
    neighborhood: "Koramangala",
    starting_price_inr: 4500,
    tags: ["Blazers", "Suits"],
    is_verified: true,
    is_demo: true,
    portfolio_items: [],
  },
];

export function resolveDemoImageUrl(imagePath: string | null | undefined): string | null {
  if (!imagePath) return null;
  if (SEEDED_ASSET_MAP[imagePath]) {
    return SEEDED_ASSET_MAP[imagePath];
  }
  if (
    imagePath.startsWith("http://") ||
    imagePath.startsWith("https://") ||
    imagePath.startsWith("/")
  ) {
    return imagePath;
  }
  if (!isSupabaseConfigured()) return null;

  const supabase = getSupabaseClient();
  const { data } = supabase.storage.from("catalog-assets").getPublicUrl(imagePath);
  return data.publicUrl;
}

export function resolveStudioPreviewImage(studio: DemoStudio): string {
  const firstItem = studio.portfolio_items[0];
  const resolvedItem = resolveDemoImageUrl(firstItem?.image_path);
  if (resolvedItem) return resolvedItem;
  if (studio.slug && STUDIO_AVATAR_MAP[studio.slug]) {
    return STUDIO_AVATAR_MAP[studio.slug];
  }
  return tailor1Avatar;
}

export function resolveStudioAvatar(slug: string | null): string {
  if (slug && STUDIO_AVATAR_MAP[slug]) {
    return STUDIO_AVATAR_MAP[slug];
  }
  return tailor1Avatar;
}

type RawStudioRow = Omit<DemoStudio, "portfolio_items"> & {
  maker_portfolio_items: DemoPortfolioItem[] | null;
};

function normalizeStudio(row: RawStudioRow): DemoStudio {
  const publishedItems = (row.maker_portfolio_items ?? [])
    .filter((item) => item.is_published)
    .sort((a, b) => a.sort_order - b.sort_order);

  return {
    id: row.id,
    slug: row.slug,
    studio_name: row.studio_name,
    specialty: row.specialty,
    neighborhood: row.neighborhood,
    starting_price_inr: row.starting_price_inr,
    tags: row.tags ?? [],
    is_verified: row.is_verified,
    is_demo: row.is_demo,
    portfolio_items: publishedItems,
  };
}

export async function fetchDemoStudios(): Promise<DemoStudiosResult> {
  if (!isSupabaseConfigured()) {
    return { studios: FALLBACK_DEMO_STUDIOS, source: "fallback" };
  }

  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("tailor_studios")
      .select(
        "id, slug, studio_name, specialty, neighborhood, starting_price_inr, tags, is_verified, is_demo, maker_portfolio_items(id, studio_id, slug, title, category, description, image_path, reference_image_path, starting_price_inr, is_published, is_demo, sort_order)",
      )
      .eq("is_verified", true)
      .eq("is_demo", true)
      .order("starting_price_inr", { ascending: true });

    if (error || !data) {
      return { studios: FALLBACK_DEMO_STUDIOS, source: "fallback" };
    }

    return {
      studios: (data as RawStudioRow[]).map(normalizeStudio),
      source: "supabase",
    };
  } catch {
    return { studios: FALLBACK_DEMO_STUDIOS, source: "fallback" };
  }
}

export async function fetchDemoStudioBySlug(slug: string): Promise<DemoStudioDetailResult> {
  if (!/^[a-z0-9-]+$/.test(slug)) {
    return { studio: null, source: isSupabaseConfigured() ? "supabase" : "fallback" };
  }

  if (!isSupabaseConfigured()) {
    return {
      studio: FALLBACK_DEMO_STUDIOS.find((item) => item.slug === slug) ?? null,
      source: "fallback",
    };
  }

  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("tailor_studios")
      .select(
        "id, slug, studio_name, specialty, neighborhood, starting_price_inr, tags, is_verified, is_demo, maker_portfolio_items(id, studio_id, slug, title, category, description, image_path, reference_image_path, starting_price_inr, is_published, is_demo, sort_order)",
      )
      .eq("slug", slug)
      .eq("is_verified", true)
      .eq("is_demo", true)
      .maybeSingle();

    if (error) {
      return {
        studio: FALLBACK_DEMO_STUDIOS.find((item) => item.slug === slug) ?? null,
        source: "fallback",
      };
    }

    return {
      studio: data ? normalizeStudio(data as RawStudioRow) : null,
      source: "supabase",
    };
  } catch {
    return {
      studio: FALLBACK_DEMO_STUDIOS.find((item) => item.slug === slug) ?? null,
      source: "fallback",
    };
  }
}

function hashSeed(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

const MATCH_PRIORITY: Record<DemoMatchReason, number> = {
  preferred: 0,
  category: 1,
  illustrative: 2,
};

export function getDemoRecommendations(
  request: DemoRecommendationRequest,
  studios: DemoStudio[] = FALLBACK_DEMO_STUDIOS,
): DemoRecommendation[] {
  const pool = studios.length > 0 ? studios : FALLBACK_DEMO_STUDIOS;
  const normalizedCategory = request.category.trim().toLowerCase();

  const ranked = pool.map((studio): DemoRecommendation => {
    if (request.preferredTailorSlug && studio.slug === request.preferredTailorSlug) {
      return {
        studio,
        matchReason: "preferred",
        matchLabel: "Preferred Demo Studio",
        isDemo: true,
      };
    }

    const matchesCategory =
      normalizedCategory.length > 0 &&
      studio.tags.some((tag) => tag.trim().toLowerCase() === normalizedCategory);

    if (matchesCategory) {
      return {
        studio,
        matchReason: "category",
        matchLabel: "Illustrative Category Match",
        isDemo: true,
      };
    }

    return {
      studio,
      matchReason: "illustrative",
      matchLabel: "Illustrative Demo Studio",
      isDemo: true,
    };
  });

  return ranked.sort((a, b) => {
    const priorityDiff = MATCH_PRIORITY[a.matchReason] - MATCH_PRIORITY[b.matchReason];
    if (priorityDiff !== 0) return priorityDiff;
    return a.studio.starting_price_inr - b.studio.starting_price_inr;
  });
}

export function getDemoQuotationsForRequest(
  request: DemoRecommendationRequest,
  studios: DemoStudio[] = FALLBACK_DEMO_STUDIOS,
): DemoQuotation[] {
  const recommendations = getDemoRecommendations(request, studios).slice(0, 3);
  const garmentLabel = request.garmentTitle.trim() || request.category || "custom garment";
  const fitLabel = request.fitPreference?.trim() || "custom fit";

  return recommendations.map(({ studio, matchReason }) => {
    const studioSlug = studio.slug ?? studio.id;
    const seed = hashSeed(`${request.id}:${studioSlug}`);
    const priceStep = ((seed % 7) + 2) * 250;
    const priceInr = Math.round((studio.starting_price_inr + priceStep) / 100) * 100;
    const estimatedDays = 12 + (seed % 10);

    return {
      id: `demo-quote:${request.id}:${studioSlug}`,
      requestId: request.id,
      studioId: studio.id,
      studioSlug,
      studioName: studio.studio_name,
      studioNeighborhood: studio.neighborhood,
      priceInr,
      estimatedDays,
      scopeNotes: `Illustrative quote for ${garmentLabel} (${fitLabel}) by ${studio.studio_name} — includes pattern drafting, fabric prep, and trial fitting.`,
      matchReason,
      isDemo: true,
    };
  });
}
