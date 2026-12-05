import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, MapPin, Sparkles } from "lucide-react";
import { MobileFrame } from "@/components/MobileFrame";
import { TopBar } from "@/components/TopBar";
import { BottomDock } from "@/components/BottomDock";
import {
  fetchDemoStudios,
  resolveStudioAvatar,
  resolveStudioPreviewImage,
} from "@/lib/atelier-demo";

export const Route = createFileRoute("/tailors/")({
  component: TailorsDirectory,
});

function TailorsDirectory() {
  const studiosQuery = useQuery({
    queryKey: ["demo-tailor-studios"],
    queryFn: fetchDemoStudios,
  });

  const studios = studiosQuery.data?.studios ?? [];
  const isFallback = studiosQuery.data?.source === "fallback";

  return (
    <MobileFrame>
      <TopBar />

      <section className="px-6 pt-2 pb-4 animate-reveal">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-mono text-zinc-soft uppercase tracking-widest">
            Directory
          </span>
          <span className="text-[9px] font-mono px-2 py-0.5 bg-lime text-ink rounded-full uppercase tracking-wider">
            Demo Studios
          </span>
        </div>
        <h1 className="font-serif text-4xl italic leading-tight mt-1">Tailor ateliers.</h1>
        <p className="text-xs text-zinc-soft mt-2 max-w-[34ch]">
          Illustrative Bengaluru studios showcasing silhouettes, specialties, and sample work.
        </p>
      </section>

      {isFallback && (
        <div className="mx-6 mb-4 rounded-2xl glass px-4 py-2.5 flex items-center gap-2 text-[11px] text-zinc-soft">
          <Sparkles className="size-3.5 text-ink shrink-0" />
          <span>Showing offline demo studio preview.</span>
        </div>
      )}

      <section className="px-6 pb-36 space-y-4 animate-reveal [animation-delay:120ms]">
        {studiosQuery.isLoading ? (
          <div className="space-y-4">
            {[0, 1, 2].map((item) => (
              <div key={item} className="glass-card rounded-3xl p-4 space-y-3 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="size-12 rounded-full glass" />
                  <div className="space-y-2 flex-1">
                    <div className="h-4 w-32 rounded glass" />
                    <div className="h-3 w-44 rounded glass" />
                  </div>
                </div>
                <div className="h-36 rounded-2xl glass" />
              </div>
            ))}
          </div>
        ) : studiosQuery.error ? (
          <div className="glass-card rounded-3xl p-6 text-center">
            <p className="font-serif text-xl">Unable to load demo studios.</p>
            <p className="text-xs text-zinc-soft mt-1.5">
              Please check your connection and try again.
            </p>
          </div>
        ) : studios.length === 0 ? (
          <div className="glass-card rounded-3xl p-6 text-center">
            <p className="font-serif text-xl">No demo studios available.</p>
            <p className="text-xs text-zinc-soft mt-1.5">
              Seeded illustrative ateliers will appear here once published.
            </p>
          </div>
        ) : (
          studios.map((studio) => {
            const slug = studio.slug ?? studio.id;
            const previewImg = resolveStudioPreviewImage(studio);
            const avatarImg = resolveStudioAvatar(studio.slug);

            return (
              <Link
                key={studio.id}
                to="/tailors/$slug"
                params={{ slug }}
                className="block glass-card rounded-3xl p-4 active:scale-[0.99] transition"
              >
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-11 rounded-full overflow-hidden ring-1 ring-ink/10 shrink-0">
                      <img
                        src={avatarImg}
                        alt={studio.studio_name}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-semibold tracking-tight truncate">
                          {studio.studio_name}
                        </h2>
                        <span className="text-[8px] font-mono px-1.5 py-0.5 glass rounded-full uppercase tracking-wider shrink-0">
                          Demo Studio
                        </span>
                      </div>
                      <p className="text-[10px] font-mono text-zinc-soft mt-0.5 flex items-center gap-1 truncate">
                        <MapPin className="size-2.5 shrink-0" />
                        <span>
                          {studio.specialty} · {studio.neighborhood}
                        </span>
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="size-4 text-ink/60 shrink-0" />
                </div>

                <div className="relative h-40 rounded-2xl overflow-hidden glass mb-3">
                  <img
                    src={previewImg}
                    alt={`${studio.studio_name} sample work`}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/55 via-transparent to-transparent" />
                  <span className="absolute bottom-2.5 left-3 text-[9px] font-mono text-white/90 uppercase tracking-widest">
                    {studio.portfolio_items.length > 0
                      ? `${studio.portfolio_items.length} Portfolio Piece${studio.portfolio_items.length === 1 ? "" : "s"}`
                      : "Illustrative Profile"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {studio.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="glass px-2.5 py-0.5 text-[10px] font-medium rounded-full"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs font-mono whitespace-nowrap">
                    Starts{" "}
                    {studio.starting_price_inr.toLocaleString("en-IN", {
                      style: "currency",
                      currency: "INR",
                      maximumFractionDigits: 0,
                    })}
                  </p>
                </div>
              </Link>
            );
          })
        )}
      </section>

      <BottomDock />
    </MobileFrame>
  );
}
