import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "@react-navigation/native";
import { Redirect, router } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Region } from "react-native-maps";

import { PlanCard } from "@/components/plans/plan-card";
import { PlanMap } from "@/components/plans/plan-map";
import { ChangeCitySheet } from "@/components/ui/change-city-sheet";
import { EmptyState } from "@/components/ui/empty-state";
import { PageBackground } from "@/components/ui/page-background";
import { paddingBottomWithFloatingTabBar } from "@/components/ui/screen-padding";
import { TabScreenHeader } from "@/components/ui/tab-screen-header";
import { ApiRequestError } from "@/lib/api/base";
import { fetchPlansDiscovery, joinPlan, requestToJoinPlan } from "@/lib/api/plans";
import { fetchMyGroups } from "@/lib/api/groups";
import { mapApiGroupToFecaGroup } from "@/lib/feca/map-api-social";
import { mapApiPlanToFecaPlan } from "@/lib/plans/normalize";
import { planDateFilterBounds } from "@/lib/plans/state";
import { useAuth } from "@/providers/auth-provider";
import { useUnreadNotifications } from "@/providers/unread-notifications-provider";
import { fecaTheme } from "@/theme/feca";
import type { ApiPlanDiscoveryWindow } from "@/types/api";
import type { FecaGroup, FecaPlan } from "@/types/feca";

type Segment = "discover" | "mine";
type ViewMode = "list" | "map";
type MapBounds = { maxLat: number; maxLng: number; minLat: number; minLng: number };

const FILTERS: { label: string; value: ApiPlanDiscoveryWindow }[] = [
  { label: "Ahora", value: "now" },
  { label: "Hoy", value: "today" },
  { label: "Esta semana", value: "week" },
];

