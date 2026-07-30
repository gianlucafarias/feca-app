import Ionicons from "@expo/vector-icons/Ionicons";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  addGroupEventApi,
  createGroup,
  fetchMyGroups,
} from "@/lib/api/groups";
import { mapApiGroupToFecaGroup } from "@/lib/feca/map-api-social";
import { buildPlanDateOptions } from "@/lib/plans/date-options";
import { fecaTheme } from "@/theme/feca";
import type { FecaGroup } from "@/types/feca";

type AddToPlanSheetProps = {
  visible: boolean;
  onClose: () => void;
  onApplied?: () => void;
  accessToken: string | undefined;
  googlePlaceId: string | undefined;
  placeName?: string;
};

type Step = "plan" | "date";

export function AddToPlanSheet({
  visible,
  onClose,
  onApplied,
  accessToken,
  googlePlaceId,
  placeName,
}: AddToPlanSheetProps) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step>("plan");
  const [plans, setPlans] = useState<FecaGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<FecaGroup | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [proposing, setProposing] = useState(false);

  const dateOptions = useMemo(() => buildPlanDateOptions(), []);

  const reload = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await fetchMyGroups(accessToken);
      setPlans(res.groups.map(mapApiGroupToFecaGroup));
    } catch {
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    if (!visible) {
      setStep("plan");
      setSelectedPlan(null);
      setSelectedDate(null);
      setNewName("");
      return;
    }
    void reload();
  }, [visible, reload]);

  const goToDateStep = (plan: FecaGroup) => {
    setSelectedPlan(plan);
    setSelectedDate(null);
    setStep("date");
  };

  const handleCreatePlan = async () => {
    const name = newName.trim();
    if (!name || !accessToken) return;
    setCreating(true);
    try {
      const api = await createGroup(accessToken, { name, memberIds: [] });
      const plan = mapApiGroupToFecaGroup(api);
      setNewName("");
      Keyboard.dismiss();
      goToDateStep(plan);
    } catch {
      /* noop */
    } finally {
      setCreating(false);
    }
  };

  const handlePropose = async () => {
    if (!selectedPlan || !selectedDate || !googlePlaceId || !accessToken) return;
    setProposing(true);
    try {
      await addGroupEventApi(selectedPlan.id, accessToken, {
        googlePlaceId,
        date: selectedDate,
      });
      onApplied?.();
      onClose();
    } catch {
      /* noop */
    } finally {
      setProposing(false);
    }
  };

  const sheetMaxH = Math.round(Dimensions.get("window").height * 0.88);

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.root}>
        <Pressable onPress={onClose} style={styles.backdrop} />
        <View
          style={[
            styles.sheet,
            { maxHeight: sheetMaxH, paddingBottom: Math.max(insets.bottom, 16) },
          ]}
        >
          <View style={styles.sheetHeader}>
            {step === "date" ? (
              <Pressable
                hitSlop={8}
                onPress={() => setStep("plan")}
                style={styles.leftHit}
              >
                <Ionicons
                  color={fecaTheme.colors.muted}
                  name="chevron-back"
                  size={22}
                />
              </Pressable>
            ) : null}
            <Text style={styles.sheetTitle}>
              {step === "plan" ? "Agregar a un plan" : "¿Para cuándo?"}
            </Text>
            <Pressable hitSlop={8} onPress={onClose} style={styles.closeHit}>
              <Ionicons color={fecaTheme.colors.muted} name="close" size={22} />
            </Pressable>
          </View>

          {step === "plan" ? (
            loading ? (
              <ActivityIndicator
                color={fecaTheme.colors.primary}
                style={styles.loader}
              />
            ) : (
              <ScrollView
                alwaysBounceVertical={false}
                bounces={false}
                overScrollMode="never"
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                style={styles.scroll}
              >
                {placeName ? (
                  <Text style={styles.contextLine}>
                    Proponé{" "}
                    <Text style={styles.contextStrong}>{placeName}</Text> en uno
                    de tus planes.
                  </Text>
                ) : null}

                {plans.length > 0 ? (
                  <Text style={styles.sectionLabel}>Tus planes</Text>
                ) : null}

                {plans.map((plan) => {
                  const count = plan.members.length || plan.memberCount || 0;
                  return (
                    <Pressable
                      key={plan.id}
                      onPress={() => goToDateStep(plan)}
                      style={({ pressed }) => [
                        styles.row,
                        pressed && styles.rowPressed,
                      ]}
                    >
                      <View style={styles.rowIcon}>
                        <Ionicons
                          color={fecaTheme.colors.primary}
                          name="people-outline"
                          size={22}
                        />
                      </View>
                      <View style={styles.rowText}>
                        <Text numberOfLines={1} style={styles.rowTitle}>
                          {plan.name}
                        </Text>
                        <Text style={styles.rowSub}>
                          {count} {count === 1 ? "miembro" : "miembros"}
                        </Text>
                      </View>
                      <Ionicons
                        color={fecaTheme.colors.muted}
                        name="chevron-forward"
                        size={20}
                      />
                    </Pressable>
                  );
                })}

                <Text style={styles.sectionLabel}>Nuevo plan</Text>
                <View style={styles.createRow}>
                  <TextInput
                    onChangeText={setNewName}
                    placeholder="Nombre del plan"
                    placeholderTextColor={fecaTheme.colors.muted}
                    style={styles.titleInput}
                    value={newName}
                  />
                  <Pressable
                    disabled={creating || !newName.trim() || !accessToken}
                    onPress={() => void handleCreatePlan()}
                    style={[
                      styles.createBtn,
                      (!newName.trim() || !accessToken) && styles.createBtnOff,
                    ]}
                  >
                    {creating ? (
                      <ActivityIndicator
                        color={fecaTheme.colors.onPrimary}
                        size="small"
                      />
                    ) : (
                      <Text style={styles.createBtnText}>Crear</Text>
                    )}
                  </Pressable>
                </View>
              </ScrollView>
            )
          ) : (
            <View style={styles.dateStep}>
              {selectedPlan ? (
                <View style={styles.planPreview}>
                  <Ionicons
                    color={fecaTheme.colors.primary}
                    name="people-outline"
                    size={18}
                  />
                  <Text numberOfLines={1} style={styles.planPreviewName}>
                    {selectedPlan.name}
                  </Text>
                </View>
              ) : null}
              <ScrollView
                alwaysBounceVertical={false}
                bounces={false}
                overScrollMode="never"
                contentContainerStyle={styles.dateGrid}
                showsVerticalScrollIndicator={false}
                style={styles.scroll}
              >
                {dateOptions.map((opt) => {
                  const active = selectedDate === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => setSelectedDate(opt.value)}
                      style={[styles.dateChip, active && styles.dateChipActive]}
                    >
                      <Text
                        style={[
                          styles.dateChipText,
                          active && styles.dateChipTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <Pressable
                disabled={!selectedDate || proposing}
                onPress={() => void handlePropose()}
                style={[
                  styles.confirmBtn,
                  (!selectedDate || proposing) && styles.createBtnOff,
                ]}
              >
                {proposing ? (
                  <ActivityIndicator
                    color={fecaTheme.colors.onPrimary}
                    size="small"
                  />
                ) : (
                  <Text style={styles.confirmBtnText}>Proponer</Text>
                )}
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: fecaTheme.colors.scrim,
  },
  sheet: {
    backgroundColor: fecaTheme.surfaces.lowest,
    borderTopLeftRadius: fecaTheme.radii.xl,
    borderTopRightRadius: fecaTheme.radii.xl,
    paddingTop: fecaTheme.spacing.md,
    ...fecaTheme.elevation.floating,
  },
  sheetHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    marginBottom: fecaTheme.spacing.sm,
    paddingHorizontal: fecaTheme.spacing.lg,
  },
  sheetTitle: {
    ...fecaTheme.typography.title,
    color: fecaTheme.colors.onSurface,
  },
  leftHit: {
    left: fecaTheme.spacing.md,
    position: "absolute",
  },
  closeHit: {
    position: "absolute",
    right: fecaTheme.spacing.md,
  },
  loader: {
    paddingVertical: fecaTheme.spacing.xxl,
  },
  scroll: {
    maxHeight: Dimensions.get("window").height * 0.6,
  },
  contextLine: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    fontSize: 14,
    lineHeight: 20,
    paddingBottom: fecaTheme.spacing.xs,
    paddingHorizontal: fecaTheme.spacing.lg,
  },
  contextStrong: {
    color: fecaTheme.colors.onSurface,
    fontFamily: "PlusJakartaSans_600SemiBold",
  },
  sectionLabel: {
    ...fecaTheme.typography.label,
    color: fecaTheme.colors.muted,
    letterSpacing: 1,
    marginBottom: fecaTheme.spacing.sm,
    marginTop: fecaTheme.spacing.md,
    paddingHorizontal: fecaTheme.spacing.lg,
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.md,
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingVertical: fecaTheme.spacing.md,
  },
  rowPressed: {
    backgroundColor: fecaTheme.surfaces.high,
  },
  rowIcon: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.high,
    borderRadius: fecaTheme.radii.pill,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 16,
  },
  rowSub: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    fontSize: 12,
  },
  createRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    paddingBottom: fecaTheme.spacing.lg,
    paddingHorizontal: fecaTheme.spacing.lg,
  },
  titleInput: {
    ...fecaTheme.typography.body,
    backgroundColor: fecaTheme.surfaces.high,
    borderRadius: fecaTheme.radii.sm,
    color: fecaTheme.colors.onSurface,
    flex: 1,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  createBtn: {
    backgroundColor: fecaTheme.colors.primary,
    borderRadius: fecaTheme.radii.sm,
    minWidth: 72,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  createBtnOff: {
    opacity: 0.45,
  },
  createBtnText: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onPrimary,
    fontSize: 15,
    textAlign: "center",
  },
  dateStep: {
    paddingHorizontal: fecaTheme.spacing.lg,
  },
  planPreview: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.high,
    borderRadius: fecaTheme.radii.pill,
    flexDirection: "row",
    gap: fecaTheme.spacing.xs,
    marginBottom: fecaTheme.spacing.md,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  planPreviewName: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    flex: 1,
    fontSize: 15,
  },
  dateGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: fecaTheme.spacing.sm,
    paddingBottom: fecaTheme.spacing.md,
  },
  dateChip: {
    backgroundColor: fecaTheme.surfaces.high,
    borderRadius: fecaTheme.radii.pill,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  dateChipActive: {
    backgroundColor: fecaTheme.colors.primary,
  },
  dateChipText: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 14,
  },
  dateChipTextActive: {
    color: fecaTheme.colors.onPrimary,
  },
  confirmBtn: {
    alignItems: "center",
    backgroundColor: fecaTheme.colors.primary,
    borderRadius: fecaTheme.radii.pill,
    marginTop: fecaTheme.spacing.sm,
    paddingVertical: fecaTheme.spacing.md,
  },
  confirmBtnText: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onPrimary,
    fontSize: 16,
  },
});
