import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "@react-navigation/native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AddToDiarySheet } from "@/components/ui/add-to-diary-sheet";
import { AddToPlanSheet } from "@/components/ui/add-to-plan-sheet";
import { PlaceCurationSheet } from "@/components/admin/place-curation-sheet";
import { SaveToListSheet } from "@/components/ui/save-to-list-sheet";
import { HeaderGlassButton } from "@/components/ui/stack-screen-header";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { PageBackground } from "@/components/ui/page-background";
import { listCurations } from "@/lib/api/admin-curations";
import { fetchPlaceDetail, resolveGooglePlace } from "@/lib/api/places";
import { recordRecentPlaceViewFromDetail } from "@/lib/recent-place-views";
import { fetchPlaceSaved } from "@/lib/api/saved";
import { formatRelativeVisitTime } from "@/lib/format";
import { formatOpeningHours } from "@/lib/places/format-opening-hours";
import { normalizeOpeningChip } from "@/lib/places/format-opening-chip";
import { useAuth } from "@/providers/auth-provider";
import { fecaTheme, hexToRgba } from "@/theme/feca";
import type { ApiPlaceCuration } from "@/types/api";
import type { FecaPlaceReview, PlaceDetail } from "@/types/places";

function ReviewStars({ rating }: { rating: number }) {
  const rounded = Math.round(rating);
  return (
    <View style={styles.reviewStars}>
      {Array.from({ length: 5 }, (_, i) => (
        <Ionicons
          key={i}
          color={
            i < rounded
              ? fecaTheme.colors.secondary
              : fecaTheme.colors.iconSubtle
          }
          name={i < rounded ? "star" : "star-outline"}
          size={14}
        />
      ))}
    </View>
  );
}

