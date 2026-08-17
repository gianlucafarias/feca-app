import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { AvatarBadge } from "@/components/ui/avatar-badge";
import { formatVisitDate } from "@/lib/format";
import { selectPlanCta } from "@/lib/plans/state";
import { fecaTheme } from "@/theme/feca";
import type { FecaPlan } from "@/types/feca";

type PlanCardProps = {
  plan: FecaPlan;
  onAction: (plan: FecaPlan) => void;
};

function formatPlanDate(value: string | null) {
  if (!value) return "Fecha por confirmar";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return formatVisitDate(value);
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function PlanCard({ plan, onAction }: PlanCardProps) {
  const cta = selectPlanCta(plan.viewerParticipation, plan.joinPolicy);
  const visibleMembers = plan.members.slice(0, 3);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/group/${plan.id}`)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {plan.placePhotoUrl ? (
        <Image contentFit="cover" source={{ uri: plan.placePhotoUrl }} style={styles.photo} />
      ) : (
        <View style={styles.photoFallback}>
          <Ionicons color={fecaTheme.colors.primary} name="cafe-outline" size={28} />
        </View>
      )}
      <View style={styles.body}>
        <View style={styles.badges}>
          {plan.followContext ? (
            <View style={styles.socialBadge}>
              <Ionicons color={fecaTheme.colors.primary} name="people-outline" size={13} />
              <Text numberOfLines={1} style={styles.socialBadgeText}>{plan.followContext}</Text>
            </View>
          ) : null}
          {plan.approvalRequired ? (
            <View style={styles.approvalBadge}>
              <Text style={styles.approvalBadgeText}>Aprobación</Text>
            </View>
          ) : null}
        </View>
        <Text numberOfLines={2} style={styles.title}>{plan.title}</Text>
        <Text numberOfLines={1} style={styles.place}>{plan.placeName} · {plan.zone}</Text>
        <Text style={styles.date}>{formatPlanDate(plan.dateTime)}</Text>
        <View style={styles.footer}>
          <View style={styles.memberGroup}>
            {visibleMembers.map((member, index) => (
              <View key={member.id || `${member.displayName}-${index}`} style={[styles.avatar, { marginLeft: index === 0 ? 0 : -8 }]}>
                <AvatarBadge accent={index % 2 === 0 ? fecaTheme.colors.primary : fecaTheme.colors.secondarySoft} name={member.displayName} size={28} />
              </View>
            ))}
            <Text style={styles.memberCount}>{plan.memberCount} {plan.memberCount === 1 ? "persona" : "personas"}</Text>
          </View>
          <Pressable
            accessibilityLabel={cta.label}
            accessibilityRole="button"
            disabled={cta.disabled}
            onPress={(event) => { event.stopPropagation(); onAction(plan); }}
            style={({ pressed }) => [styles.cta, cta.disabled && styles.ctaDisabled, pressed && !cta.disabled && styles.ctaPressed]}
          >
            <Text style={[styles.ctaText, cta.disabled && styles.ctaTextDisabled]}>{cta.label}</Text>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: fecaTheme.surfaces.lowest, borderRadius: fecaTheme.radii.lg, overflow: "hidden", ...fecaTheme.elevation.ambient },
  pressed: { opacity: 0.94 },
  photo: { backgroundColor: fecaTheme.surfaces.high, height: 156, width: "100%" },
  photoFallback: { alignItems: "center", backgroundColor: fecaTheme.surfaces.pastelPeach, height: 156, justifyContent: "center" },
  body: { gap: fecaTheme.spacing.xs, padding: fecaTheme.spacing.md },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: fecaTheme.spacing.xs, minHeight: 22 },
  socialBadge: { alignItems: "center", backgroundColor: fecaTheme.colors.primaryFixed, borderRadius: fecaTheme.radii.pill, flexDirection: "row", gap: 4, maxWidth: "72%", paddingHorizontal: 9, paddingVertical: 4 },
  socialBadgeText: { ...fecaTheme.typography.meta, color: fecaTheme.colors.primary, fontSize: 11 },
  approvalBadge: { backgroundColor: fecaTheme.surfaces.pastelButter, borderRadius: fecaTheme.radii.pill, paddingHorizontal: 9, paddingVertical: 4 },
  approvalBadgeText: { ...fecaTheme.typography.meta, color: fecaTheme.colors.onSurfaceVariant, fontSize: 11 },
  title: { ...fecaTheme.typography.title, color: fecaTheme.colors.onSurface, fontSize: 21, lineHeight: 26 },
  place: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.onSurfaceVariant, fontSize: 14 },
  date: { ...fecaTheme.typography.meta, color: fecaTheme.colors.muted },
  footer: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginTop: fecaTheme.spacing.sm },
  memberGroup: { alignItems: "center", flexDirection: "row", minWidth: 0 },
  avatar: { borderColor: fecaTheme.surfaces.lowest, borderRadius: fecaTheme.radii.pill, borderWidth: 2 },
  memberCount: { ...fecaTheme.typography.meta, color: fecaTheme.colors.muted, marginLeft: fecaTheme.spacing.sm },
  cta: { backgroundColor: fecaTheme.colors.primary, borderRadius: fecaTheme.radii.pill, paddingHorizontal: fecaTheme.spacing.md, paddingVertical: 10 },
  ctaDisabled: { backgroundColor: fecaTheme.surfaces.high },
  ctaPressed: { opacity: 0.84 },
  ctaText: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.onPrimary, fontSize: 13 },
  ctaTextDisabled: { color: fecaTheme.colors.muted },
});
