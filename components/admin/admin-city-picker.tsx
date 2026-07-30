import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { fecaTheme } from "@/theme/feca";
import type { ApiAdminCity } from "@/types/api";

type AdminCityPickerProps = {
  cities: ApiAdminCity[];
  loading?: boolean;
  value: string | null;
  onChange: (cityId: string | null) => void;
  /** Etiqueta de la opción vacía (filtro: "Todas"; asignación: "Sin ciudad"). */
  nullOptionLabel?: string;
};

const EMPTY_KEY = "__empty__";

export function AdminCityPicker({
  cities,
  loading = false,
  value,
  onChange,
  nullOptionLabel = "Sin ciudad",
}: AdminCityPickerProps) {
  const activeKey = value ?? EMPTY_KEY;

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={fecaTheme.colors.primary} size="small" />
        <Text style={styles.loadingText}>Cargando ciudades...</Text>
      </View>
    );
  }

  if (cities.length === 0) {
    return (
      <Text style={styles.empty}>
        No hay ciudades en FECA todavía. La curación quedará sin ciudad asociada.
      </Text>
    );
  }

  return (
    <ScrollView
      alwaysBounceVertical={false}
      bounces={false}
      overScrollMode="never"
      contentContainerStyle={styles.row}
      horizontal
      showsHorizontalScrollIndicator={false}
    >
      <Pressable
        accessibilityRole="button"
        onPress={() => onChange(null)}
        style={[styles.chip, activeKey === EMPTY_KEY && styles.chipActive]}
      >
        <Text style={[styles.chipText, activeKey === EMPTY_KEY && styles.chipTextActive]}>
          {nullOptionLabel}
        </Text>
      </Pressable>
      {cities.map((city) => {
        const selected = city.id === value;
        return (
          <Pressable
            key={city.id}
            accessibilityRole="button"
            onPress={() => onChange(city.id)}
            style={[styles.chip, selected && styles.chipActive]}
          >
            <Text numberOfLines={1} style={[styles.chipText, selected && styles.chipTextActive]}>
              {city.displayName}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    minHeight: 40,
  },
  loadingText: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
  },
  empty: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
  },
  row: {
    flexDirection: "row",
    gap: fecaTheme.spacing.xs,
    paddingVertical: 2,
  },
  chip: {
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.pill,
    maxWidth: 200,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  chipActive: {
    backgroundColor: fecaTheme.colors.onSurface,
  },
  chipText: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
  },
  chipTextActive: {
    color: fecaTheme.colors.surface,
    fontFamily: "PlusJakartaSans_600SemiBold",
  },
});
