import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { AvatarBadge } from "@/components/ui/avatar-badge";
import { SurfaceCard } from "@/components/ui/surface-card";
import { fecaTheme } from "@/theme/feca";
import type { GroupMember } from "@/types/feca";

type GroupMembersSectionProps = {
  members: GroupMember[];
  /** Cantidad para el título: lista real o `memberCount` en vista pública. */
  memberRollupCount: number;
  currentUserId: string | undefined;
  isPublicPeek: boolean;
  isPlanOwner: boolean;
  onPressInvite: () => void;
};

export function GroupMembersSection({
  members,
  memberRollupCount,
  currentUserId,
  isPublicPeek,
  isPlanOwner,
  onPressInvite,
}: GroupMembersSectionProps) {
  return (
    <View style={styles.section}>
      <View style={styles.membersHeaderRow}>
        <Text style={[styles.sectionTitle, styles.membersRowTitle]}>
          Miembros ({memberRollupCount})
        </Text>
        {isPlanOwner ? (
          <Pressable
            accessibilityLabel="Invitar amigos al plan"
            accessibilityRole="button"
            onPress={onPressInvite}
            style={styles.inviteMembersBtn}
          >
            <Ionicons
              color={fecaTheme.colors.primary}
              name="person-add-outline"
              size={18}
            />
            <Text style={styles.inviteMembersBtnLabel}>Invitar</Text>
          </Pressable>
        ) : null}
      </View>
      <SurfaceCard style={styles.card}>
        <Text style={styles.membersHint}>
          {isPublicPeek
            ? "En la vista pública no mostramos la lista de personas por privacidad."
            : "Puedes sumar gente desde acá o compartiendo el código del plan (icono compartir arriba)."}
        </Text>
        {members.length > 0 ? (
          <ScrollView
            alwaysBounceVertical={false}
            bounces={false}
            overScrollMode="never"
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.membersScroll}
          >
            {members.map((member) => (
              <View key={member.user.id} style={styles.memberItem}>
                <AvatarBadge
                  accent={
                    member.user.id === currentUserId
                      ? fecaTheme.colors.secondary
                      : fecaTheme.colors.primary
                  }
                  name={member.user.displayName}
                  size={44}
                />
                <Text numberOfLines={1} style={styles.memberName}>
                  {member.user.id === currentUserId
                    ? "Vos"
                    : member.user.displayName}
                </Text>
                {member.status === "invited" || !member.accepted ? (
                  <View style={styles.pendingBadge}>
                    <Text style={styles.pendingBadgeLabel}>Pendiente</Text>
                  </View>
                ) : null}
              </View>
            ))}
          </ScrollView>
        ) : isPublicPeek && memberRollupCount > 0 ? (
          <Text style={styles.publicPeekMembersMeta}>
            Hay {memberRollupCount}{" "}
            {memberRollupCount === 1 ? "persona" : "personas"} en este plan.
          </Text>
        ) : null}
      </SurfaceCard>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: fecaTheme.spacing.sm,
    marginBottom: fecaTheme.spacing.xl,
  },
  membersHeaderRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    justifyContent: "space-between",
    marginBottom: fecaTheme.spacing.xs,
  },
  membersRowTitle: {
    flex: 1,
    marginBottom: 0,
  },
  sectionTitle: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    marginBottom: fecaTheme.spacing.xs,
  },
  inviteMembersBtn: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.xxs,
    paddingHorizontal: fecaTheme.spacing.sm,
    paddingVertical: fecaTheme.spacing.xs,
  },
  inviteMembersBtnLabel: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.primary,
    fontSize: 15,
  },
  card: {
    padding: fecaTheme.spacing.md,
  },
  membersHint: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    lineHeight: 18,
    marginBottom: fecaTheme.spacing.sm,
  },
  membersScroll: {
    gap: fecaTheme.spacing.lg,
    paddingVertical: fecaTheme.spacing.xs,
  },
  memberItem: {
    alignItems: "center",
    gap: 4,
    width: 76,
  },
  memberName: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurface,
    fontSize: 12,
    textAlign: "center",
  },
  pendingBadge: {
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.pill,
    paddingHorizontal: fecaTheme.spacing.xs,
    paddingVertical: 2,
  },
  pendingBadgeLabel: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    fontSize: 10,
  },
  publicPeekMembersMeta: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    fontSize: 14,
    paddingVertical: fecaTheme.spacing.sm,
  },
});
