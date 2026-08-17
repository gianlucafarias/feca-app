import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "@react-navigation/native";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { EmptyState } from "@/components/ui/empty-state";
import { PageBackground } from "@/components/ui/page-background";
import { StackScreenHeader } from "@/components/ui/stack-screen-header";
import { ApiRequestError } from "@/lib/api/base";
import { fetchPlan, fetchPlanChat, sendPlanChatMessage } from "@/lib/api/plans";
import { mapApiPlanToFecaPlan, normalizeApiPlanChatMessage } from "@/lib/plans/normalize";
import { useAuth } from "@/providers/auth-provider";
import { fecaTheme } from "@/theme/feca";
import type { ApiPlanChatMessage } from "@/types/api";

export default function PlanChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const accessToken = session?.accessToken;
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [messages, setMessages] = useState<ApiPlanChatMessage[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const latestMessageRef = useRef<string | null>(null);

  const load = useCallback(async (mode: "initial" | "poll" | "older" = "initial") => {
    if (!id || !accessToken) return;
    try {
      if (mode === "initial") {
        setLoading(true);
        const plan = mapApiPlanToFecaPlan(await fetchPlan(id, accessToken));
        const canChat = plan.isOwner || plan.viewerParticipation === "approved";
        setAllowed(canChat);
        if (!canChat) return;
      }
      if (mode === "older") setLoadingOlder(true);
      const page = await fetchPlanChat(id, accessToken, mode === "older" ? { cursor: nextCursor } : mode === "poll" ? { since: latestMessageRef.current } : {});
      const normalized = page.messages.map(normalizeApiPlanChatMessage).filter((message) => message.body.trim());
      setMessages((current) => {
        const rows = mode === "older" ? [...normalized, ...current] : mode === "poll" ? [...current, ...normalized] : normalized;
        const seen = new Set<string>();
        return rows.filter((message) => !seen.has(message.id) && seen.add(message.id));
      });
      setNextCursor(page.nextCursor ?? null);
      const latest = normalized[normalized.length - 1];
      if (latest) latestMessageRef.current = latest.createdAt;
      setError(null);
    } catch (reason) {
      if (mode !== "poll") setError(ApiRequestError.is(reason) || reason instanceof Error ? reason.message : "No pudimos cargar el chat.");
    } finally {
      setLoading(false);
      setLoadingOlder(false);
    }
  }, [accessToken, id, nextCursor]);

  useFocusEffect(useCallback(() => {
    void load();
    const timer = setInterval(() => { void load("poll"); }, 20_000);
    return () => clearInterval(timer);
  }, [load]));

  const send = async () => {
    const body = draft.trim();
    if (!body || !id || !accessToken || sending) return;
    setSending(true);
    try {
      const message = await sendPlanChatMessage(id, accessToken, body);
      setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
      latestMessageRef.current = message.createdAt;
      setDraft("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No pudimos enviar el mensaje.");
    } finally {
      setSending(false);
    }
  };

  if (!accessToken) return <Redirect href="/(onboarding)/welcome" />;
  if (loading && allowed === null) return <PageBackground><StackScreenHeader title="Chat" /><View style={styles.center}><ActivityIndicator color={fecaTheme.colors.primary} size="large" /></View></PageBackground>;
  if (allowed === false) return <PageBackground><StackScreenHeader title="Chat" /><View style={styles.state}><EmptyState description="El chat solo está disponible para quienes tienen acceso aprobado al plan." icon="lock-closed-outline" title="Chat privado" /></View></PageBackground>;

  return <PageBackground><StackScreenHeader title="Chat del plan" /><KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.root}><FlatList data={messages} keyExtractor={(item) => item.id} contentContainerStyle={styles.list} refreshControl={<RefreshControl onRefresh={() => { setRefreshing(true); void load().finally(() => setRefreshing(false)); }} refreshing={refreshing} tintColor={fecaTheme.colors.primary} />} ListHeaderComponent={nextCursor ? <Pressable disabled={loadingOlder} onPress={() => void load("older")} style={styles.older}><Text style={styles.olderText}>{loadingOlder ? "Cargando…" : "Cargar mensajes anteriores"}</Text></Pressable> : null} ListEmptyComponent={error ? <View style={styles.state}><EmptyState description={error} icon="cloud-offline-outline" title="No pudimos cargar el chat" /><Pressable onPress={() => void load()} style={styles.retry}><Text style={styles.retryText}>Reintentar</Text></Pressable></View> : <View style={styles.state}><EmptyState description="Sé el primero en proponer una salida." icon="chatbubble-ellipses-outline" title="Todavía no hay mensajes" /></View>} renderItem={({ item }) => <View style={styles.message}><View style={styles.avatar}><Ionicons color={fecaTheme.colors.onPrimary} name="person" size={14} /></View><View style={styles.bubble}><Text style={styles.author}>{item.author.displayName}</Text><Text style={styles.body}>{item.body}</Text></View></View>} showsVerticalScrollIndicator={false} /></KeyboardAvoidingView><View style={styles.composer}><TextInput editable={!sending} multiline onChangeText={setDraft} onSubmitEditing={() => void send()} placeholder="Escribe en el plan…" placeholderTextColor={fecaTheme.colors.muted} style={styles.input} value={draft} /><Pressable accessibilityLabel="Enviar mensaje" disabled={!draft.trim() || sending} onPress={() => void send()} style={[styles.send, (!draft.trim() || sending) && styles.sendDisabled]}><Ionicons color={fecaTheme.colors.onPrimary} name="arrow-up" size={18} /></Pressable></View></PageBackground>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: "center", flex: 1, justifyContent: "center" },
  state: { flex: 1, justifyContent: "center", paddingHorizontal: fecaTheme.spacing.lg },
  list: { flexGrow: 1, gap: fecaTheme.spacing.sm, padding: fecaTheme.spacing.lg },
  older: { alignSelf: "center", padding: fecaTheme.spacing.sm },
  olderText: { ...fecaTheme.typography.meta, color: fecaTheme.colors.primary },
  message: { alignItems: "flex-end", flexDirection: "row", gap: fecaTheme.spacing.sm },
  avatar: { alignItems: "center", backgroundColor: fecaTheme.colors.primary, borderRadius: fecaTheme.radii.pill, height: 28, justifyContent: "center", width: 28 },
  bubble: { backgroundColor: fecaTheme.surfaces.low, borderRadius: fecaTheme.radii.md, maxWidth: "82%", paddingHorizontal: fecaTheme.spacing.md, paddingVertical: fecaTheme.spacing.sm },
  author: { ...fecaTheme.typography.meta, color: fecaTheme.colors.primary, fontSize: 11 },
  body: { ...fecaTheme.typography.body, color: fecaTheme.colors.onSurface, fontSize: 14, lineHeight: 20, marginTop: 2 },
  composer: { alignItems: "flex-end", backgroundColor: fecaTheme.colors.background, borderTopColor: fecaTheme.colors.outlineVariant, borderTopWidth: 1, flexDirection: "row", gap: fecaTheme.spacing.sm, padding: fecaTheme.spacing.md },
  input: { ...fecaTheme.typography.body, backgroundColor: fecaTheme.surfaces.low, borderRadius: fecaTheme.radii.md, color: fecaTheme.colors.onSurface, flex: 1, maxHeight: 100, minHeight: 46, paddingHorizontal: fecaTheme.spacing.md, paddingVertical: fecaTheme.spacing.sm },
  send: { alignItems: "center", backgroundColor: fecaTheme.colors.primary, borderRadius: fecaTheme.radii.pill, height: 44, justifyContent: "center", width: 44 },
  sendDisabled: { backgroundColor: fecaTheme.surfaces.high },
  retry: { alignSelf: "center", backgroundColor: fecaTheme.colors.primary, borderRadius: fecaTheme.radii.pill, marginTop: fecaTheme.spacing.md, paddingHorizontal: fecaTheme.spacing.lg, paddingVertical: 10 },
  retryText: { ...fecaTheme.typography.bodyStrong, color: fecaTheme.colors.onPrimary },
});
