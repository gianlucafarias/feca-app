import type { Place } from "@/types/feca";

/** Paleta editorial púrpura de la pantalla de guía (mock de referencia). */
export const guideUi = {
  accent: "#7360F2",
  accentSoft: "#EDE9FE",
  heroBg: "#F0EDFA",
  heroCircle: "#E8E4F8",
  tagBg: "#EDE9FE",
  tagText: "#5C4FC9",
  timeline: "#C4B5FD",
  stepFill: "#7360F2",
  statPurpleBg: "#EDE9FE",
  statTealBg: "#E3F4F1",
  statYellowBg: "#FFF4DC",
  statPinkBg: "#FCE8EF",
  statPurpleIcon: "#7360F2",
  statTealIcon: "#2A9D8F",
  statYellowIcon: "#E6A817",
  statPinkIcon: "#E0567B",
  secondaryBtnBg: "#F0EDEA",
  cardWhite: "#FFFFFF",
} as const;

export type GuideTag = {
  label: string;
  icon: "restaurant-outline" | "cafe-outline" | "sunny-outline" | "location-outline";
};

export function formatGuideUpdatedLabel(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) {
    return "Actualizada recientemente";
  }
  const diffMs = Date.now() - d.getTime();
  const day = Math.floor(diffMs / 86_400_000);
  if (day <= 0) {
    return "Actualizada hoy";
  }
  if (day === 1) {
    return "Actualizada hace 1 día";
  }
  if (day < 14) {
    return `Actualizada hace ${day} días`;
  }
  return `Actualizada el ${d.toLocaleDateString("es", { day: "numeric", month: "short" })}`;
}

export function estimateGuideDurationLabel(placeCount: number): string {
  if (placeCount <= 0) {
    return "—";
  }
  const hoursLow = Math.max(1, Math.floor((placeCount * 45) / 60));
  const hoursHigh = Math.max(hoursLow, Math.ceil((placeCount * 75) / 60));
  if (hoursLow === hoursHigh) {
    return `${hoursLow} h`;
  }
  return `${hoursLow}-${hoursHigh} h`;
}

export function deriveGuideTags(places: Place[], description: string): GuideTag[] {
  const tags: GuideTag[] = [];
  const hasCafe = places.some((p) => p.categories.includes("cafe"));
  const hasBrunch = places.some((p) => p.categories.includes("brunch"));
  const haystack = `${description} ${places.map((p) => p.signature).join(" ")}`.toLowerCase();

  if (hasBrunch || /comida|brunch|restaurant|panader/i.test(haystack)) {
    tags.push({ label: "Comida", icon: "restaurant-outline" });
  }
  if (hasCafe || /café|cafe|coffee/i.test(haystack)) {
    tags.push({ label: "Café", icon: "cafe-outline" });
  }
  if (/ambiente|vibra|vibe|terraza|luz/i.test(haystack)) {
    tags.push({ label: "Ambiente", icon: "sunny-outline" });
  }
  if (/local|barrio|vecin|autént/i.test(haystack)) {
    tags.push({ label: "Local", icon: "location-outline" });
  }

  if (tags.length === 0) {
    tags.push({ label: "Café", icon: "cafe-outline" });
    if (places.length > 1) {
      tags.push({ label: "Ruta", icon: "location-outline" });
    }
  }

  return tags.slice(0, 4);
}

export function formatPlaceCategoryLine(categories: Place["categories"]): string {
  const parts = categories.map((c) => (c === "cafe" ? "Café" : "Brunch"));
  return parts.join(" · ");
}

export function sumPlaceSavedCounts(places: Place[]): number {
  return places.reduce((acc, p) => acc + (p.savedCount ?? 0), 0);
}
