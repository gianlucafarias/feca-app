import { Redirect, router } from "expo-router";

import { OnboardingPreferencesWizard } from "@/components/onboarding/onboarding-preferences-wizard";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { useOnboardingBack } from "@/hooks/use-onboarding-back";
import { useAuth } from "@/providers/auth-provider";

export default function OnboardingPreferencesScreen() {
  const { session, setExtendedOnboardingStep } = useAuth();
  const goBack = useOnboardingBack();

  if (!session?.accessToken) {
    return <Redirect href="/(onboarding)/welcome" />;
  }

  return (
    <OnboardingShell bare onBack={goBack}>
      <OnboardingPreferencesWizard
        onBackFromFirstStep={goBack}
        onComplete={async () => {
          await setExtendedOnboardingStep("places");
          router.push("/(onboarding)/onboarding-past-places");
        }}
      />
    </OnboardingShell>
  );
}
