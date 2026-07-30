import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { fecaTheme } from "@/theme/feca";

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
};

/**
 * Toggle compacto para filtros y formularios fuera del onboarding.
 * En onboarding usá `OnboardingMultiSelect` (lista con casilla).
 */
export function Chip({ label, selected = false, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        selected ? styles.selected : styles.idle,
        pressed && styles.pressed,
        pressed && styles.pressedScale,
      ]}
    >
      <View style={[styles.mark, selected && styles.markSelected]}>
        {selected ? (
          <Ionicons color={fecaTheme.colors.onPrimary} name="checkmark" size={11} />
        ) : null}
      </View>
      <Text
        numberOfLines={2}
        style={[styles.label, selected ? styles.labelSelected : styles.labelIdle]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    borderRadius: fecaTheme.radii.sm,
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    justifyContent: "center",
    maxWidth: "100%",
    minHeight: 48,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  idle: {
    backgroundColor: fecaTheme.colors.surfaceBright,
    borderColor: fecaTheme.colors.outlineSoft,
    borderWidth: 1,
  },
  selected: {
    backgroundColor: fecaTheme.surfaces.low,
    borderColor: fecaTheme.colors.secondaryDim,
    borderWidth: 1.5,
  },
  mark: {
    alignItems: "center",
    borderColor: fecaTheme.colors.outlineMark,
    borderRadius: fecaTheme.radii.pill,
    borderWidth: 1.5,
    height: 20,
    justifyContent: "center",
    width: 20,
  },
  markSelected: {
    backgroundColor: fecaTheme.colors.secondaryDim,
    borderColor: fecaTheme.colors.secondaryDim,
  },
  label: {
    ...fecaTheme.typography.body,
    flexShrink: 1,
    fontSize: 15,
    lineHeight: 20,
  },
  labelIdle: {
    color: fecaTheme.colors.onSurface,
  },
  labelSelected: {
    color: fecaTheme.colors.onSurface,
    fontFamily: "PlusJakartaSans_600SemiBold",
  },
  pressed: {
    opacity: 0.9,
  },
  pressedScale: {
    transform: [{ scale: fecaTheme.interaction.pressScale }],
  },
});
