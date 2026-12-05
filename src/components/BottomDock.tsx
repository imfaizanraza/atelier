import { Link, useLocation } from "@tanstack/react-router";
import { Home, Search, Plus, Package, User } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

type Item = { to: string; icon: typeof Home; label: string; primary?: boolean };
const items: Item[] = [
  { to: "/", icon: Home, label: "Home" },
  { to: "/discover", icon: Search, label: "Discover" },
  { to: "/upload", icon: Plus, label: "Upload", primary: true },
  { to: "/orders", icon: Package, label: "Orders" },
  { to: "/profile", icon: User, label: "Profile" },
];

export function BottomDock() {
  const { pathname } = useLocation();
  const { user, avatarUrl } = useAuth();

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-48px)] max-w-[382px] z-50 pointer-events-none">
      <div className="glass-dark rounded-full px-3 py-2.5 flex items-center justify-between pointer-events-auto">
        {items.map((item) => {
          const active = pathname === item.to;
          if (item.primary) {
            return (
              <Link
                key={item.to}
                to={item.to as "/"}
                className="size-12 rounded-full bg-lime text-[#121311] ring-2 ring-[#191a18] flex items-center justify-center -mt-6 shadow-[0_8px_24px_rgba(0,0,0,0.45)] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime active:scale-95 transition relative overflow-hidden"
                aria-label={item.label}
              >
                <div className="absolute inset-x-0 h-3 bg-gradient-to-b from-transparent via-white/40 to-transparent animate-scanline pointer-events-none" />
                <item.icon className="size-[22px] text-[#121311] relative" strokeWidth={2.75} />
              </Link>
            );
          }
          if (item.to === "/profile") {
            if (user && avatarUrl) {
              return (
                <Link key={item.to} to={item.to as "/"} className="p-1" aria-label={item.label}>
                  <div
                    className={`size-8 rounded-full overflow-hidden ring-1 ${active ? "ring-lime" : "ring-white/10"}`}
                  >
                    <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
                  </div>
                </Link>
              );
            }
            return (
              <Link
                key={item.to}
                to={item.to as "/"}
                className={`p-3 flex items-center justify-center transition-colors ${active ? "text-lime" : "text-white/70 hover:text-white"}`}
                aria-label={item.label}
              >
                <item.icon className="size-5" strokeWidth={2} />
              </Link>
            );
          }
          return (
            <Link
              key={item.to}
              to={item.to as "/"}
              className={`p-3 flex items-center justify-center transition-colors ${active ? "text-lime" : "text-white/70 hover:text-white"}`}
              aria-label={item.label}
            >
              <item.icon className="size-5" strokeWidth={2} />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
