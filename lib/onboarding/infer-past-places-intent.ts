import type { ExploreContextId } from "@/lib/explore-contexts";
import type { ApiOutingPreferencesV1 } from "@/types/api";

/** Intent explore para sugerencias del paso «dónde fuiste» según taste + prioridades. */
export function inferPastPlacesIntent(
  tasteIds: string[],
  outingPreferences?: ApiOutingPreferencesV1 | null,
): ExploreContextId | undefined {
  const tastes = new Set(tasteIds);
  const topPriority = outingPreferences?.placePriorities?.[0];

  if (tastes.has("wifi_outlets") || tastes.has("reading_spots")) {
    return "work_2h";
  }
  if (tastes.has("specialty_over_brunch") || tastes.has("bright_light")) {
    return "reading";
  }
  if (tastes.has("small_bar") || tastes.has("terrace")) {
    return "group_4";
  }

  switch (topPriority) {
    case "food_drink":
      return "brunch_long";
    case "distance":
      return "snack_fast";
    case "quiet":
      return "reading";
    case "atmosphere":
      return "first_date";
    default:
      return undefined;
  }
}
