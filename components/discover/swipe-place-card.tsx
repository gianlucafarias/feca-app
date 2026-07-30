import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
} from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector, Pressable } from "react-native-gesture-handler";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { fecaTheme, hexToRgba } from "@/theme/feca";
import type { NearbyPlace } from "@/types/places";

export type SwipeCommitDecision = "like" | "pass";

export type SwipePlaceCardHandle = {
  trigger: (decision: SwipeCommitDecision) => void;
};

type SwipePlaceCardProps = {
  place: NearbyPlace;
  contextLine: string | null;
  onOpenPlace: () => void;
  onCommitted: (decision: SwipeCommitDecision) => void;
};

const SWIPE_COMMIT_PX = 96;
const FLY_MS = 220;

function springBackConfig() {
  return {
    damping: 22,
    stiffness: 260,
    mass: 0.8,
  };
}

export const SwipePlaceCard = forwardRef<
  SwipePlaceCardHandle,
  SwipePlaceCardProps
>(function SwipePlaceCard({ place, contextLine, onOpenPlace, onCommitted }, ref) {
  const { width: windowWidth } = useWindowDimensions();
  const widthSv = useSharedValue(windowWidth);
  const tx = useSharedValue(0);

  useEffect(() => {
    widthSv.value = windowWidth;
  }, [windowWidth, widthSv]);

  useEffect(() => {
    tx.value = 0;
  }, [place.googlePlaceId, tx]);

  const flyOff = useCallback(
    (decision: SwipeCommitDecision) => {
      const w = widthSv.value;
      const dir = decision === "like" ? 1 : -1;
      tx.value = withTiming(
        dir * w * 1.22,
        { duration: FLY_MS, easing: Easing.out(Easing.cubic) },
        (finished) => {
          if (finished) {
            runOnJS(onCommitted)(decision);
          }
        },
      );
    },
    [onCommitted, tx, widthSv],
  );

  useImperativeHandle(
    ref,
    () => ({
      trigger: (decision) => {
        flyOff(decision);
      },
    }),
    [flyOff],
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-14, 14])
        .failOffsetY([-14, 14])
        .onUpdate((e) => {
          tx.value = e.translationX;
        })
        .onEnd(() => {
          const w = widthSv.value;
          if (tx.value > SWIPE_COMMIT_PX) {
            tx.value = withTiming(
              w * 1.22,
              { duration: FLY_MS, easing: Easing.out(Easing.cubic) },
              (finished) => {
                if (finished) {
                  runOnJS(onCommitted)("like");
                }
              },
            );
          } else if (tx.value < -SWIPE_COMMIT_PX) {
            tx.value = withTiming(
              -w * 1.22,
              { duration: FLY_MS, easing: Easing.out(Easing.cubic) },
              (finished) => {
                if (finished) {
                  runOnJS(onCommitted)("pass");
                }
              },
            );
          } else {
            tx.value = withSpring(0, springBackConfig());
          }
        }),
    [onCommitted, tx, widthSv],
  );

  const cardStyle = useAnimatedStyle(() => {
    const w = widthSv.value;
    const rotate = interpolate(
      tx.value,
      [-w * 0.5, 0, w * 0.5],
      [-6, 0, 6],
      Extrapolation.CLAMP,
    );
    return {
      transform: [{ translateX: tx.value }, { rotate: `${rotate}deg` }],
    };
  });

  const passTintStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      tx.value,
      [-120, -24, 0],
      [0.14, 0.05, 0],
      Extrapolation.CLAMP,
    ),
  }));

  const likeTintStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      tx.value,
      [0, 24, 120],
      [0, 0.05, 0.12],
      Extrapolation.CLAMP,
    ),
  }));

  const r = fecaTheme.radii.carouselEditorial;
  const innerImageRadius = r - fecaTheme.spacing.sm;

  return (
    <GestureDetector gesture={pan}>
      <Animated.View accessibilityRole="none" style={[styles.cardWrap, cardStyle]}>
        <View style={[styles.card, fecaTheme.elevation.ambient, { borderRadius: r }]}>
          <View style={[styles.imageShell, { borderTopLeftRadius: r, borderTopRightRadius: r }]}>
            {place.photoUrl ? (
              <Image
                contentFit="cover"
                source={{ uri: place.photoUrl }}
                style={[
                  styles.image,
                  { borderTopLeftRadius: innerImageRadius, borderTopRightRadius: innerImageRadius },
                  fecaTheme.outlines.photoOnLightUi,
                ]}
              />
            ) : (
              <View
                style={[
                  styles.image,
                  styles.imageFallback,
                  { borderTopLeftRadius: innerImageRadius, borderTopRightRadius: innerImageRadius },
                ]}
              >
                <Ionicons color={fecaTheme.colors.muted} name="cafe-outline" size={48} />
              </View>
            )}
            <Animated.View
              pointerEvents="none"
              style={[styles.edgeTint, styles.edgeTintPass, passTintStyle]}
            />
            <Animated.View
              pointerEvents="none"
              style={[styles.edgeTint, styles.edgeTintLike, likeTintStyle]}
            />
          </View>

          <View style={[styles.body, { borderBottomLeftRadius: r, borderBottomRightRadius: r }]}>
            <Text numberOfLines={2} style={styles.placeName}>
              {place.name}
            </Text>
            <Text numberOfLines={2} style={styles.address}>
              {place.address}
            </Text>
            {contextLine ? (
              <Text numberOfLines={2} style={styles.context}>
                {contextLine}
              </Text>
            ) : null}
            <Pressable
              accessibilityLabel="Abrir ficha del lugar"
              accessibilityRole="button"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={onOpenPlace}
              style={({ pressed }) => [
                styles.fichaRow,
                pressed && { transform: [{ scale: fecaTheme.interaction.pressScale }] },
              ]}
            >
              <Text style={styles.fichaLabel}>Ver ficha</Text>
              <Ionicons color={fecaTheme.colors.primary} name="chevron-forward" size={18} />
            </Pressable>
          </View>
        </View>
      </Animated.View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  cardWrap: {
    width: "100%",
  },
  card: {
    backgroundColor: fecaTheme.surfaces.lowest,
    overflow: "hidden",
  },
  imageShell: {
    backgroundColor: fecaTheme.surfaces.high,
    overflow: "hidden",
    paddingHorizontal: fecaTheme.spacing.sm,
    paddingTop: fecaTheme.spacing.sm,
    position: "relative",
  },
  edgeTint: {
    bottom: 0,
    position: "absolute",
    top: 0,
    width: "40%",
    zIndex: 2,
  },
  edgeTintPass: {
    backgroundColor: hexToRgba(fecaTheme.colors.secondary, 1),
    left: 0,
  },
  edgeTintLike: {
    backgroundColor: hexToRgba(fecaTheme.colors.openStatus, 1),
    right: 0,
  },
  image: {
    height: 248,
    width: "100%",
  },
  imageFallback: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.high,
    justifyContent: "center",
  },
  body: {
    gap: fecaTheme.spacing.xs,
    paddingBottom: fecaTheme.spacing.lg,
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingTop: fecaTheme.spacing.md,
  },
  placeName: {
    color: fecaTheme.colors.onSurface,
    fontFamily: "Newsreader_700Bold_Italic",
    fontSize: 22,
    lineHeight: 26,
  },
  address: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
  },
  context: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurfaceVariant,
    marginTop: 2,
  },
  fichaRow: {
    alignItems: "center",
    alignSelf: "flex-start",
    flexDirection: "row",
    gap: 2,
    marginTop: fecaTheme.spacing.sm,
    minHeight: 44,
    paddingVertical: fecaTheme.spacing.xs,
  },
  fichaLabel: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.primary,
    fontSize: 15,
  },
});
