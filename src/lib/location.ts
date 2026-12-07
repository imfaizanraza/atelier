import { createServerFn } from "@tanstack/react-start";

export type ReverseGeocodeResult =
  | { status: "resolved"; label: string }
  | { status: "unconfigured"; label: null }
  | { status: "unavailable"; label: null };

export type LocationSuggestion = {
  id: string;
  label: string;
  secondary: string;
};

export type SearchLocationsResult =
  | { status: "resolved"; suggestions: LocationSuggestion[] }
  | { status: "unconfigured"; suggestions: [] }
  | { status: "unavailable"; suggestions: [] };

function roundCoordinate(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatLocationLabel(address: Record<string, unknown> | undefined): string | null {
  if (!address) return null;
  const locality =
    (typeof address.suburb === "string" && address.suburb) ||
    (typeof address.neighbourhood === "string" && address.neighbourhood) ||
    (typeof address.city_district === "string" && address.city_district) ||
    "";
  const city =
    (typeof address.city === "string" && address.city) ||
    (typeof address.town === "string" && address.town) ||
    (typeof address.state_district === "string" && address.state_district) ||
    (typeof address.state === "string" && address.state) ||
    "";

  if (locality && city && locality.toLowerCase() !== city.toLowerCase()) {
    return `${locality}, ${city}`;
  }
  return city || locality || null;
}

/**
 * Server-side reverse geocoding boundary.
 * Rounds coordinates to ~1 km precision and never logs or persists raw coordinates.
 * Requires server-side REVERSE_GEOCODE_URL + optional REVERSE_GEOCODE_API_KEY,
 * or LOCATIONIQ_API_KEY, so no unrestricted public Nominatim dependency or client keys exist.
 */
export const reverseGeocodeLocation = createServerFn({ method: "POST" })
  .inputValidator((input: { latitude: number; longitude: number }) => {
    if (
      !input ||
      typeof input.latitude !== "number" ||
      typeof input.longitude !== "number" ||
      !Number.isFinite(input.latitude) ||
      !Number.isFinite(input.longitude) ||
      input.latitude < -90 ||
      input.latitude > 90 ||
      input.longitude < -180 ||
      input.longitude > 180
    ) {
      throw new Error("Invalid coordinates.");
    }
    return {
      latitude: roundCoordinate(input.latitude),
      longitude: roundCoordinate(input.longitude),
    };
  })
  .handler(async ({ data }): Promise<ReverseGeocodeResult> => {
    const customUrl = process.env.REVERSE_GEOCODE_URL?.trim();
    const customKey = process.env.REVERSE_GEOCODE_API_KEY?.trim();
    const locationIqKey = process.env.LOCATIONIQ_API_KEY?.trim();

    if (!customUrl && !locationIqKey) {
      return { status: "unconfigured", label: null };
    }

    try {
      const targetUrl = customUrl
        ? `${customUrl}${customUrl.includes("?") ? "&" : "?"}lat=${data.latitude}&lon=${data.longitude}`
        : `https://us1.locationiq.com/v1/reverse?key=${encodeURIComponent(locationIqKey!)}&lat=${data.latitude}&lon=${data.longitude}&format=json`;

      const headers: Record<string, string> = { Accept: "application/json" };
      if (customUrl && customKey) {
        headers.Authorization = `Bearer ${customKey}`;
      }

      const response = await fetch(targetUrl, { headers });
      if (!response.ok) {
        return { status: "unavailable", label: null };
      }

      const payload = (await response.json()) as {
        label?: unknown;
        city?: unknown;
        locality?: unknown;
        address?: Record<string, unknown>;
      };

      const directLabel =
        typeof payload.label === "string" && payload.label.trim() ? payload.label.trim() : null;
      const label = directLabel ?? formatLocationLabel(payload.address);

      if (!label) {
        return { status: "unavailable", label: null };
      }

      return { status: "resolved", label };
    } catch {
      return { status: "unavailable", label: null };
    }
  });

export const searchLocations = createServerFn({ method: "POST" })
  .inputValidator((input: { query: string }) => {
    const query = typeof input?.query === "string" ? input.query.trim() : "";
    if (query.length < 2 || query.length > 80) {
      throw new Error("Search query must be between 2 and 80 characters.");
    }
    return { query };
  })
  .handler(async ({ data }): Promise<SearchLocationsResult> => {
    const locationIqKey = process.env.LOCATIONIQ_API_KEY?.trim();
    if (!locationIqKey) {
      return { status: "unconfigured", suggestions: [] };
    }

    try {
      const targetUrl = `https://api.locationiq.com/v1/autocomplete?key=${encodeURIComponent(locationIqKey)}&q=${encodeURIComponent(data.query)}&limit=6&dedupe=1`;
      const response = await fetch(targetUrl, {
        headers: { Accept: "application/json" },
      });

      if (response.status === 404) {
        return { status: "resolved", suggestions: [] };
      }
      if (!response.ok) {
        return { status: "unavailable", suggestions: [] };
      }

      const payload = (await response.json()) as Array<{
        place_id?: unknown;
        display_name?: unknown;
        display_place?: unknown;
        display_address?: unknown;
        address?: Record<string, unknown>;
      }>;

      if (!Array.isArray(payload)) {
        return { status: "resolved", suggestions: [] };
      }

      const seen = new Set<string>();
      const suggestions: LocationSuggestion[] = [];

      for (const item of payload) {
        const formatted = formatLocationLabel(item.address);
        const displayPlace =
          typeof item.display_place === "string" ? item.display_place.trim() : "";
        const label = formatted || displayPlace;
        if (!label) continue;

        const secondaryParts = [
          typeof item.address?.state === "string" ? item.address.state.trim() : "",
          typeof item.address?.country === "string" ? item.address.country.trim() : "",
        ].filter(Boolean);
        const secondary =
          secondaryParts.join(", ") ||
          (typeof item.display_address === "string" ? item.display_address.trim() : "") ||
          (typeof item.display_name === "string" ? item.display_name.trim() : "");

        const dedupeKey = `${label.toLowerCase()}|${secondary.toLowerCase()}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);

        suggestions.push({
          id: String(item.place_id ?? `${label}-${suggestions.length}`),
          label,
          secondary,
        });
      }

      return { status: "resolved", suggestions };
    } catch {
      return { status: "unavailable", suggestions: [] };
    }
  });
