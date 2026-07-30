import { normalizeOpeningChip } from "@/lib/places/format-opening-chip";
import { formatPrimaryType } from "@/lib/places/nearby-place-context-line";
import type { NearbyPlace } from "@/types/places";

/**
 * - `hours`: horario real (openingChip)
 * - `social`: señal social o “tu red…”
 * - `discovery`: plantilla “Tipo para descubrir hoy” (relleno editorial)
 * - `guide`: tarjetas de guías (usa rotación de color en el componente)
 */
export type EditorialPillTone = "hours" | "social" | "discovery" | "guide";

export type EditorialPill = {
  text: string;
  tone: EditorialPillTone;
};

function openingChipNormalized(place: NearbyPlace): string | undefined {
  const raw = place.openingChip?.trim();
  return raw ? normalizeOpeningChip(raw) : undefined;
}

export function buildEditorialPill(place: NearbyPlace, friendCount: number): EditorialPill {
  const reminder = place.viewerVisitReminderChip?.trim();
  if (reminder) {
    return { text: reminder, tone: "discovery" };
  }

  if (friendCount > 0) {
    const open = openingChipNormalized(place);
    if (open) {
      return { text: open, tone: "hours" };
    }
    const typeLabel = formatPrimaryType(place.primaryType);
    if (typeLabel) {
      return { text: `${typeLabel} para descubrir hoy`, tone: "discovery" };
    }
    return { text: "Tu red pasó por acá", tone: "social" };
  }

  const social = place.socialChips?.find((s) => s.trim())?.trim();
  if (social) {
    return { text: social, tone: "social" };
  }
  const open = openingChipNormalized(place);
  if (open) {
    return { text: open, tone: "hours" };
  }
  const typeLabel = formatPrimaryType(place.primaryType);
  if (typeLabel) {
    return { text: `${typeLabel} para descubrir hoy`, tone: "discovery" };
  }
  return { text: place.name, tone: "discovery" };
}
