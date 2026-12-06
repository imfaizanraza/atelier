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
    <div className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-[calc(100%-40px)] max-w-[386px] z-50 pointer-events-none">
      <div className="bg-[#0C1A2B]/94 backdrop-blur-xl border border-white/12 rounded-full px-3.5 py-2 flex items-center justify-between gap-1 shadow-[0_10px_28px_rgba(12,26,43,0.28)] pointer-events-auto">
        {items.map((item) => {
          const active = pathname === item.to;
          if (item.primary) {
            return (
              <Link
                key={item.to}
                to={item.to as "/"}
                className="size-[50px] rounded-full bg-lime text-[#0C1A2B] ring-[3px] ring-[#0C1A2B] flex items-center justify-center -mt-5 shadow-[0_6px_18px_rgba(12,26,43,0.32)] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime active:scale-95 transition-all shrink-0"
                aria-label={item.label}
                title="Upload outfit inspiration"
              >
                <item.icon className="size-[21px] text-[#0C1A2B]" strokeWidth={2.5} />
              </Link>
            );
          }
          if (item.to === "/profile") {
            if (user && avatarUrl) {
              return (
                <Link
                  key={item.to}
                  to={item.to as "/"}
                  className="p-2 flex items-center justify-center"
                  aria-label={item.label}
                >
                  <div
                    className={`size-8 rounded-full overflow-hidden ring-1 ${active ? "ring-lime" : "ring-white/15"}`}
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
                className={`p-2.5 flex items-center justify-center transition-colors ${active ? "text-lime" : "text-white/70 hover:text-white"}`}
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
              className={`p-2.5 flex items-center justify-center transition-colors ${active ? "text-lime" : "text-white/70 hover:text-white"}`}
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
