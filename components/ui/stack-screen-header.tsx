import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import type { ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { fecaTheme } from "@/theme/feca";

type HeaderGlassButtonProps = {
  icon: keyof typeof Ionicons.glyphMap;
  accessibilityLabel: string;
  onPress: () => void;
};

/**
 * Botón circular 40x40 con fondo `glassMedium`, para flotar sobre hero/foto.
 * Es la misma pieza que usa el header con `variant="transparent"`; úsalo en
 * pantallas con hero propio para no clonar estilos de botón back.
 */
export function HeaderGlassButton({
  icon,
  accessibilityLabel,
  onPress,
}: HeaderGlassButtonProps) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      hitSlop={12}
      onPress={onPress}
      style={[styles.backBtn, styles.backBtnGlass]}
    >
      <Ionicons color={fecaTheme.colors.onSurface} name={icon} size={22} />
    </Pressable>
  );
}

type StackScreenHeaderProps = {
  title: string;
  onPressBack?: () => void;
  /** Contenido a la derecha (p. ej. acción secundaria). */
  right?: ReactNode;
  /** `leading` (default): título junto al back. `center`: solo títulos cortos. */
  titleAlignment?: "center" | "leading";
  /** Ícono del botón izquierdo: chevron (push) o close (modal). */
  leadingIcon?: "back" | "close";
  /** `transparent`: sin fondo sólido en el botón, para headers sobre hero/foto. */
  variant?: "default" | "transparent";
  /** `none`: para modales pageSheet de iOS que ya arrancan bajo el notch. */
  topInset?: "safe-area" | "none";
};

const titleProps = Platform.select({
  ios: {
    adjustsFontSizeToFit: true,
    minimumFontScale: 0.82,
    numberOfLines: 1 as const,
  },
  default: {
    numberOfLines: 1 as const,
  },
});

export function StackScreenHeader({
  title,
  onPressBack = () => router.back(),
  right,
  titleAlignment = "leading",
  leadingIcon = "back",
  variant = "default",
  topInset = "safe-area",
}: StackScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const paddingTop =
    topInset === "none" ? fecaTheme.spacing.md : insets.top + 8;

  const backLabel = leadingIcon === "close" ? "Cerrar" : "Volver";
  const backIcon = leadingIcon === "close" ? "close" : "chevron-back";
  const back =
    variant === "transparent" ? (
      <HeaderGlassButton
        accessibilityLabel={backLabel}
        icon={backIcon}
        onPress={onPressBack}
      />
    ) : (
      <Pressable
        accessibilityLabel={backLabel}
        accessibilityRole="button"
        hitSlop={12}
        onPress={onPressBack}
        style={styles.backBtn}
      >
        <Ionicons
          color={fecaTheme.colors.onSurface}
          name={backIcon}
          size={22}
        />
      </Pressable>
    );

  return (
    <View style={[styles.wrap, { paddingTop }]}>
      {titleAlignment === "leading" ? (
        <View style={styles.rowLeading}>
          {back}
          <Text
            {...titleProps}
            style={styles.titleLeading}
            {...(Platform.OS === "android" ? { includeFontPadding: false } : {})}
          >
            {title}
          </Text>
          <View style={styles.rightLeading}>{right ?? null}</View>
        </View>
      ) : (
        <View style={styles.rowCenter}>
          <View style={styles.sideLeft}>{back}</View>
          <View style={styles.titleCenterWrap}>
            <Text
              {...titleProps}
              style={styles.titleCenter}
              {...(Platform.OS === "android" ? { includeFontPadding: false } : {})}
            >
              {title}
            </Text>
          </View>
          <View style={styles.sideRight}>{right ?? <View style={styles.rightSpacer} />}</View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingBottom: fecaTheme.spacing.sm,
    paddingHorizontal: fecaTheme.spacing.lg,
  },
  rowCenter: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 40,
  },
  rowLeading: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    minHeight: 40,
  },
  sideLeft: {
    flexShrink: 0,
    zIndex: 1,
  },
  sideRight: {
    alignItems: "flex-end",
    flexShrink: 0,
    justifyContent: "center",
    maxWidth: "42%",
    minWidth: 40,
    zIndex: 1,
  },
  titleCenterWrap: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    minWidth: 0,
    paddingHorizontal: fecaTheme.spacing.xs,
  },
  titleCenter: {
    ...fecaTheme.typography.title,
    color: fecaTheme.colors.onSurface,
    textAlign: "center",
    width: "100%",
  },
  titleLeading: {
    ...fecaTheme.typography.title,
    color: fecaTheme.colors.onSurface,
    flex: 1,
    minWidth: 0,
  },
  rightLeading: {
    alignItems: "flex-end",
    flexShrink: 0,
    justifyContent: "center",
    maxWidth: "42%",
    minWidth: 40,
  },
  rightSpacer: {
    height: 40,
    width: 40,
  },
  backBtn: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.high,
    borderRadius: fecaTheme.radii.pill,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  backBtnGlass: {
    backgroundColor: fecaTheme.colors.glassMedium,
  },
});
