import { normalizeOpeningChip } from "@/lib/places/format-opening-chip";
import type { NearbyPlace } from "@/types/places";

const TYPE_LABELS: Record<string, string> = {
  cafe: "Café",
  coffee_shop: "Cafetería",
  restaurant: "Restaurante",
  brunch_restaurant: "Restaurante de brunch",
  bakery: "Panadería",
  pastry_shop: "Pastelería",
  ice_cream_shop: "Heladería",
  bar: "Bar",
  meal_takeaway: "Para llevar",
};

export function formatPrimaryType(primaryType?: string): string | null {
  if (!primaryType) return null;
  return TYPE_LABELS[primaryType] ?? primaryType.replace(/_/g, " ");
}

/** Dominant semantic role for el primer segmento de la línea de contexto. */
export type NearbyContextTone = "hours" | "social" | "hint" | "self";

export type NearbyPlaceContextDisplay = {
  /** First segment: horario, primera señal social, o línea de hint completa. */
  emphasis: string;
  /** Texto tras " · " cuando hay más de un fragmento (p. ej. social tras horario). */
  rest: string | null;
  tone: NearbyContextTone;
  /** Local abierto en este momento → acento verde en UI. */
  openNow: boolean;
};

/**
 * Partes y tono para estilos distintos (horario vs social vs sugerencia genérica).
 */
export function nearbyPlaceContextDisplay(place: NearbyPlace): NearbyPlaceContextDisplay | null {
  const reminder = place.viewerVisitReminderChip?.trim();
  const openRaw = place.openingChip?.trim();
  const open = openRaw ? normalizeOpeningChip(openRaw) : undefined;
  const socials = (place.socialChips ?? []).map((s) => s.trim()).filter(Boolean);
  const openNow = place.openNow === true;

  if (reminder) {
    const restParts: string[] = [];
    if (open) {
      restParts.push(open);
    }
    if (socials.length > 0) {
      restParts.push(socials.join(" · "));
    }
    return {
      emphasis: reminder,
      rest: restParts.length > 0 ? restParts.join(" · ") : null,
      tone: "self",
      openNow,
    };
  }

  if (open && socials.length > 0) {
    return {
      emphasis: open,
      rest: socials.join(" · "),
      tone: "hours",
      openNow,
    };
  }
  if (open) {
    return { emphasis: open, rest: null, tone: "hours", openNow };
  }
  if (socials.length > 0) {
    const [first, ...rest] = socials;
    return {
      emphasis: first,
      rest: rest.length > 0 ? rest.join(" · ") : null,
      tone: "social",
      openNow,
    };
  }
  const hint = fallbackSegments(place);
  if (hint.length === 0) {
    return null;
  }
  return {
    emphasis: hint.join(" · "),
    rest: null,
    tone: "hint",
    openNow,
  };
}

/** Hints when the API did not send openingChip / socialChips (prose, not ALL CAPS). */
function fallbackSegments(place: NearbyPlace): string[] {
  const segments: string[] = [];
  const primary = formatPrimaryType(place.primaryType);
  if (primary) {
    segments.push(primary);
  }
  const openingFromApi = Boolean(place.openingChip?.trim());
  if (place.rating != null && place.rating >= 4.5) {
    segments.push("Muy valorado");
  } else if (!openingFromApi && place.openNow === true) {
    segments.push("Abierto ahora");
  } else if (
    segments.length < 2 &&
    place.types.includes("meal_takeaway") &&
    primary !== "Para llevar"
  ) {
    segments.push("Para llevar");
  }
  return segments;
}

/**
 * Single line under title/address: hours + social proof, or light editorial hints.
 * Used by nearby carousels/cards instead of overlay pills.
 */
/** Una sola cadena (p. ej. accesibilidad). */
export function nearbyPlaceContextLine(place: NearbyPlace): string | null {
  const d = nearbyPlaceContextDisplay(place);
  if (!d) return null;
  return d.rest ? `${d.emphasis} · ${d.rest}` : d.emphasis;
}