function FecaReviewCard({ review }: { review: FecaPlaceReview }) {
  const when =
    review.relativeTime ?? formatRelativeVisitTime(review.visitedAt);
  return (
    <View style={styles.reviewCard}>
      <View style={styles.reviewHeader}>
        <View style={styles.reviewAvatar}>
          <Text style={styles.reviewAvatarText}>
            {review.userDisplayName.charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={styles.reviewHeaderText}>
          <Text numberOfLines={1} style={styles.reviewAuthor}>
            {review.userDisplayName}
          </Text>
          <Text style={styles.reviewTime}>{when}</Text>
        </View>
        <ReviewStars rating={review.rating} />
      </View>
      {review.note ? (
        <Text style={styles.reviewText}>{review.note}</Text>
      ) : null}
    </View>
  );
}

const CATEGORY_LABELS: Record<string, string> = {
  cafe: "Café",
  coffee_shop: "Café",
  restaurant: "Restaurante",
  bakery: "Panadería",
  bar: "Bar",
  meal_takeaway: "Para llevar",
  brunch_restaurant: "Brunch",
  breakfast_restaurant: "Desayunos",
  dessert_shop: "Postres",
  tea_house: "Té",
  ice_cream_shop: "Heladería",
  wine_bar: "Vinos",
};

/** Etiquetas de categoría legibles (máx. 3, sin duplicados) para chips bajo el título. */
function placeCategoryLabels(place: PlaceDetail): string[] {
  const out: string[] = [];
  const candidates = [place.primaryType, ...(place.types ?? [])];
  for (const type of candidates) {
    if (!type) continue;
    const label = CATEGORY_LABELS[type];
    if (label && !out.includes(label)) {
      out.push(label);
    }
    if (out.length >= 3) break;
  }
  return out;
}

type OpenStatus = { label: string; isOpenNow: boolean } | null;

/** Texto y estado del pill de apertura, normalizando el chip del backend. */
function placeOpenStatus(place: PlaceDetail): OpenStatus {
  const raw = place.openingChip?.trim();
  if (raw) {
    const label = normalizeOpeningChip(raw);
    return { label, isOpenNow: place.openNow === true || /abierto/i.test(label) };
  }
  if (place.openNow == null) return null;
  return place.openNow
    ? { label: "Abierto ahora", isOpenNow: true }
    : { label: "Cerrado ahora", isOpenNow: false };
}

function buildGoogleMapsUrl(place: PlaceDetail): string | null {
  const directUrl = place.googleMapsUri?.trim();
  if (directUrl) return directUrl;

  const query = [place.name, place.address].filter(Boolean).join(" ").trim();
  const googlePlaceId = place.googlePlaceId?.trim();
  if (googlePlaceId) {
    const params = new URLSearchParams({
      api: "1",
      query: query || googlePlaceId,
      query_place_id: googlePlaceId,
    });
    return `https://www.google.com/maps/search/?${params.toString()}`;
  }

  if (
    Number.isFinite(place.lat) &&
    Number.isFinite(place.lng) &&
    (place.lat !== 0 || place.lng !== 0)
  ) {
    const params = new URLSearchParams({
      api: "1",
      query: `${place.lat},${place.lng}`,
    });
    return `https://www.google.com/maps/search/?${params.toString()}`;
  }

  if (query) {
    const params = new URLSearchParams({ api: "1", query });
    return `https://www.google.com/maps/search/?${params.toString()}`;
  }

  return null;
}

export default function PlaceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const accessToken = session?.accessToken;
  const insets = useSafeAreaInsets();

  const [place, setPlace] = useState<PlaceDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resolvedPlaceId, setResolvedPlaceId] = useState<string | null>(null);
  const [apiSaved, setApiSaved] = useState<boolean | null>(null);
  const [diaryOpen, setDiaryOpen] = useState(false);
  const [saveSheetOpen, setSaveSheetOpen] = useState(false);
  const [planSheetOpen, setPlanSheetOpen] = useState(false);
  const [curationSheetOpen, setCurationSheetOpen] = useState(false);
  const [adminCuration, setAdminCuration] = useState<ApiPlaceCuration | null>(null);

  const loadPlace = useCallback(async () => {
    if (!id || !accessToken) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const detail = await fetchPlaceDetail(id, accessToken, {
        origin: "place_detail",
      });
      setPlace(detail);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo cargar el lugar",
      );
    } finally {
      setIsLoading(false);
    }
  }, [accessToken, id]);

  useFocusEffect(
    useCallback(() => {
      void loadPlace();
    }, [loadPlace]),
  );

  useEffect(() => {
    const gid = typeof id === "string" ? id : id?.[0];
    if (place?.googlePlaceId && gid && place.googlePlaceId === gid && !error) {
      void recordRecentPlaceViewFromDetail(place);
    }
  }, [place, id, error]);

  useEffect(() => {
    if (!place?.googlePlaceId || !accessToken) {
      setResolvedPlaceId(null);
      return;
    }
    let cancelled = false;
    void resolveGooglePlace(accessToken, place.googlePlaceId, {
      origin: "place_detail",
    })
      .then((p) => {
        if (!cancelled) setResolvedPlaceId(p.id);
      })
      .catch(() => {
        if (!cancelled) setResolvedPlaceId(null);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, place?.googlePlaceId]);

  useEffect(() => {
    if (!place?.googlePlaceId || !accessToken) {
      setApiSaved(null);
      return;
    }
    let cancelled = false;
    void fetchPlaceSaved(place.googlePlaceId, accessToken)
      .then((v) => {
        if (!cancelled) setApiSaved(v);
      })
      .catch(() => {
        if (!cancelled) setApiSaved(null);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, place?.googlePlaceId]);

  const saved = apiSaved ?? false;
  const isAdmin = session?.user.isAdmin === true;

  const refreshAdminCuration = useCallback(() => {
    if (!isAdmin || !accessToken || !place?.googlePlaceId) {
      setAdminCuration(null);
      return;
    }
    void listCurations(accessToken, {
      cityGooglePlaceId: session.user.cityGooglePlaceId ?? null,
    })
      .then((rows) => {
        const current = rows.find(
          (row) =>
            row.place.googlePlaceId === place.googlePlaceId ||
            row.placeId === resolvedPlaceId,
        );
        setAdminCuration(current ?? null);
      })
      .catch(() => {
        setAdminCuration(null);
      });
  }, [
    accessToken,
    isAdmin,
    place?.googlePlaceId,
    resolvedPlaceId,
    session?.user.cityGooglePlaceId,
  ]);

  useEffect(() => {
    refreshAdminCuration();
  }, [refreshAdminCuration]);

  const openPlaceInGoogleMaps = useCallback(() => {
    if (!place) return;
    const url = buildGoogleMapsUrl(place);
    if (!url) {
      Alert.alert("Ubicación", "No hay ubicación disponible para este lugar.");
      return;
    }
    void Linking.openURL(url).catch(() => {
      Alert.alert("Ubicación", "No se pudo abrir Google Maps.");
    });
  }, [place]);

  const openSaveSheet = useCallback(() => {
    if (!place?.googlePlaceId) {
      Alert.alert(
        "Guardar",
        "Este lugar no tiene referencia de Google para sincronizar tu lista.",
      );
      return;
    }
    setSaveSheetOpen(true);
  }, [place?.googlePlaceId]);

  const openPlanSheet = useCallback(() => {
    if (!place?.googlePlaceId) {
      Alert.alert(
        "Agregar a plan",
        "Este lugar no tiene referencia de Google para proponerlo en un plan.",
      );
      return;
    }
    setPlanSheetOpen(true);
  }, [place?.googlePlaceId]);

  const refreshSavedFlag = useCallback(() => {
    if (!place?.googlePlaceId || !accessToken) {
      return;
    }
    void fetchPlaceSaved(place.googlePlaceId, accessToken)
      .then(setApiSaved)
      .catch(() => {});
  }, [accessToken, place?.googlePlaceId]);

  if (!accessToken) {
    return <Redirect href="/(onboarding)/welcome" />;
  }

  if (isLoading) {
    return (
      <PageBackground>
        <View style={styles.centered}>
          <ActivityIndicator color={fecaTheme.colors.primary} size="large" />
        </View>
      </PageBackground>
    );
  }

  if (error || !place) {
    return (
      <PageBackground>
        <View style={styles.notFound}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Ionicons
              color={fecaTheme.colors.onSurface}
              name="chevron-back"
              size={20}
            />
          </Pressable>
          <EmptyState
            description={error ?? "Este lugar no existe o fue eliminado."}
            icon="alert-circle-outline"
            title="Lugar no encontrado"
          />
        </View>
      </PageBackground>
    );
  }

  const heroPhoto = place.photos?.[0];
  const galleryPhotos = place.photos?.slice(1) ?? [];
  const social = place.social;
  const categoryLabels = placeCategoryLabels(place);
  const openStatus = placeOpenStatus(place);
  const hoursRows = place.openingHours
    ? formatOpeningHours(place.openingHours)
    : [];
  const fecaReviewCount = place.fecaReviews?.length ?? 0;
  const fecaAvgRating =
    fecaReviewCount > 0
      ? (place.fecaReviews ?? []).reduce((sum, r) => sum + r.rating, 0) /
        fecaReviewCount
      : null;
  const barrio = place.address?.split(",")[0]?.trim() || place.address;
  const ratingLabel = place.rating != null ? place.rating.toFixed(1) : null;

  return (
    <PageBackground>
      <ScrollView
        alwaysBounceVertical={false}
        bounces={false}
        overScrollMode="never"
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: 120 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero editorial */}
        <View style={styles.heroWrap}>
          {heroPhoto ? (
            <Image
              contentFit="cover"
              source={{ uri: heroPhoto }}
              style={styles.heroImage}
            />
          ) : (
            <View style={[styles.heroImage, styles.heroFallback]}>
              <Ionicons
                color={fecaTheme.colors.muted}
                name="cafe-outline"
                size={48}
              />
            </View>
          )}
          <LinearGradient
            colors={[
              "rgba(50,51,48,0)",
              "rgba(50,51,48,0.18)",
              "rgba(50,51,48,0.52)",
              "rgba(50,51,48,0.82)",
            ]}
            locations={[0, 0.4, 0.72, 1]}
            style={styles.heroScrim}
          />
          <View style={[styles.heroBackWrap, { top: insets.top + 8 }]}>
            <HeaderGlassButton
              accessibilityLabel="Volver"
              icon="chevron-back"
              onPress={() => router.back()}
            />
          </View>

          {ratingLabel ? (
            <View style={[styles.heroSeal, { top: insets.top + 8 }]}>
              <Ionicons
                color={fecaTheme.colors.surfaceBright}
                name="star"
                size={13}
              />
              <Text style={styles.heroSealText}>{ratingLabel}</Text>
            </View>
          ) : null}

          <View pointerEvents="box-none" style={styles.heroOverlay}>
            {categoryLabels.length > 0 || openStatus ? (
              <View style={styles.heroPillsRow}>
                {openStatus ? (
                  <View
                    style={[
                      styles.statusPill,
                      openStatus.isOpenNow
                        ? styles.statusPillOpen
                        : styles.statusPillClosed,
                    ]}
                  >
                    <Ionicons
                      color={
                        openStatus.isOpenNow
                          ? fecaTheme.colors.openStatus
                          : fecaTheme.colors.onSurfaceVariant
                      }
                      name="time-outline"
                      size={12}
                    />
                    <Text
                      style={[
                        styles.statusPillText,
                        openStatus.isOpenNow
                          ? styles.statusPillTextOpen
                          : styles.statusPillTextClosed,
                      ]}
                    >
                      {openStatus.label}
                    </Text>
                  </View>
                ) : null}
                {categoryLabels.map((label) => (
                  <View key={label} style={styles.categoryChip}>
                    <Text style={styles.categoryChipText}>{label}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            <Text numberOfLines={3} style={styles.heroTitle}>
              {place.name}
            </Text>
            <Pressable
              accessibilityHint="Abre este lugar en Google Maps"
              accessibilityLabel={`Abrir ubicación de ${place.name} en Google Maps`}
              accessibilityRole="link"
              hitSlop={8}
              onPress={openPlaceInGoogleMaps}
              style={({ pressed }) => [
                styles.heroLocationRow,
                pressed && styles.placeLocationLinkPressed,
              ]}
            >
              <Ionicons
                color={fecaTheme.colors.surfaceBright}
                name="location-outline"
                size={14}
              />
              <Text numberOfLines={1} style={styles.heroLocationText}>
                {barrio}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Resumen editorial */}
        {place.editorialSummary ? (
          <View style={styles.info}>
            <Text style={styles.summary}>{place.editorialSummary}</Text>
          </View>
        ) : null}

        <View style={styles.actionsRow}>
          <Pressable
            onPress={() => setDiaryOpen(true)}
            style={({ pressed }) => [
              styles.actionBtn,
              pressed && styles.actionBtnPressed,
            ]}
          >
            <Ionicons
              color={fecaTheme.colors.onSurface}
              name="journal-outline"
              size={20}
            />
            <Text style={styles.actionBtnLabel}>A la guía</Text>
          </Pressable>
          <Pressable
            onPress={openPlanSheet}
            style={({ pressed }) => [
              styles.actionBtn,
              pressed && styles.actionBtnPressed,
            ]}
          >
            <Ionicons
              color={fecaTheme.colors.onSurface}
              name="people-outline"
              size={20}
            />
            <Text style={styles.actionBtnLabel}>Agregar a plan</Text>
          </Pressable>
        </View>

        {isAdmin ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setCurationSheetOpen(true)}
            style={({ pressed }) => [
              styles.adminCurationRow,
              pressed && styles.adminCurationRowPressed,
            ]}
          >
            <View style={styles.adminCurationText}>
              <Text style={styles.adminCurationTitle}>
                {adminCuration ? "Editar curación" : "Priorizar en recomendaciones"}
              </Text>
              <Text style={styles.adminCurationMeta}>
                {place.hiddenFromApp
                  ? "Oculto en la app"
                  : adminCuration
                    ? `Boost ${adminCuration.boostScore}${
                        adminCuration.isCityPick ? " · Pick Cerca" : ""
                      }`
                    : "Solo visible para admins de prueba."}
              </Text>
            </View>
            <Ionicons
              color={fecaTheme.colors.primary}
              name="sparkles-outline"
              size={22}
            />
          </Pressable>
        ) : null}

        {social ? (
          <View style={styles.socialWrap}>
            {social.followersVisited.length > 0 ? (
              <View style={styles.socialSection}>
                <Text style={styles.socialTitle}>Quién de tu red estuvo acá</Text>
                <View style={styles.followerRow}>
                  {social.followersVisited.map((u) => (
                    <View key={u.userId} style={styles.followerChip}>
                      <View style={styles.followerAvatar}>
                        <Text style={styles.followerAvatarText}>
                          {u.displayName.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <Text style={styles.followerName}>{u.displayName}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {social.communityTags.length > 0 ? (
              <View style={styles.socialSection}>
                <Text style={styles.socialTitle}>Tags comunitarios</Text>
                <View style={styles.tagRow}>
                  {social.communityTags.map((tag) => (
                    <Chip key={tag} label={tag} onPress={() => {}} selected />
                  ))}
                </View>
              </View>
            ) : null}

            {social.userPhotoUris.length > 0 ? (
              <View style={styles.socialSection}>
                <Text style={styles.socialTitle}>Fotos de la comunidad</Text>
                <FlatList
                  alwaysBounceVertical={false}
                  bounces={false}
                  overScrollMode="never"
                  contentContainerStyle={styles.userPhotoList}
                  data={social.userPhotoUris}
                  horizontal
                  keyExtractor={(uri) => uri}
                  renderItem={({ item }) => (
                    <Image
                      contentFit="cover"
                      source={{ uri: item }}
                      style={styles.userPhoto}
                    />
                  )}
                  showsHorizontalScrollIndicator={false}
                />
              </View>
            ) : null}

            {social.diaryAppearances.length > 0 ? (
              <View style={styles.socialSection}>
                <Text style={styles.socialTitle}>En guías</Text>
                {social.diaryAppearances.map((d) => (
                  <Pressable
                    key={d.diaryId}
                    onPress={() =>
                      router.push(`/diary/${encodeURIComponent(d.diaryId)}`)
                    }
                    style={({ pressed }) => [
                      styles.diaryAppearRow,
                      pressed && styles.diaryAppearRowPressed,
                    ]}
                  >
                    <Ionicons
                      color={fecaTheme.colors.primary}
                      name="book-outline"
                      size={18}
                    />
                    <Text style={styles.diaryAppearName}>{d.name}</Text>
                    <Ionicons
                      color={fecaTheme.colors.muted}
                      name="chevron-forward"
                      size={18}
                    />
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Reseñas de la comunidad feca */}
        <View style={styles.reviewsSection}>
          <View style={styles.reviewsHeaderBlock}>
            <Text style={styles.sectionTitle}>Lo que dice la comunidad</Text>
            {fecaReviewCount > 0 ? (
              <View style={styles.reviewsSummary}>
                {fecaAvgRating != null ? (
                  <>
                    <ReviewStars rating={fecaAvgRating} />
                    <Text style={styles.reviewsSummaryValue}>
                      {fecaAvgRating.toFixed(1)}
                    </Text>
                  </>
                ) : null}
                <Text style={styles.reviewsSummaryCount}>
                  {fecaReviewCount}{" "}
                  {fecaReviewCount === 1 ? "reseña" : "reseñas"}
                </Text>
              </View>
            ) : null}
          </View>
          {fecaReviewCount > 0 ? (
            <View style={styles.reviewsList}>
              {place.fecaReviews?.map((review) => (
                <FecaReviewCard key={review.id} review={review} />
              ))}
            </View>
          ) : (
            <View style={styles.reviewsEmptyCard}>
              <Ionicons
                color={fecaTheme.colors.primary}
                name="chatbubble-ellipses-outline"
                size={24}
              />
              <Text style={styles.reviewsEmptyTitle}>
                Todavía no hay reseñas
              </Text>
              <Text style={styles.reviewsEmpty}>
                Sé el primero de la comunidad en registrar una visita y contar
                cómo estuvo.
              </Text>
            </View>
          )}
        </View>

        {/* Gallery */}
        {galleryPhotos.length > 0 ? (
          <View style={styles.gallerySection}>
            <Text style={styles.sectionTitle}>Fotos</Text>
            <FlatList
              alwaysBounceVertical={false}
              bounces={false}
              overScrollMode="never"
              contentContainerStyle={styles.galleryList}
              data={galleryPhotos}
              horizontal
              keyExtractor={(_, i) => String(i)}
              renderItem={({ item }) => (
                <Image
                  contentFit="cover"
                  source={{ uri: item }}
                  style={styles.galleryImage}
                />
              )}
              showsHorizontalScrollIndicator={false}
            />
          </View>
        ) : null}

        {/* Opening hours */}
        {hoursRows.length > 0 ? (
          <View style={styles.hoursSection}>
            <Text style={styles.sectionTitle}>Horarios</Text>
            <View style={styles.hoursCard}>
              {hoursRows.map((row, i) => (
                <View
                  key={`${row.day}-${i}`}
                  style={[
                    styles.hoursRow,
                    row.isToday && styles.hoursRowToday,
                  ]}
                >
                  <Text
                    style={[
                      styles.hoursDay,
                      row.isToday && styles.hoursDayToday,
                    ]}
                  >
                    {row.day}
                    {row.isToday ? " · hoy" : ""}
                  </Text>
                  <Text
                    style={[
                      styles.hoursValue,
                      row.isToday && styles.hoursValueToday,
                    ]}
                  >
                    {row.hours}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      <AddToDiarySheet
        googlePlaceId={place.googlePlaceId}
        onClose={() => setDiaryOpen(false)}
        placeId={resolvedPlaceId}
        visible={diaryOpen}
      />

      <SaveToListSheet
        accessToken={accessToken}
        onApplied={refreshSavedFlag}
        onClose={() => setSaveSheetOpen(false)}
        target={
          place?.googlePlaceId
            ? {
                type: "place",
                googlePlaceId: place.googlePlaceId,
                name: place.name,
                photoUrl: place.photoUrl ?? null,
              }
            : null
        }
        visible={saveSheetOpen}
      />

      <View style={styles.fabContainer}>
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/visit/new",
              params: {
                googlePlaceId: place.googlePlaceId,
                placeName: place.name,
                placeAddress: place.address,
              },
            })
          }
          style={styles.fab}
        >
          <Ionicons color={fecaTheme.colors.onPrimary} name="add" size={22} />
          <Text style={styles.fabLabel}>Registrar visita</Text>
        </Pressable>
        <Pressable
          accessibilityLabel={saved ? "Quitar de guardados" : "Guardar lugar"}
          accessibilityRole="button"
          onPress={openSaveSheet}
          style={({ pressed }) => [
            styles.saveFab,
            saved && styles.saveFabActive,
            pressed && styles.saveFabPressed,
          ]}
        >
          <Ionicons
            color={saved ? fecaTheme.colors.onPrimary : fecaTheme.colors.primary}
            name={saved ? "bookmark" : "bookmark-outline"}
            size={24}
          />
        </Pressable>
      </View>

      <AddToPlanSheet
        accessToken={accessToken}
        googlePlaceId={place.googlePlaceId}
        onClose={() => setPlanSheetOpen(false)}
        placeName={place.name}
        visible={planSheetOpen}
      />

      <PlaceCurationSheet
        accessToken={accessToken}
        curation={adminCuration}
        onApplied={() => {
          refreshAdminCuration();
          void loadPlace();
        }}
        onClose={() => setCurationSheetOpen(false)}
        place={{
          address: place.address,
          googlePlaceId: place.googlePlaceId,
          hiddenFromApp: place.hiddenFromApp,
          id: resolvedPlaceId,
          name: place.name,
          photoUrl: place.photoUrl ?? place.photos?.[0] ?? null,
        }}
        visible={curationSheetOpen}
      />
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingBottom: 120,
  },
  centered: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
  },
  notFound: {
    flex: 1,
    gap: fecaTheme.spacing.xl,
    justifyContent: "center",
    paddingHorizontal: fecaTheme.spacing.xl,
    paddingTop: fecaTheme.spacing.xl,
  },
  backButton: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.high,
    borderRadius: fecaTheme.radii.pill,
    height: 40,
    justifyContent: "center",
    width: 40,
  },

  heroWrap: {
    height: 460,
    position: "relative",
  },
  heroImage: {
    height: "100%",
    width: "100%",
  },
  heroFallback: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.high,
    justifyContent: "center",
  },
  heroScrim: {
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  heroBackWrap: {
    left: fecaTheme.spacing.lg,
    position: "absolute",
  },
  heroSeal: {
    alignItems: "center",
    backgroundColor: fecaTheme.colors.onSurface,
    borderRadius: fecaTheme.radii.pill,
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    position: "absolute",
    right: fecaTheme.spacing.lg,
    ...fecaTheme.elevation.ambient,
  },
  heroSealText: {
    color: fecaTheme.colors.surfaceBright,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 15,
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.3,
  },
  heroOverlay: {
    bottom: 0,
    gap: fecaTheme.spacing.sm,
    left: 0,
    paddingBottom: fecaTheme.spacing.lg,
    paddingHorizontal: fecaTheme.spacing.xl,
    position: "absolute",
    right: 0,
  },
  heroPillsRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: fecaTheme.spacing.xs,
  },
  heroTitle: {
    color: fecaTheme.colors.surfaceBright,
    fontFamily: "Newsreader_700Bold_Italic",
    fontSize: 40,
    letterSpacing: -0.5,
    lineHeight: 44,
    textShadowColor: hexToRgba(fecaTheme.colors.onSurface, 0.55),
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 10,
  },
  heroLocationRow: {
    alignItems: "center",
    alignSelf: "flex-start",
    flexDirection: "row",
    gap: 5,
  },
  heroLocationText: {
    color: hexToRgba(fecaTheme.colors.surfaceBright, 0.92),
    fontFamily: "PlusJakartaSans_500Medium",
    fontSize: 13,
    letterSpacing: 0.1,
    textShadowColor: hexToRgba(fecaTheme.colors.onSurface, 0.45),
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },

  info: {
    gap: fecaTheme.spacing.xs,
    paddingHorizontal: fecaTheme.spacing.xl,
    paddingTop: fecaTheme.spacing.lg,
  },
  statusPill: {
    alignItems: "center",
    borderRadius: fecaTheme.radii.pill,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusPillOpen: {
    backgroundColor: fecaTheme.surfaces.openStatusSoft,
  },
  statusPillClosed: {
    backgroundColor: fecaTheme.surfaces.high,
  },
  statusPillText: {
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 12,
    fontVariant: ["tabular-nums"],
    lineHeight: 18,
  },
  statusPillTextOpen: {
    color: fecaTheme.colors.openStatus,
  },
  statusPillTextClosed: {
    color: fecaTheme.colors.muted,
  },
  categoryChip: {
    backgroundColor: fecaTheme.surfaces.highest,
    borderRadius: fecaTheme.radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  categoryChipText: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurfaceVariant,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 12,
  },
  placeLocationLinkPressed: {
    opacity: 0.72,
  },
  summary: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.onSurface,
    fontSize: 15,
    lineHeight: 22,
  },

  actionsRow: {
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    marginTop: fecaTheme.spacing.lg,
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  actionBtn: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.container,
    borderRadius: fecaTheme.radii.md,
    flex: 1,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  actionBtnPressed: {
    opacity: 0.85,
  },
  actionBtnLabel: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 14,
  },
  adminCurationRow: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.lg,
    flexDirection: "row",
    justifyContent: "space-between",
    marginHorizontal: fecaTheme.spacing.lg,
    marginTop: fecaTheme.spacing.md,
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingVertical: fecaTheme.spacing.md,
  },
  adminCurationRowPressed: {
    opacity: 0.92,
  },
  adminCurationText: {
    flex: 1,
    gap: 2,
    paddingRight: fecaTheme.spacing.md,
  },
  adminCurationTitle: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
  },
  adminCurationMeta: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
  },

  socialWrap: {
    gap: fecaTheme.spacing.xl,
    marginTop: fecaTheme.spacing.xl,
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  socialSection: {
    gap: fecaTheme.spacing.sm,
  },
  socialTitle: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 17,
  },
  followerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: fecaTheme.spacing.sm,
  },
  followerChip: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.high,
    borderRadius: fecaTheme.radii.pill,
    flexDirection: "row",
    gap: fecaTheme.spacing.xs,
    paddingLeft: 4,
    paddingRight: fecaTheme.spacing.md,
    paddingVertical: 4,
  },
  followerAvatar: {
    alignItems: "center",
    backgroundColor: fecaTheme.colors.primaryContainer,
    borderRadius: fecaTheme.radii.pill,
    height: 28,
    justifyContent: "center",
    width: 28,
  },
  followerAvatarText: {
    color: fecaTheme.colors.onPrimaryFixed,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 13,
  },
  followerName: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 14,
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: fecaTheme.spacing.sm,
  },
  userPhotoList: {
    gap: fecaTheme.spacing.sm,
  },
  userPhoto: {
    ...fecaTheme.outlines.photoOnLightUi,
    borderRadius: fecaTheme.radii.md,
    height: 96,
    width: 96,
  },
  diaryAppearRow: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.high,
    borderRadius: fecaTheme.radii.sm,
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  diaryAppearRowPressed: {
    opacity: 0.9,
  },
  diaryAppearName: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    flex: 1,
  },

  gallerySection: {
    gap: fecaTheme.spacing.md,
    marginTop: fecaTheme.spacing.xxl,
  },
  galleryList: {
    gap: fecaTheme.spacing.sm,
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  galleryImage: {
    ...fecaTheme.outlines.photoOnLightUi,
    borderRadius: fecaTheme.radii.md,
    height: 140,
    width: 200,
  },

  hoursSection: {
    gap: fecaTheme.spacing.md,
    marginTop: fecaTheme.spacing.xxl,
  },
  hoursCard: {
    backgroundColor: fecaTheme.surfaces.lowest,
    borderRadius: fecaTheme.radii.lg,
    marginHorizontal: fecaTheme.spacing.xl,
    overflow: "hidden",
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingVertical: fecaTheme.spacing.xs,
    ...fecaTheme.elevation.ambient,
  },
  hoursRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: fecaTheme.spacing.sm,
  },
  hoursRowToday: {
    backgroundColor: fecaTheme.colors.secondaryFixed,
    borderRadius: fecaTheme.radii.sm,
    marginHorizontal: -fecaTheme.spacing.sm,
    paddingHorizontal: fecaTheme.spacing.sm,
  },
  hoursDay: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    fontSize: 14,
  },
  hoursDayToday: {
    color: fecaTheme.colors.onSurface,
    fontFamily: "PlusJakartaSans_600SemiBold",
  },
  hoursValue: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.onSurface,
    fontSize: 14,
  },
  hoursValueToday: {
    fontFamily: "PlusJakartaSans_600SemiBold",
  },

  sectionTitle: {
    ...fecaTheme.typography.title,
    color: fecaTheme.colors.onSurface,
    paddingHorizontal: fecaTheme.spacing.xl,
  },

  reviewsSection: {
    gap: fecaTheme.spacing.lg,
    marginTop: fecaTheme.spacing.xxl,
  },
  reviewsHeaderBlock: {
    gap: fecaTheme.spacing.xs,
  },
  reviewsSummary: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  reviewsSummaryValue: {
    ...fecaTheme.typography.numeric,
    color: fecaTheme.colors.onSurface,
    fontSize: 15,
  },
  reviewsSummaryCount: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    fontSize: 13,
  },
  reviewsEmptyCard: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.lowest,
    borderRadius: fecaTheme.radii.lg,
    gap: fecaTheme.spacing.xs,
    marginHorizontal: fecaTheme.spacing.xl,
    paddingHorizontal: fecaTheme.spacing.xl,
    paddingVertical: fecaTheme.spacing.xl,
    ...fecaTheme.elevation.ambient,
  },
  reviewsEmptyTitle: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 16,
    marginTop: fecaTheme.spacing.xs,
  },
  reviewsEmpty: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  reviewsList: {
    gap: fecaTheme.spacing.md,
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  reviewCard: {
    backgroundColor: fecaTheme.surfaces.lowest,
    borderRadius: fecaTheme.radii.lg,
    gap: fecaTheme.spacing.sm,
    padding: fecaTheme.spacing.lg,
    ...fecaTheme.elevation.ambient,
  },
  reviewHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
  },
  reviewAvatar: {
    alignItems: "center",
    backgroundColor: fecaTheme.colors.primaryContainer,
    borderRadius: fecaTheme.radii.pill,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  reviewAvatarText: {
    color: fecaTheme.colors.onPrimary,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 15,
  },
  reviewHeaderText: {
    flex: 1,
    gap: 1,
  },
  reviewAuthor: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 15,
    lineHeight: 20,
  },
  reviewTime: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    fontSize: 12,
    lineHeight: 16,
  },
  reviewStars: {
    flexDirection: "row",
    gap: 2,
  },
  reviewText: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.onSurface,
    fontSize: 15,
    lineHeight: 22,
  },
  fabContainer: {
    alignItems: "center",
    bottom: 0,
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    left: 0,
    paddingBottom: fecaTheme.spacing.xxl,
    paddingHorizontal: fecaTheme.spacing.xl,
    position: "absolute",
    right: 0,
  },
  saveFab: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.lowest,
    borderRadius: fecaTheme.radii.pill,
    height: 56,
    justifyContent: "center",
    width: 56,
    ...fecaTheme.elevation.floating,
  },
  saveFabActive: {
    backgroundColor: fecaTheme.colors.primary,
  },
  saveFabPressed: {
    opacity: 0.9,
  },
  fab: {
    alignItems: "center",
    backgroundColor: fecaTheme.colors.primary,
    borderRadius: fecaTheme.radii.pill,
    flex: 1,
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    justifyContent: "center",
    paddingHorizontal: fecaTheme.spacing.xl,
    paddingVertical: fecaTheme.spacing.md,
    ...fecaTheme.elevation.ambient,
  },
  fabLabel: {
    color: fecaTheme.colors.onPrimary,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
});
