import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { iconForOnboardingOption } from "@/lib/onboarding/option-icons";
import { fecaTheme } from "@/theme/feca";

type OnboardingOptionTileProps = {
  id: string;
  label: string;
  selected?: boolean;
  disabled?: boolean;
  /** 1-based order when selection is ordered (prioridades). */
  order?: number;
  onPress: () => void;
};

export function OnboardingOptionTile({
  id,
  label,
  selected = false,
  disabled = false,
  order,
  onPress,
}: OnboardingOptionTileProps) {
  const icon = iconForOnboardingOption(id);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        selected && styles.tileSelected,
        disabled && styles.tileDisabled,
        pressed && !disabled && styles.tilePressed,
      ]}
    >
      {order != null && order > 0 ? (
        <View style={styles.orderBadge}>
          <Text style={styles.orderText}>{order}</Text>
        </View>
      ) : null}

      <View style={[styles.iconWrap, selected && styles.iconWrapSelected]}>
        <Ionicons
          color={selected ? fecaTheme.colors.onPrimary : fecaTheme.colors.onSurface}
          name={icon}
          size={22}
        />
      </View>

      <Text
        adjustsFontSizeToFit
        minimumFontScale={0.85}
        numberOfLines={3}
        style={[styles.label, selected && styles.labelSelected]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: "center",
    backgroundColor: fecaTheme.colors.surfaceBright,
    borderColor: fecaTheme.colors.outlineSoft,
    borderRadius: fecaTheme.radii.md,
    borderWidth: 1,
    justifyContent: "flex-start",
    minHeight: 118,
    paddingBottom: fecaTheme.spacing.sm,
    paddingHorizontal: fecaTheme.spacing.xs,
    paddingTop: fecaTheme.spacing.sm,
    position: "relative",
    width: "100%",
  },
  tileSelected: {
    backgroundColor: fecaTheme.surfaces.low,
    borderColor: fecaTheme.colors.secondaryDim,
  },
  tileDisabled: {
    opacity: 0.38,
  },
  tilePressed: {
    opacity: 0.92,
    transform: [{ scale: fecaTheme.interaction.pressScale }],
  },
  orderBadge: {
    alignItems: "center",
    backgroundColor: fecaTheme.colors.secondaryDim,
    borderRadius: fecaTheme.radii.pill,
    height: 22,
    justifyContent: "center",
    position: "absolute",
    right: 8,
    top: 8,
    width: 22,
    zIndex: 1,
  },
  orderText: {
    color: fecaTheme.colors.onPrimary,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 12,
    lineHeight: 14,
  },
  iconWrap: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.container,
    borderRadius: fecaTheme.radii.pill,
    flexShrink: 0,
    height: 44,
    justifyContent: "center",
    marginBottom: fecaTheme.spacing.xs,
    width: 44,
  },
  iconWrapSelected: {
    backgroundColor: fecaTheme.colors.secondaryDim,
  },
  label: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurface,
    flexShrink: 1,
    fontSize: 13,
    lineHeight: 17,
    textAlign: "center",
    width: "100%",
  },
  labelSelected: {
    fontFamily: "PlusJakartaSans_600SemiBold",
  },
});
