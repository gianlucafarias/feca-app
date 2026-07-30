import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { Redirect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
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

import {
  AddCurationPlaceSheet,
  type CurationPlaceDraft,
} from "@/components/admin/add-curation-place-sheet";
import { AdminCityPicker } from "@/components/admin/admin-city-picker";
import { PlaceCurationSheet } from "@/components/admin/place-curation-sheet";
import { EmptyState } from "@/components/ui/empty-state";
import { PageBackground } from "@/components/ui/page-background";
import { paddingBottomStackScreen } from "@/components/ui/screen-padding";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StackScreenHeader } from "@/components/ui/stack-screen-header";
import {
  deleteCuration,
  listAdminCities,
  listCurations,
  updateCuration,
} from "@/lib/api/admin-curations";
import { useAuth } from "@/providers/auth-provider";
import { fecaTheme } from "@/theme/feca";
import type { ApiAdminCity, ApiPlaceCuration } from "@/types/api";

type FilterKey = "active" | "paused" | "expired";

const FILTERS = [
  { key: "active", label: "Activas" },
  { key: "paused", label: "Pausadas" },
  { key: "expired", label: "Expiradas" },
];

function curationStatus(curation: ApiPlaceCuration) {
  if (curation.isExpired) {
    return { label: "Expirada", style: styles.statusExpired };
  }
  if (!curation.active) {
    return { label: "Pausada", style: styles.statusPaused };
  }
  return { label: "Activa", style: styles.statusActive };
}

