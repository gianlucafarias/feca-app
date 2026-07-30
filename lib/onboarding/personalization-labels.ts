import type { ApiOutingPreferencesV1 } from "@/types/api";

export const TASTE_LABELS: Record<string, string> = {
  small_bar: "Barras chicas",
  specialty_over_brunch: "Specialty café",
  reading_spots: "Para leer",
  wifi_outlets: "Wifi y enchufes",
  terrace: "Terraza",
  indoor_table: "Mesa adentro",
  quiet: "Tranquilo",
  bright_light: "Buena luz",
};

const PRIORITY_LABELS: Record<string, string> = {
  atmosphere: "Ambiente",
  food_drink: "Comida y bebida",
  price: "Precio",
  distance: "Cercanía",
  quiet: "Tranquilidad",
  service: "Servicio",
};

const COMPANY_LABELS: Record<string, string> = {
  solo: "Solo/a",
  couple: "En pareja",
  small_group: "Grupo chico",
  large_group: "Grupo grande",
};

export function buildOnboardingProfileLabels(input: {
  outingPreferences?: ApiOutingPreferencesV1 | null;
}): string[] {
  const labels: string[] = [];

  const priorities = input.outingPreferences?.placePriorities ?? [];
  for (const id of priorities.slice(0, 3)) {
    const label = PRIORITY_LABELS[id];
    if (label && !labels.includes(label)) {
      labels.push(`Priorizas ${label.toLowerCase()}`);
    }
  }

  const companies =
    input.outingPreferences?.typicalCompanies?.length
      ? input.outingPreferences.typicalCompanies
      : input.outingPreferences?.typicalCompany
        ? [input.outingPreferences.typicalCompany]
        : [];
  if (companies[0]) {
    const label = COMPANY_LABELS[companies[0]];
    if (label) {
      labels.push(`Suelen ir ${label.toLowerCase()}`);
    }
  }

  return labels.slice(0, 6);
}
