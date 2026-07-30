import { getGooglePlacesApiKey } from "@/lib/google/places-city-autocomplete";
import { apiFetch } from "@/lib/api/base";

type GeocodeResult = {
  place_id?: string;
  formatted_address?: string;
  types?: string[];
  address_components?: Array<{
    long_name?: string;
    short_name?: string;
    types?: string[];
  }>;
};

type GeocodeWire = {
  status?: string;
  results?: GeocodeResult[];
};

const LOCALITY_TYPES = [
  "locality",
  "administrative_area_level_2",
  "administrative_area_level_1",
] as const;

function pickBestGeocodeResult(results: GeocodeResult[]): GeocodeResult | null {
  for (const preferredType of LOCALITY_TYPES) {
    const match = results.find((row) => row.types?.includes(preferredType));
    if (match?.place_id) {
      return match;
    }
  }
  return results.find((row) => row.place_id?.trim()) ?? null;
}

function labelFromGeocodeResult(row: GeocodeResult): string {
  const formatted = row.formatted_address?.trim();
  if (formatted) {
    return formatted.split(",")[0]?.trim() || formatted;
  }

  for (const preferredType of LOCALITY_TYPES) {
    const component = row.address_components?.find((part) =>
      part.types?.includes(preferredType),
    );
    const name = component?.long_name?.trim();
    if (name) {
      return name;
    }
  }

  return "Ciudad";
}

/**
 * Reverse geocode vía Google Geocoding API cuando FECA /v1/cities/reverse no encuentra ciudad.
 * Requiere Geocoding API habilitada en la misma clave que Places.
 */
export async function reverseGeocodeLocalityPlaceId(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<{ placeId: string; label: string }> {
  const key = getGooglePlacesApiKey();
  if (!key) {
    throw new Error("Falta EXPO_PUBLIC_GOOGLE_PLACES_API_KEY.");
  }

  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("latlng", `${lat},${lng}`);
  url.searchParams.set("language", "es");
  url.searchParams.set("key", key);

  const response = await apiFetch(url.toString(), { signal });
  if (!response.ok) {
    throw new Error(`Geocoding: ${response.status}`);
  }

  const data = (await response.json()) as GeocodeWire;
  if (data.status === "ZERO_RESULTS") {
    throw new Error(
      "No encontramos una ciudad para tu ubicación. Escríbela en el buscador.",
    );
  }
  if (data.status !== "OK" || !data.results?.length) {
    throw new Error(
      data.status === "REQUEST_DENIED"
        ? "Google Geocoding no está habilitado para esta clave."
        : "No pudimos interpretar tu ubicación.",
    );
  }

  const best = pickBestGeocodeResult(data.results);
  if (!best) {
    throw new Error(
      "No encontramos una ciudad para tu ubicación. Escríbela en el buscador.",
    );
  }
  const placeId = best.place_id?.trim();
  if (!placeId) {
    throw new Error(
      "No encontramos una ciudad para tu ubicación. Escríbela en el buscador.",
    );
  }

  return {
    placeId,
    label: labelFromGeocodeResult(best),
  };
}

export function isReverseCityNotFoundError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /city not found|no se pudo resolver la ciudad/i.test(message);
}
