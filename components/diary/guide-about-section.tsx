import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";

import type { GuideTag } from "@/lib/diary/guide-ui";
import { guideUi } from "@/lib/diary/guide-ui";
import { fecaTheme } from "@/theme/feca";

type GuideAboutSectionProps = {
  body: string;
  tags: GuideTag[];
};

export function GuideAboutSection({ body, tags }: GuideAboutSectionProps) {
  return (
    <View style={styles.section}>
      <Text style={styles.heading}>Sobre esta guía</Text>
      <Text style={styles.body}>{body}</Text>
      <View style={styles.tagsRow}>
        {tags.map((tag) => (
          <View key={tag.label} style={styles.tag}>
            <Ionicons color={guideUi.tagText} name={tag.icon} size={14} />
            <Text style={styles.tagLabel}>{tag.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: fecaTheme.spacing.sm,
  },
  heading: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 18,
  },
  body: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  tagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: fecaTheme.spacing.sm,
    marginTop: fecaTheme.spacing.xs,
  },
  tag: {
    alignItems: "center",
    backgroundColor: guideUi.tagBg,
    borderRadius: fecaTheme.radii.pill,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: fecaTheme.spacing.sm,
    paddingVertical: 8,
  },
  tagLabel: {
    ...fecaTheme.typography.meta,
    color: guideUi.tagText,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 13,
  },
});
