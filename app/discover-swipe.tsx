import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  SwipePlaceCard,
  type SwipeCommitDecision,
  type SwipePlaceCardHandle,
} from "@/components/discover/swipe-place-card";
import { fetchNearbyPlaces } from "@/lib/api/places";
import {
  clearSwipePassedIds,
  getSwipeLikedIds,
  getSwipePassedIds,
  recordSwipeLike,
  recordSwipePass,
} from "@/lib/discover/swipe-feedback-storage";
import { nearbyPlaceContextLine } from "@/lib/places/nearby-place-context-line";
import { useAuth } from "@/providers/auth-provider";
import { fecaTheme, hexToRgba } from "@/theme/feca";
import type { NearbyPlace } from "@/types/places";

const DECK_LIMIT = 20;

function shuffleInPlace<T>(arr: T[]) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = t;
  }
}

export default function DiscoverSwipeScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const accessToken = session?.accessToken;
  const lat = session?.user.lat;
  const lng = session?.user.lng;

  const [deck, setDeck] = useState<NearbyPlace[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cardRef = useRef<SwipePlaceCardHandle>(null);

  const loadDeck = useCallback(async () => {
    if (!accessToken) {
      setDeck([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setIndex(0);
    try {
      const [liked, passed] = await Promise.all([
        getSwipeLikedIds(),
        getSwipePassedIds(),
      ]);
      const rows = await fetchNearbyPlaces({
        accessToken,
        lat: lat ?? undefined,
        lng: lng ?? undefined,
        limit: DECK_LIMIT,
        origin: "discover_swipe",
        rotate: Date.now(),
      });
      const filtered = rows.filter((p) => {
        const id = p.googlePlaceId;
        return !liked.has(id) && !passed.has(id);
      });
      shuffleInPlace(filtered);
      setDeck(filtered);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar");
      setDeck([]);
    } finally {
      setLoading(false);
    }
  }, [accessToken, lat, lng]);

  useEffect(() => {
    void loadDeck();
  }, [loadDeck]);

  const current = index < deck.length ? (deck[index] ?? null) : null;
  const contextLine = useMemo(
    () => (current ? nearbyPlaceContextLine(current) : null),
    [current],
  );

  const handleCommitted = useCallback(
    async (decision: SwipeCommitDecision, placeId: string) => {
      if (decision === "like") {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        await recordSwipeLike(placeId);
      } else {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        await recordSwipePass(placeId);
      }
      setIndex((i) => i + 1);
    },
    [],
  );

  const onCommittedForCard = useCallback(
    (decision: SwipeCommitDecision) => {
      const id = current?.googlePlaceId;
      if (!id) {
        return;
      }
      void handleCommitted(decision, id);
    },
    [current?.googlePlaceId, handleCommitted],
  );

  const onPassFromButton = useCallback(() => {
    cardRef.current?.trigger("pass");
  }, []);

  const onLikeFromButton = useCallback(() => {
    cardRef.current?.trigger("like");
  }, []);

  const finished = !loading && !error && deck.length > 0 && index >= deck.length;
  const canSwipe = Boolean(current);
  const deckPositionLabel = useMemo(() => {
    if (!deck.length) {
      return null;
    }
    return `${index + 1} / ${deck.length}`;
  }, [deck.length, index]);

  const openPlace = useCallback(() => {
    if (current) {
      router.push(`/place/${current.googlePlaceId}`);
    }
  }, [current]);

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom + 16 }]}>
      {!accessToken ? (
        <Text style={styles.muted}>Iniciá sesión para usar el match.</Text>
      ) : loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={fecaTheme.colors.primary} size="large" />
          <Text style={styles.muted}>Buscando lugares cerca…</Text>
        </View>
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : deck.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.title}>No hay más sugerencias</Text>
          <Text style={styles.muted}>
            Podés limpiar los “no” de esta sesión para volver a ver opciones, o probá
            más tarde.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={async () => {
              await clearSwipePassedIds();
              void loadDeck();
            }}
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.secondaryBtnLabel}>Ver de nuevo (solo “no”)</Text>
          </Pressable>
        </View>
      ) : finished ? (
        <View style={styles.center}>
          <Text style={styles.title}>Listo por ahora</Text>
          <Text style={styles.muted}>
            Pasaste por todo el mazo. Cargá otra tanda o volvé más tarde.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void loadDeck()}
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.secondaryBtnLabel}>Cargar otra tanda</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={async () => {
              await clearSwipePassedIds();
              void loadDeck();
            }}
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.secondaryBtnLabel}>Limpiar “no” y recargar</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.deckHeader}>
            {deckPositionLabel ? (
              <Text accessibilityLiveRegion="polite" style={styles.counter}>
                {deckPositionLabel}
                <Text style={styles.counterSep}> · </Text>
                <Text style={styles.counterHint}>
                  deslizá o usá los botones
                </Text>
              </Text>
            ) : null}
          </View>

          {current ? (
            <SwipePlaceCard
              key={current.googlePlaceId}
              ref={cardRef}
              contextLine={contextLine}
              onCommitted={onCommittedForCard}
              onOpenPlace={openPlace}
              place={current}
            />
          ) : null}

          <Text style={styles.hint}>Los favoritos se guardan en este dispositivo.</Text>

          <View style={styles.actions}>
            <Pressable
              accessibilityLabel="No me interesa"
              accessibilityRole="button"
              disabled={!canSwipe}
              onPress={onPassFromButton}
              style={({ pressed }) => [
                styles.circleBtn,
                styles.passBtn,
                pressed && canSwipe && styles.pressed,
              ]}
            >
              <Ionicons color={fecaTheme.colors.secondary} name="close" size={34} />
            </Pressable>
            <Pressable
              accessibilityLabel="Me gusta"
              accessibilityRole="button"
              disabled={!canSwipe}
              onPress={onLikeFromButton}
              style={({ pressed }) => [
                styles.circleBtn,
                styles.likeBtn,
                pressed && canSwipe && styles.pressed,
              ]}
            >
              <Ionicons color={fecaTheme.colors.openStatus} name="heart" size={30} />
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: fecaTheme.colors.background,
    flex: 1,
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingTop: fecaTheme.spacing.sm,
  },
  center: {
    alignItems: "center",
    flex: 1,
    gap: fecaTheme.spacing.md,
    justifyContent: "center",
    paddingVertical: fecaTheme.spacing.xl,
  },
  deckHeader: {
    marginBottom: fecaTheme.spacing.sm,
    width: "100%",
  },
  counter: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurfaceVariant,
    fontVariant: ["tabular-nums"],
    textAlign: "center",
  },
  counterSep: {
    color: fecaTheme.colors.iconSubtle,
  },
  counterHint: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    fontVariant: [],
  },
  title: {
    ...fecaTheme.typography.title,
    color: fecaTheme.colors.onSurface,
    textAlign: "center",
  },
  muted: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    textAlign: "center",
  },
  error: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.secondary,
    textAlign: "center",
  },
  hint: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    marginTop: fecaTheme.spacing.md,
    maxWidth: 340,
  },
  actions: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.xxl,
    justifyContent: "center",
    marginTop: fecaTheme.spacing.lg,
  },
  circleBtn: {
    alignItems: "center",
    borderRadius: 40,
    height: 80,
    justifyContent: "center",
    width: 80,
  },
  passBtn: {
    backgroundColor: hexToRgba(fecaTheme.colors.secondary, 0.12),
    borderColor: hexToRgba(fecaTheme.colors.secondary, 0.25),
    borderWidth: 1,
  },
  likeBtn: {
    backgroundColor: hexToRgba(fecaTheme.colors.openStatus, 0.14),
    borderColor: hexToRgba(fecaTheme.colors.openStatus, 0.28),
    borderWidth: 1,
  },
  secondaryBtn: {
    alignSelf: "center",
    marginTop: fecaTheme.spacing.sm,
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingVertical: fecaTheme.spacing.sm,
  },
  secondaryBtnLabel: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.primary,
    fontSize: 15,
  },
  pressed: {
    transform: [{ scale: fecaTheme.interaction.pressScale }],
  },
});
