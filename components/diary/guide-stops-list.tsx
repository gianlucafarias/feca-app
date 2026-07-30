import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { EmptyState } from "@/components/ui/empty-state";
import {
  formatPlaceCategoryLine,
  guideUi,
} from "@/lib/diary/guide-ui";
import { fecaTheme } from "@/theme/feca";
import type { Place } from "@/types/feca";

type GuideStopsListProps = {
  places: Place[];
  placeNotes?: Record<string, string>;
  onPressMap?: () => void;
  onPressPlace: (place: Place) => void;
  onPressSavePlace: (place: Place) => void;
};

export function GuideStopsList({
  places,
  placeNotes,
  onPressMap,
  onPressPlace,
  onPressSavePlace,
}: GuideStopsListProps) {
  if (places.length === 0) {
    return (
      <EmptyState
        description="Toca «Agregar parada» para sumar cafés a esta guía."
        icon="cafe-outline"
        title="Guía vacía"
      />
    );
  }

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.heading}>Paradas</Text>
        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          onPress={onPressMap}
          style={({ pressed }) => [styles.mapLink, pressed && styles.pressed]}
        >
          <Ionicons color={guideUi.accent} name="map-outline" size={16} />
          <Text style={styles.mapLinkText}>Ver en mapa</Text>
        </Pressable>
      </View>

      <View style={styles.timeline}>
        {places.map((place, index) => {
          const note = placeNotes?.[place.id]?.trim();
          const teaser = note || place.signature || place.note || "";
          const address = [place.neighborhood, place.city].filter(Boolean).join(", ");
          const isLast = index === places.length - 1;

          return (
            <View key={place.id} style={styles.stopRow}>
              <View style={styles.railCol}>
                <View style={styles.stepCircle}>
                  <Text style={styles.stepNumber}>{index + 1}</Text>
                </View>
                {!isLast ? <View style={styles.railLine} /> : null}
              </View>

              <View style={styles.stopCard}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onPressPlace(place)}
                  style={({ pressed }) => [styles.stopMain, pressed && styles.pressed]}
                >
                  {place.photoUrl ? (
                    <Image
                      accessibilityIgnoresInvertColors
                      contentFit="cover"
                      source={{ uri: place.photoUrl }}
                      style={styles.photo}
                    />
                  ) : (
                    <View style={[styles.photo, { backgroundColor: place.accentSoft }]} />
                  )}

                  <View style={styles.stopBody}>
                    <View style={styles.nameRow}>
                      <Text numberOfLines={1} style={styles.placeName}>
                        {place.name}
                      </Text>
                      <Ionicons color={guideUi.accent} name="star" size={14} />
                    </View>
                    <Text numberOfLines={1} style={styles.categoryLine}>
                      {formatPlaceCategoryLine(place.categories)}
                    </Text>
                    {address ? (
                      <View style={styles.addressRow}>
                        <Ionicons
                          color={fecaTheme.colors.muted}
                          name="location-outline"
                          size={12}
                        />
                        <Text numberOfLines={1} style={styles.address}>
                          {address}
                        </Text>
                      </View>
                    ) : null}
                    {teaser ? (
                      <Text numberOfLines={2} style={styles.teaser}>
                        {teaser}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>

                <Pressable
                  accessibilityLabel={`Guardar ${place.name}`}
                  accessibilityRole="button"
                  hitSlop={10}
                  onPress={() => onPressSavePlace(place)}
                  style={({ pressed }) => [styles.bookmarkBtn, pressed && styles.pressed]}
                >
                  <Ionicons
                    color={fecaTheme.colors.muted}
                    name="bookmark-outline"
                    size={20}
                  />
                </Pressable>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: fecaTheme.spacing.md,
  },
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  heading: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 18,
  },
  mapLink: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
  },
  mapLinkText: {
    ...fecaTheme.typography.meta,
    color: guideUi.accent,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 14,
  },
  pressed: {
    opacity: 0.88,
  },
  timeline: {
    gap: fecaTheme.spacing.lg,
  },
  stopRow: {
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
  },
  railCol: {
    alignItems: "center",
    width: 28,
  },
  stepCircle: {
    alignItems: "center",
    backgroundColor: guideUi.stepFill,
    borderRadius: fecaTheme.radii.pill,
    height: 28,
    justifyContent: "center",
    width: 28,
  },
  stepNumber: {
    color: fecaTheme.colors.onPrimary,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 13,
    lineHeight: 16,
  },
  railLine: {
    borderColor: guideUi.timeline,
    borderRadius: 2,
    borderStyle: "dashed",
    borderWidth: 1,
    flex: 1,
    marginTop: 4,
    minHeight: 48,
    width: 0,
  },
  stopCard: {
    alignItems: "flex-start",
    backgroundColor: guideUi.cardWhite,
    borderRadius: fecaTheme.radii.md,
    flex: 1,
    flexDirection: "row",
    minWidth: 0,
    paddingRight: fecaTheme.spacing.xs,
    ...fecaTheme.elevation.ambient,
  },
  stopMain: {
    flex: 1,
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    minWidth: 0,
    padding: fecaTheme.spacing.sm,
  },
  photo: {
    ...fecaTheme.outlines.photoOnLightUi,
    borderRadius: fecaTheme.radii.sm,
    height: 72,
    width: 72,
  },
  stopBody: {
    flex: 1,
    gap: 3,
    minWidth: 0,
    paddingVertical: 2,
  },
  nameRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
  },
  placeName: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    flex: 1,
    fontSize: 15,
  },
  categoryLine: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    fontSize: 12,
  },
  addressRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
  },
  address: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    flex: 1,
    fontSize: 11,
  },
  teaser: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurfaceVariant,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  bookmarkBtn: {
    alignSelf: "center",
    padding: fecaTheme.spacing.sm,
  },
});
