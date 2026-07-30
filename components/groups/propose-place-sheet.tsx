import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  LayoutAnimation,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { ProposePlaceDateStep } from "@/components/groups/propose-place-date-step";
import { useGroupPlaceSearch } from "@/hooks/use-group-place-search";
import { useKeyboardBottomInset } from "@/hooks/use-keyboard-bottom-inset";
import { fecaTheme } from "@/theme/feca";
import type { Place } from "@/types/feca";

type ProposeStep = "place" | "date";

type ProposePlaceSheetProps = {
  visible: boolean;
  onClose: () => void;
  onConfirm: (place: Place, date: string) => void;
  accessToken: string | undefined;
  cityGooglePlaceId: string | null | undefined;
  userLat: number | null | undefined;
  userLng: number | null | undefined;
  /** Lugares visitados (dedupe ya hecho por la pantalla). */
  recentPlaces: Place[];
  /** Lugares guardados. */
  savedPlaces: Place[];
};

/** Sheet de dos pasos para proponer una salida: elegir lugar y luego fecha. */
export function ProposePlaceSheet({
  visible,
  onClose,
  onConfirm,
  accessToken,
  cityGooglePlaceId,
  userLat,
  userLng,
  recentPlaces,
  savedPlaces,
}: ProposePlaceSheetProps) {
  const { height: winH } = useWindowDimensions();
  const keyboardInset = useKeyboardBottomInset();
  const windowHeight = Math.max(
    winH,
    Dimensions.get("window").height,
    Dimensions.get("screen").height * 0.4,
    480,
  );

  const [step, setStep] = useState<ProposeStep>("place");
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [placeSearch, setPlaceSearch] = useState("");
  const [placeTab, setPlaceTab] = useState<"recent" | "saved">("recent");

  const {
    places: remoteSearchPlaces,
    loading: remoteSearchLoading,
    error: remoteSearchError,
    reset: resetRemoteSearch,
  } = useGroupPlaceSearch({
    enabled: visible && step === "place" && Boolean(accessToken),
    accessToken,
    query: placeSearch,
    cityGooglePlaceId,
    userLat,
    userLng,
  });

  useEffect(() => {
    if (visible) return;
    setStep("place");
    setSelectedPlace(null);
    setSelectedDate(null);
    setPlaceSearch("");
    setPlaceTab("recent");
    resetRemoteSearch();
  }, [visible, resetRemoteSearch]);

  const placeSearchTrimmed = placeSearch.trim();
  const isPlaceSearchActive = placeSearchTrimmed.length > 0;

  const localPlaceTypeahead = useMemo(() => {
    const q = placeSearchTrimmed.toLowerCase();
    if (!q) return [];
    const seen = new Set<string>();
    const result: Place[] = [];
    for (const p of [...savedPlaces, ...recentPlaces]) {
      const key = p.googlePlaceId ?? p.id;
      if (seen.has(key)) continue;
      if (
        p.name.toLowerCase().includes(q) ||
        p.neighborhood.toLowerCase().includes(q)
      ) {
        seen.add(key);
        result.push(p);
      }
    }
    return result;
  }, [placeSearchTrimmed, recentPlaces, savedPlaces]);

  const placeListData = useMemo(() => {
    if (!isPlaceSearchActive) {
      return placeTab === "recent" ? recentPlaces : savedPlaces;
    }
    if (placeSearchTrimmed.length < 2) {
      return localPlaceTypeahead;
    }
    const seen = new Set<string>();
    const out: Place[] = [];
    for (const p of remoteSearchPlaces) {
      const k = p.googlePlaceId ?? p.id;
      if (!seen.has(k)) {
        seen.add(k);
        out.push(p);
      }
    }
    for (const p of localPlaceTypeahead) {
      const k = p.googlePlaceId ?? p.id;
      if (!seen.has(k)) {
        seen.add(k);
        out.push(p);
      }
    }
    return out;
  }, [
    isPlaceSearchActive,
    placeSearchTrimmed,
    placeTab,
    recentPlaces,
    savedPlaces,
    remoteSearchPlaces,
    localPlaceTypeahead,
  ]);

  const handlePickPlace = (place: Place) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSelectedPlace(place);
    setStep("date");
  };

  const handleBack = () => {
    if (step === "date") {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setStep("place");
    } else {
      onClose();
    }
  };

  const handleConfirm = () => {
    if (!selectedPlace || !selectedDate) return;
    onConfirm(selectedPlace, selectedDate);
  };

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable onPress={onClose} style={styles.backdrop} />
        <View
          style={[
            styles.sheet,
            keyboardInset > 0
              ? {
                  marginBottom: keyboardInset,
                  maxHeight: Math.min(
                    windowHeight * 0.82,
                    windowHeight - keyboardInset - fecaTheme.spacing.lg,
                  ),
                }
              : null,
          ]}
        >
          <View style={styles.sheetHeader}>
            <Pressable onPress={handleBack} style={styles.headerBtn}>
              <Ionicons
                color={fecaTheme.colors.onSurface}
                name={step === "date" ? "chevron-back" : "close"}
                size={20}
              />
            </Pressable>
            <Text style={styles.sheetTitle}>
              {step === "place" ? "Elegir lugar" : "Elegir fecha"}
            </Text>
            <View style={styles.headerBtn} />
          </View>

          {step === "place" ? (
            <>
              <View style={styles.searchRow}>
                <Ionicons color={fecaTheme.colors.muted} name="search" size={16} />
                <TextInput
                  onChangeText={setPlaceSearch}
                  placeholder="Buscar cafés y lugares…"
                  placeholderTextColor={fecaTheme.colors.muted}
                  style={styles.searchInput}
                  value={placeSearch}
                />
                {placeSearch.length > 0 ? (
                  <Pressable onPress={() => setPlaceSearch("")}>
                    <Ionicons color={fecaTheme.colors.muted} name="close-circle" size={16} />
                  </Pressable>
                ) : null}
              </View>

              {isPlaceSearchActive && remoteSearchError ? (
                <Text style={styles.searchHint}>{remoteSearchError}</Text>
              ) : null}

              {!isPlaceSearchActive ? (
                <View style={styles.tabChips}>
                  <Pressable
                    onPress={() => setPlaceTab("recent")}
                    style={[styles.tabChip, placeTab === "recent" && styles.tabChipActive]}
                  >
                    <Ionicons
                      color={placeTab === "recent" ? fecaTheme.colors.onPrimary : fecaTheme.colors.onSurface}
                      name="time-outline"
                      size={14}
                    />
                    <Text style={[styles.tabChipText, placeTab === "recent" && styles.tabChipTextActive]}>
                      Visitados
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setPlaceTab("saved")}
                    style={[styles.tabChip, placeTab === "saved" && styles.tabChipActive]}
                  >
                    <Ionicons
                      color={placeTab === "saved" ? fecaTheme.colors.onPrimary : fecaTheme.colors.onSurface}
                      name="bookmark-outline"
                      size={14}
                    />
                    <Text style={[styles.tabChipText, placeTab === "saved" && styles.tabChipTextActive]}>
                      Ir
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              <FlatList
                alwaysBounceVertical={false}
                bounces={false}
                overScrollMode="never"
                contentContainerStyle={[
                  styles.placeList,
                  keyboardInset > 0
                    ? { paddingBottom: keyboardInset + fecaTheme.spacing.md }
                    : null,
                ]}
                data={placeListData}
                keyExtractor={(p) => p.googlePlaceId ?? p.id}
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={
                  placeListData.length === 0 ? (
                    <Text style={styles.emptyText}>
                      {isPlaceSearchActive
                        ? placeSearchTrimmed.length >= 2 && remoteSearchLoading
                          ? "Buscando…"
                          : placeSearchTrimmed.length >= 2
                            ? "Sin resultados"
                            : localPlaceTypeahead.length === 0
                              ? "Sin coincidencias en visitados ni guardados. Escribe al menos 2 letras para buscar en el mapa."
                              : ""
                        : placeTab === "recent"
                          ? "Todavía no visitaste cafés"
                          : "No tenés lugares guardados"}
                    </Text>
                  ) : null
                }
                ListHeaderComponent={
                  isPlaceSearchActive &&
                  placeSearchTrimmed.length >= 2 &&
                  remoteSearchLoading ? (
                    <View style={styles.searchLoading}>
                      <ActivityIndicator color={fecaTheme.colors.primary} size="small" />
                    </View>
                  ) : null
                }
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => handlePickPlace(item)}
                    style={styles.placeRow}
                  >
                    <View style={[styles.placeDot, { backgroundColor: item.accent }]} />
                    <View style={styles.placeRowInfo}>
                      <Text style={styles.placeRowName}>{item.name}</Text>
                      <Text style={styles.placeRowMeta}>{item.neighborhood}</Text>
                    </View>
                  </Pressable>
                )}
                showsVerticalScrollIndicator={false}
              />
            </>
          ) : selectedPlace ? (
            <ProposePlaceDateStep
              onConfirm={handleConfirm}
              onSelectDate={setSelectedDate}
              selectedDate={selectedDate}
              selectedPlace={selectedPlace}
            />
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: fecaTheme.colors.scrim,
  },
  sheet: {
    backgroundColor: fecaTheme.surfaces.lowest,
    borderTopLeftRadius: fecaTheme.radii.xl,
    borderTopRightRadius: fecaTheme.radii.xl,
    maxHeight: "80%",
    paddingBottom: fecaTheme.spacing.xl,
    paddingTop: fecaTheme.spacing.lg,
    ...fecaTheme.elevation.floating,
  },
  sheetHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  sheetTitle: {
    ...fecaTheme.typography.title,
    color: fecaTheme.colors.onSurface,
  },
  headerBtn: {
    alignItems: "center",
    height: 32,
    justifyContent: "center",
    width: 32,
  },
  searchRow: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.sm,
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    marginHorizontal: fecaTheme.spacing.xl,
    marginTop: fecaTheme.spacing.sm,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  searchInput: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.onSurface,
    flex: 1,
    minHeight: 32,
    padding: 0,
  },
  searchHint: {
    ...fecaTheme.typography.label,
    color: fecaTheme.colors.muted,
    paddingBottom: fecaTheme.spacing.sm,
    paddingHorizontal: fecaTheme.spacing.lg,
  },
  searchLoading: {
    alignItems: "center",
    paddingVertical: fecaTheme.spacing.sm,
  },
  tabChips: {
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    marginTop: fecaTheme.spacing.sm,
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  tabChip: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.pill,
    flexDirection: "row",
    gap: 5,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.xs,
  },
  tabChipActive: {
    backgroundColor: fecaTheme.colors.primary,
  },
  tabChipText: {
    ...fecaTheme.typography.label,
    color: fecaTheme.colors.onSurface,
    fontSize: 13,
  },
  tabChipTextActive: {
    color: fecaTheme.colors.onPrimary,
  },
  placeList: {
    paddingHorizontal: fecaTheme.spacing.xl,
    paddingTop: fecaTheme.spacing.md,
  },
  placeRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    minHeight: 56,
    paddingVertical: fecaTheme.spacing.sm,
  },
  placeDot: {
    borderRadius: fecaTheme.radii.pill,
    height: 20,
    width: 20,
  },
  placeRowInfo: {
    flex: 1,
    gap: 2,
  },
  placeRowName: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 15,
  },
  placeRowMeta: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
  },
  emptyText: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    paddingVertical: fecaTheme.spacing.xl,
    textAlign: "center",
  },
});
