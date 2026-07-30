import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { FecaRecommendedBadge } from "@/components/places/feca-recommended-badge";
import { haversineKm } from "@/lib/geo/distance";
import {
  type NearbyContextTone,
  type NearbyPlaceContextDisplay,
  nearbyPlaceContextDisplay,
  nearbyPlaceContextLine,
} from "@/lib/places/nearby-place-context-line";
import { useAuth } from "@/providers/auth-provider";
import { fecaTheme } from "@/theme/feca";
import type { NearbyPlace } from "@/types/places";

type NearbyPlaceCardProps = {
  place: NearbyPlace;
  onAdminCurationPress?: () => void;
  onPress?: () => void;
};

function contextToneToStyle(tone: NearbyContextTone) {
  switch (tone) {
    case "hours":
      return styles.contextEmphasisHours;
    case "social":
      return styles.contextEmphasisSocial;
    case "self":
      return styles.contextEmphasisSelf;
    default:
      return styles.contextEmphasisHint;
  }
}

function contextEmphasisStyle(context: NearbyPlaceContextDisplay) {
  if (context.tone === "self") {
    return styles.contextEmphasisSelf;
  }
  const openAccent =
    context.openNow &&
    (context.tone === "hours" ||
      (context.tone === "hint" && /abierto ahora/i.test(context.emphasis)));
  if (openAccent) {
    return styles.contextEmphasisOpenNow;
  }
  return contextToneToStyle(context.tone);
}

function barrioLine(address: string) {
  const first = address.split(",")[0]?.trim();
  return first && first.length > 0 ? first : address;
}

