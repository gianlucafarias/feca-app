import type { ApiOutingPreferencesV1 } from "@/types/api";

export type OutingSlotId = NonNullable<
  ApiOutingPreferencesV1["typicalOutingSlots"]
>[number];

export const FLEXIBLE_OUTING_SLOT: OutingSlotId = "flexible_schedule";

export const TIME_SLOT_OPTIONS: { id: OutingSlotId; label: string }[] = [
  { id: "weekday_morning", label: "Mañana entre semana" },
  { id: "weekday_afternoon", label: "Tarde entre semana" },
  { id: "weekday_evening", label: "Noche entre semana" },
  { id: "weekend_day", label: "Finde de día" },
  { id: "weekend_night", label: "Finde de noche" },
];

export function toggleOutingSlotSelection(prev: string[], id: string): string[] {
  if (id === FLEXIBLE_OUTING_SLOT) {
    return prev.includes(FLEXIBLE_OUTING_SLOT) ? [] : [FLEXIBLE_OUTING_SLOT];
  }
  const withoutFlexible = prev.filter((x) => x !== FLEXIBLE_OUTING_SLOT);
  return withoutFlexible.includes(id)
    ? withoutFlexible.filter((x) => x !== id)
    : [...withoutFlexible, id];
}
