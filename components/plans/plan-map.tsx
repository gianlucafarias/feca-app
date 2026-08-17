import Ionicons from "@expo/vector-icons/Ionicons";
import MapView, { Marker, type Region } from "react-native-maps";
import { StyleSheet, Text, View } from "react-native";

import { fecaTheme } from "@/theme/feca";
import type { FecaPlan } from "@/types/feca";

type PlanMapProps = {
  plans: FecaPlan[];
  initialLatitude?: number;
  initialLongitude?: number;
  onSelectPlan: (plan: FecaPlan) => void;
};

export function PlanMap({ plans, initialLatitude = -34.6, initialLongitude = -58.38, onSelectPlan }: PlanMapProps) {
  const locatedPlans = plans.filter((plan) => plan.latitude != null && plan.longitude != null);
  const region: Region = {
    latitude: locatedPlans[0]?.latitude ?? initialLatitude,
    longitude: locatedPlans[0]?.longitude ?? initialLongitude,
    latitudeDelta: 0.12,
    longitudeDelta: 0.12,
  };

  return (
    <View style={styles.wrap}>
      <MapView initialRegion={region} style={styles.map}>
        {locatedPlans.map((plan) => (
          <Marker
            key={plan.id}
            coordinate={{ latitude: plan.latitude as number, longitude: plan.longitude as number }}
            onPress={() => onSelectPlan(plan)}
            title={plan.title}
            description={`${plan.placeName} · ${plan.zone}`}
          />
        ))}
      </MapView>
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
  emptyOverlay: { alignItems: "center", backgroundColor: fecaTheme.colors.glassStrong, borderRadius: fecaTheme.radii.md, gap: fecaTheme.spacing.xs, left: 24, padding: fecaTheme.spacing.md, position: "absolute", right: 24, top: 108 },
  emptyText: { ...fecaTheme.typography.meta, color: fecaTheme.colors.onSurfaceVariant, textAlign: "center" },
});
