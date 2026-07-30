import { router } from "expo-router";
import { StyleSheet, View } from "react-native";

import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { FormField } from "@/components/ui/form-field";
import { GradientButton } from "@/components/ui/gradient-button";
import { TextLinkButton } from "@/components/ui/text-link-button";
import { useOnboardingBack } from "@/hooks/use-onboarding-back";
import { useOnboarding } from "@/providers/onboarding-provider";
import { fecaTheme } from "@/theme/feca";

export default function UsernameScreen() {
  const { draft, updateDraft } = useOnboarding();
  const goBack = useOnboardingBack();

  return (
    <OnboardingShell
      kicker="Tu cuenta"
      onBack={goBack}
      subtitle="El usuario es único y va en minúsculas. El nombre visible es cómo te ven los demás."
      title="¿Cómo te llamamos?"
      footer={
        <View style={styles.footer}>
          <GradientButton
            disabled={!draft.username.trim()}
            label="Continuar"
            onPress={() => {
              if (!draft.username.trim()) {
                return;
              }

              if (!draft.displayName.trim()) {
                updateDraft({ displayName: draft.username.trim() });
              }

              router.push("/(onboarding)/city");
            }}
          />
          <TextLinkButton label="Atrás" onPress={goBack} />
        </View>
      }
    >
      <View style={styles.form}>
        <FormField
          autoCapitalize="none"
          autoCorrect={false}
          label="Usuario"
          onChangeText={(value) => updateDraft({ username: value })}
          placeholder="ej.: maria_lopez"
          value={draft.username}
        />
        <FormField
          label="Nombre visible"
          onChangeText={(value) => updateDraft({ displayName: value })}
          placeholder="Ej.: María López"
          value={draft.displayName}
        />
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: fecaTheme.spacing.xl,
  },
  footer: {
    gap: fecaTheme.spacing.sm,
  },
});
