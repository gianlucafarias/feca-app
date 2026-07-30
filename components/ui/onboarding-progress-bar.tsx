import { usePathname } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { getOnboardingProgressState } from "@/lib/auth/onboarding-navigation";
import { useAuth } from "@/providers/auth-provider";
import { fecaTheme } from "@/theme/feca";

export function OnboardingProgressBar() {
  const pathname = usePathname();
  const { session } = useAuth();
  const { stepNumber, totalSteps } = getOnboardingProgressState(session, pathname);
  const safeTotal = Math.max(totalSteps, 1);
  const safeStep = Math.min(Math.max(stepNumber, 1), safeTotal);
  const ratio = safeStep / safeTotal;

  return (
    <View
      accessibilityLabel={`Paso ${safeStep} de ${safeTotal}`}
      accessibilityRole="progressbar"
      style={styles.wrap}
    >
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
      </View>
      <Text style={styles.label}>
        Paso {safeStep} de {safeTotal}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: fecaTheme.spacing.xs,
  },
  track: {
    backgroundColor: "rgba(50, 51, 48, 0.12)",
    borderRadius: fecaTheme.radii.pill,
    height: 6,
    overflow: "hidden",
    width: "100%",
  },
  fill: {
    backgroundColor: fecaTheme.colors.secondaryDim,
    borderRadius: fecaTheme.radii.pill,
    height: "100%",
  },
  label: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurface,
    fontFamily: "PlusJakartaSans_600SemiBold",
    letterSpacing: 0.2,
  },
});
