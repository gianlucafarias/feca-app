import { StyleSheet, Text, View } from "react-native";

import { fecaTheme } from "@/theme/feca";

type OnboardingProfileSummaryProps = {
  labels: string[];
};

export function OnboardingProfileSummary({ labels }: OnboardingProfileSummaryProps) {
  if (labels.length === 0) {
    return null;
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Lo que nos contaste</Text>
      <Text style={styles.lead}>
        Usamos esto para ordenar las sugerencias de abajo.
      </Text>
      <View style={styles.tags}>
        {labels.map((label) => (
          <View key={label} style={styles.tag}>
            <Text style={styles.tagText}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: fecaTheme.colors.surfaceBright,
    borderColor: fecaTheme.colors.outlineSoft,
    borderRadius: fecaTheme.radii.lg,
    borderWidth: 1,
    gap: fecaTheme.spacing.sm,
    padding: fecaTheme.spacing.lg,
  },
  title: {
    ...fecaTheme.typography.title,
    color: fecaTheme.colors.onSurface,
    fontSize: 20,
    lineHeight: 26,
  },
  lead: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.onSurfaceVariant,
    lineHeight: 22,
  },
  tags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: fecaTheme.spacing.sm,
    marginTop: fecaTheme.spacing.xs,
  },
  tag: {
    backgroundColor: fecaTheme.surfaces.container,
    borderColor: fecaTheme.colors.outlineSoft,
    borderRadius: fecaTheme.radii.pill,
    borderWidth: 1,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: 6,
  },
  tagText: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurface,
    fontFamily: "PlusJakartaSans_600SemiBold",
  },
});
