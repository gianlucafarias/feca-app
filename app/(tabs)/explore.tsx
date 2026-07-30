import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "@react-navigation/native";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActivityFeedRow } from "@/components/home/activity-feed-row";
import { NearbyPlaceCard } from "@/components/cards/nearby-place-card";
import { ExploreQuickChip } from "@/components/explore/explore-quick-chip";
import { EmptyState } from "@/components/ui/empty-state";
import { PageBackground } from "@/components/ui/page-background";
import { ReviewDetailSheet } from "@/components/ui/review-detail-sheet";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { paddingBottomWithFloatingTabBar } from "@/components/ui/screen-padding";
import { TabScreenHeader } from "@/components/ui/tab-screen-header";
import { useHomeFeed } from "@/hooks/use-home-feed";
import { fetchExploreContext, fetchNearbyPlaces } from "@/lib/api/places";
import type { ExploreContextId } from "@/lib/explore-contexts";
import { excludeDuplicateFeedItems } from "@/lib/feed/exclude-duplicate-feed-items";
import { useAuth } from "@/providers/auth-provider";
import { useUnreadNotifications } from "@/providers/unread-notifications-provider";
import { fecaTheme } from "@/theme/feca";
import type { FeedItem, Visit } from "@/types/feca";
import type { NearbyPlace } from "@/types/places";

type QuickMode = "near" | "wifi" | "specialty";

type ExploreView = "activity" | "places";

const EXPLORE_SEGMENTS: { key: ExploreView; label: string }[] = [
  { key: "activity", label: "Actividad" },
  { key: "places", label: "Lugares" },
];

