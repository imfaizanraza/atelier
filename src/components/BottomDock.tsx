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
    <div className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-[calc(100%-40px)] max-w-[382px] z-50 pointer-events-none">
      <div className="bg-[#161715]/95 backdrop-blur-xl border border-white/10 rounded-full px-4 py-2 flex items-center justify-between gap-1 shadow-[0_10px_28px_rgba(0,0,0,0.32)] pointer-events-auto">
        {items.map((item) => {
          const active = pathname === item.to;
          if (item.primary) {
            return (
              <Link
                key={item.to}
                to={item.to as "/"}
                className="size-[48px] rounded-full bg-lime text-[#141513] ring-[3px] ring-[#161715] flex items-center justify-center -mt-5 shadow-[0_6px_16px_rgba(0,0,0,0.35)] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime active:scale-95 transition-all shrink-0"
                aria-label={item.label}
                title="Upload outfit inspiration"
              >
                <item.icon className="size-[20px] text-[#141513]" strokeWidth={2.4} />
              </Link>
            );
          }

          if (item.to === "/profile" && user && avatarUrl) {
            return (
              <Link
                key={item.to}
                to={item.to as "/"}
                className="px-2.5 py-1.5 flex flex-col items-center justify-center"
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
              >
                <div
                  className={`size-7 rounded-full overflow-hidden ring-1 transition ${
                    active ? "ring-lime" : "ring-white/15"
                  }`}
                >
                  <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
                </div>
                <span
                  className={`mt-1 h-[2px] w-3.5 rounded-full transition-opacity ${
                    active ? "bg-lime opacity-100" : "opacity-0"
                  }`}
                />
              </Link>
            );
          }

          return (
            <Link
              key={item.to}
              to={item.to as "/"}
              className={`px-3 py-1.5 flex flex-col items-center justify-center transition-colors ${
                active ? "text-lime" : "text-[#E6E3DC]/60 hover:text-[#F5F2EB]"
              }`}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
            >
              <item.icon className="size-[19px]" strokeWidth={1.9} />
              <span
                className={`mt-1 h-[2px] w-3.5 rounded-full transition-opacity ${
                  active ? "bg-lime opacity-100" : "opacity-0"
                }`}
              />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
