import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import {
  addPlaceToWebDiary,
  addWebGroupMembers,
  addWebGroupEvent,
  createWebDiary,
  createWebGroup,
  fetchNearby,
  fetchWebEditorGuides,
  fetchWebExploreContext,
  fetchWebFeed,
  fetchWebDiary,
  fetchWebGroup,
  fetchWebGroupInvite,
  fetchPlaceDetail,
  fetchWebDiaries,
  fetchWebFriendPlans,
  fetchWebFollowing,
  fetchWebGroups,
  fetchWebMe,
  fetchWebNotifications,
  fetchWebPlaceAutocomplete,
  fetchWebUserDiaries,
  fetchWebUserProfile,
  fetchWebUserVisits,
  markAllWebNotificationsRead,
  markWebNotificationRead,
  fetchWebSavedPlaces,
  fetchWebPlaceSaved,
  fetchWebVisits,
  joinWebGroupByCode,
  leaveWebGroup,
  searchCities,
  searchWebDiaries,
  searchWebUsers,
  setWebGroupEventRsvp,
  followWebUser,
  saveWebPlace,
  unfollowWebUser,
  unsaveWebPlace,
  updateWebDiary,
  updateWebGroup,
  updateProfile,
  type CitySuggestion,
  type NearbyPlace,
  type PlaceDetail,
  type WebDiary,
  type WebAutocompleteItem,
  type WebFeedItem,
  type WebFriendPlan,
  type WebGroup,
  type WebPlaceSummary,
  type WebNotification,
  type WebUserProfile,
  type WebUserSummary,
  type WebVisit,
} from "./api";
import { AuthProvider, useAuth } from "./auth";

type GoogleIdentity = {
  accounts: {
    id: {
      initialize: (options: {
        auto_select?: boolean;
        callback: (response: { credential: string }) => void;
        client_id: string;
        context?: "signin" | "signup" | "use";
      }) => void;
      renderButton: (
        parent: HTMLElement,
        options: {
          logo_alignment?: "left" | "center";
          shape?: "pill" | "rectangular" | "circle" | "square";
          size?: "large" | "medium" | "small";
          text?: "signin_with" | "signup_with" | "continue_with" | "signin";
          theme?: "outline" | "filled_blue" | "filled_black";
          type?: "standard" | "icon";
          width?: number;
        },
      ) => void;
    };
  };
};

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

const GOOGLE_CLIENT_ID =
  (import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID as string | undefined)?.trim() ?? "";
const TERMS_URL =
  (import.meta.env.VITE_TERMS_URL as string | undefined)?.trim() || "/terminos";
const PRIVACY_URL =
  (import.meta.env.VITE_PRIVACY_URL as string | undefined)?.trim() || "/privacidad";
const IOS_APP_STORE_URL =
  (import.meta.env.VITE_IOS_APP_STORE_URL as string | undefined)?.trim() ?? "";
const AUTH_REDIRECT_KEY = "feca:web-auth-redirect";

const FALLBACK_IMAGES = [
  "/images/onboarding-1.jpg",
  "/images/onboarding-2.jpg",
  "/images/onboarding-3.jpg",
];

const INTENTS = [
  ["open_now", "Abierto ahora"],
  ["work_2h", "Trabajar un rato"],
  ["brunch_long", "Brunch"],
  ["solo", "Para mí"],
  ["reading", "Leer"],
] as const;

function track(event: string, properties: Record<string, unknown> = {}) {
  window.dispatchEvent(
    new CustomEvent("feca:analytics", {
      detail: { event, ...properties },
    }),
  );
}

