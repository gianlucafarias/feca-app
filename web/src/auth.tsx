import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";

import {
  authorizedRequest,
  logoutWebSession,
  refreshWebSession,
  setActiveWebSession,
  signInWithGoogleIdToken,
  updateProfile,
  type FecaUser,
  type WebSession,
} from "./api";

type AuthContextValue = {
  error: string | null;
  isHydrating: boolean;
  isSigningIn: boolean;
  session: WebSession | null;
  clearError: () => void;
  signInWithGoogle: (idToken: string) => Promise<WebSession>;
  signOut: () => Promise<void>;
  refresh: () => Promise<WebSession | null>;
  request: (path: string, init?: RequestInit) => Promise<Response>;
  saveCity: (input: {
    city: string;
    cityGooglePlaceId: string;
    lat: number;
    lng: number;
  }) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function mergeUserPayload(payload: FecaUser | Record<string, unknown>, current: FecaUser): FecaUser {
  const raw = payload as Record<string, unknown>;
  return {
    ...current,
    ...(typeof raw.id === "string" ? { id: raw.id } : {}),
    ...(typeof raw.email === "string" ? { email: raw.email } : {}),
    ...(typeof raw.displayName === "string" ? { displayName: raw.displayName } : {}),
    ...(typeof raw.username === "string" ? { username: raw.username } : {}),
    ...(raw.bio === null || typeof raw.bio === "string" ? { bio: raw.bio as string | null } : {}),
    ...(typeof raw.avatarUrl === "string" ? { avatarUrl: raw.avatarUrl } : {}),
    ...(typeof raw.city === "string" ? { city: raw.city } : {}),
    ...(typeof raw.cityGooglePlaceId === "string"
      ? { cityGooglePlaceId: raw.cityGooglePlaceId }
      : {}),
    ...(typeof raw.lat === "number" ? { lat: raw.lat } : {}),
    ...(typeof raw.lng === "number" ? { lng: raw.lng } : {}),
    ...(typeof raw.followersCount === "number" ? { followersCount: raw.followersCount } : {}),
    ...(typeof raw.followingCount === "number" ? { followingCount: raw.followingCount } : {}),
    ...(typeof raw.savedCount === "number" ? { savedCount: raw.savedCount } : {}),
    ...(typeof raw.visitCount === "number" ? { visitCount: raw.visitCount } : {}),
    ...(typeof raw.pushEnabled === "boolean" ? { pushEnabled: raw.pushEnabled } : {}),
    ...(raw.groupInvitePolicy === "everyone" || raw.groupInvitePolicy === "from_following_only"
      ? { groupInvitePolicy: raw.groupInvitePolicy }
      : {}),
  };
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<WebSession | null>(null);
  const [isHydrating, setIsHydrating] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sessionRef = useRef<WebSession | null>(null);

  const applySession = useCallback((next: WebSession | null) => {
    sessionRef.current = next;
    setActiveWebSession(next);
    setSession(next);
  }, []);

  useEffect(() => {
    const handleRefreshedSession = (event: Event) => {
      const next = (event as CustomEvent<WebSession>).detail;
      if (next?.accessToken) {
        applySession(next);
      }
    };
    window.addEventListener("feca:web-session-refreshed", handleRefreshedSession);
    return () => window.removeEventListener("feca:web-session-refreshed", handleRefreshedSession);
  }, [applySession]);

  useEffect(() => {
    if (import.meta.env.DEV) {
      setIsHydrating(false);
      return;
    }
    let active = true;
    void refreshWebSession()
      .then((next) => {
        if (active) {
          applySession(next);
        }
      })
      .catch(() => {
        if (active) {
          applySession(null);
        }
      })
      .finally(() => {
        if (active) {
          setIsHydrating(false);
        }
      });
    return () => {
      active = false;
    };
  }, [applySession]);

  const signInWithGoogle = useCallback(
    async (idToken: string) => {
      setError(null);
      setIsSigningIn(true);
      try {
        const result = await signInWithGoogleIdToken(idToken);
        applySession(result.session);
        window.dispatchEvent(
          new CustomEvent("feca:analytics", {
            detail: {
              event: "google_auth_success",
              isNewUser: result.isNewUser,
            },
          }),
        );
        return result.session;
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : "No pudimos iniciar sesión.";
        setError(message);
        window.dispatchEvent(
          new CustomEvent("feca:analytics", {
            detail: { event: "google_auth_failure" },
          }),
        );
        throw cause;
      } finally {
        setIsSigningIn(false);
      }
    },
    [applySession],
  );

  const refresh = useCallback(async () => {
    const next = await refreshWebSession();
    applySession(next);
    return next;
  }, [applySession]);

  const request = useCallback(
    async (path: string, init: RequestInit = {}) => {
      let current = sessionRef.current;
      if (!current) {
        throw new Error("Necesitas iniciar sesión para continuar.");
      }

      let response = await authorizedRequest(current.accessToken, path, init);
      if (response.status === 401) {
        current = await refresh();
        if (!current) {
          throw new Error("Tu sesión terminó. Vuelve a entrar para continuar.");
        }
        response = await authorizedRequest(current.accessToken, path, init);
      }
      return response;
    },
    [refresh],
  );

  const saveCity = useCallback(
    async (input: { city: string; cityGooglePlaceId: string; lat: number; lng: number }) => {
      const current = sessionRef.current;
      if (!current) {
        throw new Error("Necesitas iniciar sesión para elegir una ciudad.");
      }
      const user = await updateProfile(current.accessToken, input);
      applySession({
        ...current,
        user: mergeUserPayload(user, { ...current.user, ...input }),
      });
    },
    [applySession],
  );

  const signOut = useCallback(async () => {
    try {
      await logoutWebSession();
    } finally {
      applySession(null);
    }
  }, [applySession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      clearError: () => setError(null),
      error,
      isHydrating,
      isSigningIn,
      refresh,
      request,
      saveCity,
      session,
      signInWithGoogle,
      signOut,
    }),
    [error, isHydrating, isSigningIn, refresh, request, saveCity, session, signInWithGoogle, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return value;
}