export default function PlansScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { unreadCount } = useUnreadNotifications();
  const accessToken = session?.accessToken;
  const [segment, setSegment] = useState<Segment>("discover");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [filter, setFilter] = useState<ApiPlanDiscoveryWindow>("today");
  const [plans, setPlans] = useState<FecaPlan[]>([]);
  const [mine, setMine] = useState<FecaGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [cityPickerNonce, setCityPickerNonce] = useState(0);
  const [cityUi, setCityUi] = useState<{ label: string; placeId: string } | null>(null);
  const [selectedMapPlanId, setSelectedMapPlanId] = useState<string | null>(null);

  const cityLabel = cityUi?.label || session?.user.city || "Tu ciudad";

  const load = useCallback(async (bounds?: MapBounds) => {
    if (!accessToken) {
      setPlans([]);
      setMine([]);
      setLoading(false);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      if (segment === "mine") {
        const result = await fetchMyGroups(accessToken);
        setMine(result.groups.map(mapApiGroupToFecaGroup));
      } else {
        const result = await fetchPlansDiscovery(accessToken, {
          cityGooglePlaceId: cityUi?.placeId || session?.user.cityGooglePlaceId,
          window: filter,
          ...planDateFilterBounds(filter),
          ...bounds,
          limit: 40,
        });
        setPlans(result.plans.map(mapApiPlanToFecaPlan));
      }
    } catch (reason) {
      setError(ApiRequestError.is(reason) || reason instanceof Error ? reason.message : "No pudimos cargar los planes.");
      if (segment === "discover") setPlans([]);
    } finally {
      setLoading(false);
    }
  }, [accessToken, cityUi?.placeId, filter, segment, session?.user.cityGooglePlaceId]);

  const handleMapRegionChange = useCallback((region: Region) => {
    if (segment !== "discover" || viewMode !== "map") return;
    void load({
      maxLat: region.latitude + region.latitudeDelta / 2,
      maxLng: region.longitude + region.longitudeDelta / 2,
      minLat: region.latitude - region.latitudeDelta / 2,
      minLng: region.longitude - region.longitudeDelta / 2,
    });
  }, [load, segment, viewMode]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const handlePlanAction = useCallback(async (plan: FecaPlan) => {
    if (!accessToken) return;
    try {
      const updated = plan.joinPolicy === "request_approval"
        ? await requestToJoinPlan(plan.id, accessToken)
        : await joinPlan(plan.id, accessToken);
      if (updated) {
        const mapped = mapApiPlanToFecaPlan(updated);
        setPlans((current) => current.map((item) => item.id === mapped.id ? mapped : item));
      } else {
        await load();
      }
    } catch (reason) {
      Alert.alert("No se pudo unir", reason instanceof Error ? reason.message : "Inténtalo de nuevo.");
    }
  }, [accessToken, load]);

  const contentPadding = { paddingBottom: paddingBottomWithFloatingTabBar(insets.bottom) + 72 };
  const isEmpty = !loading && (segment === "discover" ? plans.length === 0 : mine.length === 0);
  const showEmptyState = isEmpty && !(segment === "discover" && viewMode === "map");

  if (!accessToken) return <Redirect href="/(onboarding)/welcome" />;

  return (
    <PageBackground>
      <TabScreenHeader showNotifications onPressNotifications={() => router.push("/notifications")} unreadCount={unreadCount} />
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>Salidas con sentido</Text>
          <Text style={styles.title}>Planes</Text>
        </View>
        <Pressable accessibilityLabel="Cambiar ciudad" accessibilityRole="button" onPress={() => { setCityPickerNonce((value) => value + 1); setCityPickerOpen(true); }} style={styles.cityButton}>
          <Ionicons color={fecaTheme.colors.primary} name="location-outline" size={16} />
          <Text numberOfLines={1} style={styles.cityText}>{cityLabel}</Text>
          <Ionicons color={fecaTheme.colors.muted} name="chevron-down" size={15} />
        </Pressable>
      </View>
      <View style={styles.segmentRow}>
        {(["discover", "mine"] as Segment[]).map((value) => (
          <Pressable key={value} onPress={() => setSegment(value)} style={[styles.segment, segment === value && styles.segmentActive]}>
            <Text style={[styles.segmentText, segment === value && styles.segmentTextActive]}>{value === "discover" ? "Descubrir" : "Mis planes"}</Text>
          </Pressable>
        ))}
      </View>

      {segment === "discover" ? (
        <View style={styles.controls}>
          <View style={styles.filterRow}>
            {FILTERS.map((item) => (
              <Pressable key={item.value} onPress={() => setFilter(item.value)} style={[styles.filterChip, filter === item.value && styles.filterChipActive]}>
                <Text style={[styles.filterText, filter === item.value && styles.filterTextActive]}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.viewToggle}>
            <Pressable accessibilityLabel="Vista de lista" onPress={() => setViewMode("list")} style={[styles.toggleButton, viewMode === "list" && styles.toggleButtonActive]}>
              <Ionicons color={viewMode === "list" ? fecaTheme.colors.onPrimary : fecaTheme.colors.muted} name="list" size={17} />
              <Text style={[styles.toggleText, viewMode === "list" && styles.toggleTextActive]}>Lista</Text>
            </Pressable>
            <Pressable accessibilityLabel="Vista de mapa" onPress={() => setViewMode("map")} style={[styles.toggleButton, viewMode === "map" && styles.toggleButtonActive]}>
              <Ionicons color={viewMode === "map" ? fecaTheme.colors.onPrimary : fecaTheme.colors.muted} name="map-outline" size={17} />
              <Text style={[styles.toggleText, viewMode === "map" && styles.toggleTextActive]}>Mapa</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {loading && (segment === "discover" ? plans.length === 0 : mine.length === 0) ? (
        <View style={styles.center}><ActivityIndicator color={fecaTheme.colors.primary} size="large" /></View>
      ) : error ? (
        <View style={styles.state}><EmptyState description={error} icon="cloud-offline-outline" title="No pudimos cargar los planes" /><Pressable onPress={() => void load()} style={styles.retry}><Text style={styles.retryText}>Volver a intentar</Text></Pressable></View>
      ) : showEmptyState ? (
        <View style={styles.state}><EmptyState description={segment === "discover" ? "Prueba otra fecha o crea el primer plan público de tu ciudad." : "Cuando te unas o crees un plan, aparecerá acá."} icon="people-outline" title={segment === "discover" ? "Todavía no hay planes" : "Todavía no tienes planes"} /></View>
      ) : segment === "discover" && viewMode === "map" ? (
        <FlatList
          data={plans}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, contentPadding]}
          refreshControl={<RefreshControl onRefresh={() => void onRefresh()} refreshing={refreshing} tintColor={fecaTheme.colors.primary} />}
          renderItem={({ item }) => <PlanCard plan={item} onAction={(plan) => void handlePlanAction(plan)} />}
          ListHeaderComponent={<PlanMap initialLatitude={session.user.lat} initialLongitude={session.user.lng} onOpenPlan={(plan) => router.push(`/group/${plan.id}`)} onRegionChangeComplete={handleMapRegionChange} onSelectPlan={(plan) => setSelectedMapPlanId(plan.id)} plans={plans} selectedPlanId={selectedMapPlanId} />}
          ItemSeparatorComponent={() => <View style={styles.gap} />}
          showsVerticalScrollIndicator={false}
        />
      ) : segment === "discover" ? (
        <FlatList
          data={plans}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, contentPadding]}
          refreshControl={<RefreshControl onRefresh={() => void onRefresh()} refreshing={refreshing} tintColor={fecaTheme.colors.primary} />}
          renderItem={({ item }) => <PlanCard plan={item} onAction={(plan) => void handlePlanAction(plan)} />}
          ItemSeparatorComponent={() => <View style={styles.gap} />}
          showsVerticalScrollIndicator={false}
        />
      ) : (
        <FlatList
          data={mine}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, contentPadding]}
          refreshControl={<RefreshControl onRefresh={() => void onRefresh()} refreshing={refreshing} tintColor={fecaTheme.colors.primary} />}
          renderItem={({ item }) => <PlanMineRow group={item} />}
          ItemSeparatorComponent={() => <View style={styles.gap} />}
          showsVerticalScrollIndicator={false}
        />
      )}
      <Pressable accessibilityLabel="Crear plan" accessibilityRole="button" onPress={() => router.push("/group/new")} style={[styles.fab, { bottom: Math.max(insets.bottom, 12) + 88 }]}>
        <Ionicons color={fecaTheme.colors.onPrimary} name="add" size={24} />
        <Text style={styles.fabText}>Crear plan</Text>
      </Pressable>
      <ChangeCitySheet initialCity={session.user.city ?? ""} initialLat={session.user.lat} initialLng={session.user.lng} onCitySaved={({ cityGooglePlaceId, displayName }) => { setCityUi({ label: displayName, placeId: cityGooglePlaceId }); setCityPickerOpen(false); }} onClose={() => setCityPickerOpen(false)} resetKey={cityPickerOpen ? cityPickerNonce : null} visible={cityPickerOpen} />
    </PageBackground>
  );
}

