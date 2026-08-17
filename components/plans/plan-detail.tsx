import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { AvatarBadge } from "@/components/ui/avatar-badge";
import { StackScreenHeader } from "@/components/ui/stack-screen-header";
import {
  fetchPlan,
  fetchPlanRequests,
  joinPlan,
  leavePlan,
  cancelPlanJoinRequest,
  reportPlan,
  requestToJoinPlan,
  resolvePlanRequest,
  setPlanRsvp,
} from "@/lib/api/plans";
import { mapApiPlanToFecaPlan, normalizeApiPlanRequest } from "@/lib/plans/normalize";
import { selectPlanCta } from "@/lib/plans/state";
import { fecaTheme } from "@/theme/feca";
import type { ApiPlanRequest } from "@/types/api";
import type { EventRsvp, FecaPlan } from "@/types/feca";

type PlanDetailProps = { plan: FecaPlan; accessToken: string };

const RSVP_OPTIONS: { label: string; value: EventRsvp }[] = [
  { label: "Voy", value: "going" },
  { label: "Tal vez", value: "maybe" },
  { label: "No puedo", value: "declined" },
];

export function PlanDetail({ plan: initialPlan, accessToken }: PlanDetailProps) {
  const [plan, setPlan] = useState(initialPlan);
  const [requests, setRequests] = useState<ApiPlanRequest[]>([]);
  const [requestsVisible, setRequestsVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    const next = await fetchPlan(plan.id, accessToken);
    setPlan(mapApiPlanToFecaPlan(next));
  }, [accessToken, plan.id]);

  useEffect(() => {
    setPlan(initialPlan);
  }, [initialPlan]);

  const loadRequests = useCallback(async () => {
    try {
      setRequests((await fetchPlanRequests(plan.id, accessToken)).map(normalizeApiPlanRequest));
      setRequestsVisible(true);
    } catch (reason) {
      Alert.alert("Solicitudes", reason instanceof Error ? reason.message : "No pudimos cargar las solicitudes.");
    }
  }, [accessToken, plan.id]);

  const runAction = async (action: "join" | "request") => {
    setBusy(true);
    try {
      const next = action === "join" ? await joinPlan(plan.id, accessToken) : await requestToJoinPlan(plan.id, accessToken);
      if (next) setPlan(mapApiPlanToFecaPlan(next)); else await reload();
    } catch (reason) {
      Alert.alert("No se pudo completar", reason instanceof Error ? reason.message : "Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = () => {
    Alert.alert("Salir del plan", "Dejarás de participar en esta salida.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Salir", style: "destructive", onPress: () => { void (async () => { setBusy(true); try { await leavePlan(plan.id, accessToken); await reload(); } catch (reason) { Alert.alert("No se pudo salir", reason instanceof Error ? reason.message : "Inténtalo de nuevo."); } finally { setBusy(false); } })(); } },
    ]);
  };

  const handleCancelRequest = () => {
    Alert.alert("Cancelar solicitud", "¿Quieres retirar tu solicitud para este plan?", [
      { text: "Seguir esperando", style: "cancel" },
      { text: "Cancelar solicitud", style: "destructive", onPress: () => { void (async () => { setBusy(true); try { await cancelPlanJoinRequest(plan.id, accessToken); await reload(); } catch (reason) { Alert.alert("No se pudo cancelar", reason instanceof Error ? reason.message : "Inténtalo de nuevo."); } finally { setBusy(false); } })(); } },
    ]);
  };

  const handleRsvp = async (rsvp: EventRsvp) => {
    if (!plan.nextEventId || !plan.allowsRsvp) return;
    setBusy(true);
    try {
      setPlan(mapApiPlanToFecaPlan(await setPlanRsvp(plan.id, plan.nextEventId, accessToken, rsvp)));
    } catch (reason) {
      Alert.alert("No se pudo actualizar tu respuesta", reason instanceof Error ? reason.message : "Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    await Share.share({ message: `${plan.title} · ${plan.placeName}\nhttps://feca.cc/group/${plan.id}` });
  };

  const handleReport = () => {
    Alert.alert("Reportar plan", "¿Quieres reportar este plan por contenido inapropiado?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Reportar", style: "destructive", onPress: () => { void reportPlan(plan.id, accessToken, "inappropriate_content").then(() => Alert.alert("Reporte enviado", "Gracias por avisarnos.")).catch((reason) => Alert.alert("No se pudo reportar", reason instanceof Error ? reason.message : "Inténtalo de nuevo.")); } },
    ]);
  };

  const cta = selectPlanCta(plan.viewerParticipation, plan.joinPolicy);
  const canChat = plan.isOwner || plan.isAdmin || plan.viewerParticipation === "approved";
  const canSeeAddress = canChat;

  return (
    <View style={styles.root}>
      <StackScreenHeader
        title={plan.title}
        titleAlignment="leading"
        right={<View style={styles.headerActions}><Pressable accessibilityLabel="Compartir plan" onPress={() => void handleShare()}><Ionicons color={fecaTheme.colors.onSurface} name="share-outline" size={20} /></Pressable><Pressable accessibilityLabel="Reportar plan" onPress={handleReport}><Ionicons color={fecaTheme.colors.onSurface} name="flag-outline" size={19} /></Pressable></View>}
      />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.heroIcon}><Ionicons color={fecaTheme.colors.primary} name="people-outline" size={34} /></View>
        <View style={styles.badges}>
          {plan.followContext ? <View style={styles.socialBadge}><Ionicons color={fecaTheme.colors.primary} name="people-outline" size={14} /><Text style={styles.socialText}>{plan.followContext}</Text></View> : null}
          {plan.approvalRequired ? <View style={styles.approvalBadge}><Text style={styles.approvalText}>Requiere aprobación</Text></View> : null}
        </View>
        <Text style={styles.title}>{plan.title}</Text>
        {plan.description ? <Text style={styles.description}>{plan.description}</Text> : null}
        {plan.createdBy ? <Text style={styles.organizer}>Organiza {plan.createdBy.displayName}</Text> : null}
        <View style={styles.infoCard}>
          <InfoRow icon="location-outline" label={plan.placeName} value={plan.zone} />
          <InfoRow icon="calendar-outline" label={plan.dateTime ? formatDetailDate(plan.dateTime) : "Fecha por confirmar"} value={plan.approvalRequired ? "Plan con acceso controlado" : "Salida pública"} />
          <InfoRow icon="people-outline" label={`${plan.memberCount} ${plan.memberCount === 1 ? "persona" : "personas"}`} value="Participantes" />
        </View>
        {canChat && plan.allowsRsvp ? <View style={styles.rsvpBlock}><Text style={styles.rsvpTitle}>¿Vas?</Text><View style={styles.rsvpRow}>{RSVP_OPTIONS.map((option) => <Pressable key={option.value} disabled={busy} onPress={() => void handleRsvp(option.value)} style={[styles.rsvpChip, plan.myRsvp === option.value && styles.rsvpChipActive]}><Text style={[styles.rsvpChipText, plan.myRsvp === option.value && styles.rsvpChipTextActive]}>{option.label}</Text></Pressable>)}</View></View> : null}
        {!canSeeAddress ? <View style={styles.redaction}><Ionicons color={fecaTheme.colors.primary} name="lock-closed-outline" size={18} /><Text style={styles.redactionText}>Únete al plan para ver la dirección exacta y abrir el chat.</Text></View> : <Text style={styles.address}>{plan.placeAddress || "La dirección se confirmará en el plan."}</Text>}
        <View style={styles.memberSection}><Text style={styles.sectionTitle}>Quiénes van</Text><View style={styles.memberRow}>{plan.members.map((member, index) => <View key={member.id || `${member.displayName}-${index}`} style={styles.member}><AvatarBadge accent={index % 2 ? fecaTheme.colors.secondarySoft : fecaTheme.colors.primary} name={member.displayName} size={40} /><Text numberOfLines={1} style={styles.memberName}>{member.displayName}</Text></View>)}</View></View>
        {canChat ? <Pressable onPress={() => router.push(`/group/${plan.id}/chat`)} style={styles.secondaryButton}><Ionicons color={fecaTheme.colors.primary} name="chatbubble-ellipses-outline" size={19} /><Text style={styles.secondaryButtonText}>Abrir chat del plan</Text></Pressable> : null}
        {plan.isOwner || plan.isAdmin ? <Pressable onPress={() => void loadRequests()} style={styles.secondaryButton}><Ionicons color={fecaTheme.colors.primary} name="person-add-outline" size={19} /><Text style={styles.secondaryButtonText}>Revisar solicitudes</Text></Pressable> : null}
        {plan.viewerParticipation === "requested" ? <Pressable disabled={busy} onPress={handleCancelRequest} style={styles.outlineButton}><Text style={styles.outlineText}>Cancelar solicitud</Text></Pressable> : cta.action === "open" ? (!plan.isOwner ? <Pressable disabled={busy} onPress={handleLeave} style={styles.outlineButton}><Text style={styles.outlineText}>Salir del plan</Text></Pressable> : null) : <Pressable disabled={busy || cta.disabled} onPress={() => void runAction(cta.action === "request" ? "request" : "join")} style={[styles.primaryButton, (busy || cta.disabled) && styles.disabledButton]}><Text style={styles.primaryText}>{busy ? "Guardando…" : cta.label}</Text></Pressable>}
      </ScrollView>
      <RequestsSheet accessToken={accessToken} onClose={() => setRequestsVisible(false)} onResolved={() => { setRequestsVisible(false); void reload(); }} planId={plan.id} requests={requests} visible={requestsVisible} />
    </View>
  );
}