function formatDate(value: string | null) {
  if (!value) return "Sin vencimiento";
  try {
    return new Intl.DateTimeFormat("es-ES", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

function renewDate() {
  const date = new Date();
  date.setDate(date.getDate() + 30);
  return date.toISOString();
}

export default function AdminCurationsScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const accessToken = session?.accessToken;
  const [curations, setCurations] = useState<ApiPlaceCuration[]>([]);
  const [filter, setFilter] = useState<FilterKey>("active");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ApiPlaceCuration | null>(null);
  const [showAddPlace, setShowAddPlace] = useState(false);
  const [creatingPlace, setCreatingPlace] = useState<CurationPlaceDraft | null>(null);
  const [cities, setCities] = useState<ApiAdminCity[]>([]);
  const [filterCityId, setFilterCityId] = useState<string | null>(null);
  const [citiesReady, setCitiesReady] = useState(false);

  useEffect(() => {
    if (!accessToken) {
      setCitiesReady(true);
      return;
    }

    let cancelled = false;
    void listAdminCities(accessToken)
      .then((rows) => {
        if (cancelled) return;
        setCities(rows);
        const match = rows.find(
          (city) => city.googlePlaceId === session?.user.cityGooglePlaceId?.trim(),
        );
        setFilterCityId(match?.id ?? null);
      })
      .catch(() => {
        if (!cancelled) {
          setCities([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCitiesReady(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, session?.user.cityGooglePlaceId]);

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (!accessToken || !citiesReady) {
        setLoading(false);
        return;
      }
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      try {
        const data = await listCurations(
          accessToken,
          filterCityId ? { cityId: filterCityId } : undefined,
        );
        setCurations(data);
        setError(null);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "No se pudieron cargar las curaciones";
        setError(message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken, citiesReady, filterCityId],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () =>
      curations.filter((curation) => {
        if (filter === "expired") return curation.isExpired;
        if (filter === "paused") return !curation.active && !curation.isExpired;
        return curation.active && !curation.isExpired;
      }),
    [curations, filter],
  );

  const handleDelete = useCallback(
    (curation: ApiPlaceCuration) => {
      if (!accessToken) return;
      Alert.alert(
        "Quitar de curación",
        "El lugar no se borra de FECA. Solo se elimina la priorización editorial.",
        [
          { style: "cancel", text: "Cancelar" },
          {
            style: "destructive",
            text: "Quitar",
            onPress: () => {
              void (async () => {
                try {
                  await deleteCuration(accessToken, curation.id);
                  await load("refresh");
                } catch (err) {
                  Alert.alert(
                    "No se pudo quitar",
                    err instanceof Error ? err.message : "Reintenta en unos segundos.",
                  );
                }
              })();
            },
          },
        ],
      );
    },
    [accessToken, load],
  );

  const handleToggleActive = useCallback(
    async (curation: ApiPlaceCuration) => {
      if (!accessToken) return;
      try {
        await updateCuration(accessToken, curation.id, {
          active: !curation.active,
        });
        await load("refresh");
      } catch (err) {
        Alert.alert(
          "No se pudo actualizar",
          err instanceof Error ? err.message : "Reintenta en unos segundos.",
        );
      }
    },
    [accessToken, load],
  );

  const handleRenew = useCallback(
    async (curation: ApiPlaceCuration) => {
      if (!accessToken) return;
      try {
        await updateCuration(accessToken, curation.id, {
          active: true,
          expiresAt: renewDate(),
        });
        await load("refresh");
      } catch (err) {
        Alert.alert(
          "No se pudo renovar",
          err instanceof Error ? err.message : "Reintenta en unos segundos.",
        );
      }
    },
    [accessToken, load],
  );

  if (!accessToken) {
    return <Redirect href="/(onboarding)/welcome" />;
  }

  if (session?.user.isAdmin !== true) {
    return <Redirect href="/(tabs)/profile" />;
  }

  return (
    <PageBackground>
      <View style={styles.screen}>
        <StackScreenHeader
          right={
            <Pressable
              accessibilityLabel="Agregar lugar a curación"
              accessibilityRole="button"
              hitSlop={10}
              onPress={() => setShowAddPlace(true)}
              style={styles.addButton}
            >
              <Ionicons color={fecaTheme.colors.onSurface} name="add" size={26} />
            </Pressable>
          }
          title="Curación"
          titleAlignment="leading"
        />
        <FlatList
          alwaysBounceVertical
          bounces
          contentContainerStyle={[
            styles.list,
            { paddingBottom: paddingBottomStackScreen(insets.bottom) },
          ]}
          data={filtered}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={
            loading ? (
              <View style={styles.loading}>
                <ActivityIndicator color={fecaTheme.colors.primary} size="large" />
              </View>
            ) : error ? (
              <EmptyState
                description={error}
                icon="cloud-offline-outline"
                title="No se pudo cargar"
              />
            ) : (
              <EmptyState
                description="Cuando priorices un lugar va a aparecer en esta lista."
                icon="sparkles-outline"
                title="Sin curaciones"
              />
            )
          }
          ListHeaderComponent={
            <View style={styles.header}>
              <View style={styles.cityFilter}>
                <Text style={styles.cityLabel}>Ciudad</Text>
                <AdminCityPicker
                  cities={cities}
                  nullOptionLabel="Todas"
                  onChange={setFilterCityId}
                  value={filterCityId}
                />
              </View>
              <SegmentedControl
                activeKey={filter}
                onChange={(key) => setFilter(key as FilterKey)}
                segments={FILTERS}
              />
            </View>
          }
          overScrollMode="auto"
          refreshControl={
            <RefreshControl
              onRefresh={() => void load("refresh")}
              refreshing={refreshing}
              tintColor={fecaTheme.colors.primary}
            />
          }
          renderItem={({ item }) => {
            const status = curationStatus(item);
            return (
              <Pressable
                accessibilityRole="button"
                onPress={() => setEditing(item)}
                style={({ pressed }) => [
                  styles.card,
                  pressed && styles.cardPressed,
                ]}
              >
                <View style={styles.cardTop}>
                  {item.place.photoUrl ? (
                    <Image
                      source={{ uri: item.place.photoUrl }}
                      style={styles.placeImage}
                    />
                  ) : (
                    <View style={[styles.placeImage, styles.placeImageFallback]}>
                      <Ionicons
                        color={fecaTheme.colors.muted}
                        name="cafe-outline"
                        size={24}
                      />
                    </View>
                  )}
                  <View style={styles.placeText}>
                    <Text numberOfLines={1} style={styles.placeName}>
                      {item.place.name}
                    </Text>
                    <Text numberOfLines={2} style={styles.placeAddress}>
                      {item.place.address}
                    </Text>
                  </View>
                  <View style={[styles.statusPill, status.style]}>
                    <Text style={styles.statusText}>{status.label}</Text>
                  </View>
                </View>

                <View style={styles.metaRow}>
                  {item.cityName ? (
                    <Text style={styles.metaText}>{item.cityName}</Text>
                  ) : null}
                  <Text style={styles.metaText}>Boost {item.boostScore}</Text>
                  {item.isCityPick ? (
                    <Text style={styles.metaText}>Pick Cerca</Text>
                  ) : null}
                  {item.showRecommendedBadge ? (
                    <Text style={styles.metaText}>Badge visible</Text>
                  ) : null}
                  <Text style={styles.metaText}>{formatDate(item.expiresAt)}</Text>
                </View>

                {item.label ? (
                  <Text numberOfLines={2} style={styles.internalLabel}>
                    {item.label}
                  </Text>
                ) : null}

                <View style={styles.actions}>
                  <Pressable
                    onPress={() => setEditing(item)}
                    style={styles.actionButton}
                  >
                    <Text style={styles.actionText}>Editar</Text>
                  </Pressable>
                  {item.isExpired ? (
                    <Pressable
                      onPress={() => void handleRenew(item)}
                      style={styles.actionButton}
                    >
                      <Text style={styles.actionText}>Renovar</Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => void handleToggleActive(item)}
                      style={styles.actionButton}
                    >
                      <Text style={styles.actionText}>
                        {item.active ? "Pausar" : "Activar"}
                      </Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={() => handleDelete(item)}
                    style={styles.actionButton}
                  >
                    <Text style={styles.deleteText}>Quitar</Text>
                  </Pressable>
                </View>
              </Pressable>
            );
          }}
          showsVerticalScrollIndicator={false}
        />
      </View>
      <AddCurationPlaceSheet
        accessToken={accessToken}
        cityGooglePlaceId={session.user.cityGooglePlaceId}
        lat={session.user.lat}
        lng={session.user.lng}
        onClose={() => setShowAddPlace(false)}
        onPickPlace={setCreatingPlace}
        visible={showAddPlace}
      />
      <PlaceCurationSheet
        accessToken={accessToken}
        curation={editing}
        onApplied={() => void load("refresh")}
        onClose={() => setEditing(null)}
        visible={Boolean(editing)}
      />
      <PlaceCurationSheet
        accessToken={accessToken}
        onApplied={() => void load("refresh")}
        onClose={() => setCreatingPlace(null)}
        place={creatingPlace}
        visible={Boolean(creatingPlace)}
      />
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  addButton: {
    alignItems: "center",
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  list: {
    flexGrow: 1,
    gap: fecaTheme.spacing.md,
    paddingHorizontal: fecaTheme.spacing.lg,
  },
  header: {
    gap: fecaTheme.spacing.md,
    paddingBottom: fecaTheme.spacing.sm,
  },
  cityFilter: {
    gap: fecaTheme.spacing.xs,
  },
  cityLabel: {
    ...fecaTheme.typography.label,
    color: fecaTheme.colors.muted,
  },
  loading: {
    alignItems: "center",
    paddingVertical: fecaTheme.spacing.xxl,
  },
  card: {
    backgroundColor: fecaTheme.surfaces.lowest,
    borderRadius: fecaTheme.radii.lg,
    gap: fecaTheme.spacing.md,
    padding: fecaTheme.spacing.md,
    ...fecaTheme.elevation.ambient,
  },
  cardPressed: {
    opacity: 0.94,
  },
  cardTop: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.md,
  },
  placeImage: {
    borderRadius: fecaTheme.radii.sm,
    height: 64,
    width: 64,
  },
  placeImageFallback: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.high,
    justifyContent: "center",
  },
  placeText: {
    flex: 1,
    gap: 2,
  },
  placeName: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
  },
  placeAddress: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
  },
  statusPill: {
    borderRadius: fecaTheme.radii.pill,
    paddingHorizontal: fecaTheme.spacing.sm,
    paddingVertical: fecaTheme.spacing.xxs,
  },
  statusActive: {
    backgroundColor: fecaTheme.surfaces.openStatusSoft,
  },
  statusPaused: {
    backgroundColor: fecaTheme.surfaces.highest,
  },
  statusExpired: {
    backgroundColor: "#f8e6ba",
  },
  statusText: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurface,
    fontSize: 12,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: fecaTheme.spacing.xs,
  },
  metaText: {
    ...fecaTheme.typography.meta,
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.pill,
    color: fecaTheme.colors.onSurfaceVariant,
    paddingHorizontal: fecaTheme.spacing.sm,
    paddingVertical: fecaTheme.spacing.xxs,
  },
  internalLabel: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurface,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: fecaTheme.spacing.sm,
  },
  actionButton: {
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.pill,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  actionText: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurface,
  },
  deleteText: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.danger,
  },
});
