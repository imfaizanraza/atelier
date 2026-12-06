import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, MapPin, Sparkles } from "lucide-react";
import { MobileFrame } from "@/components/MobileFrame";
import { TopBar } from "@/components/TopBar";
import { BottomDock } from "@/components/BottomDock";
import {
  fetchDemoStudioBySlug,
  resolveDemoImageUrl,
  resolveStudioAvatar,
} from "@/lib/atelier-demo";
import { ATELIER_IMAGES } from "@/lib/reference-assets";

export const Route = createFileRoute("/tailors/$slug")({
  component: TailorDetail,
});

function TailorDetail() {
  const { slug } = Route.useParams();

  const studioQuery = useQuery({
    queryKey: ["demo-tailor-studio", slug],
    queryFn: () => fetchDemoStudioBySlug(slug),
  });

  const studio = studioQuery.data?.studio ?? null;
  const isFallback = studioQuery.data?.source === "fallback";

  return (
    <MobileFrame>
      <TopBar />

      <div className="px-6 pt-1 pb-4">
        <Link
          to="/tailors"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-soft hover:text-ink transition"
        >
          <ArrowLeft className="size-3.5" />
          <span>All Demo Studios</span>
        </Link>
      </div>

      {studioQuery.isLoading ? (
        <section className="px-6 pb-36 space-y-4 animate-pulse">
          <div className="glass-card rounded-3xl p-5 space-y-3">
            <div className="flex items-center gap-3">
              <div className="size-14 rounded-full glass" />
              <div className="space-y-2 flex-1">
                <div className="h-5 w-40 rounded glass" />
                <div className="h-3 w-32 rounded glass" />
              </div>
            </div>
          </div>
          <div className="h-56 rounded-3xl glass-card" />
        </section>
      ) : studioQuery.error ? (
        <section className="px-6 pb-36">
          <div className="glass-card rounded-3xl p-6 text-center">
            <h1 className="font-serif text-2xl">Unable to load studio.</h1>
            <p className="text-xs text-zinc-soft mt-2">
              Something went wrong while loading this illustrative profile.
            </p>
            <Link
              to="/tailors"
              className="inline-flex items-center justify-center mt-5 px-5 py-2.5 glass-ink text-white rounded-full text-xs font-medium"
            >
              Back to Directory
            </Link>
          </div>
        </section>
      ) : !studio ? (
        <section className="px-6 pb-36">
          <div className="glass-card rounded-3xl p-6 text-center">
            <span className="text-[10px] font-mono text-zinc-soft uppercase tracking-widest">
              Not Found
            </span>
            <h1 className="font-serif text-2xl mt-1">Demo studio not found.</h1>
            <p className="text-xs text-zinc-soft mt-2">
              This studio profile doesn&apos;t exist or is no longer published.
            </p>
            <Link
              to="/tailors"
              className="inline-flex items-center justify-center mt-5 px-5 py-2.5 glass-ink text-white rounded-full text-xs font-medium"
            >
              Browse Demo Studios
            </Link>
          </div>
        </section>
      ) : (
        <>
          <section className="px-6 pb-6 animate-reveal">
            <div className="glass-card rounded-3xl p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[9px] font-mono px-2.5 py-0.5 bg-lime text-ink rounded-full uppercase tracking-wider">
                  Illustrative Demo Profile
                </span>
                {isFallback && (
                  <span className="text-[9px] font-mono text-zinc-soft uppercase tracking-wider">
                    Offline Preview
                  </span>
                )}
              </div>

              <div className="flex items-center gap-4">
                <div className="size-16 rounded-full overflow-hidden ring-1 ring-ink/10 shrink-0">
                  <img
                    src={resolveStudioAvatar(studio.slug)}
                    alt={studio.studio_name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <h1 className="font-serif text-3xl leading-tight">{studio.studio_name}</h1>
                  <p className="text-[11px] font-mono text-zinc-soft mt-1 flex items-center gap-1">
                    <MapPin className="size-3 shrink-0" />
                    <span>
                      {studio.specialty} · {studio.neighborhood}
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-ink/5">
                <div className="flex flex-wrap gap-1.5">
                  {studio.tags.map((tag) => (
                    <span
                      key={tag}
                      className="glass px-2.5 py-0.5 text-[10px] font-medium rounded-full"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <p className="text-xs font-mono">
                  Starts{" "}
                  {studio.starting_price_inr.toLocaleString("en-IN", {
                    style: "currency",
                    currency: "INR",
                    maximumFractionDigits: 0,
                  })}
                </p>
              </div>
            </div>
          </section>

          <section className="px-6 animate-reveal [animation-delay:120ms]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="size-3.5 text-ink" />
                <h2 className="text-[10px] font-mono uppercase tracking-widest">Demo Portfolio</h2>
              </div>
              <span className="text-[10px] font-mono text-zinc-soft">
                {studio.portfolio_items.length} piece
                {studio.portfolio_items.length === 1 ? "" : "s"}
              </span>
            </div>

            {studio.portfolio_items.length > 0 ? (
              <div className="space-y-4">
                {studio.portfolio_items.map((item) => {
                  const mainImg = resolveDemoImageUrl(item.image_path);
                  const refImg = resolveDemoImageUrl(item.reference_image_path);

                  return (
                    <article key={item.id} className="glass-card rounded-3xl p-4">
                      <div className="flex gap-2 mb-3">
                        {refImg && (
                          <div className="flex-1 aspect-[3/4] rounded-2xl overflow-hidden glass relative">
                            <img
                              src={refImg}
                              alt={`${item.title} reference`}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute bottom-2 left-2 text-[8px] font-mono px-1.5 py-0.5 glass rounded uppercase tracking-wider text-ink">
                              Ref
                            </span>
                          </div>
                        )}
                        {mainImg && (
                          <div
                            className={`${refImg ? "flex-1" : "w-full"} aspect-[3/4] rounded-2xl overflow-hidden glass relative`}
                          >
                            <img
                              src={mainImg}
                              alt={item.title}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute bottom-2 left-2 text-[8px] font-mono px-1.5 py-0.5 glass-dark text-white rounded uppercase tracking-wider">
                              Sample Stitched
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[9px] font-mono uppercase tracking-widest text-zinc-soft">
                            {item.category}
                          </span>
                          <h3 className="font-serif text-xl leading-tight mt-0.5">{item.title}</h3>
                        </div>
                        {item.starting_price_inr !== null && (
                          <span className="text-xs font-mono whitespace-nowrap">
                            {item.starting_price_inr.toLocaleString("en-IN", {
                              style: "currency",
                              currency: "INR",
                              maximumFractionDigits: 0,
                            })}
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <p className="text-xs text-zinc-soft mt-2 leading-relaxed">
                          {item.description}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="glass-card rounded-3xl p-6 text-center">
                <p className="font-serif text-xl">No portfolio pieces published yet.</p>
                <p className="text-xs text-zinc-soft mt-1.5">
                  You can still start a creation request inspired by this demo studio&apos;s
                  specialty.
                </p>
              </div>
            )}
          </section>

          <section className="px-6 mt-7 animate-reveal [animation-delay:160ms]">
            <div className="mb-3">
              <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-soft">
                Studio Craft
              </span>
              <h2 className="font-serif text-xl mt-0.5">Materials &amp; Workshop</h2>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="glass-card rounded-2xl p-2.5 space-y-2">
                <div className="aspect-[4/3] rounded-xl overflow-hidden bg-ink/5">
                  <img
                    src={ATELIER_IMAGES.studioWorkshop.bastedFitting.src}
                    alt="Basted garment fitting in tailoring workshop"
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-[11px] font-medium text-ink px-1">Basted Trial Fitting</p>
              </div>
              <div className="glass-card rounded-2xl p-2.5 space-y-2">
                <div className="aspect-[4/3] rounded-xl overflow-hidden bg-ink/5">
                  <img
                    src={ATELIER_IMAGES.studioWorkshop.threadPalette.src}
                    alt="Curated tailoring thread palette"
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-[11px] font-medium text-ink px-1">Thread &amp; Trim Matching</p>
              </div>
            </div>
          </section>

          <section className="px-6 mt-7 pb-36 animate-reveal [animation-delay:200ms]">
            <Link
              to="/upload"
              search={{ tailor: studio.slug ?? studio.id }}
              className="w-full glass-ink text-white py-4 rounded-full flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <span className="text-sm font-medium tracking-tight">
                Start Request With {studio.studio_name}
              </span>
              <ArrowRight className="size-4" />
            </Link>
            <p className="text-[10px] font-mono text-zinc-soft text-center mt-3 uppercase tracking-widest">
              Demo studio · Illustrative portfolio
            </p>
          </section>
        </>
      )}

      <BottomDock />
    </MobileFrame>
  );
}
