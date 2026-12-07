import { useSyncExternalStore } from "react";

const SELECTED_LOCATION_KEY = "atelier.selected-location.v1";
const RECENT_LOCATIONS_KEY = "atelier.recent-locations.v1";
const SAVED_LOCATIONS_KEY = "atelier.saved-locations.v1";
const LEGACY_LOCATION_CACHE_KEY = "atelier.location-label.v1";
const GPS_CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_RECENT_LOCATIONS = 5;
const LOCATION_EVENT = "atelier:location-change";

export type SavedLocationTag = "Home" | "Work" | "Other";

export type SavedLocationEntry = {
  id: string;
  tag: SavedLocationTag;
  customLabel?: string;
  address: string;
  secondary?: string;
  updatedAt: number;
};

export type SelectedLocation = {
  label: string;
  source: "manual" | "gps";
  tagLabel?: string;
  savedId?: string;
  updatedAt: number;
};

export type RecentLocation = {
  label: string;
  secondary?: string;
};

export function getSavedLocationDisplayTag(entry: Pick<SavedLocationEntry, "tag" | "customLabel">) {
  if (entry.tag === "Other") {
    const custom = entry.customLabel?.trim();
    return custom || "Other";
  }
  return entry.tag;
}

function notifyLocationChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(LOCATION_EVENT));
  }
}

export function readSelectedLocation(): SelectedLocation | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SELECTED_LOCATION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SelectedLocation>;
      if (
        typeof parsed.label === "string" &&
        parsed.label.trim() &&
        (parsed.source === "manual" || parsed.source === "gps") &&
        typeof parsed.updatedAt === "number"
      ) {
        if (parsed.source === "gps" && Date.now() - parsed.updatedAt >= GPS_CACHE_TTL_MS) {
          return null;
        }
        return {
          label: parsed.label.trim(),
          source: parsed.source,
          ...(typeof parsed.tagLabel === "string" && parsed.tagLabel.trim()
            ? { tagLabel: parsed.tagLabel.trim() }
            : {}),
          ...(typeof parsed.savedId === "string" && parsed.savedId.trim()
            ? { savedId: parsed.savedId.trim() }
            : {}),
          updatedAt: parsed.updatedAt,
        };
      }
    }

    // Migrate legacy GPS cache if present and fresh
    const legacyRaw = window.localStorage.getItem(LEGACY_LOCATION_CACHE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as { label?: unknown; updatedAt?: unknown };
      if (
        typeof legacy.label === "string" &&
        legacy.label.trim() &&
        typeof legacy.updatedAt === "number" &&
        Date.now() - legacy.updatedAt < GPS_CACHE_TTL_MS
      ) {
        return {
          label: legacy.label.trim(),
          source: "gps",
          updatedAt: legacy.updatedAt,
        };
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function saveSelectedLocation(
  label: string,
  source: "manual" | "gps",
  secondary?: string,
  savedMeta?: { savedId: string; tagLabel: string },
) {
  if (typeof window === "undefined") return;
  const trimmed = label.trim();
  if (!trimmed) return;

  const entry: SelectedLocation = {
    label: trimmed,
    source,
    ...(savedMeta ? { savedId: savedMeta.savedId, tagLabel: savedMeta.tagLabel } : {}),
    updatedAt: Date.now(),
  };

  try {
    window.localStorage.setItem(SELECTED_LOCATION_KEY, JSON.stringify(entry));
    const existingRecent = readRecentLocations().filter(
      (item) => item.label.toLowerCase() !== trimmed.toLowerCase(),
    );
    const nextRecent: RecentLocation[] = [
      { label: trimmed, ...(secondary ? { secondary } : {}) },
      ...existingRecent,
    ].slice(0, MAX_RECENT_LOCATIONS);
    window.localStorage.setItem(RECENT_LOCATIONS_KEY, JSON.stringify(nextRecent));
  } catch {
    // Ignore storage quota errors
  }

  notifyLocationChange();
}

export function readSavedLocations(): SavedLocationEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SAVED_LOCATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedLocationEntry =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as SavedLocationEntry).id === "string" &&
        ((item as SavedLocationEntry).tag === "Home" ||
          (item as SavedLocationEntry).tag === "Work" ||
          (item as SavedLocationEntry).tag === "Other") &&
        typeof (item as SavedLocationEntry).address === "string" &&
        (item as SavedLocationEntry).address.trim().length > 0,
    );
  } catch {
    return [];
  }
}

