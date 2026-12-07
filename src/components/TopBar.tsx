import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Bookmark,
  Briefcase,
  ChevronDown,
  Clock,
  Home as HomeIcon,
  LocateFixed,
  MapPin,
  Moon,
  Pencil,
  RefreshCw,
  Search,
  Sun,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useAtelierTheme } from "@/components/AtelierThemeProvider";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { reverseGeocodeLocation, searchLocations, type LocationSuggestion } from "@/lib/location";
import {
  deleteSavedLocation,
  getSavedLocationDisplayTag,
  readSelectedLocation,
  saveSelectedLocation,
  upsertSavedLocation,
  useRecentLocations,
  useSavedLocations,
  useSelectedLocation,
  type SavedLocationEntry,
  type SavedLocationTag,
} from "@/lib/location-store";

type GpsStatus = "idle" | "locating" | "ready" | "denied" | "unavailable";

type PendingSaveDraft = {
  id?: string;
  address: string;
  secondary?: string;
  tag: SavedLocationTag;
  customLabel: string;
};

const SAVED_TAGS: SavedLocationTag[] = ["Home", "Work", "Other"];

function SavedTagIcon({ tag }: { tag: SavedLocationTag }) {
  if (tag === "Home") return <HomeIcon className="size-3.5 text-ink shrink-0" />;
  if (tag === "Work") return <Briefcase className="size-3.5 text-ink shrink-0" />;
  return <Bookmark className="size-3.5 text-ink shrink-0" />;
}