function navigate(path: string) {
  window.history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function usePathname() {
  const [pathname, setPathname] = useState(window.location.pathname);
  useEffect(() => {
    const update = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);
  return pathname;
}

function rememberAuthRedirect(path: string) {
  if (path.startsWith("/")) {
    window.sessionStorage.setItem(AUTH_REDIRECT_KEY, path);
  }
}

function consumeAuthRedirect() {
  const path = window.sessionStorage.getItem(AUTH_REDIRECT_KEY);
  window.sessionStorage.removeItem(AUTH_REDIRECT_KEY);
  return path?.startsWith("/") ? path : null;
}

function isCityReady(user: { city?: string; cityGooglePlaceId?: string }) {
  return Boolean(user.city?.trim() && user.cityGooglePlaceId?.trim());
}

function routeFor(pathname: string) {
  if (pathname === "/terminos" || pathname === "/terminos/" || pathname === "/terms" || pathname === "/terms/") return { kind: "legal" as const, document: "terms" as const };
  if (pathname === "/privacidad" || pathname === "/privacidad/" || pathname === "/privacy" || pathname === "/privacy/") return { kind: "legal" as const, document: "privacy" as const };
  if (pathname === "/descargar" || pathname === "/descargar/") return { kind: "download" as const };
  if (pathname.startsWith("/invite/") || pathname.startsWith("/invitacion/")) {
    const prefix = pathname.startsWith("/invite/") ? "/invite/" : "/invitacion/";
    return { kind: "invite" as const, code: decodeURIComponent(pathname.slice(prefix.length)) };
  }
  if (pathname.startsWith("/planes/invitacion/")) {
    return {
      kind: "invite" as const,
      code: decodeURIComponent(pathname.slice("/planes/invitacion/".length)),
    };
  }
  if (pathname.startsWith("/place/")) {
    return { kind: "place" as const, id: decodeURIComponent(pathname.slice("/place/".length)) };
  }
  if (pathname === "/buscar" || pathname === "/buscar/" || pathname === "/search" || pathname === "/search/") return { kind: "search" as const };
  if (pathname.startsWith("/user/") && pathname !== "/user/") {
    return { kind: "user" as const, id: decodeURIComponent(pathname.slice("/user/".length)) };
  }
  // Native notifications and share sheets use the app's canonical resource
  // paths. Keep those URLs valid on web so a shared app link opens the same
  // product surface instead of falling back to the landing page.
  if (pathname === "/group/new" || pathname === "/group/new/") return { kind: "create-plan" as const };
  if (pathname.startsWith("/group/") && pathname !== "/group/") {
    return { kind: "plan" as const, id: decodeURIComponent(pathname.slice("/group/".length)) };
  }
  if (pathname === "/diary/new" || pathname === "/diary/new/") return { kind: "create-collection" as const };
  if (pathname === "/registro") return { kind: "register" as const };
  if (pathname === "/entrar") return { kind: "login" as const };
  if (pathname === "/app" || pathname === "/app/") return { kind: "home" as const };
  if (pathname === "/explore" || pathname === "/explore/") return { kind: "explore" as const };
  if (pathname === "/planes/nuevo" || pathname === "/planes/nuevo/") return { kind: "create-plan" as const };
  if (pathname.startsWith("/planes/") && pathname !== "/planes/") {
    return { kind: "plan" as const, id: decodeURIComponent(pathname.slice("/planes/".length)) };
  }
  if (pathname === "/planes" || pathname === "/planes/") return { kind: "plans" as const };
  if (pathname === "/colecciones/nueva" || pathname === "/colecciones/nueva/") return { kind: "create-collection" as const };
  if (pathname.startsWith("/diary/") && pathname !== "/diary/") {
    return { kind: "collection" as const, id: decodeURIComponent(pathname.slice("/diary/".length)) };
  }
  if (pathname.startsWith("/colecciones/") && pathname !== "/colecciones/") {
    return { kind: "collection" as const, id: decodeURIComponent(pathname.slice("/colecciones/".length)) };
  }
  if (pathname === "/guardados" || pathname === "/guardados/" || pathname === "/saved" || pathname === "/saved/") return { kind: "saved" as const };
  if (pathname === "/amigos" || pathname === "/amigos/" || pathname === "/friends" || pathname === "/friends/") return { kind: "friends" as const };
  if (pathname === "/perfil/editar" || pathname === "/perfil/editar/" || pathname === "/profile/edit" || pathname === "/profile/edit/") return { kind: "profile-edit" as const };
  if (pathname === "/perfil" || pathname === "/perfil/" || pathname === "/profile" || pathname === "/profile/") return { kind: "profile" as const };
  if (pathname === "/notificaciones" || pathname === "/notificaciones/" || pathname === "/notifications" || pathname === "/notifications/") return { kind: "notifications" as const };
  if (pathname === "/registro/ciudad") return { kind: "city" as const };
  return { kind: "landing" as const };
}

function openApp(path = "") {
  track("app_cta_click", { path });
  const normalizedPath = path.replace(/^\//, "");
  const deepLink = normalizedPath ? `feca:///${normalizedPath}` : "feca:///";
  let fallbackTimer: number | undefined;
  const clearFallback = () => {
    if (fallbackTimer !== undefined) {
      window.clearTimeout(fallbackTimer);
    }
  };

  const onVisibility = () => {
    if (document.hidden) clearFallback();
  };
  document.addEventListener("visibilitychange", onVisibility, { once: true });
  window.location.href = deepLink;
  fallbackTimer = window.setTimeout(() => {
    document.removeEventListener("visibilitychange", onVisibility);
    if (IOS_APP_STORE_URL) {
      track("app_store_click");
      window.open(IOS_APP_STORE_URL, "_blank", "noopener,noreferrer");
    } else {
      navigate("/descargar");
    }
  }, 900);
};

function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <button
      aria-label="Ir al inicio de FECA"
      className={`brand ${inverse ? "brand-inverse" : ""}`}
      onClick={() => navigate("/")}
      type="button"
    >
      feca
    </button>
  );
}

function Arrow() {
  return <span aria-hidden="true" className="arrow">→</span>;
}

function PrimaryButton({
  children,
  onClick,
  type = "button",
  disabled = false,
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      className={`button button-primary ${className}`}
      disabled={disabled}
      onClick={onClick}
      type={type}
    >
      {children}
    </button>
  );
}

function AppLink({
  children,
  onClick,
  className = "",
}: {
  children: ReactNode;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button className={`app-link ${className}`} onClick={onClick} type="button">
      {children}
    </button>
  );
}

function LegalLink({ href, label }: { href: string; label: string }) {
  return <a href={href}>{label}</a>;
}

function LandingHeader() {
  return (
    <header className="landing-header">
      <Brand inverse />
      <nav aria-label="Navegación principal" className="landing-nav">
        <button className="nav-text-link nav-text-link-light" onClick={() => navigate("/entrar")} type="button">
          Ya tengo cuenta
        </button>
      </nav>
    </header>
  );
}

function LandingPage() {
  useEffect(() => {
    track("landing_view");
  }, []);

  const goRegister = () => {
    track("cta_register_click", { placement: "landing" });
    navigate("/registro");
  };

  return (
    <main className="landing-page landing-v2">
      <section className="landing-hero landing-hero-v2">
        <div className="landing-hero-image" aria-hidden="true" />
        <div className="landing-hero-scrim" aria-hidden="true" />
        <LandingHeader />
        <div className="landing-hero-copy landing-hero-copy-v2">
          <p className="hero-kicker"><span aria-hidden="true" />Lugares, planes y memoria</p>
          <h1>Elegí dónde ir.<br /><em>Guardá lo que viviste.</em></h1>
          <p className="hero-description">
            FECA te ayuda a encontrar tu próximo lugar, organizar una salida con tu gente y volver a cada visita con contexto.
          </p>
          <div className="hero-actions">
            <PrimaryButton className="hero-cta" onClick={goRegister}>
              Registrarme para ver lugares <Arrow />
            </PrimaryButton>
            <button className="hero-secondary-link" onClick={() => navigate("/entrar")} type="button">
              Ya tengo cuenta <Arrow />
            </button>
          </div>
          <div className="hero-proof"><span>Descubrí</span><span>Organizá</span><span>Recordá</span></div>
        </div>
        <div className="hero-scroll-note">Cafés · bares · restaurantes · con tu gente</div>
      </section>

      <section className="landing-product section-pad">
        <div className="landing-section-heading">
          <div>
            <p className="section-kicker">Todo lo que pasa en FECA</p>
            <h2>Una salida es mucho más que elegir un lugar.</h2>
          </div>
          <p>La web te deja empezar. La app conserva cada parte de la experiencia.</p>
        </div>
        <div className="landing-feature-grid">
          <button className="landing-feature landing-feature-discover" onClick={goRegister} type="button">
            <span className="landing-feature-number">01</span>
            <span className="landing-feature-symbol">⌕</span>
            <strong>Descubrí lugares</strong>
            <span className="landing-feature-copy">Explorá por ciudad, momento y ganas de salir.</span>
            <span className="landing-feature-link">Ver lugares <Arrow /></span>
          </button>
          <button className="landing-feature landing-feature-plan" onClick={goRegister} type="button">
            <span className="landing-feature-number">02</span>
            <span className="landing-feature-symbol">＋</span>
            <strong>Organizá salidas</strong>
            <span className="landing-feature-copy">Proponé fecha y lugar, invitá a tu gente y decidí juntos.</span>
            <span className="landing-feature-link">Armar un plan <Arrow /></span>
          </button>
          <button className="landing-feature landing-feature-collection" onClick={goRegister} type="button">
            <span className="landing-feature-number">03</span>
            <span className="landing-feature-symbol">◌</span>
            <strong>Creá colecciones</strong>
            <span className="landing-feature-copy">Guardá ideas para después y armá recorridos con intención.</span>
            <span className="landing-feature-link">Guardar lugares <Arrow /></span>
          </button>
          <button className="landing-feature landing-feature-review" onClick={goRegister} type="button">
            <span className="landing-feature-number">04</span>
            <span className="landing-feature-symbol">✦</span>
            <strong>Dejá tu reseña</strong>
            <span className="landing-feature-copy">Contá cómo fue para volver a elegir y ayudar a otros.</span>
            <span className="landing-feature-link">Conocer FECA <Arrow /></span>
          </button>
        </div>
      </section>

      <section className="landing-journey section-pad">
        <div className="journey-copy">
          <p className="section-kicker">La experiencia completa</p>
          <h2>De una idea suelta a una salida que querés repetir.</h2>
          <div className="journey-steps">
            <div><span>01</span><p><strong>Registrate y elegí tu ciudad.</strong> Recién después desbloqueás los lugares que tienen sentido para vos.</p></div>
            <div><span>02</span><p><strong>Encontrá y guardá.</strong> Armá colecciones, compartí ideas y convertí “algún día” en un plan.</p></div>
            <div><span>03</span><p><strong>Volvé con memoria.</strong> En la app registrás la visita, tu nota y la reseña que queda para la comunidad.</p></div>
          </div>
          <PrimaryButton onClick={goRegister}>Empezar con FECA <Arrow /></PrimaryButton>
        </div>
        <div className="journey-visual">
          <div className="journey-photo"><img alt="Tres personas compartiendo una salida en un café" src="/images/feca-cafe-friends.jpg" /></div>
          <div className="journey-note"><span>feca / diario</span><strong>La próxima salida<br /><em>empieza acá.</em></strong><small>lugares · planes · reseñas</small></div>
        </div>
      </section>

      <section className="landing-app-bridge section-pad">
        <div className="bridge-grid bridge-grid-v2">
          <div className="bridge-content">
            <p className="eyebrow">Web + app iOS</p>
            <h2>La web abre la puerta. La app guarda la historia.</h2>
            <p>Registrate para explorar y gestionar tus planes desde cualquier pantalla. Para registrar visitas, notas y reseñas, continuá en la app de iPhone.</p>
            <PrimaryButton className="bridge-cta" onClick={goRegister}>Registrarme para ver lugares <Arrow /></PrimaryButton>
          </div>
          <div className="bridge-image bridge-image-v2">
            <img alt="Personas compartiendo un café en una salida" src="/images/feca-hero-documentary.jpg" />
            <div className="bridge-image-ui"><span>próxima salida</span><strong>domingo · 11:00</strong><small>2 personas · por decidir</small></div>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}

function FeatureStep({ index, title, copy, image }: { index: string; title: string; copy: string; image: string }) {
  return (
    <article className="feature-step">
      <div className="feature-image-wrap">
        <img alt="" className="feature-image" src={image} />
        <span className="feature-index">{index}</span>
      </div>
      <h3>{title}</h3>
      <p>{copy}</p>
    </article>
  );
}

function GoogleButton({
  onToken,
  disabled,
  onError,
}: {
  onToken: (idToken: string) => Promise<void>;
  disabled: boolean;
  onError: (message: string) => void;
}) {
  const buttonContainerRef = useRef<HTMLDivElement>(null);
  const onTokenRef = useRef(onToken);
  const onErrorRef = useRef(onError);
  const [ready, setReady] = useState(Boolean(window.google));

  useEffect(() => {
    onTokenRef.current = onToken;
    onErrorRef.current = onError;
  }, [onError, onToken]);

  useEffect(() => {
    if (window.google) {
      setReady(true);
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>("script[data-google-identity]");
    if (existing) {
      existing.addEventListener("load", () => setReady(true), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.async = true;
    script.defer = true;
    script.dataset.googleIdentity = "true";
    script.src = "https://accounts.google.com/gsi/client";
    script.addEventListener("load", () => setReady(true), { once: true });
    script.addEventListener(
      "error",
      () => onErrorRef.current("No pudimos cargar el acceso con Google."),
      { once: true },
    );
    document.head.appendChild(script);
  }, []);

  useEffect(() => {
    const container = buttonContainerRef.current;
    if (!ready || !GOOGLE_CLIENT_ID || !window.google || !container) {
      return;
    }

    container.replaceChildren();
    window.google.accounts.id.initialize({
      auto_select: false,
      callback: (response) => {
        if (!response.credential) {
          onErrorRef.current("Google no devolvió una credencial válida.");
          return;
        }
        track("google_auth_start");
        void onTokenRef.current(response.credential);
      },
      client_id: GOOGLE_CLIENT_ID,
      context: "signin",
    });
    window.google.accounts.id.renderButton(container, {
      logo_alignment: "left",
      shape: "pill",
      size: "large",
      text: "continue_with",
      theme: "outline",
      type: "standard",
      width: 360,
    });
  }, [ready]);

  return (
    <div
      aria-busy={disabled}
      className={`google-button-slot${disabled ? " google-button-slot-disabled" : ""}`}
      ref={buttonContainerRef}
    >
      {!ready && <span className="google-button-loading">Cargando acceso con Google…</span>}
      {!GOOGLE_CLIENT_ID && (
        <span className="google-button-loading">
          El acceso con Google todavía no está configurado.
        </span>
      )}
    </div>
  );
}

function AuthPage({ mode }: { mode: "register" | "login" }) {
  const { clearError, error, isSigningIn, session, signInWithGoogle } = useAuth();
  const [localError, setLocalError] = useState<string | null>(null);
  const redirectedSession = useRef<string | null>(null);

  useEffect(() => {
    if (!session || redirectedSession.current === session.accessToken) return;
    redirectedSession.current = session.accessToken;
    if (!isCityReady(session.user)) {
      navigate("/registro/ciudad");
      return;
    }
    navigate(consumeAuthRedirect() || "/app");
  }, [session]);

  const handleToken = async (idToken: string) => {
    setLocalError(null);
    clearError();
    try {
      const next = await signInWithGoogle(idToken);
      track("places_unlock_attempt", { isNewUser: !isCityReady(next.user) });
    } catch {
      // The provider exposes the message below the CTA.
    }
  };

  return (
    <main className="auth-page">
      <header className="auth-topbar">
        <button className="back-link" onClick={() => navigate("/")} type="button">← Volver</button>
        <Brand />
        <span className="auth-topbar-note">Tu diario de lugares</span>
      </header>
      <div className="auth-grid">
        <section className="auth-form-panel">
          <div aria-hidden="true" className="auth-orbit"><span>f</span></div>
        <div className="auth-form-content">
          <p className="eyebrow">{mode === "register" ? "Empezá por acá" : "Qué bueno verte"}</p>
          <h1>{mode === "register" ? "Tu diario de lugares empieza aquí." : "Volvé a tu diario."}</h1>
          <p className="auth-description">
            {mode === "register"
              ? "Guarda dónde estuviste, qué te gustó y qué recomendarías. Los lugares aparecen después de entrar."
              : "Entrá para volver a tus lugares, tus notas y lo que te queda por descubrir."}
          </p>
          <GoogleButton
            disabled={isSigningIn}
            onError={setLocalError}
            onToken={handleToken}
          />
          {(localError || error) && <p aria-live="polite" className="error-message">{localError || error}</p>}
          <p className="legal-copy">
            Al continuar, aceptas nuestros <LegalLink href={TERMS_URL} label="Términos y condiciones" /> y la <LegalLink href={PRIVACY_URL} label="Política de privacidad" />.
          </p>
          <div className="auth-divider"><span>o</span></div>
          <p className="auth-app-note">¿Ya usás FECA en tu iPhone?</p>
          <AppLink onClick={() => openApp()}>Abrir la app <Arrow /></AppLink>
        </div>
        </section>
        <aside className="auth-product-preview">
          <div className="auth-preview-image">
            <img alt="Una lista de lugares en FECA" src={FALLBACK_IMAGES[1]} />
            <div className="auth-preview-scrim" />
            <div className="auth-preview-copy">
              <p className="eyebrow eyebrow-light">FECA en iOS</p>
              <h2>De la primera visita a tu próxima salida.</h2>
              <span className="preview-pill">Listas · notas · tu red</span>
            </div>
          </div>
          <div className="preview-dots" aria-hidden="true"><span /><span className="active" /><span /></div>
        </aside>
      </div>
    </main>
  );
}

function CityGate() {
  const { saveCity, session } = useAuth();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<CitySuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmedQuery = query.trim();
    if (!session || trimmedQuery.length < 2) {
      setSuggestions([]);
      setLoading(false);
      return;
    }
    let active = true;
    setError(null);
    const timer = window.setTimeout(() => {
      setLoading(true);
      void searchCities(session.accessToken, trimmedQuery)
        .then((next) => {
          if (active) setSuggestions(next);
        })
        .catch(() => {
          if (active) {
            setSuggestions([]);
            setError("No pudimos buscar esa ciudad. Inténtalo de nuevo.");
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 280);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, session]);

  if (!session) return null;

  const chooseCity = async (city: CitySuggestion) => {
    setSaving(true);
    setError(null);
    try {
      await saveCity(city);
      track("city_complete", { city: city.city });
      track("places_unlocked");
      navigate(consumeAuthRedirect() || "/app");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos guardar tu ciudad.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="gate-page">
      <div className="gate-art" aria-hidden="true">
        <img alt="" src={FALLBACK_IMAGES[2]} />
        <div className="gate-art-caption"><span>FECA</span><p>Tu ciudad.<br />Tu mapa.</p></div>
      </div>
      <section className="gate-card">
        <div className="gate-card-top"><Brand /><span className="gate-step">02 / 02</span></div>
        <p className="eyebrow">Ubicación</p>
        <h1>¿Dónde salís?</h1>
        <p className="gate-description">Elegí tu ciudad para mostrarte lugares que tengan sentido para vos.</p>
        <label className="field-label" htmlFor="city-search">Tu ciudad</label>
        <input
          autoComplete="address-level2"
          className="text-input"
          id="city-search"
          onChange={(event) => {
            setQuery(event.target.value);
            setError(null);
          }}
          placeholder="Buscar ciudad"
          value={query}
        />
        <div aria-live="polite" className="suggestions">
          {loading && <p className="suggestion-status">Buscando…</p>}
          {!loading && query.trim().length >= 2 && suggestions.length === 0 && !error && (
            <p className="suggestion-status">No encontramos esa ciudad todavía.</p>
          )}
          {suggestions.map((city) => (
            <button className="suggestion-row" disabled={saving} key={city.cityGooglePlaceId} onClick={() => void chooseCity(city)} type="button">
              <span className="suggestion-pin" aria-hidden="true">⌖</span>
              <span><strong>{city.city}</strong><small>{city.displayName}</small></span>
              <span className="suggestion-arrow" aria-hidden="true">→</span>
            </button>
          ))}
        </div>
        {error && <p aria-live="polite" className="error-message">{error}</p>}
        <p className="gate-footnote">Podés cambiarla después desde tu perfil.</p>
      </section>
    </main>
  );
}

type AppSection = "home" | "explore" | "search" | "plans" | "saved" | "profile";

function AppShell({ children, active }: { children: ReactNode; active: AppSection }) {
  const { signOut, session } = useAuth();
  return (
    <div className="app-shell">
      <header className="app-header">
        <Brand />
        <nav aria-label="Secciones de FECA" className="app-nav">
          <button className={`app-nav-link ${active === "home" ? "active" : ""}`} onClick={() => navigate("/app")} type="button">Inicio</button>
          <button className={`app-nav-link ${active === "explore" ? "active" : ""}`} onClick={() => navigate("/explore")} type="button">Explorar</button>
          <button className={`app-nav-link app-nav-link-secondary ${active === "search" ? "active" : ""}`} onClick={() => navigate("/buscar")} type="button">Buscar</button>
          <button className={`app-nav-link app-nav-link-secondary ${active === "plans" ? "active" : ""}`} onClick={() => navigate("/planes")} type="button">Planes</button>
          <button className={`app-nav-link app-nav-link-secondary ${active === "saved" ? "active" : ""}`} onClick={() => navigate("/guardados")} type="button">Guardados</button>
          <button className={`app-nav-link app-nav-link-secondary ${active === "profile" ? "active" : ""}`} onClick={() => navigate("/perfil")} type="button">Perfil</button>
        </nav>
        <div className="app-header-actions">
          <button aria-label="Abrir notificaciones" className="notification-button" onClick={() => navigate("/notificaciones")} type="button">↟</button>
          <AppLink onClick={() => openApp()}>Abrir en la app <Arrow /></AppLink>
          <button aria-label="Cerrar sesión" className="avatar-button" onClick={() => void signOut().catch(() => undefined).then(() => navigate("/"))} type="button">
            {(session?.user.displayName || "F").slice(0, 1).toUpperCase()}
          </button>
        </div>
      </header>
      <div className="app-content">{children}</div>
    </div>
  );
}

function LoadingScreen() {
  return <main className="loading-screen"><Brand /><span className="loading-mark">feca</span></main>;
}

function EmptyState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="empty-state">
      <span className="empty-seal">f</span>
      <p>{message}</p>
      {onRetry && <button className="button button-light" onClick={onRetry} type="button">Reintentar</button>}
      <AppLink onClick={() => openApp()}>Seguir en la app <Arrow /></AppLink>
    </div>
  );
}

function RetryNotice({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div aria-live="polite" className="error-message error-message-with-action">
      <span>{message}</span>
      <button className="text-arrow-link" onClick={onRetry} type="button">Reintentar <Arrow /></button>
    </div>
  );
}

function dateLabel(value?: string) {
  if (!value) return "Sin fecha";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Sin fecha";
  return new Intl.DateTimeFormat("es", { day: "numeric", month: "short" }).format(date);
}

function placeFromSummary(place: WebPlaceSummary): NearbyPlace {
  return {
    address: place.address || "Lugar guardado en FECA",
    googlePlaceId: place.googlePlaceId || place.id || place.name,
    lat: 0,
    lng: 0,
    name: place.name,
    photoUrl: place.photoUrl || undefined,
  };
}

function PlaceCard({ place, index = 0 }: { place: NearbyPlace; index?: number }) {
  const photo = place.photoUrl || FALLBACK_IMAGES[index % FALLBACK_IMAGES.length];
  const typeLabel = place.primaryType === "restaurant" ? "Restaurante" : "Café";
  const openDetail = () => {
    track("place_detail_view", { placeId: place.googlePlaceId });
    navigate(`/place/${encodeURIComponent(place.googlePlaceId)}`);
  };
  return (
    <article
      className="place-card"
      onClick={openDetail}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openDetail();
        }
      }}
      role="button"
      tabIndex={0}
    >
      <div className="place-photo-wrap">
        <img alt="" className="place-photo" loading="lazy" onError={(event) => { event.currentTarget.src = FALLBACK_IMAGES[index % FALLBACK_IMAGES.length]; }} src={photo} />
        {place.fecaRecommendedBadge && <span className="photo-badge">{place.fecaRecommendedBadge}</span>}
        {place.openingChip && <span className="photo-chip">{place.openingChip}</span>}
      </div>
      <div className="place-card-copy">
        <p className="place-type">{typeLabel}</p>
        <h3>{place.name}</h3>
        <p className="place-address">{place.address}</p>
        <div className="place-meta">
          {place.rating ? <span>★ {place.rating.toFixed(1)}</span> : <span>Descubrilo en FECA</span>}
          <span className="place-open-arrow">↗</span>
        </div>
      </div>
    </article>
  );
}

function AppBanner() {
  return (
    <aside className="app-banner">
      <div className="app-banner-seal">f</div>
      <div>
        <p className="eyebrow">La experiencia completa</p>
        <h3>Registrá tu visita desde el iPhone.</h3>
        <p>La web te ayuda a descubrir. La app guarda la historia.</p>
      </div>
      {IOS_APP_STORE_URL ? <a className="button button-dark" href={IOS_APP_STORE_URL} onClick={() => track("app_store_click")} rel="noreferrer" target="_blank">Descargar la app <Arrow /></a> : <AppLink onClick={() => openApp()}>Abrir en la app <Arrow /></AppLink>}
    </aside>
  );
}

function ProductPillarCard({
  eyebrow,
  title,
  copy,
  symbol,
  className,
  onClick,
}: {
  eyebrow: string;
  title: string;
  copy: string;
  symbol: string;
  className: string;
  onClick: () => void;
}) {
  return (
    <button className={`product-pillar-card ${className}`} onClick={onClick} type="button">
      <span className="product-pillar-symbol" aria-hidden="true">{symbol}</span>
      <span className="eyebrow">{eyebrow}</span>
      <strong>{title}</strong>
      <span className="product-pillar-copy">{copy}</span>
      <span className="product-pillar-link">Abrir <Arrow /></span>
    </button>
  );
}

function GuideCard({ diary }: { diary: WebDiary }) {
  const placeCount = diary.orderedPlaces?.length ?? diary.places?.length ?? 0;
  return (
    <button className="editorial-card editorial-card-guide" onClick={() => navigate(`/diary/${encodeURIComponent(diary.id)}`)} type="button">
      <img alt="" src={diary.coverImageUrl || FALLBACK_IMAGES[1]} />
      <div><p className="eyebrow">Guía FECA · {placeCount} {placeCount === 1 ? "parada" : "paradas"}</p><h3>{diary.name}</h3><span>{diary.intro || diary.description || "Una selección para salir con intención."} <Arrow /></span></div>
    </button>
  );
}

function HomePlaceRail({ title, places, loading, error, onRetry }: { title: string; places: NearbyPlace[]; loading: boolean; error: string | null; onRetry: () => void }) {
  return (
    <section className="places-section home-context-rail">
      <div className="section-heading-row"><div><p className="eyebrow">FECA en contexto</p><h2>{title}</h2></div><button className="text-arrow-link" onClick={() => navigate("/explore")} type="button">Explorar <Arrow /></button></div>
      {loading && <div className="place-grid-skeleton"><div className="skeleton-card" /><div className="skeleton-card" /></div>}
      {!loading && error && <EmptyState message={error} onRetry={onRetry} />}
      {!loading && !error && places.length === 0 && <div className="soft-empty"><strong>No hay lugares para este contexto todavía.</strong><p>Probá otro momento en Explorar.</p></div>}
      {!loading && !error && places.length > 0 && <div className="place-grid place-rail">{places.slice(0, 5).map((place, index) => <PlaceCard index={index} key={place.googlePlaceId} place={place} />)}</div>}
    </section>
  );
}

function HomePage() {
  const { session, request } = useAuth();
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [editorGuides, setEditorGuides] = useState<WebDiary[]>([]);
  const [editorGuidesLoading, setEditorGuidesLoading] = useState(true);
  const [editorGuidesError, setEditorGuidesError] = useState<string | null>(null);
  const [openNow, setOpenNow] = useState<NearbyPlace[]>([]);
  const [openNowLoading, setOpenNowLoading] = useState(true);
  const [openNowError, setOpenNowError] = useState<string | null>(null);
  const [friendsLiked, setFriendsLiked] = useState<NearbyPlace[]>([]);
  const [friendsLikedLoading, setFriendsLikedLoading] = useState(true);
  const [friendsLikedError, setFriendsLikedError] = useState<string | null>(null);
  const [contextReloadKey, setContextReloadKey] = useState(0);

  useEffect(() => {
    if (!session?.user.cityGooglePlaceId) return;
    let active = true;
    setLoading(true);
    setError(null);
    void fetchNearby(session.accessToken, {
      cityGooglePlaceId: session.user.cityGooglePlaceId,
      limit: 8,
      variant: "home_nearby",
    })
      .then((next) => {
        if (active) {
          setPlaces(next);
          setError(null);
        }
      })
      .catch(async () => {
        if (!active) return;
        try {
          const response = await request(`/v1/places/nearby?cityGooglePlaceId=${encodeURIComponent(session.user.cityGooglePlaceId ?? "")}&limit=8&variant=home_nearby`);
          if (!response.ok) throw new Error();
          const payload = (await response.json()) as { places?: NearbyPlace[] };
          setPlaces(payload.places ?? []);
        } catch {
          setError("No pudimos cargar tus lugares ahora. Probá de nuevo en un momento.");
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reloadKey, request, session]);

  useEffect(() => {
    if (!session?.user.cityGooglePlaceId) return;
    let active = true;
    setEditorGuidesLoading(true);
    setOpenNowLoading(true);
    setFriendsLikedLoading(true);
    setEditorGuidesError(null);
    setOpenNowError(null);
    setFriendsLikedError(null);
    void Promise.allSettled([
      fetchWebEditorGuides(session.accessToken, 8),
      fetchNearby(session.accessToken, { cityGooglePlaceId: session.user.cityGooglePlaceId, intent: "open_now", limit: 8, variant: "home_open_now" }),
      fetchNearby(session.accessToken, { cityGooglePlaceId: session.user.cityGooglePlaceId, limit: 8, variant: "home_friends_liked" }),
    ])
      .then(([guidesResult, openNowResult, friendsResult]) => {
        if (!active) return;
        if (guidesResult.status === "fulfilled") setEditorGuides(guidesResult.value.diaries);
        else setEditorGuidesError("No pudimos cargar las guías de FECA.");
        if (openNowResult.status === "fulfilled") setOpenNow(openNowResult.value);
        else setOpenNowError("No pudimos cargar lugares abiertos ahora.");
        if (friendsResult.status === "fulfilled") setFriendsLiked(friendsResult.value);
        else setFriendsLikedError("No pudimos cargar los lugares de tu red.");
      })
      .finally(() => {
        if (!active) return;
        setEditorGuidesLoading(false);
        setOpenNowLoading(false);
        setFriendsLikedLoading(false);
      });
    return () => { active = false; };
  }, [contextReloadKey, session]);

  return (
    <AppShell active="home">
      <section className="app-hero-row">
        <div className="home-hero-copy">
          <p className="eyebrow">Tu ciudad</p>
          <h1>Lugares por<br /><em>visitar</em> en <button className="city-switch" onClick={() => navigate("/registro/ciudad")} type="button">{session?.user.city || "tu ciudad"}<span aria-hidden="true">⌄</span></button></h1>
          <p className="app-lede">Una selección para salir, guardar y volver.</p>
        </div>
        <div className="home-hero-card">
          <img alt="Una mesa lista para una salida" src={FALLBACK_IMAGES[0]} />
          <div className="home-hero-card-overlay" />
          <div className="home-hero-card-copy"><span>01</span><p>Descubrí con contexto<br />y elegí con intención.</p></div>
        </div>
      </section>
      <div className="content-rule" />
      <section className="editorial-section">
        <div className="section-heading-row"><div><p className="eyebrow">Para empezar</p><h2>Guías de editores</h2></div><AppLink onClick={() => navigate("/guardados")}>Ver tus guías <Arrow /></AppLink></div>
        {editorGuidesLoading && <div className="place-grid-skeleton"><div className="skeleton-card" /><div className="skeleton-card" /></div>}
        {!editorGuidesLoading && editorGuidesError && <EmptyState message={editorGuidesError} onRetry={() => setContextReloadKey((value) => value + 1)} />}
        {!editorGuidesLoading && !editorGuidesError && editorGuides.length > 0 && <div className="editorial-rail">{editorGuides.map((diary) => <GuideCard diary={diary} key={diary.id} />)}</div>}
        {!editorGuidesLoading && !editorGuidesError && editorGuides.length === 0 && <div className="soft-empty"><strong>Todavía no hay guías para mostrar.</strong><p>Explorá lugares y guardá una idea para armar la tuya.</p><AppLink onClick={() => navigate("/colecciones/nueva")}>Crear una guía <Arrow /></AppLink></div>}
      </section>
      <section className="product-pillars">
        <div className="section-heading-row"><div><p className="eyebrow">Más que descubrir</p><h2>La salida empieza antes de salir.</h2></div><AppLink onClick={() => openApp()}>Todo vive en la app <Arrow /></AppLink></div>
        <div className="product-pillar-grid">
          <ProductPillarCard
            className="product-pillar-plan"
            copy="Poné fecha, lugar y gente en un mismo plan."
            eyebrow="Organizar salidas"
            onClick={() => navigate("/planes")}
            symbol="+"
            title="Planes con tu gente"
          />
          <ProductPillarCard
            className="product-pillar-collection"
            copy="Guardá lugares, armá colecciones y volvé cuando quieras."
            eyebrow="Colecciones"
            onClick={() => navigate("/guardados")}
            symbol="○"
            title="Tus lugares pendientes"
          />
          <ProductPillarCard
            className="product-pillar-review"
            copy="Contá cómo fue y leé la experiencia de la comunidad."
            eyebrow="Reseñas"
            onClick={() => navigate("/guardados?view=reviews")}
            symbol="✦"
            title="Una salida con contexto"
          />
        </div>
      </section>
      <section className="places-section">
        <div className="section-heading-row"><div><p className="eyebrow">Cerca tuyo</p><h2>Lugares cerca</h2></div><button className="text-arrow-link" onClick={() => navigate("/explore")} type="button">Explorar todos <Arrow /></button></div>
        {loading && <div className="place-grid-skeleton">{[0, 1, 2].map((item) => <div className="skeleton-card" key={item} />)}</div>}
        {!loading && error && <EmptyState message={error} onRetry={() => setReloadKey((value) => value + 1)} />}
        {!loading && !error && places.length === 0 && <EmptyState message="Todavía no encontramos lugares para mostrarte en esta ciudad." />}
        {!loading && !error && places.length > 0 && <div className="place-grid place-rail">{places.map((place, index) => <PlaceCard index={index} key={place.googlePlaceId} place={place} />)}</div>}
      </section>
      <HomePlaceRail error={openNowError} loading={openNowLoading} onRetry={() => setContextReloadKey((value) => value + 1)} places={openNow} title="Abierto ahora" />
      <HomePlaceRail error={friendsLikedError} loading={friendsLikedLoading} onRetry={() => setContextReloadKey((value) => value + 1)} places={friendsLiked} title="A tu gente le gustó" />
      <AppBanner />
    </AppShell>
  );
}

function PlanCard({ group }: { group: WebGroup }) {
  const events = group.events ?? [];
  const nextEvent = events.find((event) => event.status === "confirmed") ?? events.find((event) => event.status === "proposed") ?? events[0];
  const members = (group.members ?? []).filter((member) => member.accepted !== false && member.status !== "left");
  const image = nextEvent?.place.photoUrl || FALLBACK_IMAGES[1];
  const subtitle = nextEvent
    ? `${members.length || 1} ${members.length === 1 ? "persona" : "personas"} · ${dateLabel(nextEvent.date)} · ${nextEvent.place.name}`
    : `${members.length || 1} ${members.length === 1 ? "persona" : "personas"} · Sin próxima fecha`;

  return (
    <button className="plan-card" onClick={() => navigate(`/planes/${encodeURIComponent(group.id)}`)} type="button">
      <div className="plan-card-image"><img alt="" src={image} /><span className="plan-card-symbol">+</span></div>
      <div className="plan-card-body">
        <span className="eyebrow">Plan compartido</span>
        <strong>{group.name}</strong>
        <p>{subtitle}</p>
        <span className="plan-card-link">Gestionar plan <Arrow /></span>
      </div>
    </button>
  );
}

function FriendPlanCard({ plan }: { plan: WebFriendPlan }) {
  const image = FALLBACK_IMAGES[2];
  const next = plan.nextEvent;
  return (
    <button className="plan-card friend-plan-card" onClick={() => navigate(`/planes/${encodeURIComponent(plan.id)}`)} type="button">
      <div className="plan-card-image"><img alt="" src={image} /><span className="plan-card-symbol">◎</span></div>
      <div className="plan-card-body">
        <span className="eyebrow">De tu red</span>
        <strong>{plan.name}</strong>
        <p>{next ? `${next.placeName} · ${dateLabel(next.date)}` : `${plan.friendParticipant?.displayName || plan.createdBy?.displayName || "Alguien que seguís"} · Sin próxima fecha`}</p>
        <span className="plan-card-link">Ver el plan <Arrow /></span>
      </div>
    </button>
  );
}

function JoinPlanCode() {
  const [code, setCode] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const normalized = code.trim().toUpperCase();
    if (normalized.length < 4) return;
    navigate(`/invite/${encodeURIComponent(normalized)}`);
  };

  return (
    <section className="invite-code-card">
      <div>
        <p className="eyebrow">Te invitaron</p>
        <h2>Sumate a un plan con un código.</h2>
        <p>Podés abrir el link que te pasaron o pegar acá su código de invitación.</p>
      </div>
      <form className="invite-code-form" onSubmit={submit}>
        <label className="sr-only" htmlFor="plan-invite-code">Código de invitación</label>
        <input
          autoCapitalize="characters"
          className="text-input"
          id="plan-invite-code"
          maxLength={32}
          onChange={(event) => setCode(event.target.value)}
          placeholder="Ej. F7K2Q9"
          value={code}
        />
        <button className="button button-dark" disabled={code.trim().length < 4} type="submit">Abrir invitación <Arrow /></button>
      </form>
    </section>
  );
}

function PlansPage() {
  const { session } = useAuth();
  const [groups, setGroups] = useState<WebGroup[]>([]);
  const [friendPlans, setFriendPlans] = useState<WebFriendPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [groupsError, setGroupsError] = useState(false);
  const [friendPlansError, setFriendPlansError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    setError(null);
    setGroupsError(false);
    setFriendPlansError(false);
    void Promise.allSettled([
      fetchWebGroups(session.accessToken),
      fetchWebFriendPlans(session.accessToken),
    ])
      .then(([groupsResult, friendResult]) => {
        if (!active) return;
        if (groupsResult.status === "fulfilled") {
          setGroups(groupsResult.value);
        } else {
          setGroups([]);
          setGroupsError(true);
        }
        if (friendResult.status === "fulfilled") {
          setFriendPlans(friendResult.value);
        } else {
          setFriendPlans([]);
          setFriendPlansError(true);
        }
        if (groupsResult.status === "rejected" && friendResult.status === "rejected") {
          setError("No pudimos cargar tus planes ahora.");
        } else if (groupsResult.status === "rejected") {
          setError("No pudimos cargar tus planes. La actividad de tu red sí sigue disponible.");
        } else if (friendResult.status === "rejected") {
          setError("No pudimos cargar los planes de tu red. Tus planes siguen disponibles.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [reloadKey, session]);

  return (
    <AppShell active="plans">
      <section className="section-page-heading">
        <div>
          <p className="eyebrow">Tu gente</p>
          <h1>Planes</h1>
          <p className="page-lede">Salidas con fecha y lugar con tu gente.</p>
        </div>
        <button className="button button-primary" onClick={() => navigate("/planes/nuevo")} type="button">Crear un plan <Arrow /></button>
      </section>
      <section className="plan-intro-card">
        <span className="plan-intro-mark">+</span>
        <div><p className="eyebrow">Organizar una salida</p><h2>Del “algún día” a una fecha concreta.</h2><p>Elegí un lugar, proponé cuándo y sumá a las personas con las que querés compartirlo.</p></div>
        <AppLink onClick={() => navigate("/planes/nuevo")}>Armarlo en la web <Arrow /></AppLink>
      </section>
      <JoinPlanCode />
      {error && groupsError && friendPlansError ? <EmptyState message={error} onRetry={() => setReloadKey((value) => value + 1)} /> : null}
      {error && !(groupsError && friendPlansError) ? <RetryNotice message={error} onRetry={() => setReloadKey((value) => value + 1)} /> : null}
      {!(groupsError && friendPlansError) && (
        <>
          <section className="plans-section">
            <div className="section-heading-row"><div><p className="eyebrow">Lo que organizaste</p><h2>Mis planes</h2></div><span className="result-count">{groups.length ? `${groups.length} ${groups.length === 1 ? "plan" : "planes"}` : ""}</span></div>
            {groupsError ? <RetryNotice message="No pudimos cargar tus planes." onRetry={() => setReloadKey((value) => value + 1)} /> : loading ? <div className="plan-grid"><div className="plan-skeleton" /><div className="plan-skeleton" /></div> : groups.length > 0 ? <div className="plan-grid">{groups.map((group) => <PlanCard group={group} key={group.id} />)}</div> : <div className="soft-empty"><strong>Todavía no tenés planes.</strong><p>Creá uno acá, sumá un lugar y dejá que la salida empiece a tomar forma.</p><AppLink onClick={() => navigate("/planes/nuevo")}>Crear el primero <Arrow /></AppLink></div>}
          </section>
          <section className="plans-section">
            <div className="section-heading-row"><div><p className="eyebrow">Actividad de tu red</p><h2>Planes de tus amigos</h2></div></div>
            {friendPlansError ? <RetryNotice message="No pudimos cargar los planes de tu red." onRetry={() => setReloadKey((value) => value + 1)} /> : loading ? <div className="plan-grid"><div className="plan-skeleton" /></div> : friendPlans.length > 0 ? <div className="plan-grid">{friendPlans.map((plan) => <FriendPlanCard key={plan.id} plan={plan} />)}</div> : <div className="soft-empty"><strong>Nada por acá todavía.</strong><p>Acá aparecen los planes públicos en los que participa gente que seguís.</p><AppLink onClick={() => openApp("explore")}>Encontrar gente en la app <Arrow /></AppLink></div>}
          </section>
        </>
      )}
      <AppBanner />
    </AppShell>
  );
}

function InvitePage({ code }: { code: string }) {
  const { session } = useAuth();
  const normalizedCode = code.trim().toUpperCase();
  const [invite, setInvite] = useState<WebGroup | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!normalizedCode) {
      setError("El link de invitación está incompleto.");
      setLoading(false);
      return;
    }
    let active = true;
    void fetchWebGroupInvite(normalizedCode)
      .then((group) => { if (active) setInvite(group); })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : "La invitación no está disponible.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [normalizedCode]);

  const accept = async () => {
    if (!session) {
      rememberAuthRedirect(`/invite/${encodeURIComponent(normalizedCode)}`);
      navigate("/entrar");
      return;
    }
    setJoining(true);
    setError(null);
    try {
      const group = await joinWebGroupByCode(session.accessToken, normalizedCode);
      track("group_invite_accepted", { groupId: group.id, source: "web" });
      const destination = `/planes/${encodeURIComponent(group.id)}`;
      if (!isCityReady(session.user)) {
        rememberAuthRedirect(destination);
        navigate("/registro/ciudad");
      } else {
        navigate(destination);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos aceptar la invitación.");
    } finally {
      setJoining(false);
    }
  };

  if (loading) {
    return <main className="invite-page"><div className="invite-card invite-card-loading"><span className="loading-mark">feca</span></div></main>;
  }

  return (
    <main className="invite-page">
      <header className="invite-header"><Brand /><span>Una invitación de FECA</span></header>
      <section className="invite-card">
        <div className="invite-card-art"><img alt="Una mesa lista para compartir" src={FALLBACK_IMAGES[0]} /><div className="invite-card-art-overlay" /><span className="invite-seal">+</span></div>
        <div className="invite-card-content">
          {error || !invite ? (
            <>
              <p className="eyebrow">Invitación</p>
              <h1>No pudimos abrir este plan.</h1>
              <p className="invite-lede">El link puede haber vencido o estar incompleto. Pedile a quien te invitó que te lo comparta de nuevo.</p>
              <AppLink onClick={() => navigate("/")}>Volver al inicio <Arrow /></AppLink>
            </>
          ) : (
            <>
              <p className="eyebrow">Te invitaron a salir</p>
              <h1>{invite.name}</h1>
              <p className="invite-lede">{invite.createdBy?.displayName || "Alguien de tu gente"} armó este plan en FECA.</p>
              <div className="invite-facts">
                <span>{invite.memberCount || 1} {(invite.memberCount || 1) === 1 ? "persona" : "personas"}</span>
                <span>{invite.events?.length || 0} {(invite.events?.length || 0) === 1 ? "salida" : "salidas"}</span>
              </div>
              {invite.events && invite.events.length > 0 ? (
                <div className="invite-event-preview">
                  {invite.events.slice(0, 2).map((event) => <div key={event.id}><strong>{event.place.name}</strong><span>{dateLabel(event.date)} · {event.place.address || "Lugar en FECA"}</span></div>)}
                </div>
              ) : <p className="invite-empty-note">Todavía no tiene una fecha definida. Podés sumarte y ayudar a organizarla.</p>}
              {error && <p aria-live="polite" className="error-message">{error}</p>}
              <button className="button button-primary invite-accept" disabled={joining} onClick={() => void accept()} type="button">{joining ? "Sumando…" : session ? "Sumarme al plan" : "Entrar para sumarme"}<Arrow /></button>
              <p className="invite-footnote">Al sumarte vas a poder ver el plan, proponer una salida y responder desde la web.</p>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

function CreatePlanPage() {
  const { session } = useAuth();
  const placeId = new URLSearchParams(window.location.search).get("place")?.trim() || "";
  const [name, setName] = useState("");
  const [visibility, setVisibility] = useState<"private" | "public_followers">("private");
  const [proposalPolicy, setProposalPolicy] = useState<"all_members" | "owner_only">("all_members");
  const [memberProposalInteraction, setMemberProposalInteraction] = useState<"collaborative" | "announcement_locked">("collaborative");
  const [following, setFollowing] = useState<WebUserSummary[]>([]);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [followingLoading, setFollowingLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let active = true;
    setFollowingLoading(true);
    void fetchWebFollowing(session.accessToken)
      .then((users) => { if (active) setFollowing(users); })
      .catch(() => { if (active) setFollowing([]); })
      .finally(() => { if (active) setFollowingLoading(false); });
    return () => { active = false; };
  }, [session]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const nextName = name.trim();
    if (!session || nextName.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const group = await createWebGroup(session.accessToken, {
        memberIds: selectedMembers,
        memberProposalInteraction,
        name: nextName,
        placeProposalPolicy: proposalPolicy,
        visibility,
      });
      track("group_created", { groupId: group.id, source: "web" });
      navigate(`/planes/${encodeURIComponent(group.id)}${placeId ? `?place=${encodeURIComponent(placeId)}` : ""}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos crear el plan.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell active="plans">
      <button className="back-link detail-back" onClick={() => navigate("/planes")} type="button">← Volver a planes</button>
      <section className="create-plan-page">
        <p className="eyebrow">Nueva salida</p>
        <h1>Armemos un plan.</h1>
        <p className="page-lede">Como en la app: definí quién participa, cómo se decide y después sumá un lugar y una fecha.</p>
        <form className="create-plan-form" onSubmit={(event) => void submit(event)}>
          <label className="field-label" htmlFor="new-plan-name">Nombre del plan</label>
          <input autoFocus className="text-input" id="new-plan-name" maxLength={80} onChange={(event) => setName(event.target.value)} placeholder="Brunch del domingo" value={name} />
          <label className="field-label" htmlFor="new-plan-visibility">Quién puede verlo</label>
          <select className="text-input" id="new-plan-visibility" onChange={(event) => setVisibility(event.target.value as typeof visibility)} value={visibility}>
            <option value="private">Solo quienes tienen el link</option>
            <option value="public_followers">Mis seguidores</option>
          </select>
          <label className="field-label" htmlFor="new-plan-policy">Quién propone lugares</label>
          <select className="text-input" id="new-plan-policy" onChange={(event) => setProposalPolicy(event.target.value as typeof proposalPolicy)} value={proposalPolicy}>
            <option value="all_members">Todo el grupo</option>
            <option value="owner_only">Solo quien lo creó</option>
          </select>
          <label className="field-label" htmlFor="new-plan-interaction">Cómo se reciben las propuestas</label>
          <select className="text-input" id="new-plan-interaction" onChange={(event) => setMemberProposalInteraction(event.target.value as typeof memberProposalInteraction)} value={memberProposalInteraction}>
            <option value="collaborative">Todos pueden responder y proponer</option>
            <option value="announcement_locked">Solo el creador confirma la salida</option>
          </select>
          <fieldset className="member-picker">
            <legend className="field-label">Invitar personas que seguís</legend>
            {followingLoading && <p className="form-note">Cargando tu gente…</p>}
            {!followingLoading && following.length === 0 && <p className="form-note">Todavía no seguís a nadie para invitar desde la web.</p>}
            {!followingLoading && following.map((user) => <label className="member-choice" key={user.id}><input checked={selectedMembers.includes(user.id)} onChange={(event) => setSelectedMembers((current) => event.target.checked ? [...current, user.id] : current.filter((id) => id !== user.id))} type="checkbox" /><span className="member-avatar">{(user.displayName || "F").slice(0, 1).toUpperCase()}</span><span><strong>{user.displayName}</strong><small>{user.username ? `@${user.username}` : user.city || "Persona que seguís"}</small></span></label>)}
          </fieldset>
          {error && <p aria-live="polite" className="error-message">{error}</p>}
          <button className="button button-primary" disabled={busy || !name.trim()} type="submit">{busy ? "Creando…" : "Crear plan"} <Arrow /></button>
        </form>
      </section>
    </AppShell>
  );
}

function PlanDetailPage({ id }: { id: string }) {
  const { session } = useAuth();
  const [group, setGroup] = useState<WebGroup | null>(null);
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [visibility, setVisibility] = useState<"private" | "public_followers">("private");
  const [proposalPolicy, setProposalPolicy] = useState<"all_members" | "owner_only">("all_members");
  const [memberProposalInteraction, setMemberProposalInteraction] = useState<"collaborative" | "announcement_locked">("collaborative");
  const requestedPlaceId = new URLSearchParams(window.location.search).get("place")?.trim() || "";
  const [eventPlaceId, setEventPlaceId] = useState(requestedPlaceId);
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [copied, setCopied] = useState(false);
  const [following, setFollowing] = useState<WebUserSummary[]>([]);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [followingLoading, setFollowingLoading] = useState(false);

  const loadGroup = async () => {
    if (!session) return;
    const next = await fetchWebGroup(session.accessToken, id);
    setGroup(next);
    setName(next.name);
    setVisibility(next.visibility === "public_followers" ? "public_followers" : "private");
    setProposalPolicy(next.placeProposalPolicy === "owner_only" ? "owner_only" : "all_members");
    setMemberProposalInteraction(next.memberProposalInteraction === "announcement_locked" ? "announcement_locked" : "collaborative");
  };

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    setError(null);
    void Promise.all([
      fetchWebGroup(session.accessToken, id),
      session.user.cityGooglePlaceId
        ? fetchNearby(session.accessToken, { cityGooglePlaceId: session.user.cityGooglePlaceId, intent: "plan_event_web", limit: 18 })
            .catch(() => [] as NearbyPlace[])
        : Promise.resolve([] as NearbyPlace[]),
    ])
      .then(([next, nearby]) => {
        if (!active) return;
        setGroup(next);
        setName(next.name);
        setVisibility(next.visibility === "public_followers" ? "public_followers" : "private");
        setProposalPolicy(next.placeProposalPolicy === "owner_only" ? "owner_only" : "all_members");
        setMemberProposalInteraction(next.memberProposalInteraction === "announcement_locked" ? "announcement_locked" : "collaborative");
        setPlaces(nearby);
        setEventPlaceId((current) => current || requestedPlaceId || nearby[0]?.googlePlaceId || "");
      })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "No pudimos abrir este plan."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, requestedPlaceId, session]);

  const member = group?.members?.find((item) => item.user?.id === session?.user.id);
  const isMember = Boolean(group && (group.viewerMembership === "active" || Boolean(member && member.accepted !== false && member.status !== "left" && member.status !== "declined")));
  const isAdmin = Boolean(group && (group.createdBy?.id === session?.user.id || member?.role === "owner" || member?.role === "admin"));
  const canPropose = Boolean(isMember && (group?.placeProposalPolicy !== "owner_only" || group.createdBy?.id === session?.user.id));
  const inviteUrl = group?.inviteCode ? `${window.location.origin}/invite/${encodeURIComponent(group.inviteCode)}` : null;

  useEffect(() => {
    if (!session || !group || !isAdmin) {
      setFollowing([]);
      setSelectedMembers([]);
      return;
    }
    let active = true;
    setFollowingLoading(true);
    void fetchWebFollowing(session.accessToken)
      .then((users) => { if (active) setFollowing(users); })
      .catch(() => { if (active) setFollowing([]); })
      .finally(() => { if (active) setFollowingLoading(false); });
    return () => { active = false; };
  }, [group, isAdmin, session]);

  const saveSettings = async (event: FormEvent) => {
    event.preventDefault();
    if (!session || !group || !isAdmin || !name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const next = await updateWebGroup(session.accessToken, group.id, { name: name.trim(), memberProposalInteraction, visibility, placeProposalPolicy: proposalPolicy });
      setGroup(next);
      setName(next.name);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos guardar los cambios.");
    } finally {
      setBusy(false);
    }
  };

  const inviteMembers = async (event: FormEvent) => {
    event.preventDefault();
    if (!session || !group || !isAdmin || selectedMembers.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const next = await addWebGroupMembers(session.accessToken, group.id, selectedMembers);
      setGroup(next);
      setSelectedMembers([]);
      track("group_members_invited", { groupId: group.id, count: selectedMembers.length, source: "web" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos invitar a esas personas.");
    } finally {
      setBusy(false);
    }
  };

  const addEvent = async (event: FormEvent) => {
    event.preventDefault();
    if (!session || !group || !canPropose || !eventPlaceId || !eventDate) return;
    setBusy(true);
    setError(null);
    try {
      await addWebGroupEvent(session.accessToken, group.id, { date: eventDate, googlePlaceId: eventPlaceId });
      await loadGroup();
      track("group_event_proposed", { groupId: group.id, source: "web" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos sumar la salida.");
    } finally {
      setBusy(false);
    }
  };

  const updateRsvp = async (eventId: string, rsvp: "going" | "maybe" | "declined" | "none") => {
    if (!session || !group || !isMember) return;
    setBusy(true);
    setError(null);
    try {
      setGroup(await setWebGroupEventRsvp(session.accessToken, group.id, eventId, rsvp));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos actualizar tu respuesta.");
    } finally {
      setBusy(false);
    }
  };

  const shareInvite = async () => {
    if (!inviteUrl || !group) return;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Invitación a ${group.name}`, text: `Sumate a mi plan en FECA: ${inviteUrl}`, url: inviteUrl });
      } else {
        await navigator.clipboard.writeText(inviteUrl);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      }
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setError("No pudimos compartir el link. Copialo e intentá de nuevo.");
    }
  };

  const leave = async () => {
    if (!session || !group || !isMember || isAdmin) return;
    if (!window.confirm("¿Querés salir de este plan?")) return;
    setBusy(true);
    try {
      await leaveWebGroup(session.accessToken, group.id);
      navigate("/planes");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos salir del plan.");
      setBusy(false);
    }
  };

  if (loading) return <AppShell active="plans"><div className="detail-loading plan-detail-loading" /></AppShell>;
  if (error && !group) return <AppShell active="plans"><EmptyState message={error} /></AppShell>;
  if (!group) return <AppShell active="plans"><EmptyState message="Plan no encontrado." /></AppShell>;

  const events = group.events ?? [];
  const members = (group.members ?? []).filter((item) => item.status !== "left" && item.status !== "declined");

  return (
    <AppShell active="plans">
      <button className="back-link detail-back" onClick={() => navigate("/planes")} type="button">← Volver a planes</button>
      <section className="plan-detail-heading">
        <div><p className="eyebrow">{isMember ? "Tu plan compartido" : "Plan público"}</p><h1>{group.name}</h1><p className="page-lede">Un lugar para decidir juntos dónde y cuándo salir.</p></div>
        <div className="plan-detail-actions">
          {inviteUrl && <button className="button button-primary" onClick={() => void shareInvite()} type="button">{copied ? "Link copiado" : "Invitar gente"} <Arrow /></button>}
          {isMember && !isAdmin && <button className="button button-light" disabled={busy} onClick={() => void leave()} type="button">Salir del plan</button>}
        </div>
      </section>
      {error && <p aria-live="polite" className="error-message plan-error">{error}</p>}
      <div className="plan-detail-layout">
        <main className="plan-detail-main">
          <section className="plan-manage-card">
            <div className="section-heading-row"><div><p className="eyebrow">La salida</p><h2>Fechas y lugares</h2></div><span className="result-count">{events.length ? `${events.length} ${events.length === 1 ? "salida" : "salidas"}` : ""}</span></div>
            {events.length > 0 ? <div className="plan-event-list">{events.map((event) => { const rsvp = event.myRsvp || "none"; return <article className="plan-event-row" key={event.id}><div className="plan-event-marker">{event.status === "confirmed" ? "✓" : "+"}</div><div className="plan-event-copy"><p className="eyebrow">{event.status === "confirmed" ? "Confirmada" : event.status === "completed" ? "Pasada" : "Propuesta"}</p><h3>{event.place.name}</h3><p>{dateLabel(event.date)} · {event.place.address || "Lugar en FECA"}</p><div className="rsvp-row">{([['going', 'Voy'], ['maybe', 'Tal vez'], ['declined', 'No voy']] as const).map(([value, label]) => <button className={`rsvp-choice ${rsvp === value ? "active" : ""}`} disabled={!isMember || event.allowsRsvp === false || busy} key={value} onClick={() => void updateRsvp(event.id, value)} type="button">{label}</button>)}</div></div></article>; })}</div> : <div className="soft-empty"><strong>El plan todavía está abierto.</strong><p>Sumá el primer lugar y una fecha para que todos puedan decidir.</p></div>}
          </section>
            {canPropose && <section className="plan-manage-card plan-event-form-card"><div><p className="eyebrow">Organizar</p><h2>Proponer una salida</h2><p>Elegí un lugar de tu ciudad y una fecha para compartirla con el grupo.</p></div><form className="plan-event-form" onSubmit={(event) => void addEvent(event)}><label className="field-label" htmlFor="event-place">Lugar</label><select className="text-input" id="event-place" onChange={(event) => setEventPlaceId(event.target.value)} value={eventPlaceId}><option value="">Elegí un lugar</option>{requestedPlaceId && !places.some((place) => place.googlePlaceId === requestedPlaceId) && <option value={requestedPlaceId}>Lugar elegido desde Explorar</option>}{places.map((place) => <option key={place.googlePlaceId} value={place.googlePlaceId}>{place.name}</option>)}</select><label className="field-label" htmlFor="event-date">Fecha</label><input className="text-input" id="event-date" onChange={(event) => setEventDate(event.target.value)} type="date" value={eventDate} /><button className="button button-primary" disabled={busy || !eventPlaceId || !eventDate} type="submit">Sumar al plan <Arrow /></button>{places.length === 0 && <p className="form-note">Elegí una ciudad en tu perfil para proponer lugares desde la web.</p>}</form></section>}
        </main>
        <aside className="plan-detail-aside">
          {inviteUrl && <section className="plan-side-card plan-invite-card"><span className="plan-side-symbol">↗</span><p className="eyebrow">Invitación</p><h2>Que nadie se quede afuera.</h2><p>Compartí este link para que se sumen directamente al plan.</p><button className="button button-dark" onClick={() => void shareInvite()} type="button">{copied ? "Link copiado" : "Compartir link"} <Arrow /></button><code>{inviteUrl}</code></section>}
          <section className="plan-side-card"><div className="section-heading-row"><div><p className="eyebrow">La gente</p><h2>Miembros</h2></div><span className="result-count">{group.memberCount ?? members.length}</span></div>{members.length > 0 ? <div className="member-list">{members.map((item) => <div className="member-row" key={item.user?.id || item.role}><span className="member-avatar">{(item.user?.displayName || "F").slice(0, 1).toUpperCase()}</span><span><strong>{item.user?.displayName || "Persona invitada"}</strong><small>{item.role === "owner" ? "Creador" : item.role === "admin" ? "Admin" : item.status === "invited" ? "Invitado" : "Miembro"}</small></span></div>)}</div> : <p className="form-note">La lista de miembros aparece cuando te sumás al plan.</p>}</section>
          {isAdmin && <section className="plan-side-card"><div><p className="eyebrow">Invitar</p><h2>Sumá a tu gente</h2><p className="form-note">Las invitaciones llegan a la app y también quedan disponibles acá.</p></div><form className="member-invite-form" onSubmit={(event) => void inviteMembers(event)}>{followingLoading && <p className="form-note">Cargando personas que seguís…</p>}{!followingLoading && following.length === 0 && <p className="form-note">No hay personas nuevas para invitar.</p>}{!followingLoading && following.filter((user) => !members.some((member) => member.user?.id === user.id)).map((user) => <label className="member-choice" key={user.id}><input checked={selectedMembers.includes(user.id)} onChange={(event) => setSelectedMembers((current) => event.target.checked ? [...current, user.id] : current.filter((id) => id !== user.id))} type="checkbox" /><span className="member-avatar">{(user.displayName || "F").slice(0, 1).toUpperCase()}</span><span><strong>{user.displayName}</strong><small>{user.username ? `@${user.username}` : user.city || "Persona que seguís"}</small></span></label>)}<button className="button button-primary" disabled={busy || selectedMembers.length === 0} type="submit">Enviar invitaciones <Arrow /></button></form></section>}
          {isAdmin && <section className="plan-side-card"><div><p className="eyebrow">Administrar</p><h2>Ajustes del plan</h2></div><form className="plan-settings-form" onSubmit={(event) => void saveSettings(event)}><label className="field-label" htmlFor="plan-name">Nombre</label><input className="text-input" id="plan-name" maxLength={80} onChange={(event) => setName(event.target.value)} value={name} /><label className="field-label" htmlFor="plan-visibility">Quién puede verlo</label><select className="text-input" id="plan-visibility" onChange={(event) => setVisibility(event.target.value as "private" | "public_followers")} value={visibility}><option value="private">Solo quienes tienen el link</option><option value="public_followers">Mis seguidores</option></select><label className="field-label" htmlFor="plan-proposal-policy">Quién propone lugares</label><select className="text-input" id="plan-proposal-policy" onChange={(event) => setProposalPolicy(event.target.value as "all_members" | "owner_only")} value={proposalPolicy}><option value="all_members">Todo el grupo</option><option value="owner_only">Solo quien lo creó</option></select><label className="field-label" htmlFor="plan-member-interaction">Cómo se reciben propuestas</label><select className="text-input" id="plan-member-interaction" onChange={(event) => setMemberProposalInteraction(event.target.value as typeof memberProposalInteraction)} value={memberProposalInteraction}><option value="collaborative">Colaborativas</option><option value="announcement_locked">Solo anuncia el creador</option></select><button className="button button-light" disabled={busy || !name.trim()} type="submit">Guardar cambios</button></form></section>}
        </aside>
      </div>
      <AppBanner />
    </AppShell>
  );
}

function CollectionRow({ diary, onClick }: { diary: WebDiary; onClick: () => void }) {
  const image = diary.coverImageUrl || diary.places?.[0]?.photoUrl || FALLBACK_IMAGES[1];
  return (
    <button className="collection-row" onClick={onClick} type="button">
      <img alt="" src={image} />
      <span><strong>{diary.name}</strong><small>{diary.intro || diary.description || `${diary.places?.length ?? 0} lugares · ${diary.visibility === "public" && diary.publishedAt ? "Pública" : "Borrador"}`}</small></span>
      <span className="collection-arrow">→</span>
    </button>
  );
}

function CreateCollectionPage() {
  const { session } = useAuth();
  const requestedPlaceId = new URLSearchParams(window.location.search).get("place")?.trim() || "";
  const [name, setName] = useState("");
  const [intro, setIntro] = useState("");
  const [editorialReason, setEditorialReason] = useState("");
  const [visibility, setVisibility] = useState<"private" | "unlisted" | "public">("private");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!session || !name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const diary = await createWebDiary(session.accessToken, {
        editorialReason: editorialReason.trim() || undefined,
        intro: intro.trim() || undefined,
        name: name.trim(),
        visibility,
      });
      track("diary_created", { diaryId: diary.id, source: "web" });
      navigate(`/diary/${encodeURIComponent(diary.id)}${requestedPlaceId ? `?place=${encodeURIComponent(requestedPlaceId)}` : ""}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos crear la guía.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell active="saved">
      <button className="back-link detail-back" onClick={() => navigate("/guardados")} type="button">← Volver a guardados</button>
      <section className="collection-create-page">
        <p className="eyebrow">Nueva guía</p>
        <h1>Guardemos una idea.</h1>
        <p className="page-lede">La guía es la colección compartible de FECA: poné una intención y después sumá los lugares que querés recomendar o volver a visitar.</p>
        <form className="collection-form" onSubmit={(event) => void submit(event)}>
          <label className="field-label" htmlFor="new-collection-name">Nombre</label>
          <input autoFocus className="text-input" id="new-collection-name" maxLength={80} onChange={(event) => setName(event.target.value)} placeholder="Cafés para una tarde lenta" value={name} />
          <label className="field-label" htmlFor="new-collection-intro">Descripción breve</label>
          <textarea className="text-input collection-textarea" id="new-collection-intro" maxLength={320} onChange={(event) => setIntro(event.target.value)} placeholder="Lugares para volver cuando tengamos tiempo." value={intro} />
          <label className="field-label" htmlFor="new-collection-reason">Por qué existe esta guía</label>
          <input className="text-input" id="new-collection-reason" maxLength={200} onChange={(event) => setEditorialReason(event.target.value)} placeholder="Un recorrido para una tarde sin apuro" value={editorialReason} />
          <label className="field-label" htmlFor="new-collection-visibility">Quién puede verla</label>
          <select className="text-input" id="new-collection-visibility" onChange={(event) => setVisibility(event.target.value as typeof visibility)} value={visibility}>
            <option value="private">Sólo yo</option>
            <option value="unlisted">Quienes tengan el link</option>
            <option value="public">Pública</option>
          </select>
          {error && <p aria-live="polite" className="error-message">{error}</p>}
          <button className="button button-primary" disabled={busy || !name.trim()} type="submit">{busy ? "Creando…" : "Crear guía"} <Arrow /></button>
        </form>
      </section>
    </AppShell>
  );
}

function CollectionDetailPage({ id }: { id: string }) {
  const { session } = useAuth();
  const requestedPlaceId = new URLSearchParams(window.location.search).get("place")?.trim() || "";
  const [diary, setDiary] = useState<WebDiary | null>(null);
  const [nearby, setNearby] = useState<NearbyPlace[]>([]);
  const [name, setName] = useState("");
  const [intro, setIntro] = useState("");
  const [description, setDescription] = useState("");
  const [editorialReason, setEditorialReason] = useState("");
  const [publishedAt, setPublishedAt] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<"private" | "unlisted" | "public">("private");
  const [placeId, setPlaceId] = useState(requestedPlaceId);
  const [placeInput, setPlaceInput] = useState<{ googlePlaceId?: string; placeId?: string } | null>(null);
  const [placeQuery, setPlaceQuery] = useState("");
  const [suggestions, setSuggestions] = useState<WebAutocompleteItem[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    setError(null);
    void Promise.all([
      fetchWebDiary(session.accessToken, id),
      session.user.cityGooglePlaceId
        ? fetchNearby(session.accessToken, { cityGooglePlaceId: session.user.cityGooglePlaceId, intent: "collection_web", limit: 18 }).catch(() => [] as NearbyPlace[])
        : Promise.resolve([] as NearbyPlace[]),
    ])
      .then(([next, places]) => {
        if (!active) return;
        setDiary(next);
        setName(next.name);
        setIntro(next.intro || "");
        setDescription(next.description || "");
        setEditorialReason(next.editorialReason || "");
        setPublishedAt(next.publishedAt || null);
        setVisibility(next.visibility === "public" || next.visibility === "unlisted" ? next.visibility : "private");
        setNearby(places);
        setPlaceId((current) => current || requestedPlaceId || places[0]?.googlePlaceId || "");
        track("diary_view", { diaryId: id, source: "web" });
      })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "No pudimos abrir la guía."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, requestedPlaceId, session]);

  useEffect(() => {
    const query = placeQuery.trim();
    if (!session || query.length < 2) {
      setSuggestions([]);
      setSuggestionsLoading(false);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      setSuggestionsLoading(true);
      void fetchWebPlaceAutocomplete(session.accessToken, {
        city: session.user.city,
        lat: session.user.lat,
        lng: session.user.lng,
        query,
      })
        .then((result) => { if (active) setSuggestions(result.items); })
        .catch(() => { if (active) setSuggestions([]); })
        .finally(() => { if (active) setSuggestionsLoading(false); });
    }, 280);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [placeQuery, session]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!session || !diary || !name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const next = await updateWebDiary(session.accessToken, diary.id, {
        description: description.trim(),
        editorialReason: editorialReason.trim(),
        intro: intro.trim(),
        name: name.trim(),
        visibility,
      });
      setDiary(next);
      setName(next.name);
      track("diary_updated", { diaryId: diary.id, source: "web" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos guardar la guía.");
    } finally {
      setBusy(false);
    }
  };

  const addPlace = async (event: FormEvent) => {
    event.preventDefault();
    if (!session || !diary || !placeId) return;
    setBusy(true);
    setError(null);
    try {
      const next = await addPlaceToWebDiary(session.accessToken, diary.id, placeInput || { googlePlaceId: placeId });
      setDiary(next);
      setPlaceId("");
      setPlaceInput(null);
      setPlaceQuery("");
      setSuggestions([]);
      track("diary_place_added", { diaryId: diary.id, source: "web" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos sumar el lugar a la guía.");
    } finally {
      setBusy(false);
    }
  };

  const publishGuide = async () => {
    if (!session || !diary || publishedAt) return;
    setBusy(true);
    setError(null);
    try {
      const next = await updateWebDiary(session.accessToken, diary.id, {
        publishedAt: new Date().toISOString(),
        visibility: "public",
      });
      setDiary(next);
      setPublishedAt(next.publishedAt || new Date().toISOString());
      setVisibility("public");
      track("diary_published", { diaryId: diary.id, source: "web" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos publicar la guía.");
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    const url = `${window.location.origin}/diary/${encodeURIComponent(id)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: diary?.name || "Guía FECA", text: "Mirá esta guía en FECA", url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      }
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setError("No pudimos compartir el link.");
    }
  };

  if (loading) return <AppShell active="saved"><div className="detail-loading" /></AppShell>;
  if (error && !diary) return <AppShell active="saved"><EmptyState message={error} /></AppShell>;
  if (!diary) return <AppShell active="saved"><EmptyState message="Guía no encontrada." /></AppShell>;

  const places = diary.orderedPlaces?.map((entry) => placeFromSummary(entry.place)) || diary.places?.map(placeFromSummary) || [];
  const cover = diary.coverImageUrl || places[0]?.photoUrl || "/images/feca-cafe-friends.jpg";
  const selectSuggestion = (item: WebAutocompleteItem) => {
    const sourcePlaceId = item.sourcePlaceId?.trim();
    const storedPlaceId = item.placeId?.trim();
    const nextId = sourcePlaceId || storedPlaceId || item.id;
    setPlaceId(nextId);
    setPlaceInput(sourcePlaceId || storedPlaceId ? { googlePlaceId: sourcePlaceId, placeId: storedPlaceId } : { googlePlaceId: nextId });
    setPlaceQuery(item.name);
    setSuggestions([]);
  };

  return (
    <AppShell active="saved">
      <button className="back-link detail-back" onClick={() => navigate("/guardados")} type="button">← Volver a guardados</button>
      <section className="collection-detail-heading">
        <div><p className="eyebrow">Guía {diary.visibility === "public" && diary.publishedAt ? "pública" : "en borrador"}</p><h1>{diary.name}</h1><p className="page-lede">{diary.intro || diary.description || "Una guía para convertir una idea en una salida."}</p>{diary.editorialReason && <p className="guide-reason">{diary.editorialReason}</p>}</div>
        <div className="collection-detail-actions">{!publishedAt && <button className="button button-primary" disabled={busy || places.length === 0} onClick={() => void publishGuide()} type="button">Publicar guía <Arrow /></button>}<button className="button button-light" onClick={() => void share()} type="button">{copied ? "Link copiado" : "Compartir guía"} <Arrow /></button></div>
      </section>
      {error && <p aria-live="polite" className="error-message">{error}</p>}
      <div className="collection-detail-layout">
        <main>
          <div className="collection-detail-cover"><img alt="" src={cover} /></div>
          <section className="collection-places-section">
            <div className="section-heading-row"><div><p className="eyebrow">Lugares guardados</p><h2>{places.length ? `${places.length} para volver` : "Todavía está vacía"}</h2></div></div>
            {places.length > 0 ? <div className="collection-place-list">{places.map((place, index) => <article className="collection-place-row" key={`${place.googlePlaceId}-${index}`}><img alt="" src={place.photoUrl || FALLBACK_IMAGES[index % FALLBACK_IMAGES.length]} /><div><p className="place-type">{place.primaryType === "restaurant" ? "Restaurante" : "Café"}</p><button className="collection-place-link" onClick={() => navigate(`/place/${encodeURIComponent(place.googlePlaceId)}`)} type="button">{place.name} <Arrow /></button><p>{place.address}</p></div></article>)}</div> : <div className="soft-empty"><strong>La guía empieza con una idea.</strong><p>Sumá un lugar desde el buscador o guardalo mientras explorás.</p></div>}
          </section>
          <section className="collection-add-card">
            <div><p className="eyebrow">Sumar un lugar</p><h2>Que no quede en “algún día”.</h2><p>Elegí un lugar cercano y guardalo directamente en esta guía.</p></div>
            <form className="collection-add-form" onSubmit={(event) => void addPlace(event)}><label className="field-label" htmlFor="collection-place-search">Buscar un lugar</label><input autoComplete="off" className="text-input" id="collection-place-search" onChange={(event) => { setPlaceQuery(event.target.value); setPlaceId(""); setPlaceInput(null); }} placeholder={`Buscar en ${session?.user.city || "tu ciudad"}`} value={placeQuery} />{suggestionsLoading && <p className="form-note">Buscando lugares…</p>}{suggestions.length > 0 && <div className="autocomplete-list">{suggestions.map((item) => <button className="autocomplete-row" key={`${item.source}-${item.id}`} onClick={() => selectSuggestion(item)} type="button"><span><strong>{item.name}</strong><small>{item.address}</small></span><Arrow /></button>)}</div>}<label className="field-label" htmlFor="collection-place-nearby">O elegí uno cercano</label><select className="text-input" id="collection-place-nearby" onChange={(event) => { setPlaceId(event.target.value); setPlaceInput(event.target.value ? { googlePlaceId: event.target.value } : null); setPlaceQuery(event.target.value ? nearby.find((place) => place.googlePlaceId === event.target.value)?.name || "" : ""); }} value={nearby.some((place) => place.googlePlaceId === placeId) ? placeId : ""}><option value="">Elegí un lugar</option>{requestedPlaceId && !nearby.some((place) => place.googlePlaceId === requestedPlaceId) && <option value={requestedPlaceId}>Lugar elegido desde el detalle</option>}{nearby.map((place) => <option key={place.googlePlaceId} value={place.googlePlaceId}>{place.name}</option>)}</select><button className="button button-primary" disabled={busy || !placeId} type="submit">Sumar a la guía <Arrow /></button>{nearby.length === 0 && <p className="form-note">Elegí una ciudad en tu perfil para sugerencias cercanas.</p>}</form>
          </section>
        </main>
        <aside className="collection-editor-card"><p className="eyebrow">Editar guía</p><h2>Dejala como la pensaste.</h2><form className="collection-form collection-editor-form" onSubmit={(event) => void save(event)}><label className="field-label" htmlFor="collection-name">Nombre</label><input className="text-input" id="collection-name" maxLength={80} onChange={(event) => setName(event.target.value)} value={name} /><label className="field-label" htmlFor="collection-intro">Intro</label><textarea className="text-input collection-textarea" id="collection-intro" maxLength={320} onChange={(event) => setIntro(event.target.value)} value={intro} /><label className="field-label" htmlFor="collection-description">Descripción</label><textarea className="text-input collection-textarea" id="collection-description" maxLength={240} onChange={(event) => setDescription(event.target.value)} value={description} /><label className="field-label" htmlFor="collection-reason">Por qué existe</label><input className="text-input" id="collection-reason" maxLength={200} onChange={(event) => setEditorialReason(event.target.value)} value={editorialReason} /><label className="field-label" htmlFor="collection-visibility">Visibilidad</label><select className="text-input" id="collection-visibility" onChange={(event) => setVisibility(event.target.value as typeof visibility)} value={visibility}><option value="private">Sólo yo</option><option value="unlisted">Quienes tengan el link</option><option value="public">Pública</option></select><button className="button button-light" disabled={busy || !name.trim()} type="submit">{busy ? "Guardando…" : "Guardar cambios"}</button></form></aside>
      </div>
      <AppBanner />
    </AppShell>
  );
}

function ReviewCard({ visit }: { visit: WebVisit }) {
  const place = placeFromSummary(visit.place);
  const openPlace = () => navigate(`/place/${encodeURIComponent(place.googlePlaceId)}`);
  return (
    <article className="review-card">
      <img alt="" src={place.photoUrl || FALLBACK_IMAGES[0]} />
      <div className="review-card-body">
        <div className="review-card-meta"><span>Tu reseña</span><span>{dateLabel(visit.visitedAt)}</span></div>
        <button className="review-place-button" onClick={openPlace} type="button">{place.name} <Arrow /></button>
        <div aria-label={`${visit.rating} de 5 estrellas`} className="review-stars">{"★".repeat(Math.max(0, Math.min(5, visit.rating)))}<span>{"★".repeat(Math.max(0, 5 - Math.min(5, visit.rating)))}</span></div>
        <p>{visit.note?.trim() || "Visitaste este lugar y todavía podés contar cómo fue."}</p>
      </div>
    </article>
  );
}

function SavedPage() {
  const { session } = useAuth();
  const [view, setView] = useState<"quiero" | "guides" | "places" | "reviews">(() => {
    const requested = new URLSearchParams(window.location.search).get("view");
    return requested === "reviews" || requested === "places" || requested === "guides" ? requested : "quiero";
  });
  const [savedPlaces, setSavedPlaces] = useState<NearbyPlace[]>([]);
  const [diaries, setDiaries] = useState<WebDiary[]>([]);
  const [visits, setVisits] = useState<WebVisit[]>([]);
  const [loading, setLoading] = useState(true);
  const [savedPlacesError, setSavedPlacesError] = useState(false);
  const [diariesError, setDiariesError] = useState(false);
  const [visitsError, setVisitsError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    setSavedPlaces([]);
    setDiaries([]);
    setVisits([]);
    setSavedPlacesError(false);
    setDiariesError(false);
    setVisitsError(false);
    void Promise.allSettled([
      fetchWebSavedPlaces(session.accessToken),
      fetchWebDiaries(session.accessToken),
      fetchWebVisits(session.accessToken, 30),
    ])
      .then(([savedResult, diaryResult, visitsResult]) => {
        if (!active) return;
        if (savedResult.status === "fulfilled") {
          setSavedPlaces(savedResult.value.places.map((item) => placeFromSummary(item.place)));
        } else {
          setSavedPlacesError(true);
        }
        if (diaryResult.status === "fulfilled") {
          setDiaries(diaryResult.value);
        } else {
          setDiariesError(true);
        }
        if (visitsResult.status === "fulfilled") {
          setVisits(visitsResult.value.visits);
        } else {
          setVisitsError(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [reloadKey, session]);

  const changeView = (next: "quiero" | "guides" | "places" | "reviews") => {
    setView(next);
    window.history.replaceState({}, "", `/guardados${next === "quiero" ? "" : `?view=${next}`}`);
  };

  const allDataFailed = savedPlacesError && diariesError && visitsError;

  return (
    <AppShell active="saved">
      <section className="section-page-heading">
        <div><p className="eyebrow">Tu espacio</p><h1>Guardados</h1><p className="page-lede">El mismo lugar para tus lugares, guías compartibles y reseñas. Las listas rápidas que la app guarda localmente siguen viviendo en tu iPhone.</p></div>
        <button className="button button-primary" onClick={() => navigate("/colecciones/nueva")} type="button">Crear guía <Arrow /></button>
      </section>
      <div aria-label="Secciones de guardados" className="saved-tabs" role="tablist">
        <button aria-selected={view === "quiero"} className={view === "quiero" ? "active" : ""} onClick={() => changeView("quiero")} role="tab" type="button">Quiero ir</button>
        <button aria-selected={view === "guides"} className={view === "guides" ? "active" : ""} onClick={() => changeView("guides")} role="tab" type="button">Guías</button>
        <button aria-selected={view === "places"} className={view === "places" ? "active" : ""} onClick={() => changeView("places")} role="tab" type="button">Lugares</button>
        <button aria-selected={view === "reviews"} className={view === "reviews" ? "active" : ""} onClick={() => changeView("reviews")} role="tab" type="button">Reseñas</button>
      </div>
      {allDataFailed ? <EmptyState message="No pudimos cargar tus guardados ahora." onRetry={() => setReloadKey((value) => value + 1)} /> : view === "guides" ? (
        <>
          <section className="collections-section">
            <div className="section-heading-row"><div><p className="eyebrow">Contenido compartible</p><h2>Guías para volver a elegir</h2></div></div>
            <div className="collection-list">
              {diariesError ? <RetryNotice message="No pudimos cargar tus guías." onRetry={() => setReloadKey((value) => value + 1)} /> : diaries.map((diary) => <CollectionRow diary={diary} key={diary.id} onClick={() => navigate(`/diary/${encodeURIComponent(diary.id)}`)} />)}
              <button className="collection-row collection-row-create" onClick={() => navigate("/colecciones/nueva")} type="button"><span className="collection-symbol">+</span><span><strong>Crear una guía</strong><small>Armá una selección con intención y compartila con tu gente.</small></span><span className="collection-arrow">→</span></button>
            </div>
          </section>
        </>
      ) : view === "quiero" || view === "places" ? (
        <section className="collections-section">
          <div className="section-heading-row"><div><p className="eyebrow">{view === "quiero" ? "Próxima salida" : "Lugares sincronizados"}</p><h2>{view === "quiero" ? "Lo que todavía querés probar" : "Tus lugares guardados"}</h2></div></div>
          {savedPlacesError ? <RetryNotice message="No pudimos cargar tus lugares guardados." onRetry={() => setReloadKey((value) => value + 1)} /> : loading ? <div className="place-grid-skeleton"><div className="skeleton-card" /><div className="skeleton-card" /></div> : savedPlaces.length > 0 ? <div className="place-grid place-rail">{savedPlaces.map((place, index) => <PlaceCard index={index} key={place.googlePlaceId} place={place} />)}</div> : <div className="soft-empty"><strong>No guardaste lugares todavía.</strong><p>Guardalos desde el detalle o seguí en la app para usar las listas rápidas y guardar planes o reseñas.</p><AppLink onClick={() => navigate("/explore")}>Explorar lugares <Arrow /></AppLink></div>}
        </section>
      ) : (
        <section className="reviews-section">
          <div className="section-heading-row"><div><p className="eyebrow">Tu experiencia</p><h2>Reseñas que dejan memoria</h2></div><span className="result-count">{visits.length ? `${visits.length} ${visits.length === 1 ? "reseña" : "reseñas"}` : ""}</span></div>
          {visitsError ? <RetryNotice message="No pudimos cargar tus reseñas." onRetry={() => setReloadKey((value) => value + 1)} /> : loading ? <div className="review-list"><div className="review-skeleton" /><div className="review-skeleton" /></div> : visits.length > 0 ? <div className="review-list">{visits.map((visit) => <ReviewCard key={visit.id} visit={visit} />)}</div> : <div className="soft-empty"><strong>Todavía no escribiste reseñas.</strong><p>Registrá una visita en la app y dejá una nota para vos y para la comunidad.</p><AppLink onClick={() => openApp("visit/new")}>Escribir mi primera reseña <Arrow /></AppLink></div>}
        </section>
      )}
      <AppBanner />
    </AppShell>
  );
}

function PlaceReviews({ place, id }: { place: PlaceDetail; id: string }) {
  const reviews = place.fecaReviews ?? [];
  const googleReviews = place.reviews ?? [];
  const average = reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : 0;
  return (
    <section className="detail-reviews">
      <div className="section-heading-row"><div><p className="eyebrow">Comunidad FECA</p><h2>Lo que dice la comunidad</h2></div>{reviews.length > 0 ? <div className="detail-review-summary"><strong>{average.toFixed(1)}</strong><span>★ · {reviews.length} {reviews.length === 1 ? "reseña" : "reseñas"}</span></div> : null}</div>
      {reviews.length > 0 ? <div className="detail-review-list">{reviews.map((review) => <article className="detail-review-card" key={review.id}><div className="detail-review-head"><span className="review-avatar">{review.userDisplayName.slice(0, 1).toUpperCase()}</span><span><strong>{review.userDisplayName}</strong><small>{dateLabel(review.visitedAt)}</small></span><span className="review-stars">{"★".repeat(Math.max(0, Math.min(5, review.rating)))}</span></div>{review.note ? <p>{review.note}</p> : null}</article>)}</div> : <div className="soft-empty"><strong>Todavía no hay reseñas.</strong><p>Sé la primera persona de la comunidad en registrar una visita y contar cómo estuvo.</p></div>}
      {googleReviews.length > 0 && <div className="external-review-list"><p className="eyebrow">Reseñas de Google</p>{googleReviews.slice(0, 3).map((review) => <article className="external-review-card" key={`${review.authorName}-${review.relativeTime}`}><div className="detail-review-head"><span><strong>{review.authorName}</strong><small>{review.relativeTime}</small></span><span className="review-stars">{"★".repeat(Math.max(0, Math.min(5, review.rating)))}</span></div><p>{review.text}</p></article>)}</div>}
      <button className="review-cta" onClick={() => openApp(`/place/${encodeURIComponent(id)}`)} type="button">Registrar mi visita y reseñar <Arrow /></button>
    </section>
  );
}

function FeedVisitCard({ item }: { item: WebFeedItem }) {
  const visit = item.visit;
  const place = placeFromSummary(visit.place);
  return (
    <article className="feed-visit-card">
      <div className="feed-visit-head"><span className="review-avatar">{(visit.user?.displayName || "F").slice(0, 1).toUpperCase()}</span><span><strong>{visit.user?.displayName || "Alguien de FECA"}</strong><small>{item.appearanceReason || item.summary || "Compartió una visita"} · {dateLabel(visit.visitedAt)}</small></span></div>
      <button className="feed-visit-place" onClick={() => navigate(`/place/${encodeURIComponent(place.googlePlaceId)}`)} type="button"><span>{place.name}</span><Arrow /></button>
      <div aria-label={`${visit.rating} de 5 estrellas`} className="review-stars">{"★".repeat(Math.max(0, Math.min(5, visit.rating)))}<span>{"★".repeat(Math.max(0, 5 - Math.min(5, visit.rating)))}</span></div>
      {visit.note && <p>{visit.note}</p>}
    </article>
  );
}

function ExplorePage() {
  const { session } = useAuth();
  const [view, setView] = useState<"activity" | "places">(() => new URLSearchParams(window.location.search).get("feed") === "1" ? "activity" : "places");
  const [intent, setIntent] = useState<string>(INTENTS[0][0]);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [feedNetwork, setFeedNetwork] = useState<WebFeedItem[]>([]);
  const [feedCity, setFeedCity] = useState<WebFeedItem[]>([]);
  const [feedLoading, setFeedLoading] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [feedReloadKey, setFeedReloadKey] = useState(0);

  useEffect(() => {
    if (view !== "places" || !session?.user.cityGooglePlaceId) return;
    let active = true;
    setLoading(true);
    setError(null);
    const request = intent === "work_2h"
      ? fetchWebExploreContext(session.accessToken, { cityGooglePlaceId: session.user.cityGooglePlaceId, intent, limit: 12 })
      : fetchNearby(session.accessToken, {
          cityGooglePlaceId: session.user.cityGooglePlaceId,
          intent,
          limit: 12,
          query: submittedQuery,
          variant: "home_nearby",
        });
    void request
      .then((next) => { if (active) setPlaces(next); })
      .catch(() => { if (active) setError("No pudimos cargar Explore ahora."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [intent, reloadKey, session, submittedQuery, view]);

  useEffect(() => {
    if (view !== "activity" || !session) return;
    let active = true;
    setFeedLoading(true);
    setFeedError(null);
    void Promise.allSettled([
      fetchWebFeed(session.accessToken, { cityGooglePlaceId: session.user.cityGooglePlaceId, lat: session.user.lat, lng: session.user.lng, limit: 20, mode: "network" }),
      fetchWebFeed(session.accessToken, { cityGooglePlaceId: session.user.cityGooglePlaceId, lat: session.user.lat, lng: session.user.lng, limit: 20, mode: "city" }),
    ])
      .then(([networkResult, cityResult]) => {
        if (!active) return;
        if (networkResult.status === "fulfilled") setFeedNetwork(networkResult.value.items);
        else setFeedNetwork([]);
        if (cityResult.status === "fulfilled") setFeedCity(cityResult.value.items);
        else setFeedCity([]);
        if (networkResult.status === "rejected" && cityResult.status === "rejected") setFeedError("No pudimos cargar la actividad de FECA.");
        else if (networkResult.status === "rejected") setFeedError("No pudimos cargar la actividad de tu red.");
        else if (cityResult.status === "rejected") setFeedError("No pudimos cargar la actividad de tu ciudad.");
      })
      .finally(() => { if (active) setFeedLoading(false); });
    return () => { active = false; };
  }, [feedReloadKey, session, view]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmittedQuery(query.trim());
    track("explore_search", { hasQuery: Boolean(query.trim()), intent });
  };

  return (
    <AppShell active="explore">
      <section className="explore-heading"><p className="eyebrow">Tu próxima salida</p><h1>Explorar <em>{session?.user.city}</em></h1><p className="app-lede">Filtrá por el momento que tenés en mente.</p></section>
      <div aria-label="Modo de explorar" className="explore-modes" role="tablist">
        <button aria-selected={view === "activity"} className={`explore-mode ${view === "activity" ? "active" : ""}`} onClick={() => { setView("activity"); window.history.replaceState({}, "", "/explore?feed=1"); }} role="tab" type="button">Actividad</button>
        <button aria-selected={view === "places"} className={`explore-mode ${view === "places" ? "active" : ""}`} onClick={() => { setView("places"); window.history.replaceState({}, "", "/explore"); }} role="tab" type="button">Lugares</button>
      </div>
      {view === "activity" ? <section className="explore-activity"><div className="section-heading-row"><div><p className="eyebrow">Actividad FECA</p><h2>Lo que está pasando cerca tuyo</h2></div><button className="text-arrow-link" onClick={() => openApp("explore") } type="button">Seguir en la app <Arrow /></button></div>{feedLoading && <div className="feed-skeleton-list"><div className="feed-skeleton" /><div className="feed-skeleton" /></div>}{!feedLoading && feedError && <EmptyState message={feedError} onRetry={() => setFeedReloadKey((value) => value + 1)} />}{!feedLoading && !feedError && feedNetwork.length === 0 && feedCity.length === 0 && <EmptyState message="Todavía no hay actividad para mostrarte." onRetry={() => setFeedReloadKey((value) => value + 1)} />}{!feedLoading && !feedError && <div className="feed-columns"><section><p className="eyebrow">De tu red</p>{feedNetwork.length > 0 ? feedNetwork.map((item) => <FeedVisitCard item={item} key={`network-${item.id}`} />) : <div className="soft-empty"><strong>Tu red todavía está tranquila.</strong><p>Mientras tanto, descubrí lugares en tu ciudad.</p></div>}</section><section><p className="eyebrow">En tu ciudad</p>{feedCity.length > 0 ? feedCity.map((item) => <FeedVisitCard item={item} key={`city-${item.id}`} />) : <div className="soft-empty"><strong>No hay actividad reciente.</strong><p>Volvé más tarde o explorá lugares nuevos.</p></div>}</section></div>}</section> : <><form className="search-bar" onSubmit={submit}><span aria-hidden="true" className="search-icon">⌕</span><input aria-label="Buscar lugares" onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nombre o zona" value={query} /><button type="submit">Buscar</button></form><div className="intent-row" role="list" aria-label="Contextos de búsqueda">{INTENTS.map(([value, label]) => <button aria-pressed={intent === value} className={`intent-chip ${intent === value ? "selected" : ""}`} key={value} onClick={() => setIntent(value)} type="button">{label}</button>)}</div><section className="explore-results"><div className="section-heading-row"><div><p className="eyebrow">Resultados FECA</p><h2>{submittedQuery ? `Para “${submittedQuery}”` : "Elegidos para vos"}</h2></div><span className="result-count">{places.length ? `${places.length} lugares` : ""}</span></div>{loading && <div className="place-grid-skeleton">{[0, 1, 2].map((item) => <div className="skeleton-card" key={item} />)}</div>}{!loading && error && <EmptyState message={error} onRetry={() => setReloadKey((value) => value + 1)} />}{!loading && !error && places.length === 0 && <EmptyState message="No encontramos lugares para este contexto todavía." onRetry={() => setReloadKey((value) => value + 1)} />}{!loading && !error && places.length > 0 && <div className="place-grid">{places.map((place, index) => <PlaceCard index={index} key={place.googlePlaceId} place={place} />)}</div>}</section></>}
      <AppBanner />
    </AppShell>
  );
}

function UserResultCard({
  busy,
  isFollowing,
  onToggle,
  user,
}: {
  busy: boolean;
  isFollowing: boolean;
  onToggle: () => void;
  user: WebUserSummary;
}) {
  return (
    <article className="user-result-card">
      <button className="user-result-main" onClick={() => navigate(`/user/${encodeURIComponent(user.id)}`)} type="button">
        {user.avatarUrl ? <img alt="" src={user.avatarUrl} /> : <span className="member-avatar">{(user.displayName || "F").slice(0, 1).toUpperCase()}</span>}
        <span><strong>{user.displayName}</strong><small>{user.username ? `@${user.username}` : user.city || "Persona de FECA"}</small></span>
      </button>
      <button className={`button ${isFollowing ? "button-light" : "button-dark"}`} disabled={busy} onClick={onToggle} type="button">
        {busy ? "…" : isFollowing ? "Siguiendo" : "Seguir"}
      </button>
    </article>
  );
}

function SearchPage() {
  const { session } = useAuth();
  const [view, setView] = useState<"places" | "guides" | "people">(() => {
    const mode = new URLSearchParams(window.location.search).get("mode");
    return mode === "guides" || mode === "people" ? mode : "places";
  });
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [guides, setGuides] = useState<WebDiary[]>([]);
  const [users, setUsers] = useState<WebUserSummary[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!session) return;
    void fetchWebFollowing(session.accessToken)
      .then((following) => setFollowingIds(new Set(following.map((user) => user.id))))
      .catch(() => setFollowingIds(new Set()));
  }, [session]);

  useEffect(() => {
    if (!session) return;
    const trimmedQuery = query.trim();
    if (trimmedQuery.length < 2) {
      setPlaces([]);
      setGuides([]);
      setUsers([]);
      setLoading(false);
      setError(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    const timer = window.setTimeout(() => {
      const request = view === "places"
        ? fetchNearby(session.accessToken, { cityGooglePlaceId: session.user.cityGooglePlaceId, query: trimmedQuery, limit: 12, variant: "home_nearby" })
        : view === "guides"
          ? searchWebDiaries(session.accessToken, trimmedQuery, 25)
          : searchWebUsers(session.accessToken, trimmedQuery, 25);
      void request
        .then((result) => {
          if (!active) return;
          if (view === "places") setPlaces(result as NearbyPlace[]);
          if (view === "guides") setGuides(result as WebDiary[]);
          if (view === "people") setUsers(result as WebUserSummary[]);
        })
        .catch((cause) => {
          if (active) setError(cause instanceof Error ? cause.message : "No pudimos buscar en FECA.");
        })
        .finally(() => { if (active) setLoading(false); });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, reloadKey, session, view]);

  const changeView = (next: "places" | "guides" | "people") => {
    setView(next);
    window.history.replaceState({}, "", `/buscar?mode=${next}`);
  };

  const toggleFollow = async (user: WebUserSummary) => {
    if (!session || busyUserId) return;
    const currentlyFollowing = followingIds.has(user.id);
    setBusyUserId(user.id);
    try {
      if (currentlyFollowing) await unfollowWebUser(session.accessToken, user.id);
      else await followWebUser(session.accessToken, user.id);
      setFollowingIds((current) => {
        const next = new Set(current);
        if (currentlyFollowing) next.delete(user.id);
        else next.add(user.id);
        return next;
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos actualizar tus seguidos.");
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <AppShell active="search">
      <section className="search-page-heading"><p className="eyebrow">Encontrá tu próxima señal</p><h1>Buscar en FECA.</h1><p className="page-lede">Lugares para ir, guías para guardar y gente con la que compartirlos.</p></section>
      <div aria-label="Tipo de búsqueda" className="explore-modes" role="tablist">
        {([['places', 'Lugares'], ['guides', 'Guías'], ['people', 'Personas']] as const).map(([value, label]) => <button aria-selected={view === value} className={`explore-mode ${view === value ? "active" : ""}`} key={value} onClick={() => changeView(value)} role="tab" type="button">{label}</button>)}
      </div>
      <form className="search-bar search-page-bar" onSubmit={(event) => event.preventDefault()}><span aria-hidden="true" className="search-icon">⌕</span><input aria-label={`Buscar ${view === "places" ? "lugares" : view === "guides" ? "guías" : "personas"}`} autoFocus onChange={(event) => setQuery(event.target.value)} placeholder={view === "places" ? "Café, restaurante o zona" : view === "guides" ? "Buscar guías" : "Buscar @usuario"} value={query} /><button type="submit">Buscar</button></form>
      {query.trim().length < 2 && <div className="search-prompt"><span className="empty-seal">f</span><strong>Escribí al menos dos letras.</strong><p>La búsqueda usa la misma ciudad, comunidad y guías que la app.</p></div>}
      {loading && <div className="place-grid-skeleton"><div className="skeleton-card" /><div className="skeleton-card" /></div>}
      {!loading && error && <RetryNotice message={error} onRetry={() => setReloadKey((value) => value + 1)} />}
      {!loading && !error && query.trim().length >= 2 && view === "places" && (places.length > 0 ? <div className="place-grid">{places.map((place, index) => <PlaceCard index={index} key={place.googlePlaceId} place={place} />)}</div> : <div className="soft-empty"><strong>No encontramos ese lugar.</strong><p>Probá con otro nombre, barrio o zona.</p></div>)}
      {!loading && !error && query.trim().length >= 2 && view === "guides" && (guides.length > 0 ? <div className="editorial-rail search-guide-results">{guides.map((diary) => <GuideCard diary={diary} key={diary.id} />)}</div> : <div className="soft-empty"><strong>No encontramos esa guía.</strong><p>Creá la tuya a partir de un lugar que quieras recordar.</p><AppLink onClick={() => navigate("/colecciones/nueva")}>Crear una guía <Arrow /></AppLink></div>)}
      {!loading && !error && query.trim().length >= 2 && view === "people" && (users.length > 0 ? <div className="user-result-list">{users.map((user) => <UserResultCard busy={busyUserId === user.id} isFollowing={followingIds.has(user.id)} key={user.id} onToggle={() => void toggleFollow(user)} user={user} />)}</div> : <div className="soft-empty"><strong>No encontramos a esa persona.</strong><p>Buscá por nombre de usuario para seguir su actividad.</p></div>)}
      <AppBanner />
    </AppShell>
  );
}

function FriendsPage() {
  const { session } = useAuth();
  const [following, setFollowing] = useState<WebUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    void fetchWebFollowing(session.accessToken)
      .then((users) => { if (active) setFollowing(users); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "No pudimos cargar tus seguidos."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [session]);

  return (
    <AppShell active="search">
      <section className="section-page-heading"><div><p className="eyebrow">Tu red</p><h1>Personas que seguís</h1><p className="page-lede">Encontrá actividad, lugares y guías de la gente que te importa.</p></div><button className="button button-primary" onClick={() => navigate("/buscar?mode=people")} type="button">Buscar personas <Arrow /></button></section>
      {loading && <div className="user-result-list"><div className="user-result-skeleton" /><div className="user-result-skeleton" /></div>}
      {!loading && error && <RetryNotice message={error} onRetry={() => window.location.reload()} />}
      {!loading && !error && following.length === 0 && <EmptyState message="Todavía no seguís a nadie." />}
      {!loading && !error && following.length > 0 && <div className="user-result-list">{following.map((user) => <UserResultCard busy={false} isFollowing key={user.id} onToggle={() => navigate(`/user/${encodeURIComponent(user.id)}`)} user={user} />)}</div>}
    </AppShell>
  );
}

function UserProfilePage({ id }: { id: string }) {
  const { session } = useAuth();
  const [profile, setProfile] = useState<WebUserProfile | null>(null);
  const [visits, setVisits] = useState<WebVisit[]>([]);
  const [diaries, setDiaries] = useState<WebDiary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    setError(null);
    void Promise.all([fetchWebUserProfile(session.accessToken, id), fetchWebUserVisits(session.accessToken, id, 8), fetchWebUserDiaries(session.accessToken, id)])
      .then(([nextProfile, nextVisits, nextDiaries]) => {
        if (!active) return;
        setProfile(nextProfile);
        setVisits(nextVisits);
        setDiaries(nextDiaries);
      })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "No pudimos abrir este perfil."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, session]);

  const toggleFollow = async () => {
    if (!session || !profile || busy) return;
    setBusy(true);
    try {
      if (profile.isFollowing) await unfollowWebUser(session.accessToken, profile.id);
      else await followWebUser(session.accessToken, profile.id);
      setProfile((current) => current ? { ...current, isFollowing: !current.isFollowing } : current);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos actualizar tus seguidos.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <AppShell active="search"><div className="detail-loading" /></AppShell>;
  if (error || !profile) return <AppShell active="search"><EmptyState message={error || "Perfil no encontrado."} /></AppShell>;
  const isOwnProfile = profile.id === session?.user.id;
  return (
    <AppShell active="search">
      <button className="back-link detail-back" onClick={() => navigate("/buscar?mode=people")} type="button">← Volver a buscar</button>
      <section className="user-profile-hero"><div className="user-profile-avatar">{profile.avatarUrl ? <img alt="" src={profile.avatarUrl} /> : (profile.displayName || "F").slice(0, 1).toUpperCase()}</div><div><p className="eyebrow">Perfil FECA</p><h1>{profile.displayName}</h1><p className="user-profile-handle">{profile.username ? `@${profile.username}` : ""}{profile.city ? ` · ${profile.city}` : ""}</p>{profile.bio && <p className="page-lede">{profile.bio}</p>}</div><div className="user-profile-actions">{isOwnProfile ? <button className="button button-light" onClick={() => navigate("/perfil/editar")} type="button">Editar perfil</button> : <button className="button button-primary" disabled={busy} onClick={() => void toggleFollow()} type="button">{busy ? "Guardando…" : profile.isFollowing ? "Siguiendo" : "Seguir"}</button>}</div></section>
      <div className="profile-stat-grid"><div><strong>{profile.visitCount ?? visits.length}</strong><span>visitas</span></div><div><strong>{profile.savedCount ?? 0}</strong><span>guardados</span></div><div><strong>{profile.followersCount ?? 0}</strong><span>seguidores</span></div><div><strong>{profile.followingCount ?? 0}</strong><span>siguiendo</span></div></div>
      {diaries.length > 0 && <section className="profile-section"><div className="section-heading-row"><div><p className="eyebrow">Lo que recomienda</p><h2>Guías</h2></div></div><div className="editorial-rail">{diaries.map((diary) => <GuideCard diary={diary} key={diary.id} />)}</div></section>}
      <section className="profile-section"><div className="section-heading-row"><div><p className="eyebrow">Su historia</p><h2>Últimas visitas</h2></div></div>{visits.length > 0 ? <div className="profile-visit-list">{visits.map((visit) => { const place = placeFromSummary(visit.place); return <article className="profile-visit-row" key={visit.id}><button onClick={() => navigate(`/place/${encodeURIComponent(place.googlePlaceId)}`)} type="button"><strong>{place.name}</strong><small>{dateLabel(visit.visitedAt)} · {visit.rating}/5</small></button>{visit.note && <p>{visit.note}</p>}</article>; })}</div> : <div className="soft-empty"><strong>Todavía no hay visitas públicas.</strong><p>Cuando registre una salida, sus lugares van a aparecer acá.</p></div>}</section>
      <AppBanner />
    </AppShell>
  );
}

function ProfileEditPage() {
  const { refresh, session } = useAuth();
  const [displayName, setDisplayName] = useState(session?.user.displayName || "");
  const [username, setUsername] = useState(session?.user.username || "");
  const [bio, setBio] = useState(session?.user.bio || "");
  const [groupInvitePolicy, setGroupInvitePolicy] = useState<"everyone" | "from_following_only">(session?.user.groupInvitePolicy === "from_following_only" ? "from_following_only" : "everyone");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!session || !displayName.trim() || !/^[a-z0-9-]{3,30}$/.test(username.trim().toLowerCase())) {
      setError("Usá un nombre y un usuario válido: 3 a 30 caracteres, minúsculas, números o guiones.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await updateProfile(session.accessToken, { bio: bio.trim() || null, displayName: displayName.trim(), groupInvitePolicy, username: username.trim().toLowerCase() });
      await refresh();
      navigate("/perfil");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos guardar tu perfil.");
    } finally {
      setBusy(false);
    }
  };

  return <AppShell active="profile"><button className="back-link detail-back" onClick={() => navigate("/perfil")} type="button">← Volver a tu perfil</button><section className="profile-edit-page"><p className="eyebrow">Tu identidad en FECA</p><h1>Editá tu perfil.</h1><p className="page-lede">Tu nombre, usuario y bio aparecen junto a tus visitas, reseñas y guías.</p><form className="profile-edit-form" onSubmit={(event) => void submit(event)}><label className="field-label" htmlFor="profile-display-name">Nombre para mostrar</label><input className="text-input" id="profile-display-name" maxLength={50} onChange={(event) => setDisplayName(event.target.value)} value={displayName} /><label className="field-label" htmlFor="profile-username">Usuario</label><input className="text-input" id="profile-username" maxLength={30} onChange={(event) => setUsername(event.target.value)} value={username} /><label className="field-label" htmlFor="profile-bio">Bio</label><textarea className="text-input" id="profile-bio" maxLength={280} onChange={(event) => setBio(event.target.value)} rows={4} value={bio} /><label className="field-label" htmlFor="profile-invite-policy">Quién puede invitarte a planes</label><select className="text-input" id="profile-invite-policy" onChange={(event) => setGroupInvitePolicy(event.target.value as typeof groupInvitePolicy)} value={groupInvitePolicy}><option value="everyone">Cualquiera</option><option value="from_following_only">Sólo personas que sigo</option></select><div className="profile-edit-city"><div><span className="eyebrow">Ciudad</span><strong>{session?.user.city || "Sin ciudad"}</strong></div><button className="button button-light" onClick={() => navigate("/registro/ciudad")} type="button">Cambiar</button></div>{error && <p aria-live="polite" className="error-message">{error}</p>}<button className="button button-primary" disabled={busy} type="submit">{busy ? "Guardando…" : "Guardar cambios"} <Arrow /></button></form></section></AppShell>;
}

function PlaceDetailPage({ id }: { id: string }) {
  const { session } = useAuth();
  const [place, setPlace] = useState<PlaceDetail | null>(null);
  const [diaries, setDiaries] = useState<WebDiary[]>([]);
  const [groups, setGroups] = useState<WebGroup[]>([]);
  const [selectedDiaryId, setSelectedDiaryId] = useState("");
  const [saved, setSaved] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [connectionBusy, setConnectionBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    setPlace(null);
    setSaved(false);
    setError(null);
    void fetchPlaceDetail(session.accessToken, id)
      .then((next) => { if (active) { setPlace(next); track("place_detail_view", { placeId: id }); } })
      .catch(() => { if (active) setError("No pudimos abrir este lugar."); })
      .finally(() => { if (active) setLoading(false); });
    void fetchWebPlaceSaved(session.accessToken, id)
      .then((next) => { if (active) setSaved(next); })
      .catch(() => { if (active) setSaved(false); });
    return () => { active = false; };
  }, [id, reloadKey, session]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    void Promise.allSettled([
      fetchWebDiaries(session.accessToken),
      fetchWebGroups(session.accessToken),
    ]).then(([diariesResult, groupsResult]) => {
      if (!active) return;
      const nextDiaries = diariesResult.status === "fulfilled" ? diariesResult.value : [];
      setDiaries(nextDiaries);
      setSelectedDiaryId((current) => current || nextDiaries[0]?.id || "");
      setGroups(groupsResult.status === "fulfilled" ? groupsResult.value : []);
    });
    return () => { active = false; };
  }, [session]);

  const toggleSaved = async () => {
    if (!session || saveBusy) return;
    const nextSaved = !saved;
    setSaved(nextSaved);
    setSaveBusy(true);
    try {
      if (nextSaved) {
        await saveWebPlace(session.accessToken, id);
      } else {
        await unsaveWebPlace(session.accessToken, id);
      }
      track(nextSaved ? "place_saved" : "place_unsaved", { placeId: id, source: "web" });
    } catch (cause) {
      setSaved(!nextSaved);
      setError(cause instanceof Error ? cause.message : "No pudimos actualizar tus guardados.");
    } finally {
      setSaveBusy(false);
    }
  };

  const addToGuide = async () => {
    if (!session || !selectedDiaryId || connectionBusy) return;
    setConnectionBusy(true);
    try {
      const next = await addPlaceToWebDiary(session.accessToken, selectedDiaryId, id);
      setDiaries((current) => current.map((diary) => diary.id === next.id ? next : diary));
      track("diary_place_added", { diaryId: selectedDiaryId, placeId: id, source: "web" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos sumar el lugar a la guía.");
    } finally {
      setConnectionBusy(false);
    }
  };

  if (loading) return <AppShell active="explore"><div className="detail-loading" /></AppShell>;
  if (error && !place) return <AppShell active="explore"><EmptyState message={error} onRetry={() => setReloadKey((value) => value + 1)} /></AppShell>;
  if (!place) return <AppShell active="explore"><EmptyState message="Lugar no encontrado." onRetry={() => setReloadKey((value) => value + 1)} /></AppShell>;

  const hero = place.photos?.[0] || place.photoUrl || FALLBACK_IMAGES[0];
  return (
    <AppShell active="explore">
      <button className="back-link detail-back" onClick={() => navigate("/explore")} type="button">← Volver a explorar</button>
      <article className="place-detail">
        <div className="detail-hero"><img alt="" src={hero} onError={(event) => { event.currentTarget.src = FALLBACK_IMAGES[0]; }} /><div className="detail-hero-overlay" /><div className="detail-hero-copy"><p className="eyebrow eyebrow-light">{place.primaryType === "restaurant" ? "Restaurante" : "Café"}</p><h1>{place.name}</h1><p>{place.address}</p></div></div>
        <div className="detail-body"><div className="detail-facts">{place.openingChip && <span className="fact-pill">{place.openingChip}</span>}{place.rating && <span className="fact-pill">★ {place.rating.toFixed(1)}{place.userRatingCount ? ` · ${place.userRatingCount}` : ""}</span>}</div>{place.editorialSummary && <p className="detail-summary">{place.editorialSummary}</p>}{place.social && (place.social.followersVisited.length > 0 || place.social.communityTags.length > 0 || place.social.diaryAppearances.length > 0) && <section className="detail-social"><p className="eyebrow">Tu red en este lugar</p>{place.social.followersVisited.length > 0 && <p><strong>{place.social.followersVisited.map((user) => user.displayName).join(", ")}</strong> ya pasó por acá.</p>}{place.social.communityTags.length > 0 && <div className="tag-row">{place.social.communityTags.map((tag) => <span className="tag-pill" key={tag}>{tag}</span>)}</div>}{place.social.diaryAppearances.length > 0 && <div className="guide-appearance-list">{place.social.diaryAppearances.map((diary) => <button className="text-arrow-link" key={diary.diaryId} onClick={() => navigate(`/diary/${encodeURIComponent(diary.diaryId)}`)} type="button">Ver en {diary.name} <Arrow /></button>)}</div>}</section>}{error && <p aria-live="polite" className="error-message">{error}</p>}<div className="detail-actions"><button className={`button ${saved ? "button-light" : "button-primary"}`} disabled={saveBusy} onClick={() => void toggleSaved()} type="button">{saveBusy ? "Guardando…" : saved ? "Guardado" : "Guardar lugar"} <Arrow /></button><button className="button button-dark" onClick={() => openApp(`/place/${encodeURIComponent(id)}`)} type="button">Registrar visita en la app <Arrow /></button>{place.googleMapsUri && <a className="button button-light" href={place.googleMapsUri} rel="noreferrer" target="_blank">Abrir en Maps ↗</a>}</div><section className="place-connections"><div><p className="eyebrow">Seguir organizando</p><h2>Este lugar también puede ser una salida.</h2><p>Las mismas guías y planes de FECA que usás en la app están disponibles acá.</p></div><div className="place-connection-actions">{diaries.length > 0 ? <div className="inline-action"><label className="field-label" htmlFor="place-guide">A una guía</label><div className="inline-action-row"><select className="text-input" id="place-guide" onChange={(event) => setSelectedDiaryId(event.target.value)} value={selectedDiaryId}>{diaries.map((diary) => <option key={diary.id} value={diary.id}>{diary.name}</option>)}</select><button className="button button-light" disabled={connectionBusy || !selectedDiaryId} onClick={() => void addToGuide()} type="button">Sumar <Arrow /></button></div></div> : <button className="button button-light" onClick={() => navigate(`/colecciones/nueva?place=${encodeURIComponent(id)}`)} type="button">Crear una guía <Arrow /></button>}<button className="button button-light" onClick={() => navigate(`/planes/nuevo?place=${encodeURIComponent(id)}`)} type="button">Agregar a un plan <Arrow /></button>{groups.length > 0 && <span className="form-note">Tenés {groups.length} {groups.length === 1 ? "plan activo" : "planes activos"} para seguir organizando.</span>}</div></section><div className="detail-note"><span className="detail-note-seal">f</span><p>La web comparte tus lugares, guías, planes e invitaciones con la app. Para registrar la visita, tu nota y la reseña, continuá en FECA para iPhone.</p></div></div>
        <PlaceReviews id={id} place={place} />
      </article>
    </AppShell>
  );
}

function ProfilePage() {
  const { session } = useAuth();
  const [profile, setProfile] = useState<WebUserSummary | null>(null);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [visits, setVisits] = useState<WebVisit[]>([]);
  const [diaries, setDiaries] = useState<WebDiary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    setError(null);
    void Promise.allSettled([
      fetchWebMe(session.accessToken),
      fetchWebVisits(session.accessToken, 6),
      fetchWebDiaries(session.accessToken),
    ])
      .then(([profileResult, visitsResult, diariesResult]) => {
        if (!active) return;
        const failed = [];
        if (profileResult.status === "fulfilled") {
          setProfile(profileResult.value.user ?? null);
          setStats(profileResult.value.stats);
        } else {
          failed.push("perfil");
        }
        if (visitsResult.status === "fulfilled") {
          setVisits(visitsResult.value.visits);
        } else {
          failed.push("visitas");
        }
        if (diariesResult.status === "fulfilled") {
          setDiaries(diariesResult.value);
        } else {
          failed.push("guías");
        }
        if (failed.length === 3) {
          setError("No pudimos cargar tu perfil ahora.");
        } else if (failed.length > 0) {
          setError(`No pudimos cargar ${failed.join(", ")}.`);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [reloadKey, session]);

  if (loading) return <AppShell active="profile"><div className="detail-loading" /></AppShell>;
  if (error && !profile && visits.length === 0 && diaries.length === 0) {
    return <AppShell active="profile"><EmptyState message={error} onRetry={() => setReloadKey((value) => value + 1)} /></AppShell>;
  }

  const displayName = profile?.displayName || session?.user.displayName || "Tu perfil";
  return (
    <AppShell active="profile">
      <section className="profile-heading">
        <div className="profile-avatar-large">{displayName.slice(0, 1).toUpperCase()}</div>
        <div><p className="eyebrow">Tu perfil FECA</p><h1>{displayName}</h1><p className="page-lede">{profile?.city || session?.user.city || "Elegí tu ciudad para personalizar FECA."}</p></div>
        <div className="profile-heading-actions"><button className="button button-light" onClick={() => navigate("/perfil/editar")} type="button">Editar perfil</button><button className="button button-light" onClick={() => navigate("/registro/ciudad")} type="button">Cambiar ciudad</button></div>
      </section>
      {error && <RetryNotice message={error} onRetry={() => setReloadKey((value) => value + 1)} />}
      <section className="profile-stats" aria-label="Resumen de tu actividad">
        <div><strong>{stats.visitCount ?? visits.length}</strong><span>visitas</span></div>
        <div><strong>{stats.savedCount ?? "—"}</strong><span>guardados</span></div>
        <div><strong>{stats.followingCount ?? "—"}</strong><span>siguiendo</span></div>
        <div><strong>{diaries.length}</strong><span>guías</span></div>
      </section>
      <section className="profile-actions-grid">
        <button className="profile-action-card" onClick={() => navigate("/guardados?view=reviews")} type="button"><span>✦</span><strong>Mis reseñas</strong><small>Volvé a tus visitas y notas.</small></button>
        <button className="profile-action-card" onClick={() => navigate("/guardados")} type="button"><span>○</span><strong>Mis guardados</strong><small>Lugares y guías para volver.</small></button>
        <button className="profile-action-card" onClick={() => navigate("/colecciones/nueva")} type="button"><span>＋</span><strong>Nueva guía</strong><small>Armá una lista para compartir.</small></button>
        <button className="profile-action-card" onClick={() => navigate("/amigos")} type="button"><span>◎</span><strong>Mi gente</strong><small>Buscá personas y seguí sus salidas.</small></button>
      </section>
      <section className="profile-recent-section">
        <div className="section-heading-row"><div><p className="eyebrow">Tu historia</p><h2>Últimas visitas</h2></div><AppLink onClick={() => navigate("/guardados?view=reviews")}>Ver todas <Arrow /></AppLink></div>
        {visits.length > 0 ? <div className="profile-visit-list">{visits.map((visit) => <ReviewCard key={visit.id} visit={visit} />)}</div> : <div className="soft-empty"><strong>Todavía no hay visitas.</strong><p>Registrá tu primera salida en la app para empezar a construir tu diario.</p><AppLink onClick={() => openApp("visit/new")}>Registrar una visita <Arrow /></AppLink></div>}
      </section>
      <AppBanner />
    </AppShell>
  );
}

function NotificationsPage() {
  const { session } = useAuth();
  const [notifications, setNotifications] = useState<WebNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    setError(null);
    void fetchWebNotifications(session.accessToken)
      .then((result) => { if (active) setNotifications(result.notifications); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "No pudimos cargar tus notificaciones."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reloadKey, session]);

  const markAllRead = async () => {
    if (!session || busy) return;
    setBusy(true);
    try {
      await markAllWebNotificationsRead(session.accessToken);
      setNotifications((items) => items.map((item) => ({ ...item, read: true })));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos marcar todo como leído.");
    } finally {
      setBusy(false);
    }
  };

  const openNotification = async (notification: WebNotification) => {
    if (session && !notification.read) {
      try {
        await markWebNotificationRead(session.accessToken, notification.id);
        setNotifications((items) => items.map((item) => item.id === notification.id ? { ...item, read: true } : item));
      } catch {
        // The destination is still useful even if marking read fails.
      }
    }
    const deepLink = notification.deepLink?.trim();
    const webDeepLink = deepLink
      ?.replace(/^\/group\//, "/planes/")
      .replace(/^\/diary\//, "/diary/")
      .replace(/^\/notifications$/, "/notificaciones");
    if (webDeepLink?.startsWith("/")) navigate(webDeepLink);
    else if (notification.entity?.kind === "group" && notification.entity.id) navigate(`/planes/${encodeURIComponent(notification.entity.id)}`);
    else if (notification.entity?.kind === "diary" && notification.entity.id) navigate(`/colecciones/${encodeURIComponent(notification.entity.id)}`);
    else if (notification.entity?.kind === "place" && notification.entity.id) navigate(`/place/${encodeURIComponent(notification.entity.id)}`);
  };

  if (loading) return <AppShell active="home"><div className="detail-loading" /></AppShell>;
  if (error && notifications.length === 0) return <AppShell active="home"><EmptyState message={error} onRetry={() => setReloadKey((value) => value + 1)} /></AppShell>;

  return (
    <AppShell active="home">
      <section className="section-page-heading"><div><p className="eyebrow">Tu actividad</p><h1>Notificaciones</h1><p className="page-lede">Invitaciones, planes y señales de tu gente.</p></div><button className="button button-light" disabled={busy || notifications.every((item) => item.read)} onClick={() => void markAllRead()} type="button">Marcar todo leído</button></section>
      {error && <RetryNotice message={error} onRetry={() => setReloadKey((value) => value + 1)} />}
      {notifications.length > 0 ? <section className="notification-list">{notifications.map((notification) => <button className={`notification-row ${notification.read ? "read" : "unread"}`} key={notification.id} onClick={() => void openNotification(notification)} type="button"><span className="notification-dot" aria-hidden="true" /><span><strong>{notification.title || "FECA"}</strong><small>{notification.body || "Tenés una novedad en tu cuenta."}</small><em>{dateLabel(notification.createdAt)}</em></span><Arrow /></button>)}</section> : <EmptyState message="No tenés notificaciones nuevas." />}
    </AppShell>
  );
}

function LegalPage({ document }: { document: "terms" | "privacy" }) {
  const isPrivacy = document === "privacy";
  return (
    <main className="legal-page">
      <header className="legal-header"><Brand /><AppLink onClick={() => navigate("/")}>Volver al inicio <Arrow /></AppLink></header>
      <article className="legal-document">
        <p className="eyebrow">FECA · Información legal</p>
        <h1>{isPrivacy ? "Política de privacidad" : "Términos y condiciones"}</h1>
        <p className="legal-updated">Última actualización: 1 de agosto de 2026</p>
        {isPrivacy ? (
          <>
            <p>FECA es una aplicación para descubrir lugares, organizar salidas y guardar la memoria de tus visitas. Esta política explica qué información usamos para prestar esas funciones y cómo podés controlarla.</p>
            <h2>Qué información usamos</h2>
            <p>Recibimos los datos básicos de tu cuenta de Google, tu ciudad y ubicación cuando la habilitás, tus lugares guardados, guías, planes, invitaciones, visitas, reseñas, fotos y preferencias. También podemos recibir datos técnicos necesarios para mantener la sesión y entregar notificaciones.</p>
            <h2>Para qué la usamos</h2>
            <p>Usamos esa información para personalizar lugares y actividad de tu ciudad, sincronizar la experiencia entre la app iOS y la web, mostrar tus planes a sus participantes, enviar invitaciones y recordatorios, y mantener la seguridad del servicio.</p>
            <h2>Qué compartís</h2>
            <p>Los lugares guardados son privados por defecto. Una guía o un plan sólo se muestra según la visibilidad que elijas y los permisos de sus participantes. Las reseñas y visitas pueden formar parte de la actividad de FECA cuando la función correspondiente las publica.</p>
            <h2>Control y eliminación</h2>
            <p>Podés cambiar tu ciudad y tus preferencias desde tu perfil, dejar un plan y gestionar tus guías y guardados. La eliminación de la cuenta y de su contenido se realiza desde la app iOS; algunos registros técnicos pueden conservarse durante el tiempo necesario para seguridad, prevención de abuso u obligaciones legales.</p>
            <h2>Servicios externos</h2>
            <p>FECA usa Google para el acceso y para información de lugares y mapas. Esos servicios procesan datos según sus propias políticas. No vendemos tus datos personales.</p>
          </>
        ) : (
          <>
            <p>Al usar FECA aceptás estos términos. FECA permite descubrir lugares, registrar experiencias, crear guías y coordinar salidas con otras personas.</p>
            <h2>Tu cuenta</h2>
            <p>Debés mantener el acceso a tu cuenta y proporcionar información correcta. Sos responsable de la actividad realizada desde ella y de respetar las reglas de Google y las leyes aplicables.</p>
            <h2>Contenido y convivencia</h2>
            <p>Conservás tus derechos sobre tus reseñas, fotos y textos. Al publicarlos en FECA nos autorizás a mostrarlos dentro del servicio según la visibilidad que hayas elegido. No publiques contenido ilegal, engañoso, invasivo o que ponga en riesgo a otras personas.</p>
            <h2>Lugares y planes</h2>
            <p>La información de lugares puede provenir de proveedores externos y puede cambiar. FECA no garantiza horarios, disponibilidad, precios ni la conducta de participantes de una salida. Confirmá los datos directamente con el lugar antes de ir.</p>
            <h2>Disponibilidad y cambios</h2>
            <p>Podemos actualizar funciones, corregir información o suspender cuentas que abusen del servicio. Procuramos mantener FECA disponible, pero no garantizamos que funcione sin interrupciones o errores.</p>
            <h2>Contacto</h2>
            <p>Si necesitás ayuda con tu cuenta o con tus datos, usá los canales de soporte que FECA ponga a disposición dentro del servicio.</p>
          </>
        )}
      </article>
    </main>
  );
}

function DownloadPage() {
  return (
    <main className="download-page">
      <Brand />
      <section className="download-card">
        <p className="eyebrow">FECA en iPhone</p>
        <h1>La historia sigue en la app.</h1>
        <p>La web ya dejó listo tu lugar, tu guía o tu plan. Abrí este enlace desde tu iPhone para continuar en FECA.</p>
        {IOS_APP_STORE_URL ? <a className="button button-primary" href={IOS_APP_STORE_URL} rel="noreferrer" target="_blank">Descargar FECA <Arrow /></a> : <PrimaryButton onClick={() => openApp()}>Abrir FECA en iPhone <Arrow /></PrimaryButton>}
        <AppLink onClick={() => navigate("/")}>Seguir en la web <Arrow /></AppLink>
      </section>
    </main>
  );
}

function Footer() {
  return <footer className="site-footer"><Brand /><p>Tu diario de lugares.</p><div><LegalLink href={TERMS_URL} label="Términos" /><LegalLink href={PRIVACY_URL} label="Privacidad" /></div></footer>;
}

function AppRouter() {
  const pathname = usePathname();
  const route = useMemo(() => routeFor(pathname), [pathname]);
  const { isHydrating, session } = useAuth();
  const protectedRoute = route.kind === "home" || route.kind === "explore" || route.kind === "search" || route.kind === "plans" || route.kind === "create-plan" || route.kind === "plan" || route.kind === "create-collection" || route.kind === "collection" || route.kind === "saved" || route.kind === "place" || route.kind === "profile" || route.kind === "profile-edit" || route.kind === "friends" || route.kind === "user" || route.kind === "notifications";

  useEffect(() => {
    if (!isHydrating && !session && protectedRoute) {
      rememberAuthRedirect(`${pathname}${window.location.search}`);
    }
  }, [isHydrating, pathname, protectedRoute, session]);

  if (isHydrating) return <LoadingScreen />;
  if (route.kind === "legal") return <LegalPage document={route.document} />;
  if (route.kind === "download") return <DownloadPage />;
  if (route.kind === "landing") return <LandingPage />;
  if (route.kind === "register" || route.kind === "login") return <AuthPage mode={route.kind} />;
  if (route.kind === "invite") return <InvitePage code={route.code} />;
  if (!session) return <AuthPage mode="register" />;
  if (route.kind === "city") return <CityGate />;
  if (!isCityReady(session.user)) return <CityGate />;
  if (route.kind === "home") return <HomePage />;
  if (route.kind === "explore") return <ExplorePage />;
  if (route.kind === "search") return <SearchPage />;
  if (route.kind === "plans") return <PlansPage />;
  if (route.kind === "create-plan") return <CreatePlanPage />;
  if (route.kind === "plan") return <PlanDetailPage id={route.id} />;
  if (route.kind === "create-collection") return <CreateCollectionPage />;
  if (route.kind === "collection") return <CollectionDetailPage id={route.id} />;
  if (route.kind === "saved") return <SavedPage />;
  if (route.kind === "profile") return <ProfilePage />;
  if (route.kind === "profile-edit") return <ProfileEditPage />;
  if (route.kind === "friends") return <FriendsPage />;
  if (route.kind === "user") return <UserProfilePage id={route.id} />;
  if (route.kind === "notifications") return <NotificationsPage />;
  return <PlaceDetailPage id={route.id} />;
}

export default function App() {
  return <AuthProvider><AppRouter /></AuthProvider>;
}
