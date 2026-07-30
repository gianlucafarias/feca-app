import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { fecaTheme } from "@/theme/feca";

type OnboardingChoiceRowProps = {
  label: string;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
  /** multi = casilla; navigate = flecha para elegir una opción. */
  variant?: "multi" | "navigate";
};

export function OnboardingChoiceRow({
  label,
  selected = false,
  disabled = false,
  onPress,
  variant = "multi",
}: OnboardingChoiceRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        selected && styles.rowSelected,
        disabled && styles.rowDisabled,
        pressed && !disabled && styles.rowPressed,
      ]}
    >
      {variant === "multi" ? (
        <View style={[styles.mark, selected && styles.markSelected]}>
          {selected ? (
            <Ionicons color={fecaTheme.colors.onPrimary} name="checkmark" size={14} />
          ) : null}
        </View>
      ) : null}

      <Text
        style={[styles.label, selected && styles.labelSelected, disabled && styles.labelDisabled]}
      >
        {label}
      </Text>

      {variant === "navigate" && !selected ? (
        <Ionicons color={fecaTheme.colors.muted} name="chevron-forward" size={18} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: "center",
    backgroundColor: fecaTheme.colors.surfaceBright,
    borderColor: fecaTheme.colors.outlineSoft,
    borderRadius: fecaTheme.radii.sm,
    borderWidth: 1,
    flexDirection: "row",
    gap: fecaTheme.spacing.md,
    minHeight: 56,
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingVertical: fecaTheme.spacing.md,
  },
  rowSelected: {
    backgroundColor: fecaTheme.surfaces.low,
    borderColor: fecaTheme.colors.secondaryDim,
    borderWidth: 1.5,
  },
  rowDisabled: {
    opacity: 0.4,
  },
  rowPressed: {
    opacity: 0.92,
    transform: [{ scale: fecaTheme.interaction.pressScale }],
  },
  mark: {
    alignItems: "center",
    borderColor: fecaTheme.colors.outlineMark,
    borderRadius: fecaTheme.radii.pill,
    borderWidth: 1.5,
    height: 24,
    justifyContent: "center",
    width: 24,
  },
  markSelected: {
    backgroundColor: fecaTheme.colors.secondaryDim,
    borderColor: fecaTheme.colors.secondaryDim,
  },
  label: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.onSurface,
    flex: 1,
    fontSize: 17,
    lineHeight: 24,
  },
  labelSelected: {
    fontFamily: "PlusJakartaSans_600SemiBold",
  },
  labelDisabled: {
    color: fecaTheme.colors.muted,
  },
});
