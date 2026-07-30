import { Redirect, router } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { NearbyPlaceSearchResults } from "@/components/visit/nearby-place-search-results";
import { FormField } from "@/components/ui/form-field";
import { GradientButton } from "@/components/ui/gradient-button";
import { TextLinkButton } from "@/components/ui/text-link-button";
import { useOnboardingBack } from "@/hooks/use-onboarding-back";
import { fetchNearbyPlaces } from "@/lib/api/places";
import {
  clearOnboardingPendingPlaces,
  writeOnboardingPendingPlaces,
  type OnboardingPendingPlace,
} from "@/lib/auth/onboarding-pending-places-storage";
import { inferPastPlacesIntent } from "@/lib/onboarding/infer-past-places-intent";
import { useAuth } from "@/providers/auth-provider";
import { fecaTheme } from "@/theme/feca";
import type { NearbyPlace } from "@/types/places";

const DEBOUNCE_MS = 400;
const MAX_PLACES = 3;

export default function OnboardingPastPlacesScreen() {
  const { session, setExtendedOnboardingStep, syncMeFromServer } = useAuth();
  const defaultGoBack = useOnboardingBack();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NearbyPlace[]>([]);
  const [searching, setSearching] = useState(false);
  const [picked, setPicked] = useState<OnboardingPendingPlace[]>([]);
  const [suggestionsReady, setSuggestionsReady] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const lastSearchKeyRef = useRef<string | null>(null);

  const accessToken = session?.accessToken;
  const lat = session?.user.lat;
  const lng = session?.user.lng;
  const cityGooglePlaceId = session?.user.cityGooglePlaceId;
  const outingPreferences = session?.user.outingPreferences;

  const suggestionIntent = useMemo(
    () => inferPastPlacesIntent([], outingPreferences),
    [outingPreferences],
  );

  const goBack = useCallback(() => {
    void setExtendedOnboardingStep("preferences").then(() => {
      defaultGoBack();
    });
  }, [defaultGoBack, setExtendedOnboardingStep]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      searchAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!accessToken) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        await syncMeFromServer();
      } finally {
        if (!cancelled) {
          setSuggestionsReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [accessToken, syncMeFromServer]);

  const runNearbySearch = useCallback(
    async (options: { limit: number; query?: string; personalized?: boolean }) => {
      if (!accessToken) {
        return;
      }
      const hasAnchor =
        (lat != null && lng != null) || Boolean(cityGooglePlaceId?.trim());
      if (!hasAnchor) {
        return;
      }

      const normalizedQuery = options.query?.trim() ?? "";
      const personalized = options.personalized === true;
      const requestKey = JSON.stringify({
        cityGooglePlaceId: cityGooglePlaceId ?? null,
        intent: personalized ? (suggestionIntent ?? null) : null,
        lat: lat ?? null,
        lng: lng ?? null,
        limit: options.limit,
        query: normalizedQuery,
        variant: personalized ? "onboarding_past" : undefined,
      });
      if (lastSearchKeyRef.current === requestKey) {
        return;
      }

      searchAbortRef.current?.abort();
      const ac = new AbortController();
      searchAbortRef.current = ac;
      lastSearchKeyRef.current = requestKey;
      setSearching(true);

      try {
        const list = await fetchNearbyPlaces({
          accessToken,
          lat: lat ?? undefined,
          lng: lng ?? undefined,
          limit: options.limit,
          ...(normalizedQuery ? { query: normalizedQuery } : {}),
          ...(personalized
            ? {
                variant: "onboarding_past" as const,
                intent: suggestionIntent,
                rotate: Date.now(),
              }
            : {}),
          origin: "onboarding_past_places",
          signal: ac.signal,
        });
        if (!ac.signal.aborted) {
          setResults(list);
        }
      } catch {
        if (!ac.signal.aborted) {
          setResults([]);
        }
      } finally {
        if (!ac.signal.aborted) {
          setSearching(false);
        }
      }
    },
    [accessToken, cityGooglePlaceId, lat, lng, suggestionIntent],
  );

  const loadInitialPlaces = useCallback(async () => {
    if (!suggestionsReady) {
      return;
    }
    await runNearbySearch({ limit: 8, personalized: true });
  }, [runNearbySearch, suggestionsReady]);

  const searchPlaces = useCallback(
    async (text: string) => {
      if (!text.trim()) {
        await loadInitialPlaces();
        return;
      }
      await runNearbySearch({ limit: 10, query: text.trim(), personalized: false });
    },
    [loadInitialPlaces, runNearbySearch],
  );

  useEffect(() => {
    if (!accessToken || !suggestionsReady) {
      return;
    }
    if (query.trim()) {
      return;
    }
    void loadInitialPlaces();
  }, [accessToken, loadInitialPlaces, query, suggestionsReady]);

  const handleQueryChange = useCallback(
    (text: string) => {
      setQuery(text);
      lastSearchKeyRef.current = null;
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      debounceRef.current = setTimeout(() => {
        void searchPlaces(text);
      }, DEBOUNCE_MS);
    },
    [searchPlaces],
  );

  const togglePlace = useCallback((place: NearbyPlace) => {
    setPicked((prev) => {
      if (prev.some((p) => p.googlePlaceId === place.googlePlaceId)) {
        return prev.filter((p) => p.googlePlaceId !== place.googlePlaceId);
      }
      if (prev.length >= MAX_PLACES) {
        return prev;
      }
      return [
        ...prev,
        {
          googlePlaceId: place.googlePlaceId,
          name: place.name,
          address: place.address,
          photoUrl: place.photoUrl,
        },
      ];
    });
  }, []);

  const onOmitPlaces = useCallback(async () => {
    if (!session?.user.id) {
      return;
    }
    await clearOnboardingPendingPlaces(session.user.id);
    await setExtendedOnboardingStep("review");
    router.push("/(onboarding)/onboarding-first-review");
  }, [session?.user.id, setExtendedOnboardingStep]);

  const onContinue = useCallback(async () => {
    if (!session?.user.id) {
      return;
    }
    if (picked.length < 1 || picked.length > MAX_PLACES) {
      return;
    }
    await writeOnboardingPendingPlaces(session.user.id, picked);
    await setExtendedOnboardingStep("review");
    router.push("/(onboarding)/onboarding-first-review");
  }, [picked, session?.user.id, setExtendedOnboardingStep]);

  const canContinueToReview = picked.length >= 1 && picked.length <= MAX_PLACES;
  const trimmedQuery = query.trim();
  const showPersonalizedHeader = !trimmedQuery && results.length > 0;

  const isRowDimmed = useCallback(
    (place: NearbyPlace) =>
      picked.length >= MAX_PLACES &&
      !picked.some((p) => p.googlePlaceId === place.googlePlaceId),
    [picked],
  );

  if (!session?.accessToken) {
    return <Redirect href="/(onboarding)/welcome" />;
  }

  return (
    <OnboardingShell
      bare
      onBack={goBack}
      scrollable={false}
      footer={
        <View style={styles.footer}>
          <TextLinkButton label="Omitir sin agregar lugares" onPress={() => void onOmitPlaces()} />
          <GradientButton
            disabled={!canContinueToReview}
            label="Continuar a la reseña"
            onPress={() => void onContinue()}
          />
        </View>
      }
    >
      <ScrollView
        alwaysBounceVertical={false}
        bounces={false}
        overScrollMode="never"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.scrollContent}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.scroll}
      >
        <View style={styles.intro}>
          <Text style={styles.title}>¿Dónde fuiste últimamente?</Text>
          <Text style={styles.lead}>
            Elige hasta {MAX_PLACES} lugares que ya conozcas. Si no te acuerdas ahora, puedes omitir
            este paso.
          </Text>
        </View>

        <FormField
          autoCapitalize="words"
          autoCorrect={false}
          label="Buscar otro lugar"
          onChangeText={handleQueryChange}
          placeholder="Nombre del café o restaurante"
          value={query}
        />

        <NearbyPlaceSearchResults
          emptyNoQueryHint={
            suggestionsReady ? "Cargando sugerencias…" : "Preparando sugerencias…"
          }
          emptyNoResultsHint="No encontramos coincidencias. Prueba con otro nombre."
          isLoading={searching || !suggestionsReady}
          isRowDimmed={isRowDimmed}
          isRowSelected={(place) =>
            picked.some((p) => p.googlePlaceId === place.googlePlaceId)
          }
          listHeader={
            showPersonalizedHeader ? (
              <Text style={styles.suggestionsTitle}>Sugeridos para ti</Text>
            ) : null
          }
          onPressPlace={togglePlace}
          places={results}
          queryTrimmed={trimmedQuery}
        />
      </ScrollView>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    gap: fecaTheme.spacing.lg,
    paddingBottom: fecaTheme.spacing.xl,
  },
  intro: {
    gap: fecaTheme.spacing.sm,
  },
  title: {
    color: fecaTheme.colors.onSurface,
    fontFamily: "Newsreader_700Bold",
    fontSize: 28,
    lineHeight: 34,
  },
  lead: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.onSurfaceVariant,
    fontSize: 17,
    lineHeight: 26,
  },
  suggestionsTitle: {
    ...fecaTheme.typography.title,
    color: fecaTheme.colors.onSurface,
    fontSize: 18,
    lineHeight: 24,
    marginBottom: fecaTheme.spacing.sm,
  },
  footer: {
    gap: fecaTheme.spacing.sm,
  },
});
