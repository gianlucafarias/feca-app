import type { Href } from "expo-router";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Chip } from "@/components/ui/chip";
import { PrimaryButton } from "@/components/ui/primary-button";
import { fetchMyTaste, fetchTasteOptions, updateMyTaste } from "@/lib/api/taste";
import { hasMeaningfulTastePreferences } from "@/lib/auth/taste-preferences";
import {
  FLEXIBLE_OUTING_SLOT,
  TIME_SLOT_OPTIONS,
  toggleOutingSlotSelection,
} from "@/lib/onboarding/outing-slot-options";
import { FALLBACK_TASTE_OPTIONS } from "@/lib/taste-options";
import { useAuth } from "@/providers/auth-provider";
import { fecaTheme } from "@/theme/feca";
import type { ApiOutingCompany, ApiOutingPreferencesV1, ApiTasteOption } from "@/types/api";

const SLOT_OPTIONS = TIME_SLOT_OPTIONS;

const COMPANY_OPTIONS: { id: ApiOutingCompany; label: string }[] = [
  { id: "solo", label: "Solo/a" },
  { id: "couple", label: "En pareja" },
  { id: "small_group", label: "Grupo chico" },
  { id: "large_group", label: "Grupo grande" },
];

const PRIORITY_OPTIONS: {
  id: NonNullable<ApiOutingPreferencesV1["placePriorities"]>[number];
  label: string;
}[] = [
  { id: "atmosphere", label: "Ambiente" },
  { id: "food_drink", label: "Comida y bebida" },
  { id: "price", label: "Precio" },
  { id: "distance", label: "Cercanía" },
  { id: "quiet", label: "Tranquilidad" },
  { id: "service", label: "Servicio" },
];

type OutingPreferencesFormProps = {
  submitLabel: string;
  onSubmitSuccess: () => void | Promise<void>;
  showTasteLink?: boolean;
  /** Onboarding: chips de gusto + prioridades ordenadas (top 3). */
  onboardingMode?: boolean;
  contentContainerStyle?: object;
};

