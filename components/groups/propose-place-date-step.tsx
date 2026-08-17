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
const TIME_OPTIONS = ["08:00", "10:00", "12:00", "16:00", "18:00", "20:00"];

function datePart(value: string | null) {
  return value?.slice(0, 10) ?? null;
}

function timePart(value: string | null) {
  const match = value?.match(/T(\d{2}:\d{2})/);
  return match?.[1] ?? null;
}

function toDateTime(date: string, time: string) {
  const value = new Date(`${date}T${time}:00`);
  return Number.isNaN(value.getTime())
    ? `${date}T${time}:00.000Z`
    : value.toISOString();
}

export function ProposePlaceDateStep({
  selectedPlace,
  selectedDate,
  onSelectDate,
  onConfirm,
}: ProposePlaceDateStepProps) {
  const selectedDatePart = datePart(selectedDate);
  const selectedTimePart = timePart(selectedDate);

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
          const active = selectedDatePart === opt.value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => onSelectDate(toDateTime(opt.value, selectedTimePart ?? "12:00"))}
              style={[styles.dateChip, active && styles.dateChipActive]}
            >
              <Text style={[styles.dateChipText, active && styles.dateChipTextActive]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Text style={styles.timeTitle}>Horario</Text>
      <View style={styles.timeGrid}>
        {TIME_OPTIONS.map((time) => {
          const active = selectedTimePart === time;
          return (
            <Pressable
              key={time}
              disabled={!selectedDatePart}
              onPress={() => {
                if (selectedDatePart) onSelectDate(toDateTime(selectedDatePart, time));
              }}
              style={[styles.timeChip, active && styles.timeChipActive, !selectedDatePart && styles.timeChipDisabled]}
            >
              <Text style={[styles.timeChipText, active && styles.timeChipTextActive]}>{time}</Text>
            </Pressable>
          );
        })}
      </View>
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
  timeTitle: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.onSurface, fontSize: 13 },
  timeGrid: { flexDirection: "row", flexWrap: "wrap", gap: fecaTheme.spacing.sm },
  timeChip: { backgroundColor: fecaTheme.surfaces.low, borderRadius: fecaTheme.radii.sm, minWidth: 64, paddingHorizontal: fecaTheme.spacing.md, paddingVertical: fecaTheme.spacing.sm },
  timeChipActive: { backgroundColor: fecaTheme.colors.primary },
  timeChipDisabled: { opacity: 0.45 },
  timeChipText: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.onSurface, fontSize: 13, textAlign: "center" },
  timeChipTextActive: { color: fecaTheme.colors.onPrimary },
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
