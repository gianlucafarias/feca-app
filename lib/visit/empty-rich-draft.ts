import type { RichVisitDraft } from "@/types/feca";

export function createEmptyRichVisitDraft(): RichVisitDraft {
  return {
    orderedItems: "",
    wouldReturn: null,
    noiseLevel: null,
    wifiQuality: null,
    waitLevel: null,
    priceTier: null,
    photoUris: [],
    hasParking: null,
    petFriendly: null,
    customPlaceTags: [],
  };
}
