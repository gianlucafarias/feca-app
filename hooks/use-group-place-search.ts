import { useCallback, useEffect, useRef, useState } from "react";

import { fetchNearbyPlaces } from "@/lib/api/places";
import { mapNearbyPlaceToPlace } from "@/lib/feca/map-api-place";
import type { Place } from "@/types/feca";

const GROUP_PLACE_SEARCH_DEBOUNCE_MS = 300;

type UseGroupPlaceSearchOptions = {
  enabled: boolean;
  accessToken: string | undefined;
  query: string;
  cityGooglePlaceId: string | null | undefined;
  userLat: number | null | undefined;
  userLng: number | null | undefined;
};

/** Búsqueda remota de lugares con debounce y cancelación para pickers de grupo. */
export function useGroupPlaceSearch({
  enabled,
  accessToken,
  query,
  cityGooglePlaceId,
  userLat,
  userLng,
}: UseGroupPlaceSearchOptions) {
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const queryRef = useRef(query);
  queryRef.current = query;
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const lastRequestKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || !accessToken) {
      abortRef.current?.abort();
      return;
    }

    const clearDebounce = () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
    };

    const latest = queryRef.current.trim();
    if (!latest) {
      clearDebounce();
      abortRef.current?.abort();
      lastRequestKeyRef.current = null;
      setPlaces([]);
      setError(null);
      setLoading(false);
      return;
    }

    const hasAnchor =
      (userLat != null &&
        userLng != null &&
        Number.isFinite(userLat) &&
        Number.isFinite(userLng)) ||
      Boolean(cityGooglePlaceId?.trim());

    if (!hasAnchor) {
      clearDebounce();
      abortRef.current?.abort();
      setPlaces([]);
      setLoading(false);
      setError(
        "Configurá tu ciudad en el perfil o activá la ubicación para buscar lugares.",
      );
      return;
    }

    if (latest.length < 2) {
      clearDebounce();
      abortRef.current?.abort();
      lastRequestKeyRef.current = null;
      setPlaces([]);
      setLoading(false);
      setError(null);
      return;
    }

    setError(null);
    setLoading(true);
    clearDebounce();
    debounceRef.current = setTimeout(() => {
      const q = queryRef.current.trim();
      if (q.length < 2) {
        setLoading(false);
        return;
      }
      const requestKey = JSON.stringify({
        cityGooglePlaceId: cityGooglePlaceId ?? null,
        lat: userLat ?? null,
        lng: userLng ?? null,
        q,
      });
      if (lastRequestKeyRef.current === requestKey) {
        setLoading(false);
        return;
      }

      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      lastRequestKeyRef.current = requestKey;

      void (async () => {
        try {
          const results = await fetchNearbyPlaces({
            accessToken,
            lat: userLat ?? undefined,
            lng: userLng ?? undefined,
            query: q,
            limit: 20,
            origin: "group_place_picker",
            signal: ac.signal,
          });
          if (ac.signal.aborted || queryRef.current.trim() !== q) {
            return;
          }
          setPlaces(results.map(mapNearbyPlaceToPlace));
          setError(null);
        } catch (err) {
          if (ac.signal.aborted || queryRef.current.trim() !== q) {
            return;
          }
          setPlaces([]);
          setError(
            err instanceof Error ? err.message : "No se pudieron cargar los lugares",
          );
        } finally {
          if (!ac.signal.aborted && queryRef.current.trim() === q) {
            setLoading(false);
          }
        }
      })();
    }, GROUP_PLACE_SEARCH_DEBOUNCE_MS);

    return () => {
      clearDebounce();
      abortRef.current?.abort();
    };
  }, [accessToken, enabled, query, cityGooglePlaceId, userLat, userLng]);

  const reset = useCallback(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    abortRef.current?.abort();
    lastRequestKeyRef.current = null;
    setPlaces([]);
    setError(null);
    setLoading(false);
  }, []);

  return { places, loading, error, reset };
}
