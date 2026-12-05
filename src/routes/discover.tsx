import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Heart, Search } from "lucide-react";
import { MobileFrame } from "@/components/MobileFrame";
import { TopBar } from "@/components/TopBar";
import { BottomDock } from "@/components/BottomDock";
import { Button } from "@/components/ui/button";
import { catalogItems, toggleSavedLook, useSavedLookIds } from "@/lib/atelier-store";

export const Route = createFileRoute("/discover")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { saved?: boolean; fromUpload?: boolean; tailor?: string } => ({
    saved: search.saved === true || search.saved === "true",
    fromUpload: search.fromUpload === true || search.fromUpload === "true" ? true : undefined,
    tailor:
      typeof search.tailor === "string" && search.tailor.length > 0 ? search.tailor : undefined,
  }),
  component: Discover,
});

const filters = ["All", "Co-ords", "Shirts", "Blazers", "Trousers", "Knitwear"];

function Discover() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const savedIds = useSavedLookIds();
  const { saved: savedOnly, fromUpload, tailor } = Route.useSearch();
  const filteredItems = useMemo(
    () =>
      catalogItems.filter((item) => {
        const matchesCategory = category === "All" || item.category === category;
        const matchesSearch = `${item.title} ${item.category}`
          .toLowerCase()
          .includes(query.trim().toLowerCase());
        const matchesSaved = !savedOnly || savedIds.includes(item.id);
        return matchesCategory && matchesSearch && matchesSaved;
      }),
    [category, query, savedIds, savedOnly],
  );

  return (
    <MobileFrame>
      <TopBar />
      <section className="px-6 pt-2 pb-4 animate-reveal">
        <div className="flex items-end justify-between gap-2">
          <div>
            <span className="text-[10px] font-mono text-zinc-soft uppercase tracking-widest">
              Catalog
            </span>
            <h1 className="font-serif text-4xl italic leading-tight mt-1">
              {savedOnly ? "Saved looks." : "Discover."}
            </h1>
          </div>
          <Link to="/tailors" className="text-xs font-medium border-b border-ink/20 pb-0.5 mb-1">
            Demo Tailors
          </Link>
        </div>
      </section>

      {fromUpload && (
        <div className="mx-6 mb-4 rounded-2xl glass-card px-4 py-3 flex items-center justify-between gap-3">
          <p className="text-xs text-zinc-soft">
            Pick a look to prefill your request, or return to keep your draft.
          </p>
          <Link
            to="/upload"
            search={tailor ? { tailor } : {}}
            className="shrink-0 px-3 py-1.5 rounded-full glass-ink text-white text-[11px] font-medium inline-flex items-center gap-1"
          >
            <ArrowLeft className="size-3" />
            <span>Return to Upload</span>
          </Link>
        </div>
      )}

      <div className="px-6 flex gap-2">
        <label className="flex-1 flex items-center gap-2 px-4 py-3 glass rounded-full">
          <Search className="size-4 text-zinc-soft" />
          <input
            aria-label="Search outfits"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search silhouettes, tailors…"
            className="bg-transparent outline-none text-sm flex-1 min-w-0 placeholder:text-zinc-soft"
          />
        </label>
      </div>

      <div className="flex gap-2 overflow-x-auto px-6 no-scrollbar mt-5">
        {filters.map((filter) => (
          <Button
            key={filter}
            type="button"
            variant="ghost"
            onClick={() => setCategory(filter)}
            aria-pressed={category === filter}
            className={`h-auto px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap ${
              category === filter ? "glass-ink text-white" : "glass-tint text-ink"
            }`}
          >
            {filter}
          </Button>
        ))}
      </div>

      <section className="px-6 mt-6 pb-36 animate-reveal [animation-delay:150ms]">
        {filteredItems.length > 0 ? (
          <div className="grid grid-cols-2 gap-3">
            {filteredItems.map((item, index) => {
              const isSaved = savedIds.includes(item.id);
              return (
                <article
                  key={item.id}
                  className={`relative rounded-2xl overflow-hidden glass-card ${index % 3 === 0 ? "aspect-[3/4]" : "aspect-square"}`}
                >
                  <Link
                    to="/upload"
                    search={tailor ? { look: item.id, tailor } : { look: item.id }}
                    aria-label={`Select ${item.title} for custom request`}
                    className="block w-full h-full group"
                  >
                    <img
                      src={item.img}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 flex min-h-16 items-end justify-between gap-2 p-3">
                      <div className="min-w-0">
                        <p className="text-white text-xs font-medium tracking-tight truncate">
                          {item.title}
                        </p>
                        <span className="text-[9px] font-mono text-lime uppercase tracking-wider">
                          Recreate →
                        </span>
                      </div>
                      <span className="text-[9px] font-mono text-white/90 whitespace-nowrap">
                        {item.price.toLocaleString("en-IN", {
                          style: "currency",
                          currency: "INR",
                          maximumFractionDigits: 0,
                        })}
                      </span>
                    </div>
                  </Link>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-2 top-2 z-10 size-9 rounded-full glass-bright text-ink"
                    aria-label={`${isSaved ? "Remove" : "Save"} ${item.title}`}
                    aria-pressed={isSaved}
                    onClick={() => toggleSavedLook(item.id)}
                  >
                    <Heart className={isSaved ? "fill-current" : ""} />
                  </Button>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="glass-card rounded-2xl p-6 text-center">
            <p className="font-serif text-xl">
              {savedOnly ? "No saved looks yet." : "No looks match that search."}
            </p>
            <p className="text-sm text-zinc-soft mt-1">
              {savedOnly
                ? "Save a style from the catalog to find it here."
                : "Try a different style or category."}
            </p>
            {savedOnly && (
              <Button asChild variant="link" className="mt-2 text-ink">
                <Link to="/discover">Browse the catalog</Link>
              </Button>
            )}
          </div>
        )}
      </section>

      <BottomDock />
    </MobileFrame>
  );
}
