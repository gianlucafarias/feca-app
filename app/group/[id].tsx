import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  LayoutAnimation,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { EditPlanSheet, type EditPlanValues } from "@/components/groups/edit-plan-sheet";
import { PlanDetail } from "@/components/plans/plan-detail";
import { GroupEventsSection } from "@/components/groups/group-events-section";
import { GroupMembersSection } from "@/components/groups/group-members-section";
import { GroupPlanSummary } from "@/components/groups/group-plan-summary";
import { InviteFriendsSheet } from "@/components/groups/invite-friends-sheet";
import { ProposePlaceSheet } from "@/components/groups/propose-place-sheet";
import { SharePlanSheet } from "@/components/groups/share-plan-sheet";
import { EmptyState } from "@/components/ui/empty-state";
import { PageBackground } from "@/components/ui/page-background";
import { SaveToListSheet } from "@/components/ui/save-to-list-sheet";
import { StackScreenHeader } from "@/components/ui/stack-screen-header";
import { ApiRequestError } from "@/lib/api/base";
import {
  addGroupEventApi,
  addGroupMembers,
  fetchGroup,
  leaveGroup,
  setGroupEventRsvp,
  updateGroup,
} from "@/lib/api/groups";
import { fetchPlan } from "@/lib/api/plans";
import { fetchMySavedPlaces } from "@/lib/api/saved";
import { fetchMyVisits } from "@/lib/api/visits";
import {
  mapApiGroupToFecaGroup,
  mapApiSavedRowToSavedPlace,
} from "@/lib/feca/map-api-social";
import { mapApiPlanToFecaPlan } from "@/lib/plans/normalize";
import { mapApiVisitToVisit } from "@/lib/visits/map-api-visit";
import { useAuth } from "@/providers/auth-provider";
import { fecaTheme } from "@/theme/feca";
import type {
  EventRsvp,
  FecaGroup,
  GroupEvent,
  Place,
  SavedPlace,
  Visit,
} from "@/types/feca";

