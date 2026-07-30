import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";

import { fecaTheme } from "@/theme/feca";

type FecaRecommendedBadgeProps = {
  label: string;
  compact?: boolean;
};

export function FecaRecommendedBadge({
  label,
  compact = false,
}: FecaRecommendedBadgeProps) {
  return (
    <View style={[styles.badge, compact && styles.badgeCompact]}>
      <Ionicons
        color={fecaTheme.colors.onPrimary}
        name="sparkles"
        size={compact ? 10 : 11}
      />
      <Text numberOfLines={1} style={[styles.text, compact && styles.textCompact]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: "center",
    backgroundColor: fecaTheme.colors.onSurface,
    borderRadius: fecaTheme.radii.pill,
    flexDirection: "row",
    gap: 4,
    maxWidth: "92%",
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeCompact: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  text: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onPrimary,
    flexShrink: 1,
    fontWeight: "600",
  },
  textCompact: {
    fontSize: 11,
  },
});
