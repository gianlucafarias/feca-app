import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { buildPlanDateOptions } from "@/lib/plans/date-options";
import { fecaTheme } from "@/theme/feca";
import type { Place } from "@/types/feca";

type ProposePlaceDateStepProps = {
  selectedPlace: Place;
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
  onConfirm: () => void;
};

const DATE_OPTIONS = buildPlanDateOptions();

export function ProposePlaceDateStep({
  selectedPlace,
  selectedDate,
  onSelectDate,
  onConfirm,
}: ProposePlaceDateStepProps) {
  return (
    <View style={styles.dateStep}>
      <View style={styles.selectedPlacePreview}>
        <View style={[styles.placeDot, { backgroundColor: selectedPlace.accent }]} />
        <Text style={styles.selectedPlaceName}>{selectedPlace.name}</Text>
      </View>
      <ScrollView
        alwaysBounceVertical={false}
        bounces={false}
        overScrollMode="never"
        contentContainerStyle={styles.dateGrid}
        showsVerticalScrollIndicator={false}
      >
        {DATE_OPTIONS.map((opt) => {
          const active = selectedDate === opt.value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => onSelectDate(opt.value)}
              style={[styles.dateChip, active && styles.dateChipActive]}
            >
              <Text style={[styles.dateChipText, active && styles.dateChipTextActive]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Pressable
        disabled={!selectedDate}
        onPress={onConfirm}
        style={[styles.confirmBtn, !selectedDate && styles.confirmBtnDisabled]}
      >
        <Text style={styles.confirmBtnText}>Proponer</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  dateStep: {
    gap: fecaTheme.spacing.lg,
    paddingHorizontal: fecaTheme.spacing.xl,
    paddingTop: fecaTheme.spacing.md,
  },
  selectedPlacePreview: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.sm,
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  placeDot: {
    borderRadius: fecaTheme.radii.pill,
    height: 20,
    width: 20,
  },
  selectedPlaceName: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 15,
  },
  dateGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: fecaTheme.spacing.sm,
  },
  dateChip: {
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.sm,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  dateChipActive: {
    backgroundColor: fecaTheme.colors.primary,
  },
  dateChipText: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 13,
  },
  dateChipTextActive: {
    color: fecaTheme.colors.onPrimary,
  },
  confirmBtn: {
    alignItems: "center",
    backgroundColor: fecaTheme.colors.primary,
    borderRadius: fecaTheme.radii.md,
    paddingVertical: fecaTheme.spacing.md,
  },
  confirmBtnDisabled: {
    opacity: 0.4,
  },
  confirmBtnText: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onPrimary,
    fontSize: 15,
  },
});