export default function GroupDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const accessToken = session?.accessToken;
  const [apiGroup, setApiGroup] = useState<FecaGroup | null>(null);
  const [publicPlan, setPublicPlan] = useState<ReturnType<typeof mapApiPlanToFecaPlan> | null>(null);
  const [groupLoading, setGroupLoading] = useState(false);
  const [apiVisits, setApiVisits] = useState<Visit[] | null>(null);
  const [apiSaved, setApiSaved] = useState<SavedPlace[] | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [shareVisible, setShareVisible] = useState(false);
  const [inviteVisible, setInviteVisible] = useState(false);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [saveGroupSheetOpen, setSaveGroupSheetOpen] = useState(false);
  const [editPlanVisible, setEditPlanVisible] = useState(false);
  const [editPlanBusy, setEditPlanBusy] = useState(false);
  const [proposeVisible, setProposeVisible] = useState(false);

  const currentUserId = session?.user.id;

  const isActiveMember = useMemo(() => {
    if (!apiGroup || !currentUserId) return false;
    if (apiGroup.viewerMembership === "none") return false;
    return apiGroup.members.some(
      (m) => m.user.id === currentUserId && m.accepted !== false,
    );
  }, [apiGroup, currentUserId]);

  const isPlanOwner = useMemo(
    () =>
      Boolean(
        currentUserId &&
          apiGroup &&
          apiGroup.viewerMembership !== "none" &&
          apiGroup.createdBy.id === currentUserId,
      ),
    [apiGroup, currentUserId],
  );

  const canProposePlace = useMemo(() => {
    if (!apiGroup || !currentUserId) return false;
    if (apiGroup.viewerMembership === "none") return false;
    if (apiGroup.placeProposalPolicy === "owner_only") {
      return apiGroup.createdBy.id === currentUserId;
    }
    return true;
  }, [apiGroup, currentUserId]);

  useEffect(() => {
    if (!id || !accessToken) {
      setApiGroup(null);
      setGroupLoading(false);
      return;
    }
    setGroupLoading(true);
    setPublicPlan(null);
    void fetchPlan(id, accessToken)
      .then((plan) => {
        setPublicPlan(mapApiPlanToFecaPlan(plan));
        setApiGroup(null);
      })
      .catch(() => fetchGroup(id, accessToken)
        .then((g) => setApiGroup(mapApiGroupToFecaGroup(g)))
        .catch(() => setApiGroup(null)))
      .finally(() => setGroupLoading(false));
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

  const profileVisits = useMemo(() => apiVisits ?? [], [apiVisits]);
  const savedPlaces = useMemo(() => apiSaved ?? [], [apiSaved]);

  const recentPlaces = useMemo(() => {
    const seen = new Set<string>();
    const result: Place[] = [];
    for (const v of profileVisits) {
      if (!seen.has(v.place.id)) {
        seen.add(v.place.id);
        result.push(v.place);
      }
    }
    return result;
  }, [profileVisits]);

  const savedPlacesList = useMemo(
    () => savedPlaces.map((s) => s.place),
    [savedPlaces],
  );

  const existingMemberIds = useMemo(
    () => (apiGroup?.members ?? []).map((m) => String(m.user.id)),
    [apiGroup?.members],
  );

  const reloadGroup = useCallback(async () => {
    if (!id || !accessToken) return;
    try {
      const g = await fetchGroup(id, accessToken);
      setApiGroup(mapApiGroupToFecaGroup(g));
    } catch {
      setApiGroup(null);
    }
  }, [accessToken, id]);

  const handleConfirmInvites = (memberIds: string[]) => {
    if (!id || !accessToken || memberIds.length === 0) return;
    setInviteBusy(true);
    void (async () => {
      try {
        const g = await addGroupMembers(id, accessToken, { memberIds });
        setApiGroup(mapApiGroupToFecaGroup(g));
        setInviteVisible(false);
      } catch (err) {
        let message =
          err instanceof Error ? err.message : "No se pudo completar la invitación";
        if (
          ApiRequestError.is(err) &&
          err.code === "INVITE_NOT_ALLOWED_BY_TARGET_POLICY"
        ) {
          message =
            "Esta persona solo acepta invitaciones de usuarios que sigue. Si no te sigue, no podrá unirse por esta vía.";
        }
        Alert.alert("No se pudo invitar", message);
      } finally {
        setInviteBusy(false);
      }
    })();
  };

  const handleSaveEditPlan = (values: EditPlanValues) => {
    if (!id || !accessToken) return;
    const name = values.name.trim();
    if (!name) {
      Alert.alert("Nombre", "El plan necesita un nombre.");
      return;
    }
    setEditPlanBusy(true);
    void (async () => {
      try {
        const g = await updateGroup(id, accessToken, {
          name,
          visibility: values.visibility,
          placeProposalPolicy: values.placeProposalPolicy,
          memberProposalInteraction: values.memberProposalInteraction,
        });
        setApiGroup(mapApiGroupToFecaGroup(g));
        setEditPlanVisible(false);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "No se pudo guardar el plan";
        Alert.alert("Error", message);
      } finally {
        setEditPlanBusy(false);
      }
    })();
  };

  const handleLeavePlan = () => {
    if (!id || !accessToken) return;
    Alert.alert(
      "Salir del plan",
      "No vas a recibir más avisos de este plan. Puedes volver a unirte con el código si te invitan de nuevo.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Salir",
          style: "destructive",
          onPress: () => {
            void (async () => {
              try {
                await leaveGroup(id, accessToken);
                router.back();
              } catch (err) {
                const message =
                  err instanceof Error ? err.message : "No se pudo salir del plan";
                Alert.alert("Error", message);
              }
            })();
          },
        },
      ],
    );
  };

  const handleEventRsvp = (eventId: string, rsvp: EventRsvp) => {
    if (!id || !accessToken) return;
    void (async () => {
      try {
        const g = await setGroupEventRsvp(id, eventId, accessToken, { rsvp });
        setApiGroup(mapApiGroupToFecaGroup(g));
      } catch {
        /* noop */
      }
    })();
  };

  const handleConfirmPropose = (place: Place, date: string) => {
    if (!id || !accessToken) return;
    void (async () => {
      try {
        const isGoogleOnlyId =
          Boolean(place.googlePlaceId) && place.id === place.googlePlaceId;
        await addGroupEventApi(id, accessToken, {
          ...(isGoogleOnlyId ? {} : { placeId: place.id }),
          ...(place.googlePlaceId
            ? { googlePlaceId: place.googlePlaceId }
            : {}),
          date,
        });
        await reloadGroup();
        setProposeVisible(false);
      } catch {
        return;
      }
    })();
  };

  const group = apiGroup;

  if (!accessToken) {
    return <Redirect href="/(onboarding)/welcome" />;
  }

  if (groupLoading && !apiGroup) {
    return (
      <PageBackground>
        <StackScreenHeader title="" titleAlignment="leading" />
        <View style={styles.stateBody}>
          <ActivityIndicator color={fecaTheme.colors.primary} size="large" />
        </View>
      </PageBackground>
    );
  }

  if (publicPlan) {
    return <PlanDetail accessToken={accessToken} plan={publicPlan} />;
  }

  if (!group) {
    return (
      <PageBackground>
        <StackScreenHeader title="" titleAlignment="leading" />
        <View style={styles.stateBody}>
          <EmptyState
            description="Este plan no existe o fue eliminado."
            icon="alert-circle-outline"
            title="Plan no encontrado"
          />
        </View>
      </PageBackground>
    );
  }

  const isPublicPeek = group.viewerMembership === "none";
  const memberRollupCount =
    group.members.length > 0
      ? group.members.length
      : (group.memberCount ?? 0);

  const inviteCode =
    isPublicPeek ? null : (group.inviteCode?.trim() ?? null);
  const inviteLink = inviteCode ? `https://feca.cc/invite/${inviteCode}` : null;

  const upcoming = group.events.filter((e) => e.status !== "completed");
  const past = group.events.filter((e) => e.status === "completed");

  const toggleExpand = (eventId: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedId((current) => (current === eventId ? null : eventId));
  };

  return (
    <PageBackground>
      <StackScreenHeader
        right={
          !isPublicPeek ? (
            <View style={styles.headerActions}>
              <Pressable
                accessibilityLabel="Guardar plan en lista"
                accessibilityRole="button"
                onPress={() => setSaveGroupSheetOpen(true)}
                style={styles.headerActionBtn}
              >
                <Ionicons
                  color={fecaTheme.colors.onSurface}
                  name="bookmark-outline"
                  size={20}
                />
              </Pressable>
              <Pressable
                accessibilityLabel="Compartir plan"
                accessibilityRole="button"
                onPress={() => setShareVisible(true)}
                style={styles.headerActionBtn}
              >
                <Ionicons
                  color={fecaTheme.colors.onSurface}
                  name="share-outline"
                  size={18}
                />
              </Pressable>
            </View>
          ) : undefined
        }
        title={group.name}
        titleAlignment="leading"
      />
      <ScrollView
        alwaysBounceVertical={false}
        bounces={false}
        overScrollMode="never"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <GroupPlanSummary
          canLeavePlan={isActiveMember && !isPlanOwner}
          createdBy={group.createdBy}
          currentUserId={currentUserId}
          isPlanOwner={isPlanOwner}
          isPublicPeek={isPublicPeek}
          onPressEditPlan={() => setEditPlanVisible(true)}
          onPressLeavePlan={handleLeavePlan}
        />

        <GroupMembersSection
          currentUserId={currentUserId}
          isPlanOwner={isPlanOwner}
          isPublicPeek={isPublicPeek}
          memberRollupCount={memberRollupCount}
          members={group.members}
          onPressInvite={() => setInviteVisible(true)}
        />

        <GroupEventsSection
          currentUserId={currentUserId}
          emptyState={{
            icon: "cafe-outline",
            title: "Sin planes todavía",
            description: canProposePlace
              ? "Toca + para proponer un lugar y una fecha."
              : "Solo quien creó el plan puede proponer salidas.",
          }}
          events={upcoming}
          expandedId={expandedId}
          isPublicPeek={isPublicPeek}
          onPressEventPlace={(event: GroupEvent) =>
            router.push(`/place/${event.place.googlePlaceId ?? event.place.id}`)
          }
          onPressPropose={canProposePlace ? () => setProposeVisible(true) : undefined}
          onPressReview={() => router.push("/visit/new")}
          onRsvp={handleEventRsvp}
          onToggleExpand={toggleExpand}
          title="Próximos planes"
        />

        {past.length > 0 ? (
          <GroupEventsSection
            currentUserId={currentUserId}
            events={past}
            expandedId={expandedId}
            isPublicPeek={isPublicPeek}
            onPressEventPlace={(event: GroupEvent) =>
              router.push(`/place/${event.place.googlePlaceId ?? event.place.id}`)
            }
            onPressReview={() => router.push("/visit/new")}
            onRsvp={handleEventRsvp}
            onToggleExpand={toggleExpand}
            title={`Salidas pasadas (${past.length})`}
          />
        ) : null}
      </ScrollView>

      <ProposePlaceSheet
        accessToken={accessToken}
        cityGooglePlaceId={session?.user.cityGooglePlaceId}
        onClose={() => setProposeVisible(false)}
        onConfirm={handleConfirmPropose}
        recentPlaces={recentPlaces}
        savedPlaces={savedPlacesList}
        userLat={session?.user.lat}
        userLng={session?.user.lng}
        visible={proposeVisible}
      />

      <EditPlanSheet
        busy={editPlanBusy}
        group={group}
        onClose={() => setEditPlanVisible(false)}
        onSave={handleSaveEditPlan}
        visible={editPlanVisible}
      />

      <SharePlanSheet
        inviteCode={inviteCode}
        inviteLink={inviteLink}
        onClose={() => setShareVisible(false)}
        visible={shareVisible}
      />

      <InviteFriendsSheet
        accessToken={accessToken}
        busy={inviteBusy}
        existingMemberIds={existingMemberIds}
        onClose={() => setInviteVisible(false)}
        onConfirm={handleConfirmInvites}
        visible={inviteVisible}
      />

      <SaveToListSheet
        accessToken={accessToken}
        onClose={() => setSaveGroupSheetOpen(false)}
        target={
          group
            ? {
                type: "group",
                groupId: group.id,
                groupName: group.name,
                photoUrl: group.events[0]?.place.photoUrl ?? null,
              }
            : null
        }
        visible={saveGroupSheetOpen}
      />
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingBottom: 80,
    paddingHorizontal: fecaTheme.spacing.xl,
    paddingTop: fecaTheme.spacing.sm,
  },
  stateBody: {
    flex: 1,
    justifyContent: "center",
    paddingBottom: fecaTheme.spacing.xxl,
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  headerActions: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
  },
  headerActionBtn: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.high,
    borderRadius: fecaTheme.radii.pill,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
});
