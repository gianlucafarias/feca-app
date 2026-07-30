import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import {
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { FormField } from "@/components/ui/form-field";
import { GradientButton } from "@/components/ui/gradient-button";
import { fecaTheme } from "@/theme/feca";
import type {
  FecaGroup,
  GroupVisibility,
  MemberProposalInteraction,
  PlaceProposalPolicy,
} from "@/types/feca";

export type EditPlanValues = {
  name: string;
  visibility: GroupVisibility;
  placeProposalPolicy: PlaceProposalPolicy;
  memberProposalInteraction: MemberProposalInteraction;
};

type EditPlanSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** Valores iniciales del formulario; se relee al abrir el sheet. */
  group: FecaGroup | null;
  busy: boolean;
  onSave: (values: EditPlanValues) => void;
};

/** Sheet de edición del plan (solo owner): nombre, visibilidad y políticas. */
export function EditPlanSheet({
  visible,
  onClose,
  group,
  busy,
  onSave,
}: EditPlanSheetProps) {
  const [name, setName] = useState("");
  const [visibility, setVisibility] = useState<GroupVisibility>("private");
  const [proposalPolicy, setProposalPolicy] =
    useState<PlaceProposalPolicy>("all_members");
  const [memberInteraction, setMemberInteraction] =
    useState<MemberProposalInteraction>("collaborative");

  useEffect(() => {
    if (!visible || !group) return;
    setName(group.name);
    setVisibility(group.visibility);
    setProposalPolicy(group.placeProposalPolicy);
    setMemberInteraction(group.memberProposalInteraction);
  }, [visible, group]);

  const sheetMaxH = Math.round(Dimensions.get("window").height * 0.9);

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable onPress={onClose} style={styles.backdrop} />
        <View style={[styles.sheet, { maxHeight: sheetMaxH }]}>
          <View style={styles.sheetHeader}>
            <Pressable onPress={onClose} style={styles.headerBtn}>
              <Ionicons color={fecaTheme.colors.onSurface} name="close" size={20} />
            </Pressable>
            <Text style={styles.sheetTitle}>Editar plan</Text>
            <View style={styles.headerBtn} />
          </View>
          <ScrollView
            alwaysBounceVertical={false}
            bounces={false}
            overScrollMode="never"
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <FormField
              autoCapitalize="words"
              autoCorrect={false}
              label="Nombre"
              onChangeText={setName}
              placeholder="Nombre del plan..."
              value={name}
            />
            <Text style={styles.fieldLabel}>Visibilidad</Text>
            <View style={styles.chipRow}>
              <Pressable
                onPress={() => setVisibility("private")}
                style={[
                  styles.chip,
                  visibility === "private" && styles.chipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    visibility === "private" && styles.chipTextActive,
                  ]}
                >
                  Privado
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setVisibility("public_followers")}
                style={[
                  styles.chip,
                  visibility === "public_followers" && styles.chipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    visibility === "public_followers" && styles.chipTextActive,
                  ]}
                >
                  Público (seguidores)
                </Text>
              </Pressable>
            </View>
            <Text style={styles.fieldLabel}>Quién puede proponer</Text>
            <View style={styles.chipRow}>
              <Pressable
                onPress={() => setProposalPolicy("all_members")}
                style={[
                  styles.chip,
                  proposalPolicy === "all_members" && styles.chipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    proposalPolicy === "all_members" && styles.chipTextActive,
                  ]}
                >
                  Todos
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setProposalPolicy("owner_only")}
                style={[
                  styles.chip,
                  proposalPolicy === "owner_only" && styles.chipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    proposalPolicy === "owner_only" && styles.chipTextActive,
                  ]}
                >
                  Solo yo
                </Text>
              </Pressable>
            </View>
            <Text style={styles.fieldLabel}>Propuestas de miembros</Text>
            <View style={styles.chipRow}>
              <Pressable
                onPress={() => setMemberInteraction("collaborative")}
                style={[
                  styles.chip,
                  memberInteraction === "collaborative" && styles.chipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    memberInteraction === "collaborative" &&
                      styles.chipTextActive,
                  ]}
                >
                  Colaborativo
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setMemberInteraction("announcement_locked")}
                style={[
                  styles.chip,
                  memberInteraction === "announcement_locked" &&
                    styles.chipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    memberInteraction === "announcement_locked" &&
                      styles.chipTextActive,
                  ]}
                >
                  Solo anuncio
                </Text>
              </Pressable>
            </View>
          </ScrollView>
          <View style={styles.footer}>
            <GradientButton
              disabled={busy || !name.trim()}
              label={busy ? "Guardando…" : "Guardar"}
              onPress={() =>
                onSave({
                  name,
                  visibility,
                  placeProposalPolicy: proposalPolicy,
                  memberProposalInteraction: memberInteraction,
                })
              }
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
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
    paddingBottom: fecaTheme.spacing.xl,
    paddingTop: fecaTheme.spacing.lg,
    ...fecaTheme.elevation.floating,
  },
  sheetHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  sheetTitle: {
    ...fecaTheme.typography.title,
    color: fecaTheme.colors.onSurface,
  },
  headerBtn: {
    alignItems: "center",
    height: 32,
    justifyContent: "center",
    width: 32,
  },
  scroll: {
    paddingBottom: fecaTheme.spacing.md,
    paddingHorizontal: fecaTheme.spacing.xl,
    paddingTop: fecaTheme.spacing.sm,
  },
  fieldLabel: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 13,
    marginBottom: fecaTheme.spacing.xs,
    marginTop: fecaTheme.spacing.md,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: fecaTheme.spacing.sm,
    marginBottom: fecaTheme.spacing.sm,
  },
  chip: {
    backgroundColor: fecaTheme.surfaces.high,
    borderRadius: fecaTheme.radii.pill,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  chipActive: {
    backgroundColor: fecaTheme.colors.primary,
  },
  chipText: {
    ...fecaTheme.typography.label,
    color: fecaTheme.colors.onSurface,
  },
  chipTextActive: {
    color: fecaTheme.colors.onPrimary,
  },
  footer: {
    paddingHorizontal: fecaTheme.spacing.xl,
    paddingTop: fecaTheme.spacing.sm,
  },
});