export function upsertSavedLocation(input: {
  id?: string;
  tag: SavedLocationTag;
  customLabel?: string;
  address: string;
  secondary?: string;
}): SavedLocationEntry {
  const address = input.address.trim();
  const customLabel = input.tag === "Other" ? input.customLabel?.trim() || "" : undefined;
  const current = readSavedLocations();

  // For Home / Work, keep a single canonical slot per tag unless editing that exact ID
  const existingById = input.id ? current.find((item) => item.id === input.id) : undefined;
  const existingByTag =
    input.tag === "Home" || input.tag === "Work"
      ? current.find((item) => item.tag === input.tag && item.id !== input.id)
      : undefined;

  const targetId = existingById?.id ?? existingByTag?.id ?? crypto.randomUUID();
  const nextEntry: SavedLocationEntry = {
    id: targetId,
    tag: input.tag,
    ...(customLabel ? { customLabel } : {}),
    address,
    ...(input.secondary ? { secondary: input.secondary } : {}),
    updatedAt: Date.now(),
  };

  const filtered = current.filter((item) => item.id !== targetId && item.id !== existingByTag?.id);
  const nextList = [nextEntry, ...filtered];

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(SAVED_LOCATIONS_KEY, JSON.stringify(nextList));

      // Keep active selection synchronized if this saved location is active
      const active = readSelectedLocation();
      if (active?.savedId === targetId) {
        saveSelectedLocation(nextEntry.address, "manual", nextEntry.secondary, {
          savedId: nextEntry.id,
          tagLabel: getSavedLocationDisplayTag(nextEntry),
        });
        return nextEntry;
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  notifyLocationChange();
  return nextEntry;
}

export function deleteSavedLocation(id: string) {
  if (typeof window === "undefined") return;
  try {
    const nextList = readSavedLocations().filter((item) => item.id !== id);
    window.localStorage.setItem(SAVED_LOCATIONS_KEY, JSON.stringify(nextList));

    const active = readSelectedLocation();
    if (active?.savedId === id) {
      saveSelectedLocation(active.label, active.source);
      return;
    }
  } catch {
    // Ignore storage quota errors
  }
  notifyLocationChange();
}

export function readRecentLocations(): RecentLocation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_LOCATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RecentLocation =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as RecentLocation).label === "string" &&
        (item as RecentLocation).label.trim().length > 0,
    );
  } catch {
    return [];
  }
}

let cachedLocationRaw: string | null | undefined;
let cachedLocationSnapshot: SelectedLocation | null = null;

function getSelectedLocationSnapshot(): SelectedLocation | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(SELECTED_LOCATION_KEY);
  if (raw !== cachedLocationRaw) {
    cachedLocationRaw = raw;
    cachedLocationSnapshot = readSelectedLocation();
  }
  return cachedLocationSnapshot;
}

let cachedRecentRaw: string | null | undefined;
let cachedRecentSnapshot: RecentLocation[] = [];
const EMPTY_RECENT: RecentLocation[] = [];

function getRecentLocationsSnapshot(): RecentLocation[] {
  if (typeof window === "undefined") return EMPTY_RECENT;
  const raw = window.localStorage.getItem(RECENT_LOCATIONS_KEY);
  if (raw !== cachedRecentRaw) {
    cachedRecentRaw = raw;
    cachedRecentSnapshot = readRecentLocations();
  }
  return cachedRecentSnapshot;
}

let cachedSavedRaw: string | null | undefined;
let cachedSavedSnapshot: SavedLocationEntry[] = [];
const EMPTY_SAVED: SavedLocationEntry[] = [];

function getSavedLocationsSnapshot(): SavedLocationEntry[] {
  if (typeof window === "undefined") return EMPTY_SAVED;
  const raw = window.localStorage.getItem(SAVED_LOCATIONS_KEY);
  if (raw !== cachedSavedRaw) {
    cachedSavedRaw = raw;
    cachedSavedSnapshot = readSavedLocations();
  }
  return cachedSavedSnapshot;
}

function subscribeLocation(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === null ||
      event.key === SELECTED_LOCATION_KEY ||
      event.key === RECENT_LOCATIONS_KEY ||
      event.key === SAVED_LOCATIONS_KEY
    ) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(LOCATION_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(LOCATION_EVENT, callback);
  };
}

export function useSelectedLocation(): SelectedLocation | null {
  return useSyncExternalStore(subscribeLocation, getSelectedLocationSnapshot, () => null);
}

export function useRecentLocations(): RecentLocation[] {
  return useSyncExternalStore(subscribeLocation, getRecentLocationsSnapshot, () => EMPTY_RECENT);
}

export function useSavedLocations(): SavedLocationEntry[] {
  return useSyncExternalStore(subscribeLocation, getSavedLocationsSnapshot, () => EMPTY_SAVED);
}
