import { Redirect, router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, LayoutAnimation, Platform, StyleSheet, Text, UIManager, View } from "react-native";

import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { VisitVisitedAtField } from "@/components/visit/visit-visited-at-field";
import { WriteReviewEditorial } from "@/components/visit/write-review-editorial";
import { GradientButton } from "@/components/ui/gradient-button";
import { TextLinkButton } from "@/components/ui/text-link-button";
import { useOnboardingBack } from "@/hooks/use-onboarding-back";
import { useVisitPlaceTags } from "@/hooks/use-visit-place-tags";
import { resolveGooglePlace } from "@/lib/api/places";
import { createVisitApi } from "@/lib/api/visits";
import {
  clearOnboardingPendingPlaces,
  readOnboardingPendingPlaces,
  type OnboardingPendingPlace,
} from "@/lib/auth/onboarding-pending-places-storage";
import { toVisitYyyyMmDd } from "@/lib/format";
import { createEmptyRichVisitDraft } from "@/lib/visit/empty-rich-draft";
import { useAuth } from "@/providers/auth-provider";
import { fecaTheme } from "@/theme/feca";
import type { PlaceCategory, RichVisitDraft } from "@/types/feca";

const DEFAULT_TAGS: PlaceCategory[] = ["cafe"];

type Phase = "loading" | "form" | "emptyChoice";

type PlaceReviewDraft = {
  rating: number;
  note: string;
  richDraft: RichVisitDraft;
  visitedAt: string;
};

function createEmptyReviewDraft(): PlaceReviewDraft {
  return {
    rating: 4,
    note: "",
    richDraft: createEmptyRichVisitDraft(),
    visitedAt: toVisitYyyyMmDd(new Date()),
  };
}

