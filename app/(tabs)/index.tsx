import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EditorGuidesSlider } from "@/components/home/editor-guides-slider";
import { NearbyPlacesSlider } from "@/components/home/nearby-places-slider";
import { ChangeCitySheet } from "@/components/ui/change-city-sheet";
import { PageBackground } from "@/components/ui/page-background";
import { paddingBottomWithFloatingTabBar } from "@/components/ui/screen-padding";
import { TabScreenHeader } from "@/components/ui/tab-screen-header";
import { useEditorGuides } from "@/hooks/use-editor-guides";
import { useHomePlaceCarousels } from "@/hooks/use-home-place-carousels";
import { useRecentPlaceViews } from "@/hooks/use-recent-place-views";
import { useAuth } from "@/providers/auth-provider";
import { useUnreadNotifications } from "@/providers/unread-notifications-provider";
import { fecaTheme } from "@/theme/feca";

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { unreadCount } = useUnreadNotifications();

  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [cityPickerNonce, setCityPickerNonce] = useState(0);
  const [cityUi, setCityUi] = useState<{
    label: string;
    placeId: string;
  } | null>(null);

  useEffect(() => {
    if (!session) {
      setCityUi(null);
      return;
    }
    if (cityUi && session.user.cityGooglePlaceId === cityUi.placeId) {
      setCityUi(null);
    }
  }, [session, cityUi]);

  const {
    nearby,
    openNow,
    friends,
    refreshAll: refreshPlaceCarousels,
    anyLoading: placeCarouselsLoading,
  } = useHomePlaceCarousels({
    accessToken: session?.accessToken,
    lat: session?.user.lat,
    lng: session?.user.lng,
    cityGooglePlaceId: session?.user.cityGooglePlaceId,
  });

  const {
    places: recentProfilePlaces,
    isLoading: recentPlacesLoading,
    refresh: refreshRecentPlaces,
  } = useRecentPlaceViews();

  const {
    diaries: editorGuides,
    isLoading: editorGuidesLoading,
    error: editorGuidesError,
    refresh: refreshEditorGuides,
  } = useEditorGuides({
    accessToken: session?.accessToken,
    limit: 20,
  });

  const city =
    cityUi?.label.trim() || session?.user.city?.trim() || "";

  const openCityPicker = () => {
    setCityPickerNonce((n) => n + 1);
    setCityPickerOpen(true);
  };

  const onRefresh = useCallback(() => {
    void refreshPlaceCarousels();
    void refreshRecentPlaces();
    void refreshEditorGuides();
  }, [refreshEditorGuides, refreshPlaceCarousels, refreshRecentPlaces]);

  const refreshing =
    Boolean(session?.accessToken) &&
    (placeCarouselsLoading || editorGuidesLoading || recentPlacesLoading);

  return (
    <PageBackground>
      <ScrollView
        alwaysBounceVertical
        bounces
        contentContainerStyle={[
          styles.content,
          { paddingBottom: paddingBottomWithFloatingTabBar(insets.bottom) },
        ]}
        contentInsetAdjustmentBehavior="never"
        overScrollMode="auto"
        refreshControl={
          <RefreshControl
            onRefresh={() => void onRefresh()}
            refreshing={refreshing}
            tintColor={fecaTheme.colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.listHeader}>
          <TabScreenHeader
            showNotifications={Boolean(session?.accessToken)}
            onPressNotifications={() => router.push("/notifications")}
            unreadCount={unreadCount}
          />

          <View style={styles.hero}>
            {session?.accessToken ? (
              <View style={styles.heroTitleStack}>
                <Text style={styles.heroPreLine}>Lugares por</Text>
                <Text style={styles.heroSecondLine}>
                  <Text style={styles.heroPreLine}>visitar</Text>
                  <Text style={styles.heroPreLine}> en</Text>
                </Text>
                <Pressable
                  accessibilityHint="Abre el selector de ciudad"
                  accessibilityLabel="Cambiar ciudad"
                  accessibilityRole="button"
                  hitSlop={{ bottom: 8, left: 4, right: 4, top: 8 }}
                  onPress={openCityPicker}
                  style={styles.heroCityTap}
                >
                  <Text style={styles.heroCity}>
                    {city || "elige tu ciudad"}
                  </Text>
                  <Ionicons
                    color={fecaTheme.colors.onSurface}
                    name="chevron-down"
                    size={26}
                  />
                </Pressable>
              </View>
            ) : (
              <View style={styles.heroTitleStack}>
                <Text style={styles.heroPreLine}>Lugares por</Text>
                <Text style={styles.heroSecondLine}>
                  <Text style={styles.heroAccentWord}>visitar</Text>
                  <Text style={styles.heroSecondLineRest}> en tu ciudad</Text>
                </Text>
                <Text style={styles.heroCityMuted}>
                  Inicia sesión para elegir y cambiar la ciudad
                </Text>
              </View>
            )}
          </View>

          {session?.accessToken ? (
            <>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: "/(tabs)/explore",
                    params: { feed: "1" },
                  })
                }
                style={styles.exploreHint}
              >
                <Text style={styles.exploreHintText}>
                  Actividad de tu red y de tu ciudad →{" "}
                  <Text style={styles.exploreHintStrong}>Explorar</Text>
                </Text>
                <Ionicons
                  color={fecaTheme.colors.primary}
                  name="arrow-forward"
                  size={18}
                />
              </Pressable>
            </>
          ) : null}

          {session?.accessToken ? (
            <View style={styles.sliderSection}>
              <EditorGuidesSlider
                diaries={editorGuides}
                error={editorGuidesError}
                isLoading={editorGuidesLoading}
                onRetry={() => void refreshEditorGuides()}
                title="Guías de editores"
              />
              <NearbyPlacesSlider
                error={openNow.error}
                hideWhenEmptyAfterLoad
                isLoading={openNow.isLoading}
                onRetry={() => void refreshPlaceCarousels()}
                places={openNow.places}
                title="Abierto ahora"
              />
              <NearbyPlacesSlider
                error={friends.error}
                hideWhenEmptyAfterLoad
                isLoading={friends.isLoading}
                onRetry={() => void refreshPlaceCarousels()}
                places={friends.places}
                title="A tus amigos les gustó"
              />
              <NearbyPlacesSlider
                error={nearby.error}
                hint="Para más variedad y filtros, abrí Explorar → Lugares."
                isLoading={nearby.isLoading}
                onRetry={() => void refreshPlaceCarousels()}
                places={nearby.places}
                showMapLink
                title="Lugares cerca"
              />
              <NearbyPlacesSlider
                error={null}
                hideWhenEmptyAfterLoad
                hint="Los lugares cuya ficha abriste en FECA."
                isLoading={recentPlacesLoading}
                onRetry={() => void refreshRecentPlaces()}
                places={recentProfilePlaces}
                title="Visitaste recientemente"
              />
            </View>
          ) : null}
        </View>
      </ScrollView>
      <ChangeCitySheet
        key={`city-sheet-${cityPickerNonce}`}
        initialCity={session?.user.city ?? ""}
        initialLat={session?.user.lat}
        initialLng={session?.user.lng}
        onCitySaved={({ cityGooglePlaceId, displayName }) => {
          setCityUi({ label: displayName, placeId: cityGooglePlaceId });
          void refreshPlaceCarousels();
          void refreshRecentPlaces();
        }}
        onClose={() => setCityPickerOpen(false)}
        resetKey={cityPickerOpen ? cityPickerNonce : null}
        visible={cityPickerOpen}
      />
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: 0,
  },
  listHeader: {
    marginBottom: fecaTheme.spacing.md,
  },
  hero: {
    paddingBottom: fecaTheme.spacing.lg,
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingTop: fecaTheme.spacing.lg,
  },
  heroTitleStack: {
    alignItems: "flex-start",
    gap: 0,
    maxWidth: "100%",
  },
  heroPreLine: {
    color: fecaTheme.colors.onSurface,
    fontFamily: "Newsreader_500Medium_Italic",
    fontSize: 40,
    letterSpacing: -0.4,
    lineHeight: 44,
    marginBottom: -2,
  },
  heroSecondLine: {
    marginBottom: -2,
    marginTop: -2,
  },
  heroAccentWord: {
    color: fecaTheme.colors.onSurface,
    fontFamily: "Newsreader_700Bold_Italic",
    fontSize: 46,
    letterSpacing: -0.6,
    lineHeight: 48,
  },
  heroSecondLineRest: {
    color: fecaTheme.colors.onSurfaceVariant,
    fontFamily: "Newsreader_500Medium_Italic",
    fontSize: 30,
    letterSpacing: -0.3,
    lineHeight: 48,
  },
  heroCityTap: {
    alignItems: "center",
    flexDirection: "row",
    flexShrink: 1,
    gap: 4,
    marginTop: -2,
    maxWidth: "100%",
  },
  heroCity: {
    color: fecaTheme.colors.onSurface,
    flexShrink: 1,
    fontFamily: "Newsreader_700Bold_Italic",
    fontSize: 44,
    letterSpacing: -0.5,
    lineHeight: 48,
    textDecorationColor: fecaTheme.colors.onSurface,
    textDecorationLine: "underline",
  },
  heroCityMuted: {
    color: fecaTheme.colors.muted,
    fontFamily: "Newsreader_500Medium_Italic",
    fontSize: 18,
    lineHeight: 24,
    marginTop: 4,
    maxWidth: "100%",
  },
  exploreHint: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    marginHorizontal: fecaTheme.spacing.lg,
    marginTop: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.xs,
  },
  exploreHintText: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    flex: 1,
    lineHeight: 20,
  },
  exploreHintStrong: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.primary,
    fontSize: 14,
  },
  sliderSection: {
    gap: fecaTheme.spacing.lg,
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingTop: fecaTheme.spacing.lg,
  },
});