function InfoRow({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return <View style={styles.infoRow}><Ionicons color={fecaTheme.colors.primary} name={icon} size={20} /><View style={styles.infoCopy}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View></View>;
}

function RequestsSheet({ accessToken, onClose, onResolved, planId, requests, visible }: { accessToken: string; onClose: () => void; onResolved: () => void; planId: string; requests: ApiPlanRequest[]; visible: boolean }) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const resolve = async (membershipId: string, decision: "approve" | "reject") => { setBusyId(membershipId); try { await resolvePlanRequest(planId, membershipId, accessToken, decision); onResolved(); } catch (reason) { Alert.alert("Solicitud", reason instanceof Error ? reason.message : "No se pudo actualizar."); } finally { setBusyId(null); } };
  return <Modal animationType="slide" onRequestClose={onClose} transparent visible={visible}><View style={styles.modalOverlay}><Pressable onPress={onClose} style={styles.modalBackdrop} /><View style={styles.sheet}><View style={styles.sheetHandle} /><Text style={styles.sheetTitle}>Solicitudes pendientes</Text><FlatList data={requests.filter((request) => request.status === "pending")} keyExtractor={(item) => item.id} ListEmptyComponent={<Text style={styles.emptyRequests}>No hay solicitudes pendientes.</Text>} renderItem={({ item }) => <View style={styles.requestRow}><AvatarBadge name={item.user.displayName} size={40} /><View style={styles.requestCopy}><Text style={styles.requestName}>{item.user.displayName}</Text><Text style={styles.requestMeta}>Quiere unirse a tu plan</Text></View><Pressable disabled={busyId === item.id} onPress={() => void resolve(item.id, "approve")} style={styles.approve}><Ionicons color={fecaTheme.colors.onPrimary} name="checkmark" size={18} /></Pressable><Pressable disabled={busyId === item.id} onPress={() => void resolve(item.id, "reject")} style={styles.reject}><Ionicons color={fecaTheme.colors.danger} name="close" size={18} /></Pressable></View>} /></View></View></Modal>;
}