function PlanMineRow({ group }: { group: FecaGroup }) {
  const next = group.events.find((event) => event.status !== "completed");
  return (
    <Pressable onPress={() => router.push(`/group/${group.id}`)} style={styles.mineRow}>
      <View style={styles.mineIcon}><Ionicons color={fecaTheme.colors.primary} name="people-outline" size={21} /></View>
      <View style={styles.mineCopy}><Text numberOfLines={1} style={styles.mineTitle}>{group.name}</Text><Text style={styles.mineMeta}>{next ? `${next.place.name} · ${next.date}` : "Sin próxima salida"}</Text></View>
      <Ionicons color={fecaTheme.colors.iconSubtle} name="chevron-forward" size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", paddingHorizontal: fecaTheme.spacing.lg, paddingVertical: fecaTheme.spacing.sm },
  kicker: { ...fecaTheme.typography.label, color: fecaTheme.colors.primary, fontSize: 10, letterSpacing: 1.4 },
  title: { ...fecaTheme.typography.headline, color: fecaTheme.colors.onSurface, marginTop: 2 },
  cityButton: { alignItems: "center", backgroundColor: fecaTheme.surfaces.high, borderRadius: fecaTheme.radii.pill, flexDirection: "row", gap: 5, maxWidth: 160, paddingHorizontal: 10, paddingVertical: 9 },
  cityText: { ...fecaTheme.typography.meta, color: fecaTheme.colors.onSurface, flexShrink: 1, fontSize: 12 },
  segmentRow: { backgroundColor: fecaTheme.surfaces.low, borderRadius: fecaTheme.radii.pill, flexDirection: "row", marginHorizontal: fecaTheme.spacing.lg, padding: 4 },
  segment: { alignItems: "center", borderRadius: fecaTheme.radii.pill, flex: 1, paddingVertical: 10 },
  segmentActive: { backgroundColor: fecaTheme.colors.primary },
  segmentText: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.muted, fontSize: 13 },
  segmentTextActive: { color: fecaTheme.colors.onPrimary },
  controls: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", paddingHorizontal: fecaTheme.spacing.lg, paddingVertical: fecaTheme.spacing.md },
  filterRow: { flexDirection: "row", gap: 6 },
  filterChip: { backgroundColor: fecaTheme.surfaces.high, borderRadius: fecaTheme.radii.pill, paddingHorizontal: 11, paddingVertical: 8 },
  filterChipActive: { backgroundColor: fecaTheme.colors.primaryFixed },
  filterText: { ...fecaTheme.typography.meta, color: fecaTheme.colors.muted, fontSize: 11 },
  filterTextActive: { color: fecaTheme.colors.primary, fontFamily: "PlusJakartaSans_600SemiBold" },
  viewToggle: { backgroundColor: fecaTheme.surfaces.high, borderRadius: fecaTheme.radii.pill, flexDirection: "row", padding: 3 },
  toggleButton: { alignItems: "center", borderRadius: fecaTheme.radii.pill, flexDirection: "row", gap: 4, paddingHorizontal: 8, paddingVertical: 6 },
  toggleButtonActive: { backgroundColor: fecaTheme.colors.primary },
  toggleText: { ...fecaTheme.typography.meta, color: fecaTheme.colors.muted, fontSize: 10 },
  toggleTextActive: { color: fecaTheme.colors.onPrimary },
  list: { paddingHorizontal: fecaTheme.spacing.lg },
  gap: { height: fecaTheme.spacing.md },
  center: { alignItems: "center", flex: 1, justifyContent: "center" },
  state: { flex: 1, justifyContent: "center", paddingHorizontal: fecaTheme.spacing.lg },
  retry: { alignSelf: "center", backgroundColor: fecaTheme.colors.primary, borderRadius: fecaTheme.radii.pill, marginTop: fecaTheme.spacing.md, paddingHorizontal: fecaTheme.spacing.lg, paddingVertical: 11 },
  retryText: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.onPrimary, fontSize: 13 },
  fab: { alignItems: "center", backgroundColor: fecaTheme.colors.primary, borderRadius: fecaTheme.radii.pill, flexDirection: "row", gap: 6, paddingHorizontal: 16, paddingVertical: 13, position: "absolute", right: 20, ...fecaTheme.elevation.floating },
  fabText: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.onPrimary, fontSize: 13 },
  mineRow: { alignItems: "center", backgroundColor: fecaTheme.surfaces.lowest, borderRadius: fecaTheme.radii.md, flexDirection: "row", gap: fecaTheme.spacing.md, padding: fecaTheme.spacing.md },
  mineIcon: { alignItems: "center", backgroundColor: fecaTheme.colors.primaryFixed, borderRadius: fecaTheme.radii.pill, height: 44, justifyContent: "center", width: 44 },
  mineCopy: { flex: 1, minWidth: 0 },
  mineTitle: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.onSurface },
  mineMeta: { ...fecaTheme.typography.meta, color: fecaTheme.colors.muted, marginTop: 3 },
});
