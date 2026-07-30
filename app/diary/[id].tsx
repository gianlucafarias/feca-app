import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AddStopSheet, type AddStopRow } from "@/components/diary/add-stop-sheet";
import { GuideAboutSection } from "@/components/diary/guide-about-section";
import { GuideActionBar } from "@/components/diary/guide-action-bar";
import { GuideHeroCard } from "@/components/diary/guide-hero-card";
import { GuideStatsRow } from "@/components/diary/guide-stats-row";
import { GuideStopsList } from "@/components/diary/guide-stops-list";
import { EmptyState } from "@/components/ui/empty-state";
import { PageBackground } from "@/components/ui/page-background";
import { StackScreenHeader } from "@/components/ui/stack-screen-header";
import { addPlaceToDiaryApi, fetchDiary, updateDiaryApi } from "@/lib/api/diaries";
import { fetchPlacesAutocomplete } from "@/lib/api/places";
import { fetchMySavedPlaces } from "@/lib/api/saved";
import { fetchMyVisits } from "@/lib/api/visits";
import {
  deriveGuideTags,
  estimateGuideDurationLabel,
  formatGuideUpdatedLabel,
  sumPlaceSavedCounts,
} from "@/lib/diary/guide-ui";
import { mapApiDiaryToCafeDiary, mapApiSavedRowToSavedPlace } from "@/lib/feca/map-api-social";
import { mapApiVisitToVisit } from "@/lib/visits/map-api-visit";
import { useAuth } from "@/providers/auth-provider";
import { fecaTheme } from "@/theme/feca";
import type { CafeDiary, Place, SavedPlace, Visit } from "@/types/feca";
import type { ApiPlaceAutocompleteItem } from "@/types/places";

const ACTION_BAR_CLEARANCE = 88;

