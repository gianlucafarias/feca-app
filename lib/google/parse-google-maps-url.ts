/**
 * Extrae un Google Place ID de URLs comunes de Google Maps.
 * Soporta query_place_id, place_id, rutas /place/.../ChIJ... y fragmentos !1sChIJ...
 */
export function extractGooglePlaceIdFromMapsUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  const tryDecode = (value: string) => {
    try {
      return decodeURIComponent(value.replace(/\+/g, " "));
    } catch {
      return value;
    }
  };

  const fromChij = (text: string) => {
    const match = text.match(/(ChIJ[\w-]{10,})/);
    return match?.[1] ?? null;
  };

  try {
    const href = trimmed.startsWith("http") ? trimmed : `https://${trimmed}`;
    const url = new URL(href);
    const host = url.hostname.replace(/^www\./, "");

    if (
      host === "maps.google.com" ||
      host === "google.com" ||
      host.endsWith(".google.com")
    ) {
      const queryPlaceId = url.searchParams.get("query_place_id");
      if (queryPlaceId) {
        return tryDecode(queryPlaceId);
      }
      const placeId = url.searchParams.get("place_id");
      if (placeId) {
        return tryDecode(placeId);
      }
      const fromPath = fromChij(`${url.pathname}${url.search}${url.hash}`);
      if (fromPath) {
        return fromPath;
      }
    }
  } catch {
    // No es URL válida; seguir con heurísticas en texto plano.
  }

  const fragmentId = trimmed.match(/!1s(ChIJ[^!&?#]+)/)?.[1];
  if (fragmentId) {
    return tryDecode(fragmentId);
  }

  return fromChij(trimmed);
}

export function looksLikeGoogleMapsUrl(input: string): boolean {
  const value = input.trim().toLowerCase();
  if (!value) {
    return false;
  }
  return (
    value.includes("google.com/maps") ||
    value.includes("maps.google.") ||
    value.includes("maps.app.goo.gl") ||
    value.includes("goo.gl/maps") ||
    /!1schij/i.test(value) ||
    /[?&]query_place_id=/i.test(value) ||
    /[?&]place_id=/i.test(value)
  );
}