export function NearbyPlaceCard({
  onAdminCurationPress,
  onPress,
  place,
}: NearbyPlaceCardProps) {
  const { session } = useAuth();
  const userLat = session?.user.lat;
  const userLng = session?.user.lng;

  const distanceKm =
    userLat != null && userLng != null
      ? haversineKm(
          { lat: userLat, lng: userLng },
          { lat: place.lat, lng: place.lng },
        )
      : null;

  const handlePress =
    onPress ?? (() => router.push(`/place/${place.googlePlaceId}`));

  const metaLine =
    distanceKm != null
      ? `${barrioLine(place.address)} · ${distanceKm < 10 ? distanceKm.toFixed(1) : Math.round(distanceKm)} km`
      : barrioLine(place.address);

  const context = nearbyPlaceContextDisplay(place);
  const contextA11y = nearbyPlaceContextLine(place);

  return (
    <Pressable
      accessibilityLabel={
        contextA11y ? `${place.name}. ${metaLine}. ${contextA11y}` : `${place.name}. ${metaLine}`
      }
      accessibilityRole="button"
      onPress={handlePress}
      style={styles.outer}
    >
      <View style={styles.card}>
        <View style={styles.imageWrap}>
          {place.photoUrl ? (
            <Image
              contentFit="cover"
              source={{ uri: place.photoUrl }}
              style={styles.image}
            />
          ) : (
            <View style={[styles.image, styles.imageFallback]}>
              <Ionicons
                color={fecaTheme.colors.muted}
                name="cafe-outline"
                size={32}
              />
            </View>
          )}
          {place.fecaRecommendedBadge ? (
            <View style={styles.recommendedBadgeWrap}>
              <FecaRecommendedBadge label={place.fecaRecommendedBadge} />
            </View>
          ) : null}
        </View>
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text numberOfLines={2} style={styles.name}>
              {place.name}
            </Text>
            {place.rating != null ? (
              <View style={styles.ratingBadge}>
                <Ionicons
                  color={fecaTheme.colors.onSurface}
                  name="star"
                  size={11}
                />
                <Text style={styles.ratingText}>
                  {place.rating.toFixed(1)}
                </Text>
              </View>
            ) : null}
          </View>
          <Text numberOfLines={1} style={styles.address}>
            {metaLine}
          </Text>
          {context ? (
            <Text numberOfLines={1} style={styles.contextRow}>
              <Text style={contextEmphasisStyle(context)}>{context.emphasis}</Text>
              {context.rest ? (
                <>
                  <Text style={styles.contextSep}> · </Text>
                  <Text style={styles.contextRest}>{context.rest}</Text>
                </>
              ) : null}
            </Text>
          ) : null}
          {session?.user.isAdmin === true && onAdminCurationPress ? (
            <Pressable
              accessibilityRole="button"
              onPress={onAdminCurationPress}
              style={({ pressed }) => [
                styles.adminButton,
                pressed && styles.adminButtonPressed,
              ]}
            >
              <Ionicons
                color={fecaTheme.colors.primary}
                name="sparkles-outline"
                size={16}
              />
              <Text style={styles.adminButtonText}>Agregar a curación</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  outer: {
    backgroundColor: fecaTheme.surfaces.lowest,
    borderRadius: fecaTheme.radii.carouselEditorial,
    ...fecaTheme.elevation.ambient,
  },
  card: {
    borderRadius: fecaTheme.radii.carouselEditorial,
    overflow: "hidden",
  },
  imageWrap: {
    borderBottomLeftRadius: fecaTheme.radii.carouselEditorialPill,
    borderBottomRightRadius: fecaTheme.radii.carouselEditorialPill,
    borderTopLeftRadius: fecaTheme.radii.carouselEditorial,
    borderTopRightRadius: fecaTheme.radii.carouselEditorial,
    overflow: "hidden",
    position: "relative",
    width: "100%",
  },
  image: {
    ...fecaTheme.outlines.photoOnLightUi,
    height: 168,
    width: "100%",
  },
  imageFallback: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.high,
    justifyContent: "center",
  },
  recommendedBadgeWrap: {
    left: fecaTheme.spacing.sm,
    position: "absolute",
    top: fecaTheme.spacing.sm,
  },
  body: {
    gap: fecaTheme.spacing.xs,
    paddingBottom: fecaTheme.spacing.lg,
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingTop: fecaTheme.spacing.md,
  },
  titleRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    justifyContent: "space-between",
  },
  name: {
    color: fecaTheme.colors.onSurface,
    flex: 1,
    fontFamily: "Newsreader_700Bold_Italic",
    fontSize: 20,
    lineHeight: 26,
  },
  ratingBadge: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.openStatusSoft,
    borderRadius: fecaTheme.radii.pill,
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: fecaTheme.spacing.sm,
    paddingVertical: 5,
  },
  ratingText: {
    ...fecaTheme.typography.tabularNums,
    color: fecaTheme.colors.onSurface,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 12,
  },
  address: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    fontFamily: "PlusJakartaSans_500Medium",
    fontSize: 12,
    lineHeight: 17,
  },
  contextRow: {
    flexShrink: 1,
    marginTop: 2,
  },
  contextEmphasisHours: {
    ...fecaTheme.typography.tabularNums,
    color: fecaTheme.colors.onSurface,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 13,
    lineHeight: 18,
  },
  contextEmphasisOpenNow: {
    ...fecaTheme.typography.tabularNums,
    color: fecaTheme.colors.openStatus,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 13,
    lineHeight: 18,
  },
  contextEmphasisSelf: {
    ...fecaTheme.typography.tabularNums,
    color: fecaTheme.colors.secondary,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 13,
    lineHeight: 18,
  },
  contextEmphasisSocial: {
    color: fecaTheme.colors.secondary,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 13,
    lineHeight: 18,
  },
  contextEmphasisHint: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurfaceVariant,
    fontSize: 12,
    lineHeight: 17,
  },
  contextSep: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    fontSize: 12,
  },
  contextRest: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurfaceVariant,
    fontSize: 12,
    lineHeight: 17,
  },
  adminButton: {
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.pill,
    flexDirection: "row",
    gap: fecaTheme.spacing.xxs,
    marginTop: fecaTheme.spacing.xs,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.xs,
  },
  adminButtonPressed: {
    opacity: 0.85,
  },
  adminButtonText: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.primary,
    fontFamily: "PlusJakartaSans_600SemiBold",
  },
});
