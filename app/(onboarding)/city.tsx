import { router } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { FormField } from "@/components/ui/form-field";
import { GradientButton } from "@/components/ui/gradient-button";
import { TextLinkButton } from "@/components/ui/text-link-button";
import {
  useCityLocationPicker,
  type CityLocationDraft,
} from "@/hooks/use-city-location-picker";
import { useOnboardingBack } from "@/hooks/use-onboarding-back";
import { getOnboardingRouteForSession } from "@/lib/auth/onboarding-route";
import { hasCanonicalCity } from "@/lib/profile/canonical-city";
import { rememberCity } from "@/lib/storage/recent-cities";
import { useAuth } from "@/providers/auth-provider";
import { useOnboarding } from "@/providers/onboarding-provider";
import { fecaTheme } from "@/theme/feca";

export default function CityScreen() {
  const { session, updateProfile } = useAuth();
  const { draft, resetDraft, updateDraft } = useOnboarding();
  const [isSaving, setIsSaving] = useState(false);
  const goBack = useOnboardingBack();

  const onCityDraftChange = useCallback(
    (next: CityLocationDraft) => {
      updateDraft({
        city: next.city,
        cityGooglePlaceId: next.cityGooglePlaceId,
        cityDisplayName: next.displayName,
        lat: next.lat,
        lng: next.lng,
      });
    },
    [updateDraft],
  );

  const {
    cityInput,
    draft: cityDraft,
    fillFromCurrentLocation,
    isLocating,
    isResolvingCity,
    onChangeCityText,
    onPickCitySuggestion,
    cityApiEnabled,
    resolveCoordinates,
    setFieldBlur,
    setFieldFocus,
    setSubmitError,
    submitError,
    suggestions,
    suggestionsError,
    suggestionsLoading,
  } = useCityLocationPicker({
    accessToken: session?.accessToken,
    origin: "onboarding_city",
    initialCity: draft.city.trim() || session?.user.city || "",
    initialCityGooglePlaceId:
      draft.cityGooglePlaceId ?? session?.user.cityGooglePlaceId,
    initialLat: draft.lat ?? session?.user.lat,
    initialLng: draft.lng ?? session?.user.lng,
    onDraftChange: onCityDraftChange,
    locationBiasInAutocomplete: false,
  });

  const isReady = hasCanonicalCity({
    city: cityDraft.city,
    cityGooglePlaceId: cityDraft.cityGooglePlaceId,
    lat: cityDraft.lat,
    lng: cityDraft.lng,
  });
  const fallbackUsername =
    draft.username.trim() || session?.user.username || undefined;
  const fallbackDisplayName =
    draft.displayName.trim() || session?.user.displayName || undefined;

  const saveCity = () => {
    if (!isReady) {
      return;
    }

    setIsSaving(true);
    setSubmitError(null);

    void resolveCoordinates()
      .then(({ city, cityGooglePlaceId, displayName, lat, lng }) =>
        updateProfile({
          city,
          cityGooglePlaceId,
          displayName: fallbackDisplayName,
          lat,
          lng,
          username: fallbackUsername,
        }).then((nextSession) => ({
          city,
          cityGooglePlaceId,
          displayName,
          lat,
          lng,
          nextSession,
        })),
      )
      .then(({ city, cityGooglePlaceId, displayName, lat, lng, nextSession }) =>
        rememberCity({
          label: displayName,
          city,
          cityGooglePlaceId,
          lat,
          lng,
        }).then(() => nextSession),
      )
      .then(async (nextSession) => {
        resetDraft();
        const href = getOnboardingRouteForSession(nextSession) ?? "/(tabs)";
        if (href === "/(tabs)") {
          router.replace(href);
        } else {
          router.push(href);
        }
      })
      .catch((error) => {
        const message =
          error instanceof Error
            ? error.message
            : "No pudimos guardar. Revisa la conexión e inténtalo de nuevo.";
        setSubmitError(message);
      })
      .finally(() => {
        setIsSaving(false);
      });
  };

  return (
    <OnboardingShell
      kicker="Ubicación"
      onBack={goBack}
      subtitle="Elige tu ciudad de la lista para que los lugares cerca coincidan con el mapa."
      title="¿Dónde estás?"
      footer={
        <View style={styles.footer}>
          <GradientButton
            disabled={!isReady || isSaving || isResolvingCity}
            label={isSaving ? "Guardando…" : "Continuar"}
            onPress={saveCity}
          />
          {submitError ? <Text style={styles.errorText}>{submitError}</Text> : null}
          <TextLinkButton label="Atrás" onPress={goBack} />
        </View>
      }
    >
      <View style={styles.form}>
        <FormField
          autoCapitalize="words"
          autoCorrect={false}
          label="Ciudad"
          onBlur={setFieldBlur}
          onChangeText={onChangeCityText}
          onFocus={setFieldFocus}
          placeholder="Montevideo, Buenos Aires, Córdoba..."
          value={cityInput}
        />
        {cityApiEnabled ? (
          <Text style={styles.placesHint}>
            Escribe unas letras y elige una sugerencia de la lista.
          </Text>
        ) : (
          <Text style={styles.placesHintMuted}>
            Inicia sesión para buscar ciudades, o usa tu ubicación actual.
          </Text>
        )}
        {suggestionsLoading ? (
          <ActivityIndicator
            color={fecaTheme.colors.primary}
            style={styles.suggestionsSpinner}
          />
        ) : null}
        {suggestionsError ? (
          <Text style={styles.suggestionsError}>{suggestionsError}</Text>
        ) : null}
        {suggestions.length > 0 ? (
          <View style={styles.suggestionsBox}>
            {suggestions.map((item) => (
              <Pressable
                accessibilityRole="button"
                key={item.cityGooglePlaceId}
                onPress={() => {
                  void onPickCitySuggestion(item);
                }}
                style={({ pressed }) => [
                  styles.suggestionRow,
                  pressed && styles.suggestionRowPressed,
                ]}
              >
                <Text style={styles.suggestionText}>{item.displayName}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <TextLinkButton
          label={isLocating ? "Buscando tu ubicación…" : "Usar mi ubicación actual"}
          onPress={() => {
            if (!isLocating) {
              void fillFromCurrentLocation();
            }
          }}
        />
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: fecaTheme.spacing.sm,
  },
  placesHint: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
  },
  placesHintMuted: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.secondarySoft,
  },
  suggestionsError: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.secondary,
    marginTop: fecaTheme.spacing.xs,
  },
  suggestionsSpinner: {
    marginTop: fecaTheme.spacing.xs,
  },
  suggestionsBox: {
    backgroundColor: fecaTheme.surfaces.container,
    borderRadius: fecaTheme.radii.md,
    marginTop: fecaTheme.spacing.xs,
    overflow: "hidden",
    ...fecaTheme.elevation.ambient,
  },
  suggestionRow: {
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.md,
  },
  suggestionRowPressed: {
    backgroundColor: fecaTheme.surfaces.high,
  },
  suggestionText: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.onSurface,
  },
  footer: {
    gap: fecaTheme.spacing.sm,
  },
  errorText: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.secondary,
    textAlign: "center",
  },
});
