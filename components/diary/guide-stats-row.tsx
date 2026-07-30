import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";

import { guideUi } from "@/lib/diary/guide-ui";
import { fecaTheme } from "@/theme/feca";

type StatItem = {
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
  label: string;
  value: string;
};

type GuideStatsRowProps = {
  savedCount: number;
  followersCount: number | null;
  placeCount: number;
  durationLabel: string;
};

export function GuideStatsRow({
  savedCount,
  followersCount,
  placeCount,
  durationLabel,
}: GuideStatsRowProps) {
  const stats: StatItem[] = [
    {
      icon: "bookmark-outline",
      iconBg: guideUi.statPurpleBg,
      iconColor: guideUi.statPurpleIcon,
      label: "Guardados",
      value: savedCount > 0 ? String(savedCount) : "—",
    },
    {
      icon: "people-outline",
      iconBg: guideUi.statTealBg,
      iconColor: guideUi.statTealIcon,
      label: "Seguidores",
      value: followersCount != null && followersCount > 0 ? String(followersCount) : "—",
    },
    {
      icon: "location-outline",
      iconBg: guideUi.statYellowBg,
      iconColor: guideUi.statYellowIcon,
      label: "Lugares",
      value: String(placeCount),
    },
    {
      icon: "time-outline",
      iconBg: guideUi.statPinkBg,
      iconColor: guideUi.statPinkIcon,
      label: "Duración aprox.",
      value: durationLabel,
    },
  ];

  return (
    <View style={styles.row}>
      {stats.map((stat) => (
        <View key={stat.label} style={styles.item}>
          <View style={[styles.iconWrap, { backgroundColor: stat.iconBg }]}>
            <Ionicons color={stat.iconColor} name={stat.icon} size={16} />
          </View>
          <Text style={styles.value}>{stat.value}</Text>
          <Text numberOfLines={2} style={styles.label}>
            {stat.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: guideUi.cardWhite,
    borderRadius: fecaTheme.radii.lg,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: fecaTheme.spacing.sm,
    paddingVertical: fecaTheme.spacing.md,
    ...fecaTheme.elevation.ambient,
  },
  item: {
    alignItems: "center",
    flex: 1,
    gap: 4,
    paddingHorizontal: 2,
  },
  iconWrap: {
    alignItems: "center",
    borderRadius: fecaTheme.radii.pill,
    height: 32,
    justifyContent: "center",
    width: 32,
  },
  value: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 15,
    textAlign: "center",
  },
  label: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    fontSize: 10,
    lineHeight: 13,
    textAlign: "center",
  },
});
