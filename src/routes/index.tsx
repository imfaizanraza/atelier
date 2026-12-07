import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, BadgeCheck, Heart, Sparkles, Star, X } from "lucide-react";
import { MobileFrame } from "@/components/MobileFrame";
import { TopBar } from "@/components/TopBar";
import { BottomDock } from "@/components/BottomDock";
import { useAuth } from "@/components/AuthProvider";
import { toggleSavedLook, useSavedLookIds } from "@/lib/atelier-store";

import tailor1Ref from "@/assets/tailor1-ref.jpg";
import tailor1Final from "@/assets/tailor1-final.jpg";
import tailor1Avatar from "@/assets/tailor1-avatar.jpg";
import tailor2Studio from "@/assets/tailor2-studio.jpg";
import { ATELIER_IMAGES } from "@/lib/reference-assets";

export const Route = createFileRoute("/")({
  component: Home,
});

type MoodboardItem = {
  catalogId: string;
  title: string;
  count: string;
  img: string;
  description: string;
  materialNote: string;
  tags: string[];
};

const moodboards: MoodboardItem[] = [
  {
    catalogId: "seoul-oversized",
    title: "Seoul Streetwear",
    count: "1.2k Recreations · Demo",
    img: ATELIER_IMAGES.homeMoodboards.seoulStreetwear.src,
    description:
      "Relaxed drop-shoulder shirting and fluid proportions tailored in breathable cotton poplin.",
    materialNote: "Crisp cotton poplin · Dropped shoulder · French seams",
    tags: ["Shirts", "Relaxed Fit", "Cotton Poplin"],
  },
  {
    catalogId: "structured-wool-blazer",
    title: "Old Money Minimalism",
    count: "840 Recreations · Demo",
    img: ATELIER_IMAGES.homeMoodboards.oldMoneyMinimalism.src,
    description:
      "Understated tonal layers with clean structure, natural horn buttons, and timeless drape.",
    materialNote: "Fine wool-blend · Horn buttons · Soft-canvas finish",
    tags: ["Blazers", "Tailored", "Fine Wool"],
  },
  {
    catalogId: "linen-coord",
    title: "Summer Linen Co-ords",
    count: "612 Recreations · Demo",
    img: ATELIER_IMAGES.homeMoodboards.summerLinenCoords.src,
    description:
      "Airy two-piece ensembles cut for warm weather with unlined ease and clean topstitching.",
    materialNote: "European flax linen · Mother-of-pearl · Unlined",
    tags: ["Co-ords", "Linen", "Breathable"],
  },
];

const craftPillars = [
  {
    title: "Pattern & Shears",
    caption: "Hand-cut collars & cuffs",
    img: ATELIER_IMAGES.homeCraftsmanship.patternAndShears.src,
  },
  {
    title: "Thread & Finish",
    caption: "Matched to fabric weave",
    img: ATELIER_IMAGES.homeCraftsmanship.threadAndFinish.src,
  },
  {
    title: "Basted Fitting",
    caption: "Refined on the form",
    img: ATELIER_IMAGES.homeCraftsmanship.bastedFitting.src,
  },
];

type FeaturedStudio = {
  slug: string;
  name: string;
  verified: boolean;
  specialty: string;
  neighborhood: string;
  avatar: string;
  rating?: string;
  referenceImg: string;
  referenceAlt: string;
  stitchedImg: string;
  stitchedAlt: string;
  categories: string[];
  startingPrice: string;
};

const featuredStudios: FeaturedStudio[] = [
  {
    slug: "demo-studio-kim",
    name: "Studio Kim",
    verified: true,
    specialty: "Contemporary Silhouettes",
    neighborhood: "Indiranagar",
    avatar: tailor1Avatar,
    rating: "4.9",
    referenceImg: tailor1Ref,
    referenceAlt: "Studio Kim reference inspiration",
    stitchedImg: tailor1Final,
    stitchedAlt: "Studio Kim finished tailored garment",
    categories: ["Co-ords", "Blazers", "Suits"],
    startingPrice: "From ₹2,800",
  },
  {
    slug: "demo-thread-and-form",
    name: "Thread & Form",
    verified: true,
    specialty: "Western Formalwear",
    neighborhood: "HSR Layout",
    avatar: tailor2Studio,
    referenceImg: ATELIER_IMAGES.studioWorkshop.threadPalette.src,
    referenceAlt: "Thread & Form tailoring thread palette",
    stitchedImg: tailor2Studio,
    stitchedAlt: "Thread & Form finished tailored trousers",
    categories: ["Trousers", "Shirts", "Blazers"],
    startingPrice: "From ₹3,200",
  },
];

