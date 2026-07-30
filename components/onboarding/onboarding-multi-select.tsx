import { StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { OnboardingOptionTile } from "@/components/onboarding/onboarding-option-tile";
import { fecaTheme } from "@/theme/feca";

export type OnboardingSelectOption = {
  id: string;
  label: string;
};

const COLUMNS = 3;
const HORIZONTAL_PADDING = fecaTheme.spacing.xl * 2;
const GAP = fecaTheme.spacing.sm;

type OnboardingMultiSelectProps = {
  options: OnboardingSelectOption[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  hint?: string;
  /** Máximo de selecciones (p. ej. 3 prioridades). */
  maxSelections?: number;
  /** Muestra badge 1, 2, 3 según orden de selección. */
  ordered?: boolean;
};

export function OnboardingMultiSelect({
  options,
  selectedIds,
  onToggle,
  hint,
  maxSelections,
  ordered = false,
}: OnboardingMultiSelectProps) {
  const { width: windowWidth } = useWindowDimensions();
  const columns = ordered ? 2 : COLUMNS;
  const tileWidth =
    (windowWidth - HORIZONTAL_PADDING - GAP * (columns - 1)) / columns;
  const atMax =
    maxSelections != null && selectedIds.length >= maxSelections;

  return (
    <View style={styles.wrap}>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      <View style={styles.grid}>
        {options.map((opt) => {
          const selected = selectedIds.includes(opt.id);
          const orderIndex = selectedIds.indexOf(opt.id);
          const order = ordered && orderIndex >= 0 ? orderIndex + 1 : undefined;
          const disabled = atMax && !selected;

          return (
            <View key={opt.id} style={{ width: tileWidth }}>
              <OnboardingOptionTile
                disabled={disabled}
                id={opt.id}
                label={opt.label}
                onPress={() => onToggle(opt.id)}
                order={order}
                selected={selected}
              />
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: fecaTheme.spacing.md,
  },
  hint: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurfaceVariant,
    lineHeight: 20,
    paddingHorizontal: fecaTheme.spacing.xs,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GAP,
  },
});
