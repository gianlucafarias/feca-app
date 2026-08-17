import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  UIManager,
  View,
} from "react-native";

import { FriendRow } from "@/components/cards/friend-row";
import { ProposePlaceSheet } from "@/components/groups/propose-place-sheet";
import { FormField } from "@/components/ui/form-field";
import { GradientButton } from "@/components/ui/gradient-button";
import { PageBackground } from "@/components/ui/page-background";
import { TextLinkButton } from "@/components/ui/text-link-button";
import { useKeyboardBottomInset } from "@/hooks/use-keyboard-bottom-inset";
import { fetchMyFriends } from "@/lib/api/friends";
import { createGroup, joinGroupByCode } from "@/lib/api/groups";
import { createPlan } from "@/lib/api/plans";
import { mapApiUserPublicToUser } from "@/lib/feca/map-api-user";
import { filterUsersBySearchQuery } from "@/lib/feca/user-search-query";
import { useAuth } from "@/providers/auth-provider";
import { fecaTheme } from "@/theme/feca";
import type {
  GroupVisibility,
  MemberProposalInteraction,
  Place,
  User,
} from "@/types/feca";

type Step = "name" | "join" | "members" | "success";

function formatPlanDateLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    weekday: "short",
  }).format(date);
}

export default function NewGroupScreen() {
  const { session } = useAuth();
  const accessToken = session?.accessToken;
  const [friends, setFriends] = useState<User[]>([]);
  const [step, setStep] = useState<Step>("name");
  const [groupName, setGroupName] = useState("");
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [friendSearch, setFriendSearch] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [joinBusy, setJoinBusy] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [planVisibility, setPlanVisibility] =
    useState<GroupVisibility>("public");
  const [joinPolicy, setJoinPolicy] = useState<"open" | "request_approval" | "invite_only">("open");
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [placePickerVisible, setPlacePickerVisible] = useState(false);
  const [planMemberInteraction, setPlanMemberInteraction] =
    useState<MemberProposalInteraction>("collaborative");
  const keyboardInset = useKeyboardBottomInset();

  const loadFriends = useCallback(
    async (serverQuery?: string) => {
      if (!accessToken) {
        setFriends([]);
        return;
      }
      try {
        const res = await fetchMyFriends(accessToken, {
          limit: 50,
          ...(serverQuery && serverQuery.length >= 2
            ? { q: serverQuery }
            : {}),
        });
        setFriends(res.friends.map(mapApiUserPublicToUser));
      } catch {
        setFriends([]);
      }
    },
    [accessToken],
  );

  useEffect(() => {
    if (!accessToken || step !== "members") {
      return;
    }
    const raw = friendSearch.trim();
    if (raw.length >= 2) {
      const t = setTimeout(() => {
        void loadFriends(raw);
      }, 300);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      void loadFriends(undefined);
    }, 0);
    return () => clearTimeout(t);
  }, [accessToken, step, friendSearch, loadFriends]);

  useEffect(() => {
    if (UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
  }, []);

  useEffect(() => {
    if (step !== "success") return;
    const timeout = setTimeout(() => router.back(), 1500);
    return () => clearTimeout(timeout);
  }, [step]);

  const filteredFriends = useMemo(() => {
    const raw = friendSearch.trim();
    if (raw.length >= 2) {
      return friends;
    }
    return filterUsersBySearchQuery(friends, raw);
  }, [friends, friendSearch]);

  const goToStep = (next: Step) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setStep(next);
  };

  const toggleMember = (id: string) => {
    setSelectedMemberIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  };

  if (!accessToken) {
    return <Redirect href="/(onboarding)/welcome" />;
  }

  const handleCreate = () => {
    Keyboard.dismiss();
    void (async () => {
      setCreateBusy(true);
      try {
        if (planVisibility === "public" || planVisibility === "public_followers") {
          if (!selectedPlace || !selectedDate) return;
          const created = await createPlan(accessToken, {
            title: groupName.trim(),
            ...(selectedPlace.id !== selectedPlace.googlePlaceId
              ? { placeId: selectedPlace.id }
              : {}),
            ...(selectedPlace.googlePlaceId
              ? { googlePlaceId: selectedPlace.googlePlaceId }
              : {}),
            dateTime: selectedDate,
            visibility: planVisibility,
            joinPolicy,
            ...(description.trim() ? { description: description.trim() } : {}),
            ...(selectedMemberIds.length > 0 ? { inviteUserIds: selectedMemberIds } : {}),
          });
          router.replace(`/group/${created.id}`);
        } else {
          await createGroup(accessToken, {
            name: groupName,
            memberIds: selectedMemberIds,
            visibility: "private",
            placeProposalPolicy: "all_members",
            memberProposalInteraction: planMemberInteraction,
          });
          goToStep("success");
        }
      } catch {
        return;
      } finally {
        setCreateBusy(false);
      }
    })();
  };

  const handleJoinByCode = () => {
    Keyboard.dismiss();
    const code = joinCode.trim();
    if (!code) return;

    setJoinBusy(true);
    void (async () => {
      try {
        const group = await joinGroupByCode(accessToken, { code });
        router.replace(`/group/${group.id}`);
      } catch {
        setJoinBusy(false);
      }
    })();
  };

  return (
    <PageBackground>
      <View style={styles.root}>
        <View style={styles.topBar}>
          <Pressable
            onPress={() => {
              if (step === "members") {
                goToStep("name");
                return;
              }
              if (step === "join") {
                setJoinCode("");
                goToStep("name");
                return;
              }
              router.back();
            }}
            style={styles.navButton}
          >
            <Ionicons color={fecaTheme.colors.onSurface} name="chevron-back" size={18} />
          </Pressable>
          <Pressable onPress={() => router.back()} style={styles.navButton}>
            <Ionicons color={fecaTheme.colors.onSurface} name="close" size={20} />
          </Pressable>
        </View>

        {step === "name" ? (
          <View style={styles.stepWrap}>
            <Text style={styles.title}>Nuevo plan</Text>
            <Text style={styles.stepSubtitle}>
              Un nombre para organizar salidas con fecha y lugar (no hace falta que sea eterno).
            </Text>
            <FormField
              autoCapitalize="words"
              autoCorrect={false}
              onChangeText={setGroupName}
              onSubmitEditing={() => {
                Keyboard.dismiss();
                if (groupName.trim()) {
                  goToStep("members");
                }
              }}
              placeholder="Nombre del plan..."
              returnKeyType="next"
              value={groupName}
            />
            <Pressable onPress={() => setPlacePickerVisible(true)} style={styles.placePicker}>
              <Ionicons color={fecaTheme.colors.primary} name={selectedPlace ? "checkmark-circle" : "location-outline"} size={20} />
              <View style={styles.placePickerCopy}>
                <Text style={styles.placePickerTitle}>{selectedPlace ? selectedPlace.name : "Elegir lugar y fecha"}</Text>
                <Text style={styles.placePickerMeta}>{selectedDate ? formatPlanDateLabel(selectedDate) : "Necesario para un plan público"}</Text>
              </View>
              <Ionicons color={fecaTheme.colors.muted} name="chevron-forward" size={18} />
            </Pressable>
            <FormField
              label="Descripción (opcional)"
              multiline
              onChangeText={setDescription}
              placeholder="¿Qué te gustaría hacer?"
              value={description}
            />
            <Text style={styles.planSettingsTitle}>Visibilidad</Text>
            <Text style={styles.planSettingsHint}>
              Público aparece en Descubrir. Solo seguidores queda visible para tu red.
              Privado se comparte por invitación o código.
            </Text>
            <View style={styles.planChipRow}>
              <Pressable
                onPress={() => setPlanVisibility("public")}
                style={[
                  styles.planChip,
                  planVisibility === "public" && styles.planChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.planChipText,
                    planVisibility === "public" && styles.planChipTextActive,
                  ]}
                >
                  Público
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setPlanVisibility("public_followers")}
                style={[
                  styles.planChip,
                  planVisibility === "public_followers" && styles.planChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.planChipText,
                    planVisibility === "public_followers" && styles.planChipTextActive,
                  ]}
                >
                  Solo seguidores
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setPlanVisibility("private")}
                style={[
                  styles.planChip,
                  planVisibility === "private" && styles.planChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.planChipText,
                    planVisibility === "private" &&
                      styles.planChipTextActive,
                  ]}
                >
                  Privado e invitación
                </Text>
              </Pressable>
            </View>

            <Text style={styles.planSettingsTitle}>Quién puede unirse</Text>
            <View style={styles.planChipRow}>
              <Pressable
                onPress={() => setJoinPolicy("open")}
                style={[
                  styles.planChip,
                  joinPolicy === "open" && styles.planChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.planChipText,
                    joinPolicy === "open" && styles.planChipTextActive,
                  ]}
                >
                  Abierto
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setJoinPolicy("request_approval")}
                style={[
                  styles.planChip,
                  joinPolicy === "request_approval" && styles.planChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.planChipText,
                    joinPolicy === "request_approval" && styles.planChipTextActive,
                  ]}
                >
                  Solicitar
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setJoinPolicy("invite_only")}
                style={[
                  styles.planChip,
                  joinPolicy === "invite_only" && styles.planChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.planChipText,
                    joinPolicy === "invite_only" && styles.planChipTextActive,
                  ]}
                >
                  Solo invitados
                </Text>
              </Pressable>
            </View>

            <Text style={styles.planSettingsTitle}>Propuestas de otros miembros</Text>
            <Text style={styles.planSettingsHint}>
              Colaborativo: votación y confirmación. Anuncio: sin votar ni
              confirmar planes propuestos por otros.
            </Text>
            <View style={styles.planChipRow}>
              <Pressable
                onPress={() => setPlanMemberInteraction("collaborative")}
                style={[
                  styles.planChip,
                  planMemberInteraction === "collaborative" &&
                    styles.planChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.planChipText,
                    planMemberInteraction === "collaborative" &&
                      styles.planChipTextActive,
                  ]}
                >
                  Colaborativo
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setPlanMemberInteraction("announcement_locked")}
                style={[
                  styles.planChip,
                  planMemberInteraction === "announcement_locked" &&
                    styles.planChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.planChipText,
                    planMemberInteraction === "announcement_locked" &&
                      styles.planChipTextActive,
                  ]}
                >
                  Solo anuncio
                </Text>
              </Pressable>
            </View>

            <View style={styles.spacer} />
            <Pressable onPress={() => goToStep("join")} style={styles.joinLink}>
              <Ionicons color={fecaTheme.colors.primary} name="enter-outline" size={16} />
              <Text style={styles.joinLinkText}>Tengo un código de invitación</Text>
            </Pressable>
            <GradientButton
              disabled={!groupName.trim() || ((planVisibility === "public" || planVisibility === "public_followers") && (!selectedPlace || !selectedDate))}
              label="Siguiente"
              onPress={() => goToStep("members")}
            />
          </View>
        ) : null}

        {step === "join" ? (
          <View style={styles.stepWrap}>
            <Text style={styles.title}>Unirme con código</Text>
            <Text style={styles.joinDescription}>
              Es el código de 8 caracteres que te compartió quien creó el plan.
            </Text>
            <FormField
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={12}
              onChangeText={setJoinCode}
              onSubmitEditing={() => {
                Keyboard.dismiss();
                if (joinCode.trim() && !joinBusy) {
                  handleJoinByCode();
                }
              }}
              placeholder="Código de invitación"
              returnKeyType="go"
              value={joinCode}
            />
            <View style={styles.spacer} />
            <GradientButton
              disabled={!joinCode.trim() || joinBusy}
              label={joinBusy ? "Uniendo…" : "Unirme"}
              onPress={handleJoinByCode}
            />
            <TextLinkButton
              label="Volver"
              onPress={() => {
                setJoinCode("");
                goToStep("name");
              }}
            />
          </View>
        ) : null}

        {step === "members" ? (
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={styles.stepWrap}
          >
            <Text style={styles.title}>Invitar amigos</Text>
            <Text style={styles.membersHint}>
              Es opcional: puedes elegir gente ahora o crear el plan sin invitados y sumar
              amigos más tarde desde el plan.
            </Text>
            {selectedMemberIds.length > 0 ? (
              <Text style={styles.selectedCount}>
                {selectedMemberIds.length} seleccionado{selectedMemberIds.length > 1 ? "s" : ""}
              </Text>
            ) : null}
            <FormField
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setFriendSearch}
              onSubmitEditing={Keyboard.dismiss}
              placeholder="Buscar amigo..."
              returnKeyType="search"
              value={friendSearch}
            />
            <ScrollView
              alwaysBounceVertical={false}
              bounces={false}
              overScrollMode="never"
              contentContainerStyle={{
                flexGrow: 1,
                paddingBottom:
                  keyboardInset > 0
                    ? keyboardInset + fecaTheme.spacing.xl
                    : fecaTheme.spacing.md,
              }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              style={styles.listScroll}
            >
              {filteredFriends.length === 0 ? (
                <Text style={styles.emptyFriends}>
                  {friends.length === 0
                    ? "Todavía no tienes amigos en feca. Puedes crear el plan igual y compartir el código cuando quieras."
                    : "No encontramos coincidencias con la búsqueda."}
                </Text>
              ) : (
                filteredFriends.map((friend) => (
                  <FriendRow
                    key={friend.id}
                    mode="picker"
                    onPress={() => toggleMember(friend.id)}
                    selected={selectedMemberIds.includes(friend.id)}
                    user={friend}
                  />
                ))
              )}
            </ScrollView>
            <View style={styles.actions}>
              <GradientButton
                disabled={createBusy}
                label={
                  createBusy
                    ? "Creando…"
                    : selectedMemberIds.length === 0
                      ? "Crear plan sin invitados"
                      : "Crear plan"
                }
                onPress={handleCreate}
              />
              <TextLinkButton label="Atrás" onPress={() => goToStep("name")} />
            </View>
          </KeyboardAvoidingView>
        ) : null}

        {step === "success" ? (
          <Pressable
            onPress={() => router.back()}
            style={styles.successPressable}
          >
            <View style={styles.successWrap}>
              <Ionicons color={fecaTheme.colors.primary} name="checkmark-circle" size={64} />
              <Text style={styles.successTitle}>Plan creado</Text>
              <Text style={styles.successMeta}>{groupName}</Text>
            </View>
          </Pressable>
        ) : null}
        <ProposePlaceSheet
          accessToken={accessToken}
          cityGooglePlaceId={session?.user.cityGooglePlaceId}
          onClose={() => setPlacePickerVisible(false)}
          onConfirm={(place, date) => {
            setSelectedPlace(place);
            setSelectedDate(date);
            setPlacePickerVisible(false);
          }}
          recentPlaces={[]}
          savedPlaces={[]}
          userLat={session?.user.lat}
          userLng={session?.user.lng}
          visible={placePickerVisible}
        />
      </View>
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: fecaTheme.spacing.xl,
    paddingTop: fecaTheme.spacing.xl,
  },
  navButton: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.high,
    borderRadius: fecaTheme.radii.pill,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  stepWrap: {
    flex: 1,
    paddingBottom: fecaTheme.spacing.xl,
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  title: {
    ...fecaTheme.typography.headline,
    color: fecaTheme.colors.onSurface,
    marginBottom: fecaTheme.spacing.sm,
    marginTop: fecaTheme.spacing.xl,
  },
  stepSubtitle: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: fecaTheme.spacing.lg,
  },
  placePicker: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.sm,
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    marginTop: fecaTheme.spacing.md,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  placePickerCopy: { flex: 1, gap: 2 },
  placePickerTitle: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.onSurface, fontSize: 14 },
  placePickerMeta: { ...fecaTheme.typography.meta, color: fecaTheme.colors.muted, fontSize: 12 },
  planSettingsTitle: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 14,
    marginBottom: fecaTheme.spacing.xs,
    marginTop: fecaTheme.spacing.md,
  },
  planSettingsHint: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: fecaTheme.spacing.sm,
  },
  planChipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: fecaTheme.spacing.sm,
    marginBottom: fecaTheme.spacing.xs,
  },
  planChip: {
    backgroundColor: fecaTheme.surfaces.high,
    borderRadius: fecaTheme.radii.pill,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  planChipActive: {
    backgroundColor: fecaTheme.colors.primary,
  },
  planChipText: {
    ...fecaTheme.typography.label,
    color: fecaTheme.colors.onSurface,
  },
  planChipTextActive: {
    color: fecaTheme.colors.onPrimary,
  },
  selectedCount: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.primary,
    marginBottom: fecaTheme.spacing.sm,
  },
  membersHint: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: fecaTheme.spacing.md,
  },
  emptyFriends: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  listScroll: {
    flex: 1,
    marginTop: fecaTheme.spacing.sm,
  },
  spacer: {
    flex: 1,
  },
  joinLink: {
    alignItems: "center",
    alignSelf: "center",
    flexDirection: "row",
    gap: 6,
    marginBottom: fecaTheme.spacing.lg,
    paddingVertical: fecaTheme.spacing.sm,
  },
  joinLinkText: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.primary,
    fontSize: 14,
  },
  joinDescription: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: fecaTheme.spacing.lg,
  },
  actions: {
    gap: fecaTheme.spacing.md,
    marginTop: fecaTheme.spacing.xl,
  },
  successPressable: {
    flex: 1,
  },
  successWrap: {
    alignItems: "center",
    flex: 1,
    gap: fecaTheme.spacing.sm,
    justifyContent: "center",
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  successTitle: {
    ...fecaTheme.typography.title,
    color: fecaTheme.colors.onSurface,
  },
  successMeta: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
  },
});
