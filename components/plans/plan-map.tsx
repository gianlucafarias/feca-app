import Ionicons from "@expo/vector-icons/Ionicons";
import MapView, { Marker, type Region } from "react-native-maps";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { fecaTheme } from "@/theme/feca";
import type { FecaPlan } from "@/types/feca";

type PlanMapProps = {
  plans: FecaPlan[];
  initialLatitude?: number;
  initialLongitude?: number;
  onOpenPlan?: (plan: FecaPlan) => void;
  onRegionChangeComplete?: (region: Region) => void;
  onSelectPlan: (plan: FecaPlan) => void;
  selectedPlanId?: string | null;
};

export function PlanMap({
  plans,
  initialLatitude = -34.6,
  initialLongitude = -58.38,
  onOpenPlan,
  onRegionChangeComplete,
  onSelectPlan,
  selectedPlanId,
}: PlanMapProps) {
  const locatedPlans = plans.filter((plan) => plan.latitude != null && plan.longitude != null);
  const selectedPlan = plans.find((plan) => plan.id === selectedPlanId) ?? null;
  const region: Region = {
    latitude: locatedPlans[0]?.latitude ?? initialLatitude,
    longitude: locatedPlans[0]?.longitude ?? initialLongitude,
    latitudeDelta: 0.12,
    longitudeDelta: 0.12,
  };

  return (
    <View style={styles.wrap}>
      <MapView
        initialRegion={region}
        onRegionChangeComplete={onRegionChangeComplete}
        style={styles.map}
      >
        {locatedPlans.map((plan) => (
          <Marker
            key={plan.id}
            coordinate={{ latitude: plan.latitude as number, longitude: plan.longitude as number }}
            onPress={() => onSelectPlan(plan)}
          >
            <View style={[styles.pin, plan.id === selectedPlanId && styles.pinSelected]}>
              <Text style={styles.pinText}>{plan.memberCount}</Text>
            </View>
          </Marker>
        ))}
      </MapView>
      {selectedPlan ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => (onOpenPlan ? onOpenPlan(selectedPlan) : onSelectPlan(selectedPlan))}
          style={styles.selectedCard}
        >
          <View style={styles.selectedCopy}>
            <Text numberOfLines={1} style={styles.selectedTitle}>{selectedPlan.title}</Text>
            <Text numberOfLines={1} style={styles.selectedMeta}>{selectedPlan.placeName} · {selectedPlan.zone}</Text>
          </View>
          <Ionicons color={fecaTheme.colors.primary} name="chevron-forward" size={19} />
        </Pressable>
      ) : null}
      {locatedPlans.length === 0 ? (
        <View pointerEvents="none" style={styles.emptyOverlay}>
          <Ionicons color={fecaTheme.colors.primary} name="map-outline" size={24} />
          <Text style={styles.emptyText}>Los planes aparecerán en el mapa cuando tengan ubicación.</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: fecaTheme.surfaces.high, borderRadius: fecaTheme.radii.lg, height: 320, overflow: "hidden" },
  map: { flex: 1 },
  pin: { alignItems: "center", backgroundColor: fecaTheme.colors.primary, borderColor: fecaTheme.colors.onPrimary, borderRadius: 18, borderWidth: 2, height: 36, justifyContent: "center", width: 36 },
  pinSelected: { backgroundColor: fecaTheme.colors.secondary, transform: [{ scale: 1.12 }] },
  pinText: { ...fecaTheme.typography.meta, color: fecaTheme.colors.onPrimary, fontFamily: "PlusJakartaSans_700Bold", fontSize: 11 },
  selectedCard: { alignItems: "center", backgroundColor: fecaTheme.surfaces.lowest, borderRadius: fecaTheme.radii.md, bottom: 12, flexDirection: "row", left: 12, paddingHorizontal: 14, paddingVertical: 11, position: "absolute", right: 12, ...fecaTheme.elevation.ambient },
  selectedCopy: { flex: 1, minWidth: 0 },
  selectedTitle: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.onSurface },
  selectedMeta: { ...fecaTheme.typography.meta, color: fecaTheme.colors.muted, marginTop: 2 },
  emptyOverlay: { alignItems: "center", backgroundColor: fecaTheme.colors.glassStrong, borderRadius: fecaTheme.radii.md, gap: fecaTheme.spacing.xs, left: 24, padding: fecaTheme.spacing.md, position: "absolute", right: 24, top: 108 },
  emptyText: { ...fecaTheme.typography.meta, color: fecaTheme.colors.onSurfaceVariant, textAlign: "center" },
});
