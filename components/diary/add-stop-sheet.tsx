import Ionicons from "@expo/vector-icons/Ionicons";
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { fecaTheme } from "@/theme/feca";
import type { Place } from "@/types/feca";
import type { ApiPlaceAutocompleteItem } from "@/types/places";

const WINDOW_H = Dimensions.get("window").height;
/** El FlatList del sheet necesita altura acotada; sin esto el listado no se renderiza bien. */
const ADD_STOP_LIST_HEIGHT = Math.min(Math.round(WINDOW_H * 0.48), 420);

export type AddStopRow =
  | { kind: "local"; place: Place }
  | { kind: "remote"; item: ApiPlaceAutocompleteItem };

type AddStopSheetProps = {
  visible: boolean;
  search: string;
  rows: AddStopRow[];
  remoteLoading: boolean;
  remoteItems: ApiPlaceAutocompleteItem[] | null;
  /** Si hay lugares propios (guardados/visitados) disponibles para agregar sin buscar. */
  hasLocalCandidates: boolean;
  onChangeSearch: (value: string) => void;
  onClose: () => void;
  onPickLocalPlace: (place: Place) => void;
  onPickRemoteItem: (item: ApiPlaceAutocompleteItem) => void;
};

export function AddStopSheet({
  visible,
  search,
  rows,
  remoteLoading,
  remoteItems,
  hasLocalCandidates,
  onChangeSearch,
  onClose,
  onPickLocalPlace,
  onPickRemoteItem,
}: AddStopSheetProps) {
  const emptyText = (() => {
    const q = search.trim();
    if (remoteLoading && q.length >= 2) {
      return "Buscando…";
    }
    if (q.length >= 2 && !remoteLoading && rows.length === 0) {
      return "Sin resultados en Google ni en FECA.";
    }
    if (q.length > 0 && q.length < 2 && rows.length === 0) {
      return "Sin coincidencias en tus lugares. Escribe 2 letras o más para buscar en Google.";
    }
    if (q.length === 0 && !hasLocalCandidates) {
      return "No hay cafés para agregar (visita o guarda lugares primero).";
    }
    return "Sin resultados.";
  })();

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons color={fecaTheme.colors.onSurface} name="close" size={20} />
            </Pressable>
            <Text style={styles.title}>Agregar parada</Text>
            <View style={styles.closeBtn} />
          </View>

          <View style={styles.searchRow}>
            <Ionicons color={fecaTheme.colors.muted} name="search" size={16} />
            <TextInput
              autoCorrect={false}
              onChangeText={onChangeSearch}
              placeholder="Nombre del café (2+ letras: Google + FECA)"
              placeholderTextColor={fecaTheme.colors.muted}
              style={styles.searchInput}
              value={search}
            />
            {search.length > 0 ? (
              <Pressable onPress={() => onChangeSearch("")}>
                <Ionicons color={fecaTheme.colors.muted} name="close-circle" size={16} />
              </Pressable>
            ) : null}
          </View>

          {remoteLoading && search.trim().length >= 2 && remoteItems === null ? (
            <View style={styles.remoteLoadingBanner}>
              <ActivityIndicator color={fecaTheme.colors.primary} size="small" />
              <Text style={styles.remoteLoadingText}>Buscando en Google…</Text>
            </View>
          ) : null}

          <FlatList
            alwaysBounceVertical={false}
            bounces={false}
            overScrollMode="never"
            contentContainerStyle={styles.list}
            data={rows}
            keyExtractor={(row) =>
              row.kind === "local" ? `l-${row.place.id}` : `r-${row.item.id}`
            }
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<Text style={styles.emptyText}>{emptyText}</Text>}
            renderItem={({ item: row }) =>
              row.kind === "local" ? (
                <Pressable
                  onPress={() => onPickLocalPlace(row.place)}
                  style={styles.row}
                >
                  <View style={[styles.placeDot, { backgroundColor: row.place.accent }]} />
                  <View style={styles.placeInfo}>
                    <Text style={styles.placeName}>{row.place.name}</Text>
                    <Text style={styles.placeMeta}>
                      {row.place.neighborhood}
                      {row.place.city ? ` · ${row.place.city}` : ""}
                    </Text>
                  </View>
                  <Ionicons color={fecaTheme.colors.primary} name="add-circle" size={22} />
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => onPickRemoteItem(row.item)}
                  style={styles.row}
                >
                  <View style={[styles.placeDot, { backgroundColor: fecaTheme.colors.primary }]} />
                  <View style={styles.placeInfo}>
                    <Text style={styles.placeName}>{row.item.name}</Text>
                    <Text numberOfLines={2} style={styles.placeMeta}>
                      {row.item.address || row.item.city || "Google Places"}
                    </Text>
                    {row.item.alreadyInFeca ? (
                      <Text style={styles.inFecaHint}>En FECA</Text>
                    ) : null}
                  </View>
                  <Ionicons color={fecaTheme.colors.primary} name="add-circle" size={22} />
                </Pressable>
              )
            }
            showsVerticalScrollIndicator={false}
            style={styles.flatList}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    backgroundColor: fecaTheme.colors.scrim,
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: fecaTheme.surfaces.lowest,
    borderTopLeftRadius: fecaTheme.radii.xl,
    borderTopRightRadius: fecaTheme.radii.xl,
    maxHeight: Math.round(WINDOW_H * 0.88),
    paddingBottom: fecaTheme.spacing.xl,
    paddingTop: fecaTheme.spacing.lg,
    ...fecaTheme.elevation.floating,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  title: {
    ...fecaTheme.typography.title,
    color: fecaTheme.colors.onSurface,
  },
  closeBtn: {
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
    marginTop: fecaTheme.spacing.md,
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
  remoteLoadingBanner: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    justifyContent: "center",
    paddingVertical: fecaTheme.spacing.sm,
  },
  remoteLoadingText: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
  },
  flatList: {
    height: ADD_STOP_LIST_HEIGHT,
    marginTop: fecaTheme.spacing.sm,
  },
  list: {
    paddingHorizontal: fecaTheme.spacing.xl,
    paddingTop: fecaTheme.spacing.md,
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    minHeight: 56,
    paddingVertical: fecaTheme.spacing.sm,
  },
  placeDot: {
    borderRadius: fecaTheme.radii.pill,
    height: 16,
    width: 16,
  },
  placeInfo: {
    flex: 1,
    gap: 2,
  },
  placeName: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 15,
  },
  placeMeta: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
  },
  inFecaHint: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.secondary,
    marginTop: 2,
  },
  emptyText: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    paddingVertical: fecaTheme.spacing.xl,
    textAlign: "center",
  },
});
