import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";

import { fecaTheme } from "@/theme/feca";

type GradientButtonProps = Omit<PressableProps, "style"> & {
  label: string;
  style?: StyleProp<ViewStyle>;
  disablePressScale?: boolean;
  leading?: ReactNode;
  labelStyle?: StyleProp<TextStyle>;
};

const disabledGradient = [
  fecaTheme.surfaces.container,
  fecaTheme.surfaces.high,
] as const;

export function GradientButton({
  disabled,
  disablePressScale,
  label,
  labelStyle,
  leading,
  style,
  ...props
}: GradientButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      disabled={disabled}
      style={({ pressed }) => [
        styles.outer,
        !disabled && fecaTheme.elevation.ambient,
        style,
        pressed && !disabled && !disablePressScale && styles.pressed,
        pressed && !disabled && disablePressScale && styles.pressedStatic,
      ]}
    >
      <LinearGradient
        colors={
          disabled
            ? [...disabledGradient]
            : [fecaTheme.colors.secondary, fecaTheme.colors.secondaryDim]
        }
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={styles.gradient}
      >
        <View style={styles.content}>
          {leading}
          <Text style={[styles.label, labelStyle, disabled && styles.labelDisabled]}>
            {label}
          </Text>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderRadius: fecaTheme.radii.pill,
    overflow: "hidden",
  },
  gradient: {
    alignItems: "center",
    minHeight: 52,
    justifyContent: "center",
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  content: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    justifyContent: "center",
  },
  label: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onPrimary,
    letterSpacing: 0.3,
  },
  labelDisabled: {
    color: fecaTheme.colors.onSurfaceVariant,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: fecaTheme.interaction.pressScale }],
  },
  pressedStatic: {
    opacity: 0.88,
  },
});
