import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { OnboardingChoiceRow } from "@/components/onboarding/onboarding-choice-row";
import { OnboardingMultiSelect } from "@/components/onboarding/onboarding-multi-select";
import { GradientButton } from "@/components/ui/gradient-button";
import { TextLinkButton } from "@/components/ui/text-link-button";
import {
  FLEXIBLE_OUTING_SLOT,
  TIME_SLOT_OPTIONS,
  toggleOutingSlotSelection,
} from "@/lib/onboarding/outing-slot-options";
import { useAuth } from "@/providers/auth-provider";
import { fecaTheme } from "@/theme/feca";
import type { ApiOutingCompany, ApiOutingPreferencesV1 } from "@/types/api";

const WIZARD_STEPS = 3;

function getInitialWizardStep(
  prefs: ApiOutingPreferencesV1 | null,
): number {
  if (!prefs) {
    return 1;
  }
  const hasSlots = (prefs.typicalOutingSlots?.length ?? 0) > 0;
  const hasCompanies =
    (prefs.typicalCompanies?.length ?? 0) > 0 ||
    (prefs.typicalCompany != null && prefs.typicalCompany !== undefined);
  const hasPriorities = (prefs.placePriorities?.length ?? 0) > 0;

  if (!hasSlots) {
    return 1;
  }
  if (!hasCompanies) {
    return 2;
  }
  if (!hasPriorities) {
    return 3;
  }
  return 3;
}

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

const STEP_COPY = [
  {
    title: "¿Cuándo sales?",
    subtitle: "Marca tus momentos habituales o indica que no tienes un horario fijo.",
  },
  {
    title: "¿Con quién vas?",
    subtitle: "Puedes elegir más de una opción.",
  },
  {
    title: "¿Qué valoras al elegir?",
    subtitle: "Toca en orden de importancia. Puedes elegir una, dos o tres.",
  },
] as const;

type OnboardingPreferencesWizardProps = {
  onComplete: () => void | Promise<void>;
  onBackFromFirstStep?: () => void;
};