function formatDetailDate(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(date); }

const styles = StyleSheet.create({
  root: { backgroundColor: fecaTheme.colors.background, flex: 1 },
  scroll: { paddingBottom: 48, paddingHorizontal: fecaTheme.spacing.lg },
  headerActions: { alignItems: "center", flexDirection: "row", gap: fecaTheme.spacing.md },
  heroIcon: { alignItems: "center", alignSelf: "center", backgroundColor: fecaTheme.colors.primaryFixed, borderRadius: fecaTheme.radii.xl, height: 92, justifyContent: "center", marginBottom: fecaTheme.spacing.md, width: 92 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: fecaTheme.spacing.xs },
  socialBadge: { alignItems: "center", backgroundColor: fecaTheme.colors.primaryFixed, borderRadius: fecaTheme.radii.pill, flexDirection: "row", gap: 5, paddingHorizontal: 10, paddingVertical: 6 },
  socialText: { ...fecaTheme.typography.meta, color: fecaTheme.colors.primary, fontSize: 12 },
  approvalBadge: { backgroundColor: fecaTheme.surfaces.pastelButter, borderRadius: fecaTheme.radii.pill, paddingHorizontal: 10, paddingVertical: 6 },
  approvalText: { ...fecaTheme.typography.meta, color: fecaTheme.colors.onSurfaceVariant, fontSize: 12 },
  title: { ...fecaTheme.typography.display, color: fecaTheme.colors.onSurface, fontSize: 36, lineHeight: 40, marginTop: fecaTheme.spacing.md },
  description: { ...fecaTheme.typography.body, color: fecaTheme.colors.onSurfaceVariant, marginTop: fecaTheme.spacing.sm },
  organizer: { ...fecaTheme.typography.meta, color: fecaTheme.colors.muted, marginTop: fecaTheme.spacing.sm },
  rsvpBlock: { backgroundColor: fecaTheme.surfaces.low, borderRadius: fecaTheme.radii.md, marginTop: fecaTheme.spacing.md, padding: fecaTheme.spacing.md },
  rsvpTitle: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.onSurface, fontSize: 14 },
  rsvpRow: { flexDirection: "row", flexWrap: "wrap", gap: fecaTheme.spacing.xs, marginTop: fecaTheme.spacing.sm },
  rsvpChip: { backgroundColor: fecaTheme.surfaces.high, borderRadius: fecaTheme.radii.pill, paddingHorizontal: 12, paddingVertical: 8 },
  rsvpChipActive: { backgroundColor: fecaTheme.colors.primary },
  rsvpChipText: { ...fecaTheme.typography.meta, color: fecaTheme.colors.onSurfaceVariant, fontSize: 12 },
  rsvpChipTextActive: { color: fecaTheme.colors.onPrimary },
  infoCard: { backgroundColor: fecaTheme.surfaces.low, borderRadius: fecaTheme.radii.md, gap: fecaTheme.spacing.md, marginTop: fecaTheme.spacing.lg, padding: fecaTheme.spacing.md },
  infoRow: { alignItems: "center", flexDirection: "row", gap: fecaTheme.spacing.md },
  infoCopy: { flex: 1 },
  infoLabel: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.onSurface, fontSize: 14 },
  infoValue: { ...fecaTheme.typography.meta, color: fecaTheme.colors.muted, marginTop: 2 },
  redaction: { alignItems: "center", backgroundColor: fecaTheme.surfaces.pastelMist, borderRadius: fecaTheme.radii.sm, flexDirection: "row", gap: fecaTheme.spacing.sm, marginTop: fecaTheme.spacing.md, padding: fecaTheme.spacing.md },
  redactionText: { ...fecaTheme.typography.meta, color: fecaTheme.colors.onSurfaceVariant, flex: 1 },
  address: { ...fecaTheme.typography.meta, color: fecaTheme.colors.muted, marginTop: fecaTheme.spacing.md },
  memberSection: { marginTop: fecaTheme.spacing.xl },
  sectionTitle: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.onSurface },
  memberRow: { flexDirection: "row", flexWrap: "wrap", gap: fecaTheme.spacing.md, marginTop: fecaTheme.spacing.md },
  member: { alignItems: "center", maxWidth: 64, width: 56 },
  memberName: { ...fecaTheme.typography.meta, color: fecaTheme.colors.muted, fontSize: 10, marginTop: 4 },
  primaryButton: { alignItems: "center", backgroundColor: fecaTheme.colors.primary, borderRadius: fecaTheme.radii.pill, marginTop: fecaTheme.spacing.xl, paddingVertical: 15 },
  primaryText: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.onPrimary },
  secondaryButton: { alignItems: "center", borderColor: fecaTheme.colors.outlineSoft, borderRadius: fecaTheme.radii.pill, borderWidth: 1, flexDirection: "row", gap: fecaTheme.spacing.sm, justifyContent: "center", marginTop: fecaTheme.spacing.md, paddingVertical: 13 },
  secondaryButtonText: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.primary, fontSize: 14 },
  outlineButton: { alignItems: "center", marginTop: fecaTheme.spacing.lg, paddingVertical: 12 },
  outlineText: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.danger, fontSize: 14 },
  disabledButton: { opacity: 0.55 },
  modalOverlay: { flex: 1, justifyContent: "flex-end" },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: fecaTheme.colors.scrim },
  sheet: { backgroundColor: fecaTheme.surfaces.lowest, borderTopLeftRadius: fecaTheme.radii.xl, borderTopRightRadius: fecaTheme.radii.xl, maxHeight: "72%", padding: fecaTheme.spacing.lg },
  sheetHandle: { alignSelf: "center", backgroundColor: fecaTheme.colors.iconSubtle, borderRadius: fecaTheme.radii.pill, height: 4, marginBottom: fecaTheme.spacing.md, width: 48 },
  sheetTitle: { ...fecaTheme.typography.title, color: fecaTheme.colors.onSurface, marginBottom: fecaTheme.spacing.md },
  emptyRequests: { ...fecaTheme.typography.body, color: fecaTheme.colors.muted, paddingVertical: fecaTheme.spacing.xl, textAlign: "center" },
  requestRow: { alignItems: "center", borderBottomColor: fecaTheme.colors.outlineVariant, borderBottomWidth: 1, flexDirection: "row", gap: fecaTheme.spacing.sm, paddingVertical: fecaTheme.spacing.md },
  requestCopy: { flex: 1 },
  requestName: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.onSurface },
  requestMeta: { ...fecaTheme.typography.meta, color: fecaTheme.colors.muted },
  approve: { alignItems: "center", backgroundColor: fecaTheme.colors.primary, borderRadius: fecaTheme.radii.pill, height: 36, justifyContent: "center", width: 36 },
  reject: { alignItems: "center", backgroundColor: fecaTheme.surfaces.pastelPeach, borderRadius: fecaTheme.radii.pill, height: 36, justifyContent: "center", width: 36 },
});