type FeedSection = {
  title: string;
  key: string;
  data: FeedItem[];
  showTrustInvite?: boolean;
};

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { unreadCount } = useUnreadNotifications();
  const params = useLocalSearchParams<{ feed?: string }>();

  const [view, setView] = useState<ExploreView>(() =>
    params.feed === "1" ? "activity" : "places",
  );
  const [reviewVisit, setReviewVisit] = useState<Visit | null>(null);

  useEffect(() => {
    if (params.feed === "1") {
      setView("activity");
    }
  }, [params.feed]);

  const lat = session?.user.lat;
  const lng = session?.user.lng;
  const cityGooglePlaceId = session?.user.cityGooglePlaceId;
  const accessToken = session?.accessToken;

  const networkFeed = useHomeFeed({
    accessToken,
    mode: "network",
    lat,
    lng,
    feedOrigin: "explore_feed",
  });

  const cityFeed = useHomeFeed({
    accessToken,
    mode: "city",
    lat,
    lng,
    cityGooglePlaceId: cityGooglePlaceId ?? undefined,
    feedOrigin: "explore_feed",
  });
  const refreshNetworkFeed = networkFeed.refresh;
  const refreshCityFeed = cityFeed.refresh;

  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [quickMode, setQuickMode] = useState<QuickMode>("near");
  const [placesLoading, setPlacesLoading] = useState(true);
  const [placesError, setPlacesError] = useState<string | null>(null);

  const search = useCallback(
    async (searchQuery: string, modeOverride?: QuickMode) => {
      if (!accessToken) {
        setPlaces([]);
        setPlacesLoading(false);
        setPlacesError(null);
        return;
      }

      setPlacesLoading(true);
      setPlacesError(null);

      const mode = modeOverride ?? quickMode;
      const q = searchQuery.trim();

      try {
        if (q) {
          const type = mode === "specialty" ? "cafe" : undefined;
          const results = await fetchNearbyPlaces({
            accessToken,
            lat: lat ?? undefined,
            lng: lng ?? undefined,
            cityGooglePlaceId: cityGooglePlaceId ?? undefined,
            query: q,
            type,
            origin: "explore_tab",
          });
          setPlaces(results);
        } else if (mode === "wifi") {
          const results = await fetchExploreContext({
            accessToken,
            intent: "work_2h" as ExploreContextId,
            lat: lat ?? undefined,
            lng: lng ?? undefined,
            cityGooglePlaceId: cityGooglePlaceId ?? undefined,
            origin: "explore_tab",
          });
          setPlaces(results);
        } else if (mode === "specialty") {
          const results = await fetchNearbyPlaces({
            accessToken,
            lat: lat ?? undefined,
            lng: lng ?? undefined,
            cityGooglePlaceId: cityGooglePlaceId ?? undefined,
            type: "cafe",
            origin: "explore_tab",
          });
          setPlaces(results);
        } else {
          const results = await fetchNearbyPlaces({
            accessToken,
            lat: lat ?? undefined,
            lng: lng ?? undefined,
            cityGooglePlaceId: cityGooglePlaceId ?? undefined,
            origin: "explore_tab",
          });
          setPlaces(results);
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "No se pudieron cargar los lugares";
        setPlacesError(message);
        setPlaces([]);
      } finally {
        setPlacesLoading(false);
      }
    },
    [accessToken, cityGooglePlaceId, lat, lng, quickMode],
  );

  const queryRef = useRef("");
  const searchRef = useRef(search);
  searchRef.current = search;
  const hasFocusedRef = useRef(false);

  useEffect(() => {
    if (view !== "places") {
      return;
    }
    void searchRef.current(queryRef.current);
  }, [accessToken, cityGooglePlaceId, lat, lng, view]);

  useFocusEffect(
    useCallback(() => {
      if (!hasFocusedRef.current) {
        hasFocusedRef.current = true;
        return;
      }

      if (view === "activity") {
        void refreshNetworkFeed();
        void refreshCityFeed();
      } else {
        void searchRef.current(queryRef.current);
      }
    }, [refreshCityFeed, refreshNetworkFeed, view]),
  );

  const selectQuickMode = useCallback(
    (mode: QuickMode) => {
      queryRef.current = "";
      setQuickMode(mode);
      void search("", mode);
    },
    [search],
  );

  const filtersActive = !queryRef.current.trim();

  const hasLocation =
    (lat != null && lng != null) ||
    Boolean(session?.user.cityGooglePlaceId?.trim());

  const openMapsNearby = useCallback(() => {
    if (lat != null && lng != null) {
      void Linking.openURL(
        `https://www.google.com/maps/search/café/@${lat},${lng},15z`,
      );
      return;
    }
    void Linking.openURL("https://www.google.com/maps/search/café/");
  }, [lat, lng]);

  const sections: FeedSection[] = useMemo(
    () => {
      const cityOnlyItems = excludeDuplicateFeedItems(
        cityFeed.listData,
        networkFeed.listData,
      );
      const result: FeedSection[] = [
        {
          title: "De tu red",
          key: "network",
          data: networkFeed.listData,
          showTrustInvite: networkFeed.showTrustFallbackInvite,
        },
      ];

      if (cityOnlyItems.length > 0 || networkFeed.listData.length === 0) {
        result.push({
          title: "En tu ciudad",
          key: "city",
          data: cityOnlyItems,
        });
      }

      return result;
    },
    [
      cityFeed.listData,
      networkFeed.listData,
      networkFeed.showTrustFallbackInvite,
    ],
  );

  const activityLoading = networkFeed.isLoading || cityFeed.isLoading;
  const activityError = networkFeed.error ?? cityFeed.error;
  const activityEmpty =
    !activityLoading &&
    !activityError &&
    networkFeed.listData.length === 0 &&
    cityFeed.listData.length === 0;

  const onRefreshActivity = useCallback(() => {
    void refreshNetworkFeed();
    void refreshCityFeed();
  }, [refreshCityFeed, refreshNetworkFeed]);

  return (
    <PageBackground>
      <View style={styles.screenWrap}>
        <View style={styles.segmentWrap}>
          <TabScreenHeader
            showNotifications={Boolean(session?.accessToken)}
            onPressNotifications={() => router.push("/notifications")}
            unreadCount={unreadCount}
          />
          <View style={styles.segmentRow}>
            <SegmentedControl
              activeKey={view}
              onChange={(key) => setView(key as ExploreView)}
              segments={EXPLORE_SEGMENTS}
            />
          </View>
        </View>

        {view === "activity" ? (
          <SectionList
            alwaysBounceVertical
            bounces
            contentContainerStyle={[
              styles.activityContent,
              { paddingBottom: paddingBottomWithFloatingTabBar(insets.bottom) },
            ]}
            keyExtractor={(item) => item.id}
            overScrollMode="auto"
            refreshControl={
              <RefreshControl
                onRefresh={onRefreshActivity}
                refreshing={activityLoading}
                tintColor={fecaTheme.colors.primary}
              />
            }
            renderItem={({ item }) => (
              <ActivityFeedRow
                item={item}
                onPress={() => setReviewVisit(item.visit)}
              />
            )}
            renderSectionHeader={({ section }) => (
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{section.title}</Text>
                {section.key === "network" && section.showTrustInvite ? (
                  <View style={styles.inviteCard}>
                    <Text style={styles.inviteTitle}>
                      Tu red todavía no tiene actividad reciente
                    </Text>
                    <Text style={styles.inviteBody}>
                      Sigue perfiles cuyo gusto te importe; mientras tanto explora la
                      sección En tu ciudad.
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({ pathname: "/search", params: { mode: "people" } })
                      }
                      style={styles.inviteCta}
                    >
                      <Text style={styles.inviteCtaLabel}>Descubrir gente</Text>
                    </Pressable>
                  </View>
                ) : null}
                {section.key === "city" &&
                section.data.length === 0 &&
                !activityLoading &&
                !activityError ? (
                  <View style={styles.inviteCard}>
                    <Text style={styles.inviteTitle}>
                      Todavía no hay actividad pública en tu ciudad
                    </Text>
                    <Text style={styles.inviteBody}>
                      Las visitas públicas aparecerán acá. Puedes empezar
                      registrando una salida o descubrir lugares cercanos.
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => router.push("/visit/new")}
                      style={styles.inviteCta}
                    >
                      <Text style={styles.inviteCtaLabel}>
                        Registrar una visita
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            )}
            sections={activityLoading || activityError ? [] : sections}
            stickySectionHeadersEnabled={false}
            ListEmptyComponent={
              activityLoading ? (
                <View style={styles.centered}>
                  <ActivityIndicator color={fecaTheme.colors.primary} size="large" />
                </View>
              ) : activityError ? (
                <EmptyState
                  description={activityError}
                  icon="cloud-offline-outline"
                  title="No se pudo cargar el feed"
                />
              ) : activityEmpty ? (
                <EmptyState
                  description="Cuando haya visitas públicas o de tu red, las vas a ver acá."
                  icon="sparkles-outline"
                  title="Nada por acá"
                />
              ) : null
            }
            SectionSeparatorComponent={() => (
              <View style={styles.sectionSeparator} />
            )}
            ItemSeparatorComponent={() => <View style={styles.itemSeparator} />}
            showsVerticalScrollIndicator={false}
          />
        ) : (
          <FlatList
            alwaysBounceVertical={false}
            bounces={false}
            overScrollMode="never"
            contentContainerStyle={[
              styles.content,
              { paddingBottom: paddingBottomWithFloatingTabBar(insets.bottom) },
            ]}
            contentInsetAdjustmentBehavior="never"
            data={places}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            keyExtractor={(item) => item.googlePlaceId}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              placesLoading ? (
                <View style={styles.centered}>
                  <ActivityIndicator color={fecaTheme.colors.primary} size="large" />
                </View>
              ) : !hasLocation ? (
                <EmptyState
                  description="Activa tu ubicación o vuelve al onboarding para completar tu ciudad."
                  icon="location-outline"
                  title="Sin ubicación"
                />
              ) : placesError ? (
                <EmptyState
                  description={placesError}
                  icon="cloud-offline-outline"
                  title="Error al buscar"
                />
              ) : (
                <EmptyState
                  description="Prueba otro término o cambia los filtros."
                  icon="map-outline"
                  title="Sin resultados"
                />
              )
            }
            ListHeaderComponent={
              <View style={styles.listHeaderBody}>
                <Pressable
                  accessibilityLabel="Buscar lugares, guías o personas"
                  accessibilityRole="button"
                  onPress={() => router.push("/search")}
                  style={styles.searchShell}
                >
                  <Ionicons
                    color={fecaTheme.colors.muted}
                    name="search-outline"
                    size={20}
                    style={styles.searchIcon}
                  />
                  <Text
                    numberOfLines={1}
                    style={styles.searchPlaceholder}
                    {...(Platform.OS === "android"
                      ? { includeFontPadding: false }
                      : {})}
                  >
                    Buscar lugares, guías o personas…
                  </Text>
                </Pressable>

                <ScrollView
                  alwaysBounceVertical={false}
                  bounces={false}
                  overScrollMode="never"
                  horizontal
                  contentContainerStyle={styles.chipRow}
                  showsHorizontalScrollIndicator={false}
                >
                  <ExploreQuickChip
                    emphasis="strong"
                    icon="navigate"
                    label="Cerca de mí"
                    selected={filtersActive && quickMode === "near"}
                    tone="butter"
                    onPress={() => selectQuickMode("near")}
                  />
                  <ExploreQuickChip
                    icon="wifi"
                    label="Wifi gratis"
                    selected={filtersActive && quickMode === "wifi"}
                    tone="lavender"
                    onPress={() => selectQuickMode("wifi")}
                  />
                  <ExploreQuickChip
                    icon="cafe-outline"
                    label="Café de especialidad"
                    selected={filtersActive && quickMode === "specialty"}
                    tone="peach"
                    onPress={() => selectQuickMode("specialty")}
                  />
                </ScrollView>
              </View>
            }
            removeClippedSubviews={false}
            renderItem={({ item }) => <NearbyPlaceCard place={item} />}
            showsVerticalScrollIndicator={false}
          />
        )}

        {view === "places" ? (
          <Pressable
            accessibilityLabel="Abrir mapa de cafés cercanos"
            accessibilityRole="button"
            onPress={openMapsNearby}
            style={[
              styles.mapFab,
              { bottom: 108 + insets.bottom, right: fecaTheme.spacing.lg },
            ]}
          >
            <Ionicons color={fecaTheme.colors.surfaceBright} name="map" size={22} />
          </Pressable>
        ) : null}
      </View>
      <ReviewDetailSheet
        onClose={() => setReviewVisit(null)}
        showPlaceLink
        visible={reviewVisit !== null}
        visit={reviewVisit}
      />
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  screenWrap: {
    flex: 1,
  },
  segmentWrap: {
    marginBottom: fecaTheme.spacing.sm,
    paddingHorizontal: fecaTheme.spacing.lg,
  },
  segmentRow: {
    marginTop: fecaTheme.spacing.sm,
  },
  activityContent: {
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingTop: fecaTheme.spacing.sm,
  },
  sectionHeader: {
    marginBottom: fecaTheme.spacing.sm,
    marginTop: fecaTheme.spacing.md,
  },
  sectionTitle: {
    color: fecaTheme.colors.onSurface,
    fontFamily: "Newsreader_500Medium_Italic",
    fontSize: 20,
    lineHeight: 26,
  },
  sectionSeparator: {
    height: fecaTheme.spacing.lg,
  },
  itemSeparator: {
    height: fecaTheme.spacing.md,
  },
  inviteCard: {
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.lg,
    gap: fecaTheme.spacing.md,
    marginTop: fecaTheme.spacing.sm,
    padding: fecaTheme.spacing.lg,
  },
  inviteTitle: {
    ...fecaTheme.typography.title,
    color: fecaTheme.colors.onSurface,
  },
  inviteBody: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    lineHeight: 22,
  },
  inviteCta: {
    alignSelf: "flex-start",
    backgroundColor: fecaTheme.colors.primary,
    borderRadius: fecaTheme.radii.pill,
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingVertical: fecaTheme.spacing.sm,
  },
  inviteCtaLabel: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onPrimary,
    fontSize: 15,
  },
  listHeaderBody: {
    paddingHorizontal: fecaTheme.spacing.lg,
  },
  content: {
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingTop: 0,
  },
  searchShell: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.pill,
    flexDirection: "row",
    marginBottom: fecaTheme.spacing.lg,
    minHeight: 52,
    paddingHorizontal: fecaTheme.spacing.md,
  },
  searchIcon: {
    marginRight: fecaTheme.spacing.sm,
  },
  searchPlaceholder: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    flex: 1,
    minHeight: 48,
    paddingVertical: fecaTheme.spacing.sm,
  },
  chipRow: {
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    marginBottom: fecaTheme.spacing.xl,
    paddingVertical: 2,
  },
  separator: {
    height: fecaTheme.spacing.lg,
  },
  centered: {
    alignItems: "center",
    paddingVertical: fecaTheme.spacing.xxl,
  },
  mapFab: {
    alignItems: "center",
    backgroundColor: fecaTheme.colors.primaryDim,
    borderRadius: fecaTheme.radii.pill,
    height: 56,
    justifyContent: "center",
    position: "absolute",
    width: 56,
    ...fecaTheme.elevation.floating,
  },
});