function Home() {
  const [selectedMoodboard, setSelectedMoodboard] = useState<MoodboardItem | null>(null);
  const savedIds = useSavedLookIds();
  const { user, profile, isAuthReady } = useAuth();

  const rawDisplayName = (
    profile?.display_name ||
    (typeof user?.user_metadata?.display_name === "string" ? user.user_metadata.display_name : "")
  ).trim();
  const firstName = rawDisplayName ? rawDisplayName.split(/\s+/)[0] : "";

  const greetingText = !isAuthReady
    ? "Welcome"
    : user
      ? firstName
        ? `Welcome, ${firstName}`
        : "Welcome"
      : "Welcome, Visitor";

  return (
    <MobileFrame>
      <TopBar />

      <div className="px-6 pt-1 pb-2 animate-reveal">
        <p className="font-serif text-[1.35rem] leading-snug text-ink">{greetingText}</p>
      </div>

      {/* Hero */}
      <section className="px-6 pt-2 pb-5 animate-reveal">
        <div className="relative rounded-3xl overflow-hidden">
          <img
            src={ATELIER_IMAGES.homeHero.src}
            alt="Atelier craftsmanship: vintage sewing machine on draped cream linen against a warm stone wall"
            width={800}
            height={1000}
            className="w-full aspect-[4/5] object-cover object-center"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "linear-gradient(to top, rgba(8, 8, 10, 0.92) 0%, rgba(8, 8, 10, 0.62) 26%, rgba(8, 8, 10, 0.18) 52%, rgba(8, 8, 10, 0) 72%)",
            }}
          />

          <div className="absolute bottom-6 left-6 right-6">
            <h1 className="font-serif text-[2.5rem] sm:text-[2.75rem] italic leading-[0.96] text-white text-balance max-w-[11ch]">
              Recreate any outfit.
            </h1>
            <p className="text-white/80 text-xs mt-2.5 max-w-[30ch] leading-relaxed">
              Dream it. We’ll stitch it.
            </p>
          </div>
        </div>
      </section>

      {/* Explore Studios Discovery Panel */}
      <section className="px-6 animate-reveal [animation-delay:120ms]">
        <Link
          to="/tailors"
          className="bg-card/85 dark:bg-[#181917] rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 border border-ink/10 hover:border-ink/20 active:scale-[0.99] transition-colors group"
        >
          <div className="min-w-0">
            <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-soft">
              Bengaluru Ateliers
            </span>
            <h2 className="font-serif text-[1.35rem] leading-tight text-ink mt-0.5">
              Explore Studios
            </h2>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="text-xs font-medium text-ink/75 group-hover:text-ink transition-colors">
              Browse all
            </span>
            <span className="size-9 rounded-full bg-transparent border border-ink/15 text-ink/85 flex items-center justify-center group-hover:border-ink/30 group-hover:text-ink transition-colors">
              <ArrowUpRight className="size-4" strokeWidth={1.75} />
            </span>
          </div>
        </Link>
      </section>

      {/* Trending Moodboards */}
      <section className="pt-9 animate-reveal [animation-delay:200ms]">
        <div className="flex justify-between items-end px-6 mb-4">
          <div>
            <span className="text-[10px] font-medium text-zinc-soft uppercase tracking-[0.12em]">
              Discovery
            </span>
            <h2 className="font-serif text-2xl mt-0.5">Trending Moodboards</h2>
          </div>
          <Link to="/discover" className="text-xs font-medium border-b border-ink/20 pb-0.5">
            View all
          </Link>
        </div>
        <div className="flex gap-3.5 overflow-x-auto px-6 no-scrollbar pb-2">
          {moodboards.map((m) => {
            const isSaved = savedIds.includes(m.catalogId);
            return (
              <button
                key={m.catalogId}
                type="button"
                onClick={() => setSelectedMoodboard(m)}
                className="flex-shrink-0 w-44 text-left group active:scale-[0.98] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy rounded-2xl"
              >
                <div className="aspect-[3/4] rounded-2xl overflow-hidden glass-card relative">
                  <img
                    src={m.img}
                    alt={m.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  {isSaved && (
                    <span className="absolute top-2.5 right-2.5 size-7 rounded-full bg-white/90 text-navy flex items-center justify-center shadow-sm">
                      <Heart className="size-3.5 fill-current" />
                    </span>
                  )}
                </div>
                <p className="mt-2.5 text-sm font-medium tracking-tight text-ink">{m.title}</p>
                <p className="text-[11px] text-zinc-soft mt-0.5">{m.count}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Featured Tailors */}
      <section className="px-6 pt-11 animate-reveal [animation-delay:280ms]">
        <div className="flex justify-between items-end mb-5">
          <div>
            <span className="text-[10px] font-medium text-zinc-soft uppercase tracking-[0.12em]">
              Demo Studios
            </span>
            <h2 className="font-serif text-2xl mt-0.5">Featured Tailors</h2>
          </div>
          <Link
            to="/tailors"
            className="text-xs font-medium text-ink/80 hover:text-ink border-b border-ink/25 pb-0.5 transition-colors"
          >
            Explore all
          </Link>
        </div>

        <div className="space-y-4">
          {featuredStudios.map((studio) => (
            <Link
              key={studio.slug}
              to="/tailors/$slug"
              params={{ slug: studio.slug }}
              className="block glass-card rounded-3xl p-4 active:scale-[0.99] transition-transform"
            >
              <article>
                <div className="flex items-start justify-between gap-3 mb-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-11 rounded-full overflow-hidden ring-1 ring-ink/10 shrink-0">
                      <img
                        src={studio.avatar}
                        alt={studio.name}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold tracking-tight truncate">
                          {studio.name}
                        </span>
                        {studio.verified && (
                          <BadgeCheck
                            className="size-3.5 text-[#191a18] fill-lime shrink-0"
                            strokeWidth={2.5}
                          />
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-soft truncate mt-0.5">
                        {studio.specialty} · {studio.neighborhood}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    {studio.rating && (
                      <p className="text-xs font-semibold flex items-center gap-1">
                        <Star className="size-3 fill-ink" strokeWidth={0} /> {studio.rating}
                      </p>
                    )}
                    <span className="text-[10px] text-zinc-soft px-2 py-0.5 rounded-full bg-ink/[0.04]">
                      Demo Studio
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 mb-3.5">
                  <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-ink/5 relative">
                    <img
                      src={studio.referenceImg}
                      alt={studio.referenceAlt}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-2 left-2 text-[9px] font-medium px-2 py-0.5 glass rounded-full text-ink">
                      Reference
                    </span>
                  </div>
                  <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-ink/5 relative">
                    <img
                      src={studio.stitchedImg}
                      alt={studio.stitchedAlt}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-2 left-2 text-[9px] font-medium px-2 py-0.5 glass-dark text-white rounded-full">
                      Stitched
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-ink/5">
                  <div className="flex flex-wrap gap-1.5">
                    {studio.categories.map((category) => (
                      <span
                        key={category}
                        className="px-2.5 py-0.5 text-[11px] font-medium rounded-full bg-ink/[0.04] text-ink/85"
                      >
                        {category}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs font-medium text-ink whitespace-nowrap shrink-0">
                    {studio.startingPrice}
                  </p>
                </div>
              </article>
            </Link>
          ))}
        </div>
      </section>

      {/* Craft & Materials */}
      <section className="px-6 pt-11 animate-reveal [animation-delay:320ms]">
        <div className="mb-4">
          <span className="text-[10px] font-medium text-zinc-soft uppercase tracking-[0.12em]">
            Craftsmanship
          </span>
          <h2 className="font-serif text-2xl mt-0.5">Inside the Atelier</h2>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {craftPillars.map((pillar) => (
            <div key={pillar.title} className="space-y-2">
              <div className="aspect-[3/4] rounded-2xl overflow-hidden glass-card">
                <img
                  src={pillar.img}
                  alt={pillar.title}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <p className="text-xs font-medium text-ink leading-snug">{pillar.title}</p>
                <p className="text-[10px] text-zinc-soft leading-snug mt-0.5">{pillar.caption}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Active Order Tracker */}
      <section className="px-6 pt-14 pb-36 animate-reveal [animation-delay:360ms]">
        <div className="flex justify-between items-end mb-5">
          <h2 className="font-serif text-2xl">Your Journey</h2>
          <Link to="/orders" className="text-xs font-medium border-b border-ink/20 pb-0.5">
            All orders
          </Link>
        </div>
        <Link to="/orders" className="block glass rounded-3xl p-4">
          <div className="flex gap-3 items-start">
            <div className="size-16 rounded-2xl overflow-hidden ring-1 ring-ink/5 flex-none">
              <img
                src={tailor1Ref}
                alt="Order reference"
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex justify-between items-start gap-2">
                <h3 className="font-serif text-lg leading-tight">Oversized Linen Blazer</h3>
                <span className="text-[9px] font-mono px-2 py-0.5 bg-lime text-[#191a18] rounded-full uppercase tracking-wider whitespace-nowrap">
                  Demo · Trial Fit
                </span>
              </div>
              <p className="text-[10px] font-mono text-zinc-soft mt-1">Studio Kim · Sample #882</p>
            </div>
          </div>
          <div className="mt-4">
            <div className="relative h-1 bg-beige rounded-full">
              <div className="absolute inset-y-0 left-0 w-3/4 bg-ink rounded-full" />
              <div className="absolute top-1/2 left-3/4 -translate-y-1/2 size-2.5 bg-ink rounded-full ring-4 ring-lime/60" />
            </div>
            <div className="flex justify-between mt-2.5 text-[9px] font-mono uppercase tracking-widest text-zinc-soft">
              <span>Confirmed</span>
              <span>In Progress</span>
              <span className="text-ink font-semibold">Trial</span>
              <span>Ready</span>
            </div>
          </div>
        </Link>
      </section>

      <BottomDock />

      {selectedMoodboard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="moodboard-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          onClick={() => setSelectedMoodboard(null)}
        >
          <div
            className="w-full max-w-[400px] bg-offwhite text-ink rounded-3xl p-5 border border-ink/10 shadow-2xl space-y-4 animate-reveal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-soft">
                  Demo Editorial
                </span>
                <h3 id="moodboard-modal-title" className="font-serif text-2xl leading-tight mt-0.5">
                  {selectedMoodboard.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMoodboard(null)}
                aria-label="Close moodboard details"
                className="size-8 rounded-full bg-ink/5 hover:bg-ink/10 flex items-center justify-center text-ink transition"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-ink/5">
              <img
                src={selectedMoodboard.img}
                alt={selectedMoodboard.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs text-ink/85 leading-relaxed">{selectedMoodboard.description}</p>
              <p className="text-[11px] text-zinc-soft">{selectedMoodboard.materialNote}</p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {selectedMoodboard.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-0.5 text-[11px] font-medium rounded-full bg-ink/[0.05] text-ink/85"
                >
                  {tag}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => toggleSavedLook(selectedMoodboard.catalogId)}
                className={`px-4 py-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border transition ${
                  savedIds.includes(selectedMoodboard.catalogId)
                    ? "border-navy bg-navy/10 text-ink"
                    : "border-ink/15 text-ink hover:bg-ink/5"
                }`}
              >
                <Heart
                  className={`size-3.5 ${savedIds.includes(selectedMoodboard.catalogId) ? "fill-current" : ""}`}
                />
                <span>{savedIds.includes(selectedMoodboard.catalogId) ? "Saved" : "Save"}</span>
              </button>
              <Link
                to="/upload"
                search={{ look: selectedMoodboard.catalogId }}
                onClick={() => setSelectedMoodboard(null)}
                className="flex-1 py-2.5 px-4 rounded-full bg-navy text-white text-xs font-medium text-center hover:opacity-95 transition"
              >
                Use as Inspiration
              </Link>
            </div>
          </div>
        </div>
      )}
    </MobileFrame>
  );
}
