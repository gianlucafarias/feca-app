import Ionicons from "@expo/vector-icons/Ionicons";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { NearbyPlaceSearchResults } from "@/components/visit/nearby-place-search-results";
import { FormField } from "@/components/ui/form-field";
import { fetchNearbyPlaces, fetchPlaceDetail } from "@/lib/api/places";
import {
  extractGooglePlaceIdFromMapsUrl,
  looksLikeGoogleMapsUrl,
} from "@/lib/google/parse-google-maps-url";
import { useKeyboardBottomInset } from "@/hooks/use-keyboard-bottom-inset";
import { fecaTheme } from "@/theme/feca";
import type { NearbyPlace } from "@/types/places";

export type CurationPlaceDraft = {
  googlePlaceId: string;
  name: string;
  address: string;
  photoUrl?: string | null;
};

type AddCurationPlaceSheetProps = {
  accessToken: string | undefined;
  cityGooglePlaceId?: string | null;
  lat?: number;
  lng?: number;
  onClose: () => void;
  onPickPlace: (place: CurationPlaceDraft) => void;
  visible: boolean;
};

const DEBOUNCE_MS = 400;
const MIN_QUERY_CHARS = 2;
const SEARCH_LIMIT = 8;

function toDraft(place: NearbyPlace): CurationPlaceDraft {
  return {
    googlePlaceId: place.googlePlaceId,
    name: place.name,
    address: place.address,
    photoUrl: place.photoUrl,
  };
}