export function TopBar() {
  const { theme, toggleTheme } = useAtelierTheme();
  const { user, profile, avatarUrl } = useAuth();
  const profileNeighborhood = profile?.neighborhood?.trim() || "";

  const selectedLocation = useSelectedLocation();
  const recentLocations = useRecentLocations();
  const savedLocations = useSavedLocations();

  const [gpsStatus, setGpsStatus] = useState<GpsStatus>("idle");
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [searchStatus, setSearchStatus] = useState<
    "idle" | "loading" | "resolved" | "unconfigured" | "error"
  >("idle");
  const [pendingSave, setPendingSave] = useState<PendingSaveDraft | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const detectCurrentLocation = useCallback(
    (closeModalOnSuccess: boolean) => {
      if (typeof window === "undefined" || !("geolocation" in navigator)) {
        setGpsStatus("unavailable");
        setGpsMessage("Browser location is unavailable. Search for your city or area below.");
        return;
      }

      setGpsStatus("locating");
      setGpsMessage(null);

      navigator.geolocation.getCurrentPosition(
        (position) => {
          void reverseGeocodeLocation({
            data: {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            },
          })
            .then((result) => {
              if (result.status === "resolved" && result.label) {
                saveSelectedLocation(result.label, "gps");
                setGpsStatus("ready");
                setGpsMessage(null);
                if (closeModalOnSuccess) {
                  setIsModalOpen(false);
                }
              } else if (profileNeighborhood) {
                saveSelectedLocation(profileNeighborhood, "gps");
                setGpsStatus("ready");
                setGpsMessage(null);
                if (closeModalOnSuccess) {
                  setIsModalOpen(false);
                }
              } else {
                setGpsStatus("unavailable");
                setGpsMessage(
                  "Could not resolve your area automatically. Search for your city or area below.",
                );
              }
            })
            .catch(() => {
              setGpsStatus("unavailable");
              setGpsMessage(
                "Could not resolve your area right now. Search for your city or area below.",
              );
            });
        },
        (error) => {
          if (error.code === error.PERMISSION_DENIED) {
            setGpsStatus("denied");
            setGpsMessage(
              "Location permission is off. Search for your city, area, or pincode below.",
            );
          } else {
            setGpsStatus("unavailable");
            setGpsMessage(
              "Unable to detect your location. Search for your city, area, or pincode below.",
            );
          }
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 600_000 },
      );
    },
    [profileNeighborhood],
  );

  // Auto-detect once on mount only if no manual or fresh GPS selection exists
  useEffect(() => {
    const existing = readSelectedLocation();
    if (existing) {
      setGpsStatus("ready");
      return;
    }
    detectCurrentLocation(false);
  }, [detectCurrentLocation]);

  // Focus search input and handle Escape when modal opens
  useEffect(() => {
    if (!isModalOpen) {
      setPendingSave(null);
      return;
    }
    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 50);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isModalOpen]);

  // Debounced LocationIQ autocomplete search
  useEffect(() => {
    if (!isModalOpen) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setSearchStatus("idle");
      return;
    }

    let active = true;
    setSearchStatus("loading");

    const timer = window.setTimeout(() => {
      void searchLocations({ data: { query: trimmed } })
        .then((result) => {
          if (!active) return;
          if (result.status === "resolved") {
            setSuggestions(result.suggestions);
            setSearchStatus("resolved");
          } else if (result.status === "unconfigured") {
            setSuggestions([]);
            setSearchStatus("unconfigured");
          } else {
            setSuggestions([]);
            setSearchStatus("error");
          }
        })
        .catch(() => {
          if (!active) return;
          setSuggestions([]);
          setSearchStatus("error");
        });
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isModalOpen, searchQuery]);

  function handleSelectUnsaved(label: string, secondary?: string) {
    saveSelectedLocation(label, "manual", secondary);
    setGpsMessage(null);
    setSearchQuery("");
    setSuggestions([]);
    setPendingSave(null);
    setIsModalOpen(false);
  }

  function handleSelectSaved(entry: SavedLocationEntry) {
    saveSelectedLocation(entry.address, "manual", entry.secondary, {
      savedId: entry.id,
      tagLabel: getSavedLocationDisplayTag(entry),
    });
    setGpsMessage(null);
    setSearchQuery("");
    setSuggestions([]);
    setPendingSave(null);
    setIsModalOpen(false);
  }

  function handleConfirmSaveLabel() {
    if (!pendingSave) return;
    const saved = upsertSavedLocation({
      id: pendingSave.id,
      tag: pendingSave.tag,
      customLabel: pendingSave.customLabel,
      address: pendingSave.address,
      secondary: pendingSave.secondary,
    });
    saveSelectedLocation(saved.address, "manual", saved.secondary, {
      savedId: saved.id,
      tagLabel: getSavedLocationDisplayTag(saved),
    });
    setPendingSave(null);
    setSearchQuery("");
    setSuggestions([]);
    setIsModalOpen(false);
  }

  const displayedAddress =
    selectedLocation?.label ||
    (gpsStatus === "locating" ? "Locating…" : profileNeighborhood || "Select location");
  const savedTagLabel = selectedLocation?.tagLabel;

  return (
    <>
      <nav className="flex justify-between items-center px-6 py-3 gap-3">
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          aria-label={
            savedTagLabel
              ? `Location: ${savedTagLabel}, ${displayedAddress}. Tap to change location.`
              : `Location: ${displayedAddress}. Tap to change location.`
          }
          className="min-h-[40px] py-1 px-1.5 -ml-1.5 rounded-xl flex items-center gap-2 text-left max-w-[215px] hover:bg-ink/[0.04] active:scale-[0.98] transition"
        >
          <MapPin className="size-3.5 text-ink/75 shrink-0" strokeWidth={2.2} />
          <span className="min-w-0 flex-1">
            {savedTagLabel ? (
              <>
                <span className="block text-xs font-semibold text-ink leading-tight truncate">
                  {savedTagLabel}
                </span>
                <span className="flex items-center gap-1 text-[11px] text-zinc-soft leading-tight mt-0.5">
                  <span className="truncate">{displayedAddress}</span>
                  {gpsStatus === "locating" ? (
                    <RefreshCw className="size-2.5 text-zinc-soft animate-spin shrink-0" />
                  ) : (
                    <ChevronDown className="size-3 text-zinc-soft shrink-0" />
                  )}
                </span>
              </>
            ) : (
              <span className="flex items-center gap-1 text-xs font-medium text-ink leading-tight">
                <span className="truncate">{displayedAddress}</span>
                {gpsStatus === "locating" ? (
                  <RefreshCw className="size-2.5 text-zinc-soft animate-spin shrink-0" />
                ) : (
                  <ChevronDown className="size-3 text-zinc-soft shrink-0" />
                )}
              </span>
            )}
          </span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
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

      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="location-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="w-full max-w-[406px] bg-offwhite text-ink rounded-3xl p-5 border border-ink/10 shadow-2xl space-y-4 animate-reveal max-h-[85vh] flex flex-col"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-soft">
                  Your Area
                </span>
                <h2 id="location-modal-title" className="font-serif text-2xl leading-tight mt-0.5">
                  Select Location
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close location selector"
                className="size-8 rounded-full bg-ink/5 hover:bg-ink/10 flex items-center justify-center text-ink transition"
              >
                <X className="size-4" />
              </button>
            </div>

            {selectedLocation && !pendingSave && (
              <div className="rounded-2xl bg-ink/[0.03] border border-ink/8 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin className="size-3.5 text-ink shrink-0" />
                  <div className="min-w-0">
                    {selectedLocation.tagLabel && (
                      <p className="text-[11px] font-semibold text-ink leading-tight">
                        {selectedLocation.tagLabel}
                      </p>
                    )}
                    <p className="text-xs text-ink/80 truncate">{selectedLocation.label}</p>
                  </div>
                </div>
                {!selectedLocation.savedId ? (
                  <button
                    type="button"
                    onClick={() =>
                      setPendingSave({
                        address: selectedLocation.label,
                        tag: "Home",
                        customLabel: "",
                      })
                    }
                    className="px-2.5 py-1 rounded-full bg-ink/[0.06] hover:bg-ink/10 text-[11px] font-medium text-ink shrink-0 transition"
                  >
                    Save
                  </button>
                ) : (
                  <span className="text-[10px] font-medium text-zinc-soft shrink-0">Saved</span>
                )}
              </div>
            )}

            {pendingSave && (
              <div className="rounded-2xl bg-ink/[0.03] border border-navy/20 p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink">
                      {pendingSave.id ? "Edit saved location" : "Save location as"}
                    </p>
                    <p className="text-[11px] text-zinc-soft truncate mt-0.5">
                      {pendingSave.address}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingSave(null)}
                    aria-label="Cancel saving location"
                    className="text-zinc-soft hover:text-ink"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>

                <div className="flex gap-1.5">
                  {SAVED_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setPendingSave((prev) => (prev ? { ...prev, tag } : null))}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition ${
                        pendingSave.tag === tag
                          ? "bg-navy text-white"
                          : "bg-ink/[0.05] text-ink hover:bg-ink/10"
                      }`}
                    >
                      <span>{tag}</span>
                    </button>
                  ))}
                </div>

                {pendingSave.tag === "Other" && (
                  <input
                    type="text"
                    value={pendingSave.customLabel}
                    onChange={(event) =>
                      setPendingSave((prev) =>
                        prev ? { ...prev, customLabel: event.target.value } : null,
                      )
                    }
                    placeholder="Custom label (e.g. Studio, Parents)"
                    aria-label="Custom location label"
                    maxLength={24}
                    className="w-full rounded-xl bg-offwhite border border-ink/12 px-3 py-2 text-xs text-ink placeholder:text-zinc-soft/70 outline-none focus:ring-1 focus:ring-navy"
                  />
                )}

                <button
                  type="button"
                  onClick={handleConfirmSaveLabel}
                  className="w-full py-2 rounded-full bg-navy text-white text-xs font-medium active:scale-[0.98] transition"
                >
                  {pendingSave.id ? "Update & Use" : "Save & Use Location"}
                </button>
              </div>
            )}

            <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-ink/[0.04] border border-ink/10 focus-within:ring-1 focus-within:ring-navy">
              <Search className="size-4 text-zinc-soft shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search city, area or pincode"
                aria-label="Search city, area or pincode"
                className="bg-transparent outline-none text-sm text-ink flex-1 min-w-0 placeholder:text-zinc-soft"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSuggestions([]);
                    setSearchStatus("idle");
                  }}
                  aria-label="Clear search"
                  className="text-zinc-soft hover:text-ink"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </label>

            <button
              type="button"
              disabled={gpsStatus === "locating"}
              onClick={() => detectCurrentLocation(true)}
              className="w-full rounded-2xl px-4 py-3 bg-navy/6 hover:bg-navy/10 border border-navy/15 flex items-center justify-between gap-3 text-left transition disabled:opacity-60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="size-8 rounded-full bg-navy text-white flex items-center justify-center shrink-0">
                  {gpsStatus === "locating" ? (
                    <RefreshCw className="size-3.5 animate-spin" />
                  ) : (
                    <LocateFixed className="size-3.5" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink">
                    {gpsStatus === "locating"
                      ? "Detecting current location…"
                      : "Use my current location"}
                  </p>
                  <p className="text-[11px] text-zinc-soft">Using device GPS</p>
                </div>
              </div>
            </button>

            {gpsMessage && (
              <p role="status" className="text-xs text-zinc-soft px-1 leading-relaxed">
                {gpsMessage}
              </p>
            )}

            <div className="overflow-y-auto space-y-3 pr-0.5 flex-1 min-h-0">
              {searchStatus === "loading" && (
                <p className="text-xs text-zinc-soft py-3 text-center">Searching locations…</p>
              )}

              {searchStatus === "unconfigured" && (
                <p className="text-xs text-zinc-soft py-3 px-2 text-center leading-relaxed">
                  Location search is unavailable until a server geocoding key is configured.
                </p>
              )}

              {searchStatus === "error" && (
                <p className="text-xs text-zinc-soft py-3 px-2 text-center leading-relaxed">
                  Unable to search locations right now. Please try again.
                </p>
              )}

              {searchStatus === "resolved" && suggestions.length === 0 && (
                <p className="text-xs text-zinc-soft py-3 px-2 text-center">
                  No matching city, area, or pincode found.
                </p>
              )}

              {searchStatus === "resolved" && suggestions.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-soft px-1">
                    Matching Locations
                  </p>
                  {suggestions.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl hover:bg-ink/[0.04] border border-transparent hover:border-ink/8 flex items-center justify-between gap-2 px-3 py-2 transition"
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectUnsaved(item.label, item.secondary)}
                        className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                      >
                        <MapPin className="size-3.5 text-zinc-soft shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-ink truncate">{item.label}</p>
                          {item.secondary && (
                            <p className="text-[11px] text-zinc-soft truncate mt-0.5">
                              {item.secondary}
                            </p>
                          )}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingSave({
                            address: item.label,
                            secondary: item.secondary,
                            tag: "Home",
                            customLabel: "",
                          })
                        }
                        className="px-2.5 py-1 rounded-full bg-ink/[0.05] hover:bg-ink/10 text-[11px] font-medium text-ink shrink-0 transition"
                      >
                        Save
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {searchQuery.trim().length < 2 && savedLocations.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-soft px-1">
                    Saved Locations
                  </p>
                  {savedLocations.map((entry) => {
                    const displayTag = getSavedLocationDisplayTag(entry);
                    const isSelected = selectedLocation?.savedId === entry.id;
                    return (
                      <div
                        key={entry.id}
                        className={`rounded-2xl border px-3 py-2.5 flex items-center justify-between gap-2 transition ${
                          isSelected
                            ? "border-navy/25 bg-navy/[0.04]"
                            : "border-transparent hover:border-ink/8 hover:bg-ink/[0.04]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectSaved(entry)}
                          className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                        >
                          <span className="mt-0.5">
                            <SavedTagIcon tag={entry.tag} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-ink truncate">{displayTag}</p>
                            <p className="text-[11px] text-zinc-soft truncate mt-0.5">
                              {entry.address}
                            </p>
                          </div>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setPendingSave({
                                id: entry.id,
                                address: entry.address,
                                secondary: entry.secondary,
                                tag: entry.tag,
                                customLabel: entry.customLabel ?? "",
                              })
                            }
                            aria-label={`Edit ${displayTag} label`}
                            className="size-7 rounded-full hover:bg-ink/8 flex items-center justify-center text-zinc-soft hover:text-ink transition"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteSavedLocation(entry.id)}
                            aria-label={`Remove ${displayTag} location`}
                            className="size-7 rounded-full hover:bg-ink/8 flex items-center justify-center text-zinc-soft hover:text-destructive transition"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {searchQuery.trim().length < 2 && recentLocations.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-soft px-1">
                    Recent Locations
                  </p>
                  {recentLocations.map((recent) => (
                    <div
                      key={recent.label}
                      className="rounded-2xl hover:bg-ink/[0.04] border border-transparent hover:border-ink/8 flex items-center justify-between gap-2 px-3 py-2 transition"
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectUnsaved(recent.label, recent.secondary)}
                        className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                      >
                        <Clock className="size-3.5 text-zinc-soft shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-ink truncate">{recent.label}</p>
                          {recent.secondary && (
                            <p className="text-[11px] text-zinc-soft truncate mt-0.5">
                              {recent.secondary}
                            </p>
                          )}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingSave({
                            address: recent.label,
                            secondary: recent.secondary,
                            tag: "Home",
                            customLabel: "",
                          })
                        }
                        className="px-2.5 py-1 rounded-full bg-ink/[0.05] hover:bg-ink/10 text-[11px] font-medium text-ink shrink-0 transition"
                      >
                        Save
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
