import LottieView from "lottie-react-native";
import { StyleSheet, Text, View } from "react-native";

import { AvatarBadge } from "@/components/ui/avatar-badge";
import { guideUi } from "@/lib/diary/guide-ui";
import { fecaTheme } from "@/theme/feca";
import type { CafeDiary } from "@/types/feca";

type GuideHeroCardProps = {
  diary: CafeDiary;
  updatedLabel: string;
};

export function GuideHeroCard({ diary, updatedLabel }: GuideHeroCardProps) {
  const subtitle =
    diary.intro?.trim() ||
    diary.description?.trim() ||
    "Lugares con buen café, comida rica y buena vibra para arrancar el día.";

  return (
    <View style={styles.card}>
      <View style={styles.textCol}>
        <Text style={styles.title}>{diary.name}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
        <View style={styles.authorRow}>
          <AvatarBadge accent={guideUi.accent} name={diary.createdBy.displayName} size={36} />
          <View style={styles.authorMeta}>
            <Text style={styles.authorHandle}>Por @{diary.createdBy.username}</Text>
            <Text style={styles.updated}>{updatedLabel}</Text>
          </View>
        </View>
      </View>
      <View style={styles.mascotWrap}>
        <View style={styles.mascotCircle}>
          <LottieView
            autoPlay
            loop
            source={require("@/assets/animations/bloomingo.json")}
            style={styles.mascot}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: guideUi.heroBg,
    borderRadius: fecaTheme.radii.lg,
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    overflow: "hidden",
    padding: fecaTheme.spacing.lg,
  },
  textCol: {
    flex: 1,
    gap: fecaTheme.spacing.sm,
    minWidth: 0,
  },
  title: {
    color: fecaTheme.colors.onSurface,
    fontFamily: "Newsreader_700Bold",
    fontSize: 26,
    letterSpacing: -0.3,
    lineHeight: 32,
  },
  subtitle: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  authorRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    marginTop: fecaTheme.spacing.xs,
  },
  authorMeta: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  authorHandle: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurface,
    fontFamily: "PlusJakartaSans_600SemiBold",
  },
  updated: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    fontSize: 12,
  },
  mascotWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  mascotCircle: {
    alignItems: "center",
    backgroundColor: guideUi.heroCircle,
    borderRadius: fecaTheme.radii.pill,
    height: 88,
    justifyContent: "center",
    overflow: "hidden",
    width: 88,
  },
  mascot: {
    height: 72,
    width: 72,
  },
});
