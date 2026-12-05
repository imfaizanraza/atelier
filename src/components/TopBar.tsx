import { Link } from "@tanstack/react-router";
import { MapPin, Moon, Sun, User } from "lucide-react";
import { useAtelierTheme } from "@/components/AtelierThemeProvider";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";

export function TopBar() {
  const { theme, toggleTheme } = useAtelierTheme();
  const { user, profile, avatarUrl } = useAuth();

  return (
    <nav className="flex justify-between items-center px-6 py-3">
      <div className="flex items-center gap-2 px-3 py-1.5 glass rounded-full">
        <MapPin className="size-3 text-zinc-soft" strokeWidth={2.5} />
        <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-soft">
          Bengaluru
        </span>
        <div className="size-1.5 rounded-full bg-lime animate-pulse" />
      </div>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-9 rounded-full glass"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
          title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
        >
          {theme === "light" ? <Moon /> : <Sun />}
        </Button>
        <Link
          to="/profile"
          aria-label="Profile"
          className="size-9 rounded-full glass overflow-hidden ring-1 ring-white/40 flex items-center justify-center"
        >
          {user && avatarUrl ? (
            <img
              src={avatarUrl}
              alt={profile?.display_name || "Profile"}
              className="w-full h-full object-cover"
            />
          ) : (
            <User className="size-4 text-ink" />
          )}
        </Link>
      </div>
    </nav>
  );
}
