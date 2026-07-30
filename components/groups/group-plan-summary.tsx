import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { fecaTheme } from "@/theme/feca";
import type { User } from "@/types/feca";

type GroupPlanSummaryProps = {
  createdBy: User;
  currentUserId: string | undefined;
  isPlanOwner: boolean;
  /** Miembro activo que no es owner: puede salir del plan. */
  canLeavePlan: boolean;
  isPublicPeek: boolean;
  onPressEditPlan: () => void;
  onPressLeavePlan: () => void;
};

/** Bloque bajo el header: autoría, acciones del plan y aviso de vista pública. */
export function GroupPlanSummary({
  createdBy,
  currentUserId,
  isPlanOwner,
  canLeavePlan,
  isPublicPeek,
  onPressEditPlan,
  onPressLeavePlan,
}: GroupPlanSummaryProps) {
  return (
    <View style={styles.header}>
      <Text style={styles.createdBy}>
        Creado por{" "}
        {createdBy.id === currentUserId ? "vos" : createdBy.displayName}
      </Text>
      <View style={styles.planActionsRow}>
        {isPlanOwner ? (
          <Pressable
            accessibilityLabel="Editar plan"
            accessibilityRole="button"
            onPress={onPressEditPlan}
            style={styles.planActionBtn}
          >
            <Ionicons
              color={fecaTheme.colors.primary}
              name="create-outline"
              size={16}
            />
            <Text style={styles.planActionLabel}>Editar plan</Text>
          </Pressable>
        ) : null}
        {canLeavePlan ? (
          <Pressable
            accessibilityLabel="Salir del plan"
            accessibilityRole="button"
            onPress={onPressLeavePlan}
            style={styles.planActionBtnDanger}
          >
            <Ionicons
              color={fecaTheme.colors.secondaryDim}
              name="exit-outline"
              size={16}
            />
            <Text style={styles.planActionLabelDanger}>Salir del plan</Text>
          </Pressable>
        ) : null}
      </View>
      {isPublicPeek ? (
        <View style={styles.publicPeekBanner}>
          <Ionicons
            color={fecaTheme.colors.primary}
            name="eye-outline"
            size={18}
          />
          <Text style={styles.publicPeekBannerText}>
            Estás viendo un resumen público. Para unirte necesitás una
            invitación o el código del plan desde quien lo organiza.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: fecaTheme.spacing.xs,
    marginBottom: fecaTheme.spacing.xl,
  },
  createdBy: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
  },
  planActionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: fecaTheme.spacing.md,
    marginTop: fecaTheme.spacing.md,
  },
  planActionBtn: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.xxs,
  },
  planActionLabel: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.primary,
    fontSize: 14,
  },
  planActionBtnDanger: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.xxs,
  },
  planActionLabelDanger: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.secondaryDim,
    fontSize: 14,
  },
  publicPeekBanner: {
    alignItems: "flex-start",
    backgroundColor: fecaTheme.colors.primaryFixed,
    borderRadius: fecaTheme.radii.md,
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    marginTop: fecaTheme.spacing.md,
    padding: fecaTheme.spacing.md,
  },
  publicPeekBannerText: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.onPrimaryFixed,
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
});
