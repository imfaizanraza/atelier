import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, BadgeCheck, Plus, Star, Sparkles } from "lucide-react";
import { MobileFrame } from "@/components/MobileFrame";
import { TopBar } from "@/components/TopBar";
import { BottomDock } from "@/components/BottomDock";

import heroImg from "@/assets/hero-editorial.jpg";
import moodSeoul from "@/assets/mood-seoul.jpg";
import moodOldMoney from "@/assets/mood-oldmoney.jpg";
import moodLinen from "@/assets/mood-linen.jpg";
import tailor1Ref from "@/assets/tailor1-ref.jpg";
import tailor1Final from "@/assets/tailor1-final.jpg";
import tailor1Avatar from "@/assets/tailor1-avatar.jpg";
import tailor2Studio from "@/assets/tailor2-studio.jpg";

export const Route = createFileRoute("/")({
  component: Home,
});

const moodboards = [
  { title: "Seoul Streetwear", count: "1.2k Recreations", img: moodSeoul },
  { title: "Old Money Minimalism", count: "840 Recreations", img: moodOldMoney },
  { title: "Summer Linen Co-ords", count: "612 Recreations", img: moodLinen },
];

function Home() {
  return (
    <MobileFrame>
      <TopBar />

      {/* Hero */}
      <section className="px-6 pt-2 pb-4 animate-reveal">
        <div className="relative rounded-3xl overflow-hidden">
          <img
            src={heroImg}
            alt="Editorial fashion: man in draped cream silk co-ord"
            width={800}
            height={1000}
            className="w-full aspect-[4/5] object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#191a18]/75 via-[#191a18]/15 to-transparent" />
          <div className="absolute top-5 left-5 flex items-center gap-1.5 px-2.5 py-1 bg-white/15 backdrop-blur-md rounded-full ring-1 ring-white/20">
            <Sparkles className="size-3 text-lime" strokeWidth={2.5} />
            <span className="text-[9px] font-mono uppercase tracking-widest text-white/90">
              New Season
            </span>
          </div>
          <div className="absolute bottom-7 left-6 right-6">
            <h1 className="font-serif text-[2.75rem] italic leading-[0.95] text-white text-balance max-w-[12ch]">
              Recreate any outfit.
            </h1>
            <p className="text-white/70 text-xs mt-3 max-w-[28ch] font-medium">
              From Pinterest moodboard to bespoke garment — crafted by Bengaluru's verified
              ateliers.
            </p>
          </div>
        </div>
      </section>

      {/* Primary CTA */}
      <div className="px-6 animate-reveal [animation-delay:120ms]">
        <Link
          to="/upload"
          className="glass-dark text-white py-3 pr-4 pl-3 rounded-full flex items-center justify-between active:scale-[0.98] transition-transform"
        >
          <span className="flex items-center gap-3">
            <span className="size-9 rounded-full bg-lime text-[#121311] ring-1 ring-black/15 flex items-center justify-center shrink-0">
              <Plus className="size-[18px] text-[#121311]" strokeWidth={2.75} />
            </span>
            <span className="text-sm font-medium tracking-tight">
              Upload Your Outfit Inspiration
            </span>
          </span>
          <span className="text-[9px] font-mono opacity-60 uppercase tracking-widest pr-1">
            Upload
          </span>
        </Link>
      </div>

      {/* Trending Moodboards */}
      <section className="pt-10 animate-reveal [animation-delay:200ms]">
        <div className="flex justify-between items-end px-6 mb-5">
          <div>
            <span className="text-[10px] font-mono text-zinc-soft uppercase tracking-widest">
              Discovery
            </span>
            <h2 className="font-serif text-2xl mt-0.5">Trending Moodboards</h2>
          </div>
          <Link to="/discover" className="text-xs font-medium border-b border-ink/20 pb-0.5">
            View all
          </Link>
        </div>
        <div className="flex gap-3 overflow-x-auto px-6 no-scrollbar pb-2">
          {moodboards.map((m) => (
            <div key={m.title} className="flex-shrink-0 w-44">
              <div className="aspect-[3/4] rounded-2xl overflow-hidden glass-card">
                <img
                  src={m.img}
                  alt={m.title}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="mt-2.5 text-sm font-medium tracking-tight">{m.title}</p>
              <p className="text-[10px] font-mono text-zinc-soft mt-0.5">{m.count}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Tailors */}
      <section className="px-6 pt-14 animate-reveal [animation-delay:280ms]">
        <div className="flex justify-between items-end mb-6">
          <div>
            <span className="text-[10px] font-mono text-zinc-soft uppercase tracking-widest">
              Demo Studios
            </span>
            <h2 className="font-serif text-2xl mt-0.5">Featured Tailors</h2>
          </div>
          <Link to="/tailors" className="text-xs font-medium border-b border-ink/20 pb-0.5">
            Explore all
          </Link>
        </div>

        <div className="space-y-8">
          {/* Rich tailor card */}
          <Link
            to="/tailors/$slug"
            params={{ slug: "demo-studio-kim" }}
            className="block active:scale-[0.99] transition"
          >
            <article>
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-full overflow-hidden ring-1 ring-ink/5">
                    <img
                      src={tailor1Avatar}
                      alt="Studio Kim"
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold tracking-tight">Studio Kim</span>
                      <BadgeCheck className="size-3.5 text-ink fill-lime" strokeWidth={2.5} />
                    </div>
                    <p className="text-[10px] font-mono text-zinc-soft">
                      Contemporary Silhouettes · Indiranagar
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold flex items-center gap-1 justify-end">
                    <Star className="size-3 fill-ink" strokeWidth={0} /> 4.9
                  </p>
                  <p className="text-[10px] font-mono text-zinc-soft">Demo Studio</p>
                </div>
              </div>

              <div className="flex gap-2 mb-3.5 h-36">
                <div className="flex-1 rounded-2xl overflow-hidden glass-card relative">
                  <img
                    src={tailor1Ref}
                    alt="Reference inspiration"
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-2 left-2 text-[8px] font-mono px-1.5 py-0.5 glass rounded uppercase tracking-wider text-ink">
                    Ref
                  </span>
                </div>
                <div className="flex-1 rounded-2xl overflow-hidden glass-card relative">
                  <img
                    src={tailor1Final}
                    alt="Finished tailored garment"
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-2 left-2 text-[8px] font-mono px-1.5 py-0.5 glass-dark text-white rounded uppercase tracking-wider">
                    Stitched
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex gap-1.5">
                  <span className="glass px-2 py-0.5 text-[10px] font-medium rounded-full">
                    Co-ords
                  </span>
                  <span className="glass px-2 py-0.5 text-[10px] font-medium rounded-full">
                    Blazers
                  </span>
                  <span className="glass px-2 py-0.5 text-[10px] font-medium rounded-full">
                    Suits
                  </span>
                </div>
                <p className="text-xs font-mono">Starts ₹2,800</p>
              </div>
            </article>
          </Link>

          {/* Minimal tailor card */}
          <Link
            to="/tailors/$slug"
            params={{ slug: "demo-thread-and-form" }}
            className="block glass-tint p-4 rounded-3xl flex justify-between items-center active:scale-[0.99] transition"
          >
            <div className="flex gap-3 items-center">
              <div className="size-12 rounded-2xl glass overflow-hidden">
                <img
                  src={tailor2Studio}
                  alt="Thread & Form studio"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <p className="text-sm font-semibold tracking-tight">Thread &amp; Form</p>
                <p className="text-[10px] font-mono text-zinc-soft mt-0.5">
                  Western Formalwear · HSR Layout
                </p>
              </div>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <span className="text-[10px] font-mono glass-bright px-2 py-0.5 rounded-full uppercase tracking-wider text-ink">
                Demo Studio
              </span>
              <ArrowUpRight className="size-4 text-ink/60" />
            </div>
          </Link>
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
    </MobileFrame>
  );
}
