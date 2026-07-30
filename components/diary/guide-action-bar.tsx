import Ionicons from "@expo/vector-icons/Ionicons";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { guideUi } from "@/lib/diary/guide-ui";
import { fecaTheme } from "@/theme/feca";

type GuideActionBarProps = {
  onAddStop: () => void;
  onShare: () => void;
  shareBusy?: boolean;
};

export function GuideActionBar({ onAddStop, onShare, shareBusy }: GuideActionBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.wrap,
        { paddingBottom: Math.max(insets.bottom, fecaTheme.spacing.md) },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        onPress={onAddStop}
        style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
      >
        <Ionicons color={fecaTheme.colors.onPrimary} name="add" size={20} />
        <Text style={styles.primaryLabel}>Agregar parada</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        disabled={shareBusy}
        onPress={onShare}
        style={({ pressed }) => [
          styles.secondaryBtn,
          (pressed || shareBusy) && styles.pressed,
        ]}
      >
        {shareBusy ? (
          <ActivityIndicator color={fecaTheme.colors.onSurface} size="small" />
        ) : (
          <>
            <Ionicons color={fecaTheme.colors.onSurface} name="share-outline" size={18} />
            <Text style={styles.secondaryLabel}>Compartir guía</Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: fecaTheme.colors.background,
    borderTopColor: fecaTheme.colors.outlineVariant,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingTop: fecaTheme.spacing.md,
  },
  primaryBtn: {
    alignItems: "center",
    backgroundColor: guideUi.accent,
    borderRadius: fecaTheme.radii.pill,
    flex: 1,
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    minHeight: 52,
    paddingHorizontal: fecaTheme.spacing.md,
  },
  primaryLabel: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onPrimary,
    fontSize: 15,
  },
  secondaryBtn: {
    alignItems: "center",
    backgroundColor: guideUi.secondaryBtnBg,
    borderRadius: fecaTheme.radii.pill,
    flex: 1,
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    minHeight: 52,
    paddingHorizontal: fecaTheme.spacing.md,
  },
  secondaryLabel: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 15,
  },
  pressed: {
    opacity: 0.9,
  },
});
