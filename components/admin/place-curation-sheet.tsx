import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  createCuration,
  deleteCuration,
  setPlaceVisibility,
  updateCuration,
} from "@/lib/api/admin-curations";
import { fecaTheme } from "@/theme/feca";
import type { ApiPlaceCuration, CreatePlaceCurationInput } from "@/types/api";

type PlaceCurationDraftPlace = {
  googlePlaceId?: string | null;
  id?: string | null;
  name: string;
  address?: string | null;
  photoUrl?: string | null;
  hiddenFromApp?: boolean;
};

type PlaceCurationSheetProps = {
  accessToken: string | undefined;
  curation?: ApiPlaceCuration | null;
  onApplied?: (curation?: ApiPlaceCuration) => void;
  onClose: () => void;
  place?: PlaceCurationDraftPlace | null;
  visible: boolean;
};

type ExpirationPreset = "none" | "7d" | "30d" | "custom";

function clampBoost(value: string) {
  const number = Number(value.replace(/[^\d]/g, ""));
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(100, number));
}

function isoAfterDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString();
}

function formatDate(value: string | null | undefined) {
  if (!value) return "Sin vencimiento";
  try {
    return new Intl.DateTimeFormat("es-ES", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

function normalizeCustomDate(raw: string) {
  const value = raw.trim();
  if (!value) return null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T23:59:59.000Z`)
    : new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
}

export function PlaceCurationSheet({
  accessToken,
  curation,
  onApplied,
  onClose,
  place,
  visible,
}: PlaceCurationSheetProps) {
  const insets = useSafeAreaInsets();
  const [boost, setBoost] = useState("25");
  const [isCityPick, setIsCityPick] = useState(false);
  const [showRecommendedBadge, setShowRecommendedBadge] = useState(false);
  const [hiddenFromApp, setHiddenFromApp] = useState(false);
  const [label, setLabel] = useState("");
  const [active, setActive] = useState(true);
  const [expirationPreset, setExpirationPreset] = useState<ExpirationPreset>("30d");
  const [customExpiresAt, setCustomExpiresAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const targetPlace = useMemo(
    () =>
      curation?.place
        ? {
            id: curation.place.id,
            googlePlaceId: curation.place.googlePlaceId,
            name: curation.place.name,
            address: curation.place.address,
            photoUrl: curation.place.photoUrl,
            hiddenFromApp: curation.place.hiddenFromApp,
          }
        : place,
    [curation?.place, place],
  );

  useEffect(() => {
    if (!visible) return;
    setBoost(String(curation?.boostScore ?? 25));
    setIsCityPick(Boolean(curation?.isCityPick));
    setShowRecommendedBadge(Boolean(curation?.showRecommendedBadge));
    setHiddenFromApp(
      Boolean(curation?.place?.hiddenFromApp ?? place?.hiddenFromApp),
    );
    setLabel(curation?.label ?? "");
    setActive(curation?.active ?? true);
    setExpirationPreset(curation?.expiresAt ? "custom" : "30d");
    setCustomExpiresAt(curation?.expiresAt?.slice(0, 10) ?? "");
  }, [curation, place?.hiddenFromApp, visible]);

  const cityLabel = curation?.cityName ?? "Según la ubicación del lugar";

  const resolvedExpiresAt = useMemo(() => {
    if (expirationPreset === "none") return null;
    if (expirationPreset === "7d") return isoAfterDays(7);
    if (expirationPreset === "30d") return isoAfterDays(30);
    return normalizeCustomDate(customExpiresAt);
  }, [customExpiresAt, expirationPreset]);

  const canSave =
    Boolean(accessToken) &&
    Boolean(targetPlace) &&
    resolvedExpiresAt !== undefined &&
    (Boolean(curation?.id) ||
      Boolean(targetPlace?.googlePlaceId) ||
      Boolean(targetPlace?.id));

  const handleSave = async () => {
    if (!accessToken || !targetPlace || resolvedExpiresAt === undefined) return;
    setSaving(true);
    Keyboard.dismiss();
    try {
      const visibilityPayload =
        targetPlace.googlePlaceId?.trim()
          ? { googlePlaceId: targetPlace.googlePlaceId.trim(), hiddenFromApp }
          : targetPlace.id?.trim()
            ? { placeId: targetPlace.id.trim(), hiddenFromApp }
            : null;

      if (!visibilityPayload) {
        throw new Error("Falta el identificador del lugar.");
      }

      await setPlaceVisibility(accessToken, visibilityPayload);

      const common = {
        boostScore: clampBoost(boost),
        expiresAt: resolvedExpiresAt,
        isCityPick: hiddenFromApp ? false : isCityPick,
        showRecommendedBadge: hiddenFromApp ? false : showRecommendedBadge,
        label: label.trim() || null,
        hiddenFromApp,
      };

      let saved: ApiPlaceCuration | undefined;
      if (curation?.id) {
        saved = await updateCuration(accessToken, curation.id, {
          ...common,
          active: hiddenFromApp ? false : active,
        });
      } else if (!hiddenFromApp) {
        saved = await createCuration(accessToken, {
          ...(targetPlace.googlePlaceId
            ? { googlePlaceId: targetPlace.googlePlaceId }
            : { placeId: targetPlace.id }),
          ...common,
          expiresAt: common.expiresAt ?? undefined,
          label: common.label ?? undefined,
        } as CreatePlaceCurationInput);
      }

      onApplied?.(saved);
      onClose();
    } catch (error) {
      Alert.alert(
        "No se pudo guardar",
        error instanceof Error ? error.message : "Reintenta en unos segundos.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!accessToken || !curation?.id) return;
    Alert.alert(
      "Quitar de curación",
      "El lugar sigue en FECA y Google. Solo se elimina la priorización editorial.",
      [
        { style: "cancel", text: "Cancelar" },
        {
          style: "destructive",
          text: "Quitar",
          onPress: () => {
            void (async () => {
              setDeleting(true);
              try {
                await deleteCuration(accessToken, curation.id);
                onApplied?.();
                onClose();
              } catch (error) {
                Alert.alert(
                  "No se pudo quitar",
                  error instanceof Error ? error.message : "Reintenta en unos segundos.",
                );
              } finally {
                setDeleting(false);
              }
            })();
          },
        },
      ],
    );
  };

  const sheetMaxH = Math.round(Dimensions.get("window").height * 0.9);

  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible={visible}>
      <View style={styles.root}>
        <Pressable onPress={onClose} style={styles.backdrop} />
        <View
          style={[
            styles.sheet,
            { maxHeight: sheetMaxH, paddingBottom: Math.max(insets.bottom, 16) },
          ]}
        >
          <View style={styles.header}>
            <View style={styles.grabber} />
            <Pressable hitSlop={8} onPress={onClose} style={styles.close}>
              <Ionicons color={fecaTheme.colors.muted} name="close" size={22} />
            </Pressable>
          </View>
          <ScrollView
            alwaysBounceVertical={false}
            bounces={false}
            overScrollMode="never"
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.title}>
              {curation?.id ? "Editar curación" : "Priorizar en recomendaciones"}
            </Text>

            {targetPlace ? (
              <View style={styles.placeRow}>
                {targetPlace.photoUrl ? (
                  <Image source={{ uri: targetPlace.photoUrl }} style={styles.placeImage} />
                ) : (
                  <View style={[styles.placeImage, styles.placeFallback]}>
                    <Ionicons color={fecaTheme.colors.muted} name="cafe-outline" size={22} />
                  </View>
                )}
                <View style={styles.placeText}>
                  <Text numberOfLines={1} style={styles.placeName}>
                    {targetPlace.name}
                  </Text>
                  {targetPlace.address ? (
                    <Text numberOfLines={2} style={styles.placeAddress}>
                      {targetPlace.address}
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : null}

            <View style={styles.field}>
              <Text style={styles.label}>Fuerza en ranking (0-100)</Text>
              <View style={styles.boostRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setBoost(String(Math.max(0, clampBoost(boost) - 5)))}
                  style={styles.stepButton}
                >
                  <Ionicons color={fecaTheme.colors.onSurface} name="remove" size={18} />
                </Pressable>
                <TextInput
                  keyboardType="number-pad"
                  maxLength={3}
                  onChangeText={(value) => setBoost(String(clampBoost(value)))}
                  selectionColor={fecaTheme.colors.primary}
                  style={styles.boostInput}
                  value={boost}
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setBoost(String(Math.min(100, clampBoost(boost) + 5)))}
                  style={styles.stepButton}
                >
                  <Ionicons color={fecaTheme.colors.onSurface} name="add" size={18} />
                </Pressable>
              </View>
            </View>

            <View style={styles.switchRow}>
              <View style={styles.switchText}>
                <Text style={styles.switchTitle}>No mostrar en la app</Text>
                <Text style={styles.switchMeta}>
                  Oculta el lugar de Cerca, búsqueda y explore. Los admins pueden
                  seguir viéndolo.
                </Text>
              </View>
              <Switch
                onValueChange={setHiddenFromApp}
                thumbColor={fecaTheme.surfaces.lowest}
                trackColor={{
                  false: fecaTheme.colors.outlineVariantBase,
                  true: fecaTheme.colors.primary,
                }}
                value={hiddenFromApp}
              />
            </View>

            <View style={[styles.switchRow, hiddenFromApp && styles.switchRowMuted]}>
              <View style={styles.switchText}>
                <Text style={styles.switchTitle}>Destacar en Cerca</Text>
                <Text style={styles.switchMeta}>Máx. 2 por ciudad recomendado.</Text>
              </View>
              <Switch
                disabled={hiddenFromApp}
                onValueChange={setIsCityPick}
                thumbColor={fecaTheme.surfaces.lowest}
                trackColor={{
                  false: fecaTheme.colors.outlineVariantBase,
                  true: fecaTheme.colors.primary,
                }}
                value={isCityPick && !hiddenFromApp}
              />
            </View>

            <View style={[styles.switchRow, hiddenFromApp && styles.switchRowMuted]}>
              <View style={styles.switchText}>
                <Text style={styles.switchTitle}>Badge &quot;Recomendado por FECA&quot;</Text>
                <Text style={styles.switchMeta}>
                  Visible para todos en cards del home. Máx. 2 por carrusel.
                </Text>
              </View>
              <Switch
                disabled={hiddenFromApp}
                onValueChange={setShowRecommendedBadge}
                thumbColor={fecaTheme.surfaces.lowest}
                trackColor={{
                  false: fecaTheme.colors.outlineVariantBase,
                  true: fecaTheme.colors.primary,
                }}
                value={showRecommendedBadge && !hiddenFromApp}
              />
            </View>

            {curation?.id ? (
              <View style={styles.switchRow}>
                <View style={styles.switchText}>
                  <Text style={styles.switchTitle}>Curación activa</Text>
                  <Text style={styles.switchMeta}>
                    Al pausar deja de priorizarse, pero el lugar sigue visible.
                  </Text>
                </View>
                <Switch
                  onValueChange={setActive}
                  thumbColor={fecaTheme.surfaces.lowest}
                  trackColor={{
                    false: fecaTheme.colors.outlineVariantBase,
                    true: fecaTheme.colors.primary,
                  }}
                  value={active}
                />
              </View>
            ) : null}

            <View style={styles.field}>
              <Text style={styles.label}>Etiqueta interna</Text>
              <TextInput
                maxLength={120}
                onChangeText={setLabel}
                placeholder="Ej. terraza fuerte para junio"
                placeholderTextColor={fecaTheme.colors.muted}
                selectionColor={fecaTheme.colors.primary}
                style={styles.input}
                value={label}
              />
            </View>

            <View style={styles.cityInfo}>
              <Text style={styles.label}>Ciudad</Text>
              <Text style={styles.cityName}>{cityLabel}</Text>
              <Text style={styles.hint}>
                Solo impacta recomendaciones en la ciudad donde está el lugar.
              </Text>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Expira</Text>
              <View style={styles.presetRow}>
                {[
                  ["7d", "7 días"],
                  ["30d", "30 días"],
                  ["none", "Sin venc."],
                  ["custom", "Fecha"],
                ].map(([key, text]) => {
                  const selected = expirationPreset === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => setExpirationPreset(key as ExpirationPreset)}
                      style={[styles.preset, selected && styles.presetActive]}
                    >
                      <Text style={[styles.presetText, selected && styles.presetTextActive]}>
                        {text}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {expirationPreset === "custom" ? (
                <TextInput
                  autoCapitalize="none"
                  onChangeText={setCustomExpiresAt}
                  placeholder="YYYY-MM-DD o ISO"
                  placeholderTextColor={fecaTheme.colors.muted}
                  selectionColor={fecaTheme.colors.primary}
                  style={styles.input}
                  value={customExpiresAt}
                />
              ) : null}
              <Text style={styles.hint}>
                {resolvedExpiresAt === undefined
                  ? "Fecha inválida."
                  : `Actual: ${formatDate(resolvedExpiresAt)}`}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              disabled={!canSave || saving}
              onPress={handleSave}
              style={({ pressed }) => [
                styles.saveButton,
                (!canSave || saving) && styles.saveButtonDisabled,
                pressed && canSave && !saving && styles.saveButtonPressed,
              ]}
            >
              {saving ? (
                <ActivityIndicator color={fecaTheme.colors.onPrimary} size="small" />
              ) : null}
              <Text style={styles.saveButtonText}>
                {saving ? "Guardando..." : "Guardar curación"}
              </Text>
            </Pressable>

            {curation?.id ? (
              <Pressable
                accessibilityRole="button"
                disabled={deleting}
                onPress={handleDelete}
                style={({ pressed }) => [
                  styles.deleteButton,
                  pressed && !deleting && styles.deleteButtonPressed,
                ]}
              >
                <Ionicons color={fecaTheme.colors.danger} name="trash-outline" size={18} />
                <Text style={styles.deleteButtonText}>
                  {deleting ? "Quitando..." : "Quitar de curación"}
                </Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: fecaTheme.colors.scrimMedium,
  },
  sheet: {
    backgroundColor: fecaTheme.colors.surface,
    borderTopLeftRadius: fecaTheme.radii.lg,
    borderTopRightRadius: fecaTheme.radii.lg,
  },
  header: {
    alignItems: "center",
    minHeight: 44,
    justifyContent: "center",
  },
  grabber: {
    backgroundColor: fecaTheme.colors.outlineVariantBase,
    borderRadius: fecaTheme.radii.pill,
    height: 4,
    opacity: 0.5,
    width: 42,
  },
  close: {
    position: "absolute",
    right: fecaTheme.spacing.lg,
    top: 10,
  },
  content: {
    gap: fecaTheme.spacing.md,
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingBottom: fecaTheme.spacing.lg,
  },
  title: {
    ...fecaTheme.typography.title,
    color: fecaTheme.colors.onSurface,
  },
  placeRow: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.md,
    flexDirection: "row",
    gap: fecaTheme.spacing.md,
    padding: fecaTheme.spacing.sm,
  },
  placeImage: {
    borderRadius: fecaTheme.radii.sm,
    height: 58,
    width: 58,
  },
  placeFallback: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.high,
    justifyContent: "center",
  },
  placeText: {
    flex: 1,
    gap: 2,
  },
  placeName: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
  },
  placeAddress: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
  },
  field: {
    gap: fecaTheme.spacing.xs,
  },
  cityInfo: {
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.md,
    gap: fecaTheme.spacing.xs,
    padding: fecaTheme.spacing.md,
  },
  cityName: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
  },
  label: {
    ...fecaTheme.typography.label,
    color: fecaTheme.colors.muted,
  },
  input: {
    ...fecaTheme.typography.body,
    backgroundColor: fecaTheme.surfaces.lowest,
    borderColor: fecaTheme.colors.outlineVariant,
    borderRadius: fecaTheme.radii.sm,
    borderWidth: 1,
    color: fecaTheme.colors.onSurface,
    minHeight: 48,
    paddingHorizontal: fecaTheme.spacing.md,
  },
  boostRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
  },
  stepButton: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.lowest,
    borderRadius: fecaTheme.radii.pill,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  boostInput: {
    ...fecaTheme.typography.numeric,
    backgroundColor: fecaTheme.surfaces.lowest,
    borderColor: fecaTheme.colors.outlineVariant,
    borderRadius: fecaTheme.radii.sm,
    borderWidth: 1,
    color: fecaTheme.colors.onSurface,
    flex: 1,
    minHeight: 48,
    textAlign: "center",
  },
  switchRow: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.md,
    flexDirection: "row",
    gap: fecaTheme.spacing.md,
    padding: fecaTheme.spacing.md,
  },
  switchRowMuted: {
    opacity: 0.55,
  },
  switchText: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
  },
  switchMeta: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
  },
  presetRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: fecaTheme.spacing.xs,
  },
  preset: {
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.pill,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  presetActive: {
    backgroundColor: fecaTheme.colors.onSurface,
  },
  presetText: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
  },
  presetTextActive: {
    color: fecaTheme.colors.surface,
  },
  hint: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
  },
  saveButton: {
    alignItems: "center",
    backgroundColor: fecaTheme.colors.onSurface,
    borderRadius: fecaTheme.radii.pill,
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    justifyContent: "center",
    minHeight: 52,
  },
  saveButtonPressed: {
    opacity: 0.92,
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonText: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.surface,
  },
  deleteButton: {
    alignItems: "center",
    borderColor: fecaTheme.colors.outlineVariant,
    borderRadius: fecaTheme.radii.pill,
    borderWidth: 1,
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    justifyContent: "center",
    minHeight: 48,
  },
  deleteButtonPressed: {
    opacity: 0.85,
  },
  deleteButtonText: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.danger,
  },
});
