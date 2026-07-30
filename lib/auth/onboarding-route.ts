import { hasCompleteOutingPreferencesForOnboarding } from "@/lib/auth/outing-preferences";
import { hasCanonicalCity } from "@/lib/profile/canonical-city";
import type { AuthSession, ExtendedOnboardingStep } from "@/types/auth";

/**
 * Activa el onboarding extendido si el perfil base está listo pero faltan
 * preferencias de salida (p. ej. segundo login con `isNewUser: false`).
 */
export function ensureExtendedOnboardingSession(
  session: AuthSession,
): AuthSession {
  if (getActiveExtendedOnboarding(session)) {
    return session;
  }

  const user = session.user;
  const hasIdentity =
    Boolean(user.username.trim()) && Boolean(user.displayName.trim());

  if (!hasIdentity || !hasCanonicalCity(user)) {
    return session;
  }

  if (hasCompleteOutingPreferencesForOnboarding(user.outingPreferences)) {
    return session;
  }

  return {
    ...session,
    extendedOnboarding: { active: true, step: "preferences" },
    pendingExtendedOnboarding: { step: "preferences" },
  };
}

export function getActiveExtendedOnboarding(
  session: AuthSession,
): { active: true; step: ExtendedOnboardingStep } | null {
  const current = session.extendedOnboarding;
  if (current?.active === true) {
    return { active: true, step: current.step };
  }
  const pending = session.pendingExtendedOnboarding;
  if (pending) {
    return { active: true, step: pending.step };
  }
  return null;
}

export type OnboardingRoute =
  | "/(onboarding)/username"
  | "/(onboarding)/city"
  | "/(onboarding)/onboarding-preferences"
  | "/(onboarding)/onboarding-follow-suggestions"
  | "/(onboarding)/onboarding-past-places"
  | "/(onboarding)/onboarding-first-review";

/**
 * Primer paso de onboarding pendiente (perfil base + flujo extendido para nuevos).
 */
export function getOnboardingRouteForSession(
  session: AuthSession | null,
): OnboardingRoute | null {
  if (!session) {
    return null;
  }

  const user = session.user;
  const hasIdentity =
    Boolean(user.username.trim()) && Boolean(user.displayName.trim());

  if (!hasIdentity) {
    return "/(onboarding)/username";
  }

  if (!hasCanonicalCity(user)) {
    return "/(onboarding)/city";
  }

  const prefsOk = hasCompleteOutingPreferencesForOnboarding(user.outingPreferences);
  const ext = getActiveExtendedOnboarding(session);

  if (!ext) {
    if (!prefsOk) {
      return "/(onboarding)/onboarding-preferences";
    }
    return null;
  }

  switch (ext.step) {
    case "preferences": {
      if (!prefsOk) {
        return "/(onboarding)/onboarding-preferences";
      }
      return "/(onboarding)/onboarding-past-places";
    }
    case "social": {
      return "/(onboarding)/onboarding-follow-suggestions";
    }
    case "places": {
      return "/(onboarding)/onboarding-past-places";
    }
    case "review": {
      return "/(onboarding)/onboarding-first-review";
    }
    default: {
      return null;
    }
  }
}