export function OnboardingPreferencesWizard({
  onComplete,
  onBackFromFirstStep,
}: OnboardingPreferencesWizardProps) {
  const insets = useSafeAreaInsets();
  const { session, updateProfile } = useAuth();
  const [step, setStep] = useState(1);
  const [slots, setSlots] = useState<string[]>([]);
  const [companies, setCompanies] = useState<string[]>([]);
  const [priorities, setPriorities] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const initial = useMemo(
    () => session?.user.outingPreferences ?? null,
    [session?.user.outingPreferences],
  );

  useEffect(() => {
    if (hydrated || !initial) {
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
    setStep(getInitialWizardStep(initial));
    setHydrated(true);
  }, [hydrated, initial]);

  const stepValid = useMemo(() => {
    switch (step) {
      case 1:
        return slots.length > 0;
      case 2:
        return companies.length > 0;
      case 3:
        return priorities.length > 0;
      default:
        return false;
    }
  }, [companies.length, priorities.length, slots.length, step]);

  const toggleSlot = useCallback((id: string) => {
    setSlots((prev) => toggleOutingSlotSelection(prev, id));
  }, []);

  const toggleCompany = useCallback((id: string) => {
    setCompanies((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }, []);

  const togglePriority = useCallback((id: string) => {
    setPriorities((prev) => {
      if (prev.includes(id)) {
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= 3) {
        return prev;
      }
      return [...prev, id];
    });
  }, []);

  const goBack = useCallback(() => {
    setError(null);

    if (step === 1) {
      onBackFromFirstStep?.();
      return;
    }

    setStep((s) => s - 1);
  }, [onBackFromFirstStep, step]);

  const goNext = useCallback(async () => {
    if (!stepValid) {
      setError("Elige al menos una opción para continuar.");
      return;
    }
    setError(null);

    if (step < WIZARD_STEPS) {
      setStep((s) => s + 1);
      return;
    }

    if (!session?.accessToken) {
      return;
    }

    setSaving(true);
    try {
      const body: ApiOutingPreferencesV1 = {
        schemaVersion: 1,
        typicalOutingSlots: slots as ApiOutingPreferencesV1["typicalOutingSlots"],
        typicalCompanies: companies as ApiOutingPreferencesV1["typicalCompanies"],
        placePriorities: priorities as ApiOutingPreferencesV1["placePriorities"],
      };
      await updateProfile({ outingPreferences: body });
      await onComplete();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  }, [
    companies,
    onComplete,
    priorities,
    session?.accessToken,
    slots,
    step,
    stepValid,
    updateProfile,
  ]);

  const copy = STEP_COPY[step - 1];

  return (
    <View style={styles.root}>
      <ScrollView
        alwaysBounceVertical={false}
        bounces={false}
        overScrollMode="never"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.scrollContent}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.scroll}
      >
        <View style={styles.stepIntro}>
          <Text style={styles.stepLabel}>
            Pregunta {step} de {WIZARD_STEPS}
          </Text>

          <View style={styles.questionBlock}>
            <Text style={styles.question}>{copy.title}</Text>
            <Text style={styles.lead}>{copy.subtitle}</Text>
          </View>
        </View>

        {step === 1 ? (
          <View style={styles.slotStep}>
            <OnboardingMultiSelect
              hint="Puedes marcar más de una."
              onToggle={toggleSlot}
              options={SLOT_OPTIONS}
              selectedIds={slots}
            />
            <OnboardingChoiceRow
              label="No tengo horario fijo"
              onPress={() => toggleSlot(FLEXIBLE_OUTING_SLOT)}
              selected={slots.includes(FLEXIBLE_OUTING_SLOT)}
            />
          </View>
        ) : null}

        {step === 2 ? (
          <OnboardingMultiSelect
            hint="Puedes marcar más de una."
            onToggle={toggleCompany}
            options={COMPANY_OPTIONS}
            selectedIds={companies}
          />
        ) : null}

        {step === 3 ? (
          <OnboardingMultiSelect
            hint={`${priorities.length} de 3 — el orden importa.`}
            maxSelections={3}
            onToggle={togglePriority}
            options={PRIORITY_OPTIONS}
            ordered
            selectedIds={priorities}
          />
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      <View
        style={[
          styles.actions,
          { paddingBottom: Math.max(insets.bottom, fecaTheme.spacing.md) },
        ]}
      >
        <GradientButton
          disabled={!stepValid || saving}
          label={
            saving
              ? "Guardando…"
              : step === WIZARD_STEPS
                ? "Listo, continuar"
                : "Siguiente"
          }
          onPress={() => void goNext()}
        />
        <TextLinkButton
          label={step === 1 ? "Atrás" : "Pregunta anterior"}
          onPress={goBack}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    minHeight: 0,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    gap: fecaTheme.spacing.lg,
    paddingBottom: fecaTheme.spacing.lg,
  },
  stepIntro: {
    gap: fecaTheme.spacing.lg,
  },
  slotStep: {
    gap: fecaTheme.spacing.md,
  },
  stepLabel: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurface,
    fontFamily: "PlusJakartaSans_600SemiBold",
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  questionBlock: {
    gap: fecaTheme.spacing.xs,
  },
  question: {
    color: fecaTheme.colors.onSurface,
    fontFamily: "Newsreader_700Bold",
    fontSize: 28,
    lineHeight: 34,
  },
  lead: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.onSurfaceVariant,
    fontSize: 17,
    lineHeight: 26,
  },
  error: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.secondary,
    textAlign: "center",
  },
  actions: {
    borderTopColor: "rgba(50, 51, 48, 0.1)",
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: fecaTheme.spacing.sm,
    paddingTop: fecaTheme.spacing.md,
  },
});