export function OutingPreferencesForm({
  submitLabel,
  onSubmitSuccess,
  showTasteLink,
  onboardingMode = false,
  contentContainerStyle,
}: OutingPreferencesFormProps) {
  const { session, updateProfile } = useAuth();
  const [slots, setSlots] = useState<string[]>([]);
  const [companies, setCompanies] = useState<string[]>([]);
  const [priorities, setPriorities] = useState<string[]>([]);
  const [tasteOptions, setTasteOptions] = useState<ApiTasteOption[]>([]);
  const [tasteIds, setTasteIds] = useState<string[]>([]);
  const [tasteReady, setTasteReady] = useState(!onboardingMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initial = useMemo(
    () => session?.user.outingPreferences ?? null,
    [session?.user.outingPreferences],
  );

  useEffect(() => {
    if (!initial) {
      setSlots([]);
      setCompanies([]);
      setPriorities([]);
      return;
    }
    setSlots(initial.typicalOutingSlots ?? []);
    const fromMulti = initial.typicalCompanies?.length
      ? initial.typicalCompanies
      : initial.typicalCompany
        ? [initial.typicalCompany]
        : [];
    setCompanies(fromMulti);
    setPriorities(initial.placePriorities ?? []);
  }, [initial]);

  useEffect(() => {
    if (!onboardingMode || !session?.accessToken) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const remoteOptions = await fetchTasteOptions();
        if (!cancelled) {
          setTasteOptions(remoteOptions.length > 0 ? remoteOptions : FALLBACK_TASTE_OPTIONS);
        }
      } catch {
        if (!cancelled) {
          setTasteOptions(FALLBACK_TASTE_OPTIONS);
        }
      }
      try {
        const taste = await fetchMyTaste(session.accessToken);
        if (!cancelled) {
          setTasteIds(taste.selectedIds);
        }
      } finally {
        if (!cancelled) {
          setTasteReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [onboardingMode, session?.accessToken]);

  const toggleSlot = useCallback((id: string) => {
    setSlots((prev) => toggleOutingSlotSelection(prev, id));
  }, []);

  const toggleCompanies = useCallback((id: string) => {
    setCompanies((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }, []);

  const togglePriority = useCallback(
    (id: string) => {
      setPriorities((prev) => {
        if (onboardingMode) {
          if (prev.includes(id)) {
            return prev.filter((x) => x !== id);
          }
          if (prev.length >= 3) {
            return prev;
          }
          return [...prev, id];
        }
        return prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      });
    },
    [onboardingMode],
  );

  const toggleTaste = useCallback((id: string) => {
    setTasteIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }, []);

  const canSubmit =
    (slots.length > 0 || companies.length > 0 || priorities.length > 0) &&
    (!onboardingMode || hasMeaningfulTastePreferences(tasteIds));

  const onSave = useCallback(async () => {
    if (!session?.accessToken) {
      return;
    }
    if (!canSubmit) {
      if (onboardingMode && !hasMeaningfulTastePreferences(tasteIds)) {
        setError("Elige al menos un chip de estilo de lugares.");
        return;
      }
      setError("Elige al menos una opción en cuándo o con quién sales.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const body: ApiOutingPreferencesV1 = { schemaVersion: 1 };
      if (slots.length > 0) {
        body.typicalOutingSlots =
          slots as ApiOutingPreferencesV1["typicalOutingSlots"];
      }
      if (companies.length > 0) {
        body.typicalCompanies = companies as ApiOutingPreferencesV1["typicalCompanies"];
      }
      if (priorities.length > 0) {
        body.placePriorities = priorities as ApiOutingPreferencesV1["placePriorities"];
      }
      await updateProfile({ outingPreferences: body });
      if (onboardingMode) {
        await updateMyTaste(session.accessToken, tasteIds);
      }
      await onSubmitSuccess();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  }, [
    canSubmit,
    companies,
    onboardingMode,
    onSubmitSuccess,
    priorities,
    session?.accessToken,
    slots,
    tasteIds,
    updateProfile,
  ]);

  const priorityLabel = (opt: (typeof PRIORITY_OPTIONS)[number]) => {
    const order = priorities.indexOf(opt.id);
    if (onboardingMode && order >= 0) {
      return `${order + 1}. ${opt.label}`;
    }
    return opt.label;
  };

  if (onboardingMode && !tasteReady) {
    return (
      <View style={[styles.body, contentContainerStyle]}>
        <Text style={styles.lead}>Cargando opciones…</Text>
      </View>
    );
  }

  return (
    <ScrollView
      alwaysBounceVertical={false}
      bounces={false}
      overScrollMode="never"
      contentContainerStyle={[styles.body, contentContainerStyle]}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.sectionLabel}>¿Cuándo sueles salir?</Text>
      <View style={styles.chipWrap}>
        {SLOT_OPTIONS.map((opt) => (
          <Chip
            key={opt.id}
            label={opt.label}
            selected={slots.includes(opt.id)}
            onPress={() => toggleSlot(opt.id)}
          />
        ))}
      </View>
      <Chip
        label="No tengo horario fijo"
        selected={slots.includes(FLEXIBLE_OUTING_SLOT)}
        onPress={() => toggleSlot(FLEXIBLE_OUTING_SLOT)}
      />

      <Text style={styles.sectionLabel}>¿Con quién sales más?</Text>
      <View style={styles.chipWrap}>
        {COMPANY_OPTIONS.map((opt) => (
          <Chip
            key={opt.id}
            label={opt.label}
            selected={companies.includes(opt.id)}
            onPress={() => toggleCompanies(opt.id)}
          />
        ))}
      </View>

      <Text style={styles.sectionLabel}>
        {onboardingMode
          ? "Tus 3 prioridades (en orden: 1º, 2º, 3º)"
          : "Qué priorizas al elegir"}
      </Text>
      {onboardingMode ? (
        <Text style={styles.lead}>
          Toca hasta tres. El orden importa: lo primero pesa más en recomendaciones y en Google.
        </Text>
      ) : null}
      <View style={styles.chipWrap}>
        {PRIORITY_OPTIONS.map((opt) => (
          <Chip
            key={opt.id}
            label={priorityLabel(opt)}
            selected={priorities.includes(opt.id)}
            onPress={() => togglePriority(opt.id)}
          />
        ))}
      </View>

      {onboardingMode ? (
        <>
          <Text style={styles.sectionLabel}>Tu estilo de lugares</Text>
          <Text style={styles.lead}>
            Estos chips alinean qué buscamos en Google y cómo ordenamos el home.
          </Text>
          <View style={styles.chipWrap}>
            {tasteOptions.map((opt) => (
              <Chip
                key={opt.id}
                label={opt.label}
                selected={tasteIds.includes(opt.id)}
                onPress={() => toggleTaste(opt.id)}
              />
            ))}
          </View>
        </>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <PrimaryButton
        disabled={saving || !canSubmit}
        label={saving ? "Guardando…" : submitLabel}
        onPress={() => void onSave()}
      />

      {showTasteLink ? (
        <Pressable
          onPress={() => router.push("/taste" as Href)}
          style={({ pressed }) => [styles.secondaryLink, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.secondaryLinkText}>
            Afinar estilo de lugares (chips) →
          </Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: fecaTheme.spacing.lg,
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingTop: fecaTheme.spacing.md,
  },
  lead: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
  },
  sectionLabel: {
    ...fecaTheme.typography.title,
    color: fecaTheme.colors.onSurface,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: fecaTheme.spacing.sm,
  },
  error: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.secondary,
  },
  secondaryLink: {
    alignSelf: "center",
    paddingVertical: fecaTheme.spacing.md,
  },
  secondaryLinkText: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.primary,
  },
});