export function AddCurationPlaceSheet({
  accessToken,
  cityGooglePlaceId,
  lat,
  lng,
  onClose,
  onPickPlace,
  visible,
}: AddCurationPlaceSheetProps) {
  const insets = useSafeAreaInsets();
  const keyboardInset = useKeyboardBottomInset();
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<NearbyPlace[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [mapsError, setMapsError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const mapsAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!visible) {
      return;
    }
    setQuery("");
    setSearchResults([]);
    setMapsError(null);
    setIsSearching(false);
  }, [visible]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      searchAbortRef.current?.abort();
      mapsAbortRef.current?.abort();
    };
  }, []);

  const hasAnchor =
    (lat != null && lng != null) || Boolean(cityGooglePlaceId?.trim());

  const resolveMapsLink = useCallback(
    async (text: string) => {
      if (!accessToken) {
        return;
      }

      const placeId = extractGooglePlaceIdFromMapsUrl(text);
      if (!placeId) {
        if (looksLikeGoogleMapsUrl(text)) {
          setMapsError(
            "No pudimos leer el lugar del enlace. Prueba con la URL completa desde Compartir en Google Maps.",
          );
        }
        setSearchResults([]);
        setIsSearching(false);
        return;
      }

      mapsAbortRef.current?.abort();
      searchAbortRef.current?.abort();
      const ac = new AbortController();
      mapsAbortRef.current = ac;
      setIsSearching(true);
      setMapsError(null);

      try {
        const detail = await fetchPlaceDetail(placeId, accessToken, {
          origin: "admin_curation_add",
          signal: ac.signal,
        });
        if (ac.signal.aborted) {
          return;
        }
        setSearchResults([
          {
            googlePlaceId: detail.googlePlaceId,
            name: detail.name,
            address: detail.address,
            lat: detail.lat,
            lng: detail.lng,
            types: detail.types ?? [],
            photoUrl: detail.photoUrl,
            rating: detail.rating,
            primaryType: detail.primaryType,
          },
        ]);
      } catch {
        if (!ac.signal.aborted) {
          setSearchResults([]);
          setMapsError("No se pudo resolver ese link de Google Maps.");
        }
      } finally {
        if (!ac.signal.aborted) {
          setIsSearching(false);
        }
      }
    },
    [accessToken],
  );

  const runTextSearch = useCallback(
    async (text: string) => {
      if (!accessToken || !hasAnchor) {
        return;
      }

      const normalized = text.trim();
      if (normalized.length < MIN_QUERY_CHARS) {
        setSearchResults([]);
        setIsSearching(false);
        return;
      }

      searchAbortRef.current?.abort();
      mapsAbortRef.current?.abort();
      const ac = new AbortController();
      searchAbortRef.current = ac;
      setIsSearching(true);
      setMapsError(null);

      try {
        const results = await fetchNearbyPlaces({
          accessToken,
          lat: lat ?? undefined,
          lng: lng ?? undefined,
          limit: SEARCH_LIMIT,
          query: normalized,
          origin: "admin_curation_add",
          signal: ac.signal,
        });
        if (!ac.signal.aborted) {
          setSearchResults(results);
        }
      } catch {
        if (!ac.signal.aborted) {
          setSearchResults([]);
        }
      } finally {
        if (!ac.signal.aborted) {
          setIsSearching(false);
        }
      }
    },
    [accessToken, hasAnchor, lat, lng],
  );

  const handleQueryChange = useCallback(
    (text: string) => {
      setQuery(text);
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }

      if (!text.trim()) {
        setSearchResults([]);
        setMapsError(null);
        setIsSearching(false);
        searchAbortRef.current?.abort();
        mapsAbortRef.current?.abort();
        return;
      }

      if (looksLikeGoogleMapsUrl(text)) {
        debounceRef.current = setTimeout(() => {
          void resolveMapsLink(text);
        }, 200);
        return;
      }

      setMapsError(null);
      if (text.trim().length < MIN_QUERY_CHARS) {
        setSearchResults([]);
        setIsSearching(false);
        return;
      }

      debounceRef.current = setTimeout(() => {
        void runTextSearch(text);
      }, DEBOUNCE_MS);
    },
    [resolveMapsLink, runTextSearch],
  );

  const handlePick = (place: NearbyPlace) => {
    Keyboard.dismiss();
    onPickPlace(toDraft(place));
    onClose();
  };

  const trimmedQuery = query.trim();
  const sheetMaxH = Math.round(Dimensions.get("window").height * 0.92);

  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible={visible}>
      <View style={styles.root}>
        <Pressable onPress={onClose} style={styles.backdrop} />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={[
            styles.sheet,
            {
              maxHeight: sheetMaxH,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <View style={styles.header}>
            <View style={styles.grabber} />
            <Pressable hitSlop={8} onPress={onClose} style={styles.close}>
              <Ionicons color={fecaTheme.colors.muted} name="close" size={22} />
            </Pressable>
          </View>

          <ScrollView
            alwaysBounceVertical={false}
            bounces={false}
            overScrollMode="never"
            contentContainerStyle={[
              styles.content,
              {
                paddingBottom:
                  keyboardInset > 0
                    ? keyboardInset + fecaTheme.spacing.md
                    : fecaTheme.spacing.md,
              },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.title}>Agregar a curación</Text>
            <Text style={styles.subtitle}>
              Buscá por nombre o dirección, o pegá un link de Google Maps.
            </Text>

            {!hasAnchor ? (
              <View style={styles.warning}>
                <Text style={styles.warningText}>
                  Configurá tu ciudad en el perfil para buscar lugares.
                </Text>
              </View>
            ) : null}

            <FormField
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={handleQueryChange}
              placeholder="Nombre, dirección o link de Maps"
              value={query}
            />

            {mapsError ? <Text style={styles.errorText}>{mapsError}</Text> : null}

            {isSearching && searchResults.length === 0 ? (
              <View style={styles.loadingWrap}>
                <ActivityIndicator color={fecaTheme.colors.primary} size="small" />
              </View>
            ) : (
              <NearbyPlaceSearchResults
                emptyNoQueryHint="Escribe al menos 2 caracteres o pega un enlace de Google Maps"
                emptyNoResultsHint={
                  trimmedQuery.length >= MIN_QUERY_CHARS
                    ? "No encontramos lugares con esa búsqueda."
                    : undefined
                }
                isLoading={false}
                onPressPlace={handlePick}
                places={searchResults}
                queryTrimmed={trimmedQuery}
              />
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: fecaTheme.colors.scrimMedium,
  },
  sheet: {
    backgroundColor: fecaTheme.colors.surface,
    borderTopLeftRadius: fecaTheme.radii.lg,
    borderTopRightRadius: fecaTheme.radii.lg,
  },
  header: {
    alignItems: "center",
    minHeight: 44,
    justifyContent: "center",
  },
  grabber: {
    backgroundColor: fecaTheme.colors.outlineVariantBase,
    borderRadius: fecaTheme.radii.pill,
    height: 4,
    opacity: 0.5,
    width: 42,
  },
  close: {
    position: "absolute",
    right: fecaTheme.spacing.lg,
    top: 10,
  },
  content: {
    gap: fecaTheme.spacing.md,
    paddingHorizontal: fecaTheme.spacing.lg,
  },
  title: {
    ...fecaTheme.typography.title,
    color: fecaTheme.colors.onSurface,
  },
  subtitle: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
  },
  warning: {
    backgroundColor: fecaTheme.surfaces.pastelButter,
    borderRadius: fecaTheme.radii.md,
    padding: fecaTheme.spacing.md,
  },
  warningText: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurface,
  },
  errorText: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.danger,
  },
  loadingWrap: {
    alignItems: "center",
    paddingVertical: fecaTheme.spacing.xl,
  },
});