export default function OnboardingFirstReviewScreen() {
  const { session, setExtendedOnboardingStep } = useAuth();
  const goBack = useOnboardingBack();
  const [places, setPlaces] = useState<OnboardingPendingPlace[]>([]);
  const [drafts, setDrafts] = useState<PlaceReviewDraft[]>([]);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [phase, setPhase] = useState<Phase>("loading");

  const goToFollowStep = useCallback(async () => {
    await setExtendedOnboardingStep("social");
    router.replace("/(onboarding)/onboarding-follow-suggestions");
  }, [setExtendedOnboardingStep]);

  useEffect(() => {
    if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
  }, []);

  useEffect(() => {
    if (!session?.user.id) {
      return;
    }
    let cancelled = false;
    void readOnboardingPendingPlaces(session.user.id).then((list) => {
      if (cancelled) {
        return;
      }
      if (list.length >= 1 && list.length <= 3) {
        setPlaces(list);
        setDrafts(list.map(() => createEmptyReviewDraft()));
        setReviewIndex(0);
        setPhase("form");
        return;
      }
      setPhase("emptyChoice");
    });
    return () => {
      cancelled = true;
    };
  }, [session?.user.id]);

  const onSkipReview = useCallback(async () => {
    if (session?.user.id) {
      await clearOnboardingPendingPlaces(session.user.id);
    }
    await goToFollowStep();
  }, [goToFollowStep, session?.user.id]);

  const isMultiPlace = places.length > 1;
  const isLastPlace = reviewIndex >= places.length - 1;
  const selected = places[reviewIndex];
  const currentDraft = drafts[reviewIndex];
  const draftsReady =
    places.length >= 1 && drafts.length === places.length && Boolean(currentDraft);
  const placeKey = selected?.googlePlaceId;
  const { addCustomTag, availableTags } = useVisitPlaceTags({
    accessToken: session?.accessToken,
    placeKey,
    userId: session?.user.id,
  });

  const patchCurrentDraft = useCallback(
    (partial: Partial<PlaceReviewDraft>) => {
      setDrafts((prev) =>
        prev.map((draft, index) =>
          index === reviewIndex ? { ...draft, ...partial } : draft,
        ),
      );
    },
    [reviewIndex],
  );

  const selectReviewIndex = useCallback((index: number) => {
    if (index < 0 || index >= places.length) {
      return;
    }
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setReviewIndex(index);
  }, [places.length]);

  const handleContinue = useCallback(() => {
    if (!isMultiPlace || isLastPlace) {
      return;
    }
    selectReviewIndex(reviewIndex + 1);
  }, [isLastPlace, isMultiPlace, reviewIndex, selectReviewIndex]);

  const handlePublish = useCallback(async () => {
    if (!session?.accessToken || !session.user.id || places.length < 1) {
      return;
    }

    setIsSaving(true);
    try {
      const token = session.accessToken;

      for (let i = 0; i < places.length; i += 1) {
        const place = places[i];
        const draft = drafts[i] ?? createEmptyReviewDraft();
        const trimmedNote = draft.note.trim();
        const resolved = await resolveGooglePlace(token, place.googlePlaceId, {
          origin: "onboarding_first_review",
        });

        await createVisitApi(token, {
          placeId: resolved.id,
          rating: draft.rating,
          note: trimmedNote.length > 0 ? trimmedNote : "",
          tags: DEFAULT_TAGS,
          visitedAt: draft.visitedAt,
          orderedItems: draft.richDraft.orderedItems.trim() || undefined,
          wouldReturn: draft.richDraft.wouldReturn ?? undefined,
          noiseLevel: draft.richDraft.noiseLevel ?? undefined,
          wifiQuality: draft.richDraft.wifiQuality ?? undefined,
          waitLevel: draft.richDraft.waitLevel ?? undefined,
          priceTier: draft.richDraft.priceTier ?? undefined,
          photoUrls: draft.richDraft.photoUris,
          hasParking: draft.richDraft.hasParking === true ? true : undefined,
          petFriendly: draft.richDraft.petFriendly === true ? true : undefined,
          placeDetailTags:
            draft.richDraft.customPlaceTags.length > 0
              ? draft.richDraft.customPlaceTags
              : undefined,
        });

      }

      await clearOnboardingPendingPlaces(session.user.id);
      await goToFollowStep();
    } catch (e) {
      Alert.alert(
        "No se pudieron guardar las visitas",
        e instanceof Error ? e.message : "Revisa la conexión e inténtalo de nuevo.",
      );
    } finally {
      setIsSaving(false);
    }
  }, [drafts, goToFollowStep, places, session?.accessToken, session?.user.id]);

  const handlePrimaryAction = useCallback(() => {
    if (isMultiPlace && !isLastPlace) {
      handleContinue();
      return;
    }
    void handlePublish();
  }, [handleContinue, handlePublish, isLastPlace, isMultiPlace]);

  const primaryButtonLabel = useMemo(() => {
    if (isSaving) {
      return "Publicando…";
    }
    if (isMultiPlace) {
      return isLastPlace ? "Publicar reseñas" : "Continuar";
    }
    return "Publicar reseña";
  }, [isLastPlace, isMultiPlace, isSaving]);

  const screenTitle = isMultiPlace ? "Escribe tus reseñas" : "Escribe tu primer reseña";

  const placeSwitcher = useMemo(() => {
    if (!isMultiPlace) {
      return undefined;
    }
    return {
      activeIndex: reviewIndex,
      onSelectIndex: selectReviewIndex,
      options: places.map((place) => ({
        id: place.googlePlaceId,
        label: place.name,
        photoUrl: place.photoUrl,
      })),
    };
  }, [isMultiPlace, places, reviewIndex, selectReviewIndex]);

  if (!session?.accessToken) {
    return <Redirect href="/(onboarding)/welcome" />;
  }

  if (phase === "loading") {
    return (
      <OnboardingShell onBack={goBack}>
        <View style={styles.centered}>
          <Text style={styles.muted}>Cargando…</Text>
        </View>
      </OnboardingShell>
    );
  }

  if (phase === "emptyChoice") {
    return (
      <OnboardingShell
        onBack={goBack}
        subtitle="Puedes publicar visitas y reseñas cuando quieras desde cada lugar o tu perfil."
        title="Reseña opcional"
        footer={
          <GradientButton label="Entrar a FECA" onPress={() => void onSkipReview()} />
        }
      >
        <View />
      </OnboardingShell>
    );
  }

  if (!draftsReady || !selected || !currentDraft) {
    return (
      <OnboardingShell onBack={goBack}>
        <View style={styles.centered}>
          <Text style={styles.muted}>Cargando…</Text>
        </View>
      </OnboardingShell>
    );
  }

  const writeReviewProps = {
    availableCustomPlaceTags: availableTags,
    belowNoteSlot: (
      <VisitVisitedAtField
        onChangeYyyyMmDd={(visitedAt) => patchCurrentDraft({ visitedAt })}
        valueYyyyMmDd={currentDraft.visitedAt}
      />
    ),
    isManualPlace: false,
    isSaving,
    manualAddress: "",
    note: currentDraft.note,
    onAddCustomPlaceTag: addCustomTag,
    onBackFromDetails: goBack,
    onManualAddressChange: () => {},
    onNoteChange: (note: string) => patchCurrentDraft({ note }),
    onPublish: () => void handlePublish(),
    onRatingChange: (rating: number) => patchCurrentDraft({ rating }),
    onRichDraftChange: (richDraft: RichVisitDraft) => patchCurrentDraft({ richDraft }),
    placeAddress: selected.address,
    placeName: selected.name,
    placePhotoUrl: selected.photoUrl,
    placeSwitcher,
    rating: currentDraft.rating,
    richDraft: currentDraft.richDraft,
    showEditPlace: false,
    showInlineActions: false,
    onEditPlace: () => {},
  };

  return (
    <OnboardingShell
      bare
      onBack={goBack}
      scrollable={false}
      footer={
        <View style={styles.footer}>
          <GradientButton
            disabled={isSaving}
            label={primaryButtonLabel}
            onPress={handlePrimaryAction}
          />
          <TextLinkButton label="Omitir sin publicar" onPress={() => void onSkipReview()} />
        </View>
      }
    >
      <View style={styles.content}>
        <View style={styles.intro}>
          <Text style={styles.title}>{screenTitle}</Text>
          {isMultiPlace ? (
            <Text style={styles.stepMeta}>
              Lugar {reviewIndex + 1} de {places.length}
            </Text>
          ) : null}
        </View>

        <View style={styles.editorialWrap}>
          <WriteReviewEditorial {...writeReviewProps} />
        </View>
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    gap: fecaTheme.spacing.lg,
    minHeight: 0,
  },
  intro: {
    gap: fecaTheme.spacing.xs,
  },
  title: {
    color: fecaTheme.colors.onSurface,
    fontFamily: "Newsreader_700Bold",
    fontSize: 28,
    lineHeight: 34,
  },
  stepMeta: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    fontFamily: "PlusJakartaSans_600SemiBold",
  },
  editorialWrap: {
    flex: 1,
    marginHorizontal: -fecaTheme.spacing.xl,
    minHeight: 0,
  },
  footer: {
    gap: fecaTheme.spacing.sm,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    padding: fecaTheme.spacing.xl,
  },
  muted: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    textAlign: "center",
  },
});