function createPlacesSessionToken(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") {
    return c.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export default function DiaryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const accessToken = session?.accessToken;
  const insets = useSafeAreaInsets();

  const [apiDiary, setApiDiary] = useState<CafeDiary | null>(null);
  const [diaryLoading, setDiaryLoading] = useState(false);
  const [apiVisits, setApiVisits] = useState<Visit[] | null>(null);
  const [apiSaved, setApiSaved] = useState<SavedPlace[] | null>(null);

  const [addVisible, setAddVisible] = useState(false);
  const [search, setSearch] = useState("");
  const [publishBusy, setPublishBusy] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [remoteItems, setRemoteItems] = useState<ApiPlaceAutocompleteItem[] | null>(null);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const remoteAbortRef = useRef<AbortController | null>(null);
  const lastRemoteRequestKeyRef = useRef<string | null>(null);
  const autocompleteSessionTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!id || !accessToken) {
      setApiDiary(null);
      setDiaryLoading(false);
      return;
    }
    setDiaryLoading(true);
    void fetchDiary(id, accessToken)
      .then((d) => setApiDiary(mapApiDiaryToCafeDiary(d)))
      .catch(() => setApiDiary(null))
      .finally(() => setDiaryLoading(false));
  }, [accessToken, id]);

  useEffect(() => {
    if (!accessToken) {
      setApiVisits(null);
      setApiSaved(null);
      return;
    }
    void Promise.all([
      fetchMyVisits(accessToken, { limit: 50 }),
      fetchMySavedPlaces(accessToken, { limit: 50 }),
    ])
      .then(([v, s]) => {
        setApiVisits(v.visits.map(mapApiVisitToVisit));
        setApiSaved(s.places.map(mapApiSavedRowToSavedPlace));
      })
      .catch(() => {
        setApiVisits(null);
        setApiSaved(null);
      });
  }, [accessToken]);

  useEffect(() => {
    if (!addVisible) {
      remoteAbortRef.current?.abort();
      lastRemoteRequestKeyRef.current = null;
      autocompleteSessionTokenRef.current = null;
      setSearch("");
      setRemoteItems(null);
      setRemoteLoading(false);
    }
  }, [addVisible]);

  useEffect(() => {
    if (!addVisible || !accessToken) {
      remoteAbortRef.current?.abort();
      return;
    }
    const q = search.trim();
    if (q.length < 2) {
      remoteAbortRef.current?.abort();
      if (!q.length) {
        autocompleteSessionTokenRef.current = null;
        lastRemoteRequestKeyRef.current = null;
      }
      setRemoteItems(null);
      setRemoteLoading(false);
      return;
    }

    setRemoteLoading(true);
    const timer = setTimeout(() => {
      const requestKey = JSON.stringify({
        city: session?.user.city ?? "",
        lat: session?.user.lat ?? null,
        lng: session?.user.lng ?? null,
        q,
      });
      if (lastRemoteRequestKeyRef.current === requestKey) {
        setRemoteLoading(false);
        return;
      }

      if (!autocompleteSessionTokenRef.current) {
        autocompleteSessionTokenRef.current = createPlacesSessionToken();
      }

      remoteAbortRef.current?.abort();
      const ac = new AbortController();
      remoteAbortRef.current = ac;
      lastRemoteRequestKeyRef.current = requestKey;

      void (async () => {
        try {
          const res = await fetchPlacesAutocomplete(accessToken, {
            q,
            city: session?.user.city,
            lat: session?.user.lat,
            lng: session?.user.lng,
            limit: 10,
            origin: "diary_add_place",
            sessionToken: autocompleteSessionTokenRef.current ?? undefined,
            signal: ac.signal,
          });
          if (!ac.signal.aborted) {
            setRemoteItems(res.items ?? []);
          }
        } catch {
          if (!ac.signal.aborted) {
            setRemoteItems([]);
          }
        } finally {
          if (!ac.signal.aborted) {
            setRemoteLoading(false);
          }
        }
      })();
    }, 340);

    return () => {
      clearTimeout(timer);
      remoteAbortRef.current?.abort();
    };
  }, [
    accessToken,
    addVisible,
    search,
    session?.user.city,
    session?.user.lat,
    session?.user.lng,
  ]);

  const profileVisits = useMemo(() => apiVisits ?? [], [apiVisits]);
  const savedPlaces = useMemo(() => apiSaved ?? [], [apiSaved]);
  const diary = apiDiary;

  const isOwner = Boolean(
    session?.user.id && diary && session.user.id === diary.createdBy.id,
  );
  const canPublishGuide =
    isOwner &&
    diary &&
    (diary.visibility !== "public" || !diary.publishedAt?.trim());

  const allPlaces = useMemo(() => {
    const seen = new Set<string>();
    const result: Place[] = [];
    for (const sp of savedPlaces) {
      if (!seen.has(sp.place.id)) {
        seen.add(sp.place.id);
        result.push(sp.place);
      }
    }
    for (const visit of profileVisits) {
      const p = visit.place;
      if (!seen.has(p.id)) {
        seen.add(p.id);
        result.push(p);
      }
    }
    return result;
  }, [profileVisits, savedPlaces]);

  const diaryPlaceIds = useMemo(
    () => new Set(diary?.places.map((p) => p.id) ?? []),
    [diary?.places],
  );

  const diaryGooglePlaceIds = useMemo(
    () =>
      new Set(
        (diary?.places ?? [])
          .map((p) => p.googlePlaceId)
          .filter((gid): gid is string => Boolean(gid?.trim())),
      ),
    [diary?.places],
  );

  const availablePlacesBase = useMemo(
    () => allPlaces.filter((p) => !diaryPlaceIds.has(p.id)),
    [allPlaces, diaryPlaceIds],
  );

  const localPlacesMatchingSearch = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return availablePlacesBase;
    }
    return availablePlacesBase.filter((p) => {
      const name = (p.name ?? "").toLowerCase();
      const neighborhood = (p.neighborhood ?? "").toLowerCase();
      const city = (p.city ?? "").toLowerCase();
      return name.includes(q) || neighborhood.includes(q) || city.includes(q);
    });
  }, [availablePlacesBase, search]);

  const addStopRows = useMemo((): AddStopRow[] => {
    const q = search.trim();
    if (q.length >= 2 && remoteItems !== null) {
      return remoteItems
        .filter((item) => {
          if (item.placeId && diaryPlaceIds.has(item.placeId)) {
            return false;
          }
          if (item.sourcePlaceId && diaryGooglePlaceIds.has(item.sourcePlaceId)) {
            return false;
          }
          return true;
        })
        .map((item) => ({ kind: "remote" as const, item }));
    }
    return localPlacesMatchingSearch.map((place) => ({ kind: "local" as const, place }));
  }, [
    diaryGooglePlaceIds,
    diaryPlaceIds,
    localPlacesMatchingSearch,
    remoteItems,
    search,
  ]);

  const handleAddRemoteItem = (item: ApiPlaceAutocompleteItem) => {
    const diaryId = id ?? "";
    if (!diaryId || !accessToken) {
      return;
    }
    const sessionToken = autocompleteSessionTokenRef.current?.trim();

    const body =
      item.placeId?.trim()
        ? {
            placeId: item.placeId.trim(),
            ...(item.sourcePlaceId?.trim()
              ? { googlePlaceId: item.sourcePlaceId.trim() }
              : {}),
            ...(sessionToken && item.sourcePlaceId?.trim()
              ? { sessionToken }
              : {}),
          }
        : item.sourcePlaceId?.trim()
          ? {
              googlePlaceId: item.sourcePlaceId.trim(),
              ...(sessionToken ? { sessionToken } : {}),
            }
          : null;

    if (!body) {
      return;
    }

    void (async () => {
      try {
        const updated = await addPlaceToDiaryApi(diaryId, accessToken, body, {
          origin: "diary_add_place",
        });
        setApiDiary(mapApiDiaryToCafeDiary(updated));
        autocompleteSessionTokenRef.current = null;
        lastRemoteRequestKeyRef.current = null;
        setAddVisible(false);
        setSearch("");
        setRemoteItems(null);
      } catch {
        Alert.alert("No se pudo agregar", "Reintenta o elige otro resultado.");
      }
    })();
  };

  const handleAddPlace = (place: Place) => {
    const diaryId = id ?? "";
    if (!diaryId || !accessToken) {
      return;
    }

    void (async () => {
      try {
        const updated = await addPlaceToDiaryApi(
          diaryId,
          accessToken,
          {
            placeId: place.id,
            googlePlaceId: place.googlePlaceId,
          },
          { origin: "diary_add_place" },
        );
        setApiDiary(mapApiDiaryToCafeDiary(updated));
        setAddVisible(false);
        setSearch("");
        setRemoteItems(null);
      } catch {
        return;
      }
    })();
  };

  const handlePublish = useCallback(() => {
    const diaryId = id ?? "";
    if (!diaryId || !accessToken) {
      return;
    }
    void (async () => {
      setPublishBusy(true);
      try {
        const updated = await updateDiaryApi(diaryId, accessToken, {
          visibility: "public",
        });
        setApiDiary(mapApiDiaryToCafeDiary(updated));
      } catch {
        Alert.alert("No se pudo publicar", "Reintenta o comprueba tu conexión.");
      } finally {
        setPublishBusy(false);
      }
    })();
  }, [accessToken, id]);

  const handleShare = useCallback(async () => {
    if (!diary) {
      return;
    }
    setShareBusy(true);
    try {
      await Share.share({
        message: `Mira esta guía en FECA: ${diary.name}`,
        title: diary.name,
      });
    } catch {
      // Usuario canceló o falló el share nativo.
    } finally {
      setShareBusy(false);
    }
  }, [diary]);

  const handleMoreMenu = useCallback(() => {
    const actions: { text: string; onPress?: () => void; style?: "cancel" | "destructive" }[] =
      [];
    if (canPublishGuide) {
      actions.push({
        text: publishBusy ? "Publicando…" : "Publicar guía",
        onPress: publishBusy ? undefined : handlePublish,
      });
    }
    actions.push({ text: "Cancelar", style: "cancel" });
    Alert.alert("Guía", undefined, actions);
  }, [canPublishGuide, handlePublish, publishBusy]);

  const handleOpenMap = useCallback(() => {
    if (!diary?.places.length) {
      return;
    }
    const first = diary.places[0];
    const query = encodeURIComponent(`${first.name} ${first.neighborhood} ${first.city}`);
    const url = `https://www.google.com/maps/search/?api=1&query=${query}`;
    void Linking.openURL(url).catch(() => {
      Alert.alert("No se pudo abrir el mapa", "Comprueba tu conexión e inténtalo de nuevo.");
    });
  }, [diary?.places]);

  const handlePressPlace = useCallback((place: Place) => {
    router.push(`/place/${place.googlePlaceId ?? place.id}`);
  }, []);

  const handlePressSavePlace = useCallback((place: Place) => {
    router.push(`/place/${place.googlePlaceId ?? place.id}`);
  }, []);

  if (!accessToken) {
    return <Redirect href="/(onboarding)/welcome" />;
  }

  if (diaryLoading && !apiDiary) {
    return (
      <PageBackground>
        <StackScreenHeader title="Guía" titleAlignment="center" />
        <View style={styles.stateBody}>
          <ActivityIndicator color={fecaTheme.colors.primary} size="large" />
        </View>
      </PageBackground>
    );
  }

  if (!diary) {
    return (
      <PageBackground>
        <StackScreenHeader title="Guía" titleAlignment="center" />
        <View style={styles.stateBody}>
          <EmptyState
            description="Esta guía no existe o fue eliminada."
            icon="alert-circle-outline"
            title="Guía no encontrada"
          />
        </View>
      </PageBackground>
    );
  }

  const updatedLabel = formatGuideUpdatedLabel(
    diary.publishedAt?.trim() || diary.createdAt,
  );
  const aboutBody =
    diary.editorialReason?.trim() ||
    diary.description?.trim() ||
    "Una selección curada de lugares para disfrutar en buena compañía.";
  const tags = deriveGuideTags(diary.places, aboutBody);
  const durationLabel = estimateGuideDurationLabel(diary.places.length);
  const savedTotal = sumPlaceSavedCounts(diary.places);
  const followersCount = diary.createdBy.followersCount ?? null;

  return (
    <PageBackground>
      <StackScreenHeader
        titleAlignment="center"
        right={
          <View style={styles.headerActions}>
            <Pressable
              accessibilityLabel="Compartir guía"
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => void handleShare()}
              style={styles.headerIconBtn}
            >
              <Ionicons color={fecaTheme.colors.onSurface} name="share-outline" size={22} />
            </Pressable>
            <Pressable
              accessibilityLabel="Más opciones"
              accessibilityRole="button"
              hitSlop={8}
              onPress={handleMoreMenu}
              style={styles.headerIconBtn}
            >
              <Ionicons color={fecaTheme.colors.onSurface} name="ellipsis-horizontal" size={22} />
            </Pressable>
          </View>
        }
        title="Guía"
      />

      <ScrollView
        alwaysBounceVertical={false}
        bounces={false}
        overScrollMode="never"
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: ACTION_BAR_CLEARANCE + insets.bottom + fecaTheme.spacing.lg },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <GuideHeroCard diary={diary} updatedLabel={updatedLabel} />

        <GuideStatsRow
          durationLabel={durationLabel}
          followersCount={followersCount}
          placeCount={diary.places.length}
          savedCount={savedTotal}
        />

        <GuideAboutSection body={aboutBody} tags={tags} />

        <GuideStopsList
          onPressMap={handleOpenMap}
          onPressPlace={handlePressPlace}
          onPressSavePlace={handlePressSavePlace}
          placeNotes={diary.placeNotes}
          places={diary.places}
        />
      </ScrollView>

      <View style={styles.actionBarDock}>
        <GuideActionBar
          onAddStop={() => {
            setSearch("");
            setAddVisible(true);
          }}
          onShare={() => void handleShare()}
          shareBusy={shareBusy}
        />
      </View>

      <AddStopSheet
        hasLocalCandidates={availablePlacesBase.length > 0}
        onChangeSearch={setSearch}
        onClose={() => setAddVisible(false)}
        onPickLocalPlace={handleAddPlace}
        onPickRemoteItem={handleAddRemoteItem}
        remoteItems={remoteItems}
        remoteLoading={remoteLoading}
        rows={addStopRows}
        search={search}
        visible={addVisible}
      />
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  scroll: {
    gap: fecaTheme.spacing.lg,
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingTop: fecaTheme.spacing.xs,
  },
  stateBody: {
    flex: 1,
    justifyContent: "center",
    paddingBottom: fecaTheme.spacing.xxl,
    paddingHorizontal: fecaTheme.spacing.lg,
  },
  headerActions: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
  },
  headerIconBtn: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.high,
    borderRadius: fecaTheme.radii.pill,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  actionBarDock: {
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
  },
});
