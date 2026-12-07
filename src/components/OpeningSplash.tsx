import { useEffect, useState } from "react";
import { ATELIER_IMAGES } from "@/lib/reference-assets";

const SPLASH_SEEN_KEY = "atelier.splash-seen.v1";

export function OpeningSplash() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) return;

    try {
      if (window.sessionStorage.getItem(SPLASH_SEEN_KEY) === "1") {
        return;
      }
      window.sessionStorage.setItem(SPLASH_SEEN_KEY, "1");
    } catch {
      return;
    }

    setVisible(true);
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 2200);

    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-[100] bg-[#121211] overflow-hidden pointer-events-none animate-splash-overlay"
    >
      <img
        src={ATELIER_IMAGES.homeHero.src}
        alt=""
        className="w-full h-full object-cover object-center animate-splash-image"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(to top, rgba(10, 10, 12, 0.82) 0%, rgba(10, 10, 12, 0.45) 45%, rgba(10, 10, 12, 0.35) 100%)",
        }}
      />
      <div className="absolute inset-0 flex items-center justify-center px-8">
        <div className="text-center animate-splash-wordmark">
          <p className="font-serif text-[2.75rem] italic tracking-tight text-[#F5F2EB] leading-none">
            Atelier
          </p>
          <p className="mt-2.5 text-[11px] font-sans tracking-[0.14em] uppercase text-[#F5F2EB]/75">
            Your inspiration. Your fit. Your creation.
          </p>
        </div>
      </div>
    </div>
  );
}
