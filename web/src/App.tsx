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
  addWebGroupEvent,
  createWebDiary,
  createWebGroup,
  fetchNearby,
  fetchWebDiary,
  fetchWebGroup,
  fetchWebGroupInvite,
  fetchPlaceDetail,
  fetchWebDiaries,
  fetchWebFriendPlans,
  fetchWebGroups,
  fetchWebSavedPlaces,
  fetchWebPlaceSaved,
  fetchWebVisits,
  joinWebGroupByCode,
  leaveWebGroup,
  searchCities,
  setWebGroupEventRsvp,
  saveWebPlace,
  unsaveWebPlace,
  updateWebDiary,
  updateWebGroup,
  type CitySuggestion,
  type NearbyPlace,
  type PlaceDetail,
  type WebDiary,
  type WebFriendPlan,
  type WebGroup,
  type WebPlaceSummary,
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
  (import.meta.env.VITE_TERMS_URL as string | undefined)?.trim() || "#";
const PRIVACY_URL =
  (import.meta.env.VITE_PRIVACY_URL as string | undefined)?.trim() || "#";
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
  if (pathname.startsWith("/colecciones/") && pathname !== "/colecciones/") {
    return { kind: "collection" as const, id: decodeURIComponent(pathname.slice("/colecciones/".length)) };
  }
  if (pathname === "/guardados" || pathname === "/guardados/") return { kind: "saved" as const };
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
  if (href === "#") {
    return <span className="legal-link-muted" title="Este documento se habilitará antes del lanzamiento público">{label}</span>;
  }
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
    if (!session || query.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = window.setTimeout(() => {
      setLoading(true);
      void searchCities(session.accessToken, query.trim())
        .then(setSuggestions)
        .catch(() => setError("No pudimos buscar esa ciudad. Inténtalo de nuevo."))
        .finally(() => setLoading(false));
    }, 280);
    return () => window.clearTimeout(timer);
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

type AppSection = "home" | "explore" | "plans" | "saved";

function AppShell({ children, active }: { children: ReactNode; active: AppSection }) {
  const { signOut, session } = useAuth();
  return (
    <div className="app-shell">
      <header className="app-header">
        <Brand />
        <nav aria-label="Secciones de FECA" className="app-nav">
          <button className={`app-nav-link ${active === "home" ? "active" : ""}`} onClick={() => navigate("/app")} type="button">Inicio</button>
          <button className={`app-nav-link ${active === "explore" ? "active" : ""}`} onClick={() => navigate("/explore")} type="button">Explorar</button>
          <button className={`app-nav-link app-nav-link-secondary ${active === "plans" ? "active" : ""}`} onClick={() => navigate("/planes")} type="button">Planes</button>
          <button className={`app-nav-link app-nav-link-secondary ${active === "saved" ? "active" : ""}`} onClick={() => navigate("/guardados")} type="button">Guardados</button>
        </nav>
        <div className="app-header-actions">
          <AppLink onClick={() => openApp()}>Abrir en la app <Arrow /></AppLink>
          <button aria-label="Cerrar sesión" className="avatar-button" onClick={() => void signOut().then(() => navigate("/"))} type="button">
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

function EmptyState({ message }: { message: string }) {
  return <div className="empty-state"><span className="empty-seal">f</span><p>{message}</p><AppLink onClick={() => openApp()}>Seguir en la app <Arrow /></AppLink></div>;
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

function HomePage() {
  const { session, request } = useAuth();
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session?.user.cityGooglePlaceId) return;
    let active = true;
    setLoading(true);
    void fetchNearby(session.accessToken, {
      cityGooglePlaceId: session.user.cityGooglePlaceId,
      limit: 8,
      variant: "home_nearby",
    })
      .then((next) => { if (active) setPlaces(next); })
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
  }, [request, session]);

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
        <div className="section-heading-row"><div><p className="eyebrow">Para empezar</p><h2>Guías de editores</h2></div><AppLink onClick={() => openApp("explore")}>Ver en la app <Arrow /></AppLink></div>
        <div className="editorial-rail">
          <article className="editorial-card editorial-card-butter"><img alt="" src={FALLBACK_IMAGES[1]} /><div><p className="eyebrow">Un recorrido</p><h3>Para cuando querés quedarte un rato.</h3></div></article>
          <article className="editorial-card editorial-card-lavender"><img alt="" src={FALLBACK_IMAGES[2]} /><div><p className="eyebrow">Una lista</p><h3>Lugares para guardar antes de salir.</h3></div></article>
        </div>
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
        {!loading && error && <EmptyState message={error} />}
        {!loading && !error && places.length === 0 && <EmptyState message="Todavía no encontramos lugares para mostrarte en esta ciudad." />}
        {!loading && !error && places.length > 0 && <div className="place-grid place-rail">{places.map((place, index) => <PlaceCard index={index} key={place.googlePlaceId} place={place} />)}</div>}
      </section>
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

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    void Promise.allSettled([
      fetchWebGroups(session.accessToken),
      fetchWebFriendPlans(session.accessToken),
    ])
      .then(([groupsResult, friendResult]) => {
        if (!active) return;
        if (groupsResult.status === "fulfilled") setGroups(groupsResult.value);
        if (friendResult.status === "fulfilled") setFriendPlans(friendResult.value);
        if (groupsResult.status === "rejected" && friendResult.status === "rejected") {
          setError("No pudimos cargar tus planes ahora.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [session]);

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
      {error ? <EmptyState message={error} /> : null}
      {!error && (
        <>
          <section className="plans-section">
            <div className="section-heading-row"><div><p className="eyebrow">Lo que organizaste</p><h2>Mis planes</h2></div><span className="result-count">{groups.length ? `${groups.length} ${groups.length === 1 ? "plan" : "planes"}` : ""}</span></div>
            {loading ? <div className="plan-grid"><div className="plan-skeleton" /><div className="plan-skeleton" /></div> : groups.length > 0 ? <div className="plan-grid">{groups.map((group) => <PlanCard group={group} key={group.id} />)}</div> : <div className="soft-empty"><strong>Todavía no tenés planes.</strong><p>Creá uno acá, sumá un lugar y dejá que la salida empiece a tomar forma.</p><AppLink onClick={() => navigate("/planes/nuevo")}>Crear el primero <Arrow /></AppLink></div>}
          </section>
          <section className="plans-section">
            <div className="section-heading-row"><div><p className="eyebrow">Actividad de tu red</p><h2>Planes de tus amigos</h2></div></div>
            {loading ? <div className="plan-grid"><div className="plan-skeleton" /></div> : friendPlans.length > 0 ? <div className="plan-grid">{friendPlans.map((plan) => <FriendPlanCard key={plan.id} plan={plan} />)}</div> : <div className="soft-empty"><strong>Nada por acá todavía.</strong><p>Acá aparecen los planes públicos en los que participa gente que seguís.</p><AppLink onClick={() => openApp("explore")}>Encontrar gente en la app <Arrow /></AppLink></div>}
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
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const nextName = name.trim();
    if (!session || nextName.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const group = await createWebGroup(session.accessToken, nextName);
      track("group_created", { groupId: group.id, source: "web" });
      navigate(`/planes/${encodeURIComponent(group.id)}`);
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
        <p className="page-lede">Poné el nombre y después sumá un lugar, una fecha y a tu gente.</p>
        <form className="create-plan-form" onSubmit={(event) => void submit(event)}>
          <label className="field-label" htmlFor="new-plan-name">Nombre del plan</label>
          <input autoFocus className="text-input" id="new-plan-name" maxLength={80} onChange={(event) => setName(event.target.value)} placeholder="Brunch del domingo" value={name} />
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
  const [eventPlaceId, setEventPlaceId] = useState("");
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [copied, setCopied] = useState(false);

  const loadGroup = async () => {
    if (!session) return;
    const next = await fetchWebGroup(session.accessToken, id);
    setGroup(next);
    setName(next.name);
    setVisibility(next.visibility === "public_followers" ? "public_followers" : "private");
    setProposalPolicy(next.placeProposalPolicy === "owner_only" ? "owner_only" : "all_members");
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
        setPlaces(nearby);
        setEventPlaceId((current) => current || nearby[0]?.googlePlaceId || "");
      })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "No pudimos abrir este plan."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, session]);

  const member = group?.members?.find((item) => item.user?.id === session?.user.id);
  const isMember = Boolean(group && (group.viewerMembership === "active" || Boolean(member && member.accepted !== false && member.status !== "left" && member.status !== "declined")));
  const isAdmin = Boolean(group && (group.createdBy?.id === session?.user.id || member?.role === "owner" || member?.role === "admin"));
  const canPropose = Boolean(isMember && (group?.placeProposalPolicy !== "owner_only" || group.createdBy?.id === session?.user.id));
  const inviteUrl = group?.inviteCode ? `${window.location.origin}/invite/${encodeURIComponent(group.inviteCode)}` : null;

  const saveSettings = async (event: FormEvent) => {
    event.preventDefault();
    if (!session || !group || !isAdmin || !name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const next = await updateWebGroup(session.accessToken, group.id, { name: name.trim(), visibility, placeProposalPolicy: proposalPolicy });
      setGroup(next);
      setName(next.name);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos guardar los cambios.");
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
          {canPropose && <section className="plan-manage-card plan-event-form-card"><div><p className="eyebrow">Organizar</p><h2>Proponer una salida</h2><p>Elegí un lugar de tu ciudad y una fecha para compartirla con el grupo.</p></div><form className="plan-event-form" onSubmit={(event) => void addEvent(event)}><label className="field-label" htmlFor="event-place">Lugar</label><select className="text-input" id="event-place" onChange={(event) => setEventPlaceId(event.target.value)} value={eventPlaceId}><option value="">Elegí un lugar</option>{places.map((place) => <option key={place.googlePlaceId} value={place.googlePlaceId}>{place.name}</option>)}</select><label className="field-label" htmlFor="event-date">Fecha</label><input className="text-input" id="event-date" onChange={(event) => setEventDate(event.target.value)} type="date" value={eventDate} /><button className="button button-primary" disabled={busy || !eventPlaceId || !eventDate} type="submit">Sumar al plan <Arrow /></button>{places.length === 0 && <p className="form-note">Elegí una ciudad en tu perfil para proponer lugares desde la web.</p>}</form></section>}
        </main>
        <aside className="plan-detail-aside">
          {inviteUrl && <section className="plan-side-card plan-invite-card"><span className="plan-side-symbol">↗</span><p className="eyebrow">Invitación</p><h2>Que nadie se quede afuera.</h2><p>Compartí este link para que se sumen directamente al plan.</p><button className="button button-dark" onClick={() => void shareInvite()} type="button">{copied ? "Link copiado" : "Compartir link"} <Arrow /></button><code>{inviteUrl}</code></section>}
          <section className="plan-side-card"><div className="section-heading-row"><div><p className="eyebrow">La gente</p><h2>Miembros</h2></div><span className="result-count">{group.memberCount ?? members.length}</span></div>{members.length > 0 ? <div className="member-list">{members.map((item) => <div className="member-row" key={item.user?.id || item.role}><span className="member-avatar">{(item.user?.displayName || "F").slice(0, 1).toUpperCase()}</span><span><strong>{item.user?.displayName || "Persona invitada"}</strong><small>{item.role === "owner" ? "Creador" : item.role === "admin" ? "Admin" : item.status === "invited" ? "Invitado" : "Miembro"}</small></span></div>)}</div> : <p className="form-note">La lista de miembros aparece cuando te sumás al plan.</p>}</section>
          {isAdmin && <section className="plan-side-card"><div><p className="eyebrow">Administrar</p><h2>Ajustes del plan</h2></div><form className="plan-settings-form" onSubmit={(event) => void saveSettings(event)}><label className="field-label" htmlFor="plan-name">Nombre</label><input className="text-input" id="plan-name" maxLength={80} onChange={(event) => setName(event.target.value)} value={name} /><label className="field-label" htmlFor="plan-visibility">Quién puede verlo</label><select className="text-input" id="plan-visibility" onChange={(event) => setVisibility(event.target.value as "private" | "public_followers")} value={visibility}><option value="private">Solo quienes tienen el link</option><option value="public_followers">Mis seguidores</option></select><label className="field-label" htmlFor="plan-proposal-policy">Quién propone lugares</label><select className="text-input" id="plan-proposal-policy" onChange={(event) => setProposalPolicy(event.target.value as "all_members" | "owner_only")} value={proposalPolicy}><option value="all_members">Todo el grupo</option><option value="owner_only">Solo quien lo creó</option></select><button className="button button-light" disabled={busy || !name.trim()} type="submit">Guardar cambios</button></form></section>}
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
      <span><strong>{diary.name}</strong><small>{diary.intro || diary.description || `${diary.places?.length ?? 0} lugares`}</small></span>
      <span className="collection-arrow">→</span>
    </button>
  );
}

function CreateCollectionPage() {
  const { session } = useAuth();
  const [name, setName] = useState("");
  const [intro, setIntro] = useState("");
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
        intro: intro.trim() || undefined,
        name: name.trim(),
        visibility,
      });
      track("diary_created", { diaryId: diary.id, source: "web" });
      navigate(`/colecciones/${encodeURIComponent(diary.id)}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos crear la colección.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell active="saved">
      <button className="back-link detail-back" onClick={() => navigate("/guardados")} type="button">← Volver a guardados</button>
      <section className="collection-create-page">
        <p className="eyebrow">Nueva colección</p>
        <h1>Guardemos una idea.</h1>
        <p className="page-lede">Poné un nombre y después sumá los lugares que querés tener a mano para una próxima salida.</p>
        <form className="collection-form" onSubmit={(event) => void submit(event)}>
          <label className="field-label" htmlFor="new-collection-name">Nombre</label>
          <input autoFocus className="text-input" id="new-collection-name" maxLength={80} onChange={(event) => setName(event.target.value)} placeholder="Cafés para una tarde lenta" value={name} />
          <label className="field-label" htmlFor="new-collection-intro">Descripción breve</label>
          <textarea className="text-input collection-textarea" id="new-collection-intro" maxLength={320} onChange={(event) => setIntro(event.target.value)} placeholder="Lugares para volver cuando tengamos tiempo." value={intro} />
          <label className="field-label" htmlFor="new-collection-visibility">Quién puede verla</label>
          <select className="text-input" id="new-collection-visibility" onChange={(event) => setVisibility(event.target.value as typeof visibility)} value={visibility}>
            <option value="private">Sólo yo</option>
            <option value="unlisted">Quienes tengan el link</option>
            <option value="public">Pública</option>
          </select>
          {error && <p aria-live="polite" className="error-message">{error}</p>}
          <button className="button button-primary" disabled={busy || !name.trim()} type="submit">{busy ? "Creando…" : "Crear colección"} <Arrow /></button>
        </form>
      </section>
    </AppShell>
  );
}

function CollectionDetailPage({ id }: { id: string }) {
  const { session } = useAuth();
  const [diary, setDiary] = useState<WebDiary | null>(null);
  const [nearby, setNearby] = useState<NearbyPlace[]>([]);
  const [name, setName] = useState("");
  const [intro, setIntro] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"private" | "unlisted" | "public">("private");
  const [placeId, setPlaceId] = useState("");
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
        setVisibility(next.visibility === "public" || next.visibility === "unlisted" ? next.visibility : "private");
        setNearby(places);
        setPlaceId((current) => current || places[0]?.googlePlaceId || "");
        track("diary_view", { diaryId: id, source: "web" });
      })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "No pudimos abrir la colección."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, session]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!session || !diary || !name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const next = await updateWebDiary(session.accessToken, diary.id, {
        description: description.trim(),
        intro: intro.trim(),
        name: name.trim(),
        visibility,
      });
      setDiary(next);
      setName(next.name);
      track("diary_updated", { diaryId: diary.id, source: "web" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos guardar la colección.");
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
      const next = await addPlaceToWebDiary(session.accessToken, diary.id, placeId);
      setDiary(next);
      setPlaceId("");
      track("diary_place_added", { diaryId: diary.id, source: "web" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos sumar el lugar.");
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    const url = `${window.location.origin}/colecciones/${encodeURIComponent(id)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: diary?.name || "Colección FECA", text: "Mirá esta colección en FECA", url });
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
  if (!diary) return <AppShell active="saved"><EmptyState message="Colección no encontrada." /></AppShell>;

  const places = diary.orderedPlaces?.map((entry) => placeFromSummary(entry.place)) || diary.places?.map(placeFromSummary) || [];
  const cover = diary.coverImageUrl || places[0]?.photoUrl || "/images/feca-cafe-friends.jpg";

  return (
    <AppShell active="saved">
      <button className="back-link detail-back" onClick={() => navigate("/guardados")} type="button">← Volver a guardados</button>
      <section className="collection-detail-heading">
        <div><p className="eyebrow">Colección {diary.visibility === "public" ? "pública" : "privada"}</p><h1>{diary.name}</h1><p className="page-lede">{diary.intro || diary.description || "Una lista para convertir una idea en una salida."}</p></div>
        <button className="button button-primary" onClick={() => void share()} type="button">{copied ? "Link copiado" : "Compartir colección"} <Arrow /></button>
      </section>
      {error && <p aria-live="polite" className="error-message">{error}</p>}
      <div className="collection-detail-layout">
        <main>
          <div className="collection-detail-cover"><img alt="" src={cover} /></div>
          <section className="collection-places-section">
            <div className="section-heading-row"><div><p className="eyebrow">Lugares guardados</p><h2>{places.length ? `${places.length} para volver` : "Todavía está vacía"}</h2></div></div>
            {places.length > 0 ? <div className="collection-place-list">{places.map((place, index) => <article className="collection-place-row" key={`${place.googlePlaceId}-${index}`}><img alt="" src={place.photoUrl || FALLBACK_IMAGES[index % FALLBACK_IMAGES.length]} /><div><p className="place-type">{place.primaryType === "restaurant" ? "Restaurante" : "Café"}</p><button className="collection-place-link" onClick={() => navigate(`/place/${encodeURIComponent(place.googlePlaceId)}`)} type="button">{place.name} <Arrow /></button><p>{place.address}</p></div></article>)}</div> : <div className="soft-empty"><strong>La colección empieza con una idea.</strong><p>Sumá un lugar desde el selector o guardalo mientras explorás.</p></div>}
          </section>
          <section className="collection-add-card">
            <div><p className="eyebrow">Sumar un lugar</p><h2>Que no quede en “algún día”.</h2><p>Elegí un lugar cercano y guardalo directamente en esta colección.</p></div>
            <form className="collection-add-form" onSubmit={(event) => void addPlace(event)}><label className="field-label" htmlFor="collection-place">Lugar de {session?.user.city || "tu ciudad"}</label><select className="text-input" id="collection-place" onChange={(event) => setPlaceId(event.target.value)} value={placeId}><option value="">Elegí un lugar</option>{nearby.map((place) => <option key={place.googlePlaceId} value={place.googlePlaceId}>{place.name}</option>)}</select><button className="button button-primary" disabled={busy || !placeId} type="submit">Sumar a la colección <Arrow /></button>{nearby.length === 0 && <p className="form-note">Elegí una ciudad en tu perfil para sumar lugares desde la web.</p>}</form>
          </section>
        </main>
        <aside className="collection-editor-card"><p className="eyebrow">Editar colección</p><h2>Dejala como la pensaste.</h2><form className="collection-form collection-editor-form" onSubmit={(event) => void save(event)}><label className="field-label" htmlFor="collection-name">Nombre</label><input className="text-input" id="collection-name" maxLength={80} onChange={(event) => setName(event.target.value)} value={name} /><label className="field-label" htmlFor="collection-intro">Intro</label><textarea className="text-input collection-textarea" id="collection-intro" maxLength={320} onChange={(event) => setIntro(event.target.value)} value={intro} /><label className="field-label" htmlFor="collection-description">Descripción</label><textarea className="text-input collection-textarea" id="collection-description" maxLength={240} onChange={(event) => setDescription(event.target.value)} value={description} /><label className="field-label" htmlFor="collection-visibility">Visibilidad</label><select className="text-input" id="collection-visibility" onChange={(event) => setVisibility(event.target.value as typeof visibility)} value={visibility}><option value="private">Sólo yo</option><option value="unlisted">Quienes tengan el link</option><option value="public">Pública</option></select><button className="button button-light" disabled={busy || !name.trim()} type="submit">{busy ? "Guardando…" : "Guardar cambios"}</button></form></aside>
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
  const [view, setView] = useState<"collections" | "reviews">(() => new URLSearchParams(window.location.search).get("view") === "reviews" ? "reviews" : "collections");
  const [savedPlaces, setSavedPlaces] = useState<NearbyPlace[]>([]);
  const [diaries, setDiaries] = useState<WebDiary[]>([]);
  const [visits, setVisits] = useState<WebVisit[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session) return;
    let active = true;
    void Promise.allSettled([
      fetchWebSavedPlaces(session.accessToken),
      fetchWebDiaries(session.accessToken),
      fetchWebVisits(session.accessToken, 30),
    ])
      .then(([savedResult, diaryResult, visitsResult]) => {
        if (!active) return;
        if (savedResult.status === "fulfilled") setSavedPlaces(savedResult.value.places.map((item) => placeFromSummary(item.place)));
        if (diaryResult.status === "fulfilled") setDiaries(diaryResult.value);
        if (visitsResult.status === "fulfilled") setVisits(visitsResult.value.visits);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [session]);

  const changeView = (next: "collections" | "reviews") => {
    setView(next);
    window.history.replaceState({}, "", `/guardados${next === "reviews" ? "?view=reviews" : ""}`);
  };

  return (
    <AppShell active="saved">
      <section className="section-page-heading">
        <div><p className="eyebrow">Tu espacio</p><h1>Guardados</h1><p className="page-lede">Lugares, colecciones y reseñas para volver cuando quieras.</p></div>
        <button className="button button-primary" onClick={() => navigate("/colecciones/nueva")} type="button">Crear colección <Arrow /></button>
      </section>
      <div aria-label="Secciones de guardados" className="saved-tabs" role="tablist">
        <button aria-selected={view === "collections"} className={view === "collections" ? "active" : ""} onClick={() => changeView("collections")} role="tab" type="button">Colecciones</button>
        <button aria-selected={view === "reviews"} className={view === "reviews" ? "active" : ""} onClick={() => changeView("reviews")} role="tab" type="button">Reseñas</button>
      </div>
      {view === "collections" ? (
        <>
          <section className="collections-section">
            <div className="section-heading-row"><div><p className="eyebrow">Tus listas</p><h2>Para volver a elegir</h2></div></div>
            <div className="collection-list">
              <button className="collection-row collection-row-primary" onClick={() => navigate("/explore")} type="button"><span className="collection-symbol">◎</span><span><strong>Quiero ir</strong><small>{savedPlaces.length} lugares guardados para una próxima salida.</small></span><span className="collection-arrow">→</span></button>
              {diaries.map((diary) => <CollectionRow diary={diary} key={diary.id} onClick={() => navigate(`/colecciones/${encodeURIComponent(diary.id)}`)} />)}
              <button className="collection-row collection-row-create" onClick={() => navigate("/colecciones/nueva")} type="button"><span className="collection-symbol">+</span><span><strong>Crear una colección</strong><small>Armá una lista con nombre, lugares y un plan para compartir.</small></span><span className="collection-arrow">→</span></button>
            </div>
          </section>
          <section className="collections-section">
            <div className="section-heading-row"><div><p className="eyebrow">Lugares guardados</p><h2>Lo que todavía querés probar</h2></div></div>
            {loading ? <div className="place-grid-skeleton"><div className="skeleton-card" /><div className="skeleton-card" /></div> : savedPlaces.length > 0 ? <div className="place-grid place-rail">{savedPlaces.map((place, index) => <PlaceCard index={index} key={place.googlePlaceId} place={place} />)}</div> : <div className="soft-empty"><strong>No guardaste lugares todavía.</strong><p>Cuando encuentres uno que te interese, sumalo a Quiero ir desde la app.</p><AppLink onClick={() => openApp("explore")}>Explorar lugares <Arrow /></AppLink></div>}
          </section>
        </>
      ) : (
        <section className="reviews-section">
          <div className="section-heading-row"><div><p className="eyebrow">Tu experiencia</p><h2>Reseñas que dejan memoria</h2></div><span className="result-count">{visits.length ? `${visits.length} ${visits.length === 1 ? "reseña" : "reseñas"}` : ""}</span></div>
          {loading ? <div className="review-list"><div className="review-skeleton" /><div className="review-skeleton" /></div> : visits.length > 0 ? <div className="review-list">{visits.map((visit) => <ReviewCard key={visit.id} visit={visit} />)}</div> : <div className="soft-empty"><strong>Todavía no escribiste reseñas.</strong><p>Registrá una visita en la app y dejá una nota para vos y para la comunidad.</p><AppLink onClick={() => openApp("visit/new")}>Escribir mi primera reseña <Arrow /></AppLink></div>}
        </section>
      )}
      <AppBanner />
    </AppShell>
  );
}

function PlaceReviews({ place, id }: { place: PlaceDetail; id: string }) {
  const reviews = place.fecaReviews ?? [];
  const average = reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : 0;
  return (
    <section className="detail-reviews">
      <div className="section-heading-row"><div><p className="eyebrow">Comunidad FECA</p><h2>Lo que dice la comunidad</h2></div>{reviews.length > 0 ? <div className="detail-review-summary"><strong>{average.toFixed(1)}</strong><span>★ · {reviews.length} {reviews.length === 1 ? "reseña" : "reseñas"}</span></div> : null}</div>
      {reviews.length > 0 ? <div className="detail-review-list">{reviews.map((review) => <article className="detail-review-card" key={review.id}><div className="detail-review-head"><span className="review-avatar">{review.userDisplayName.slice(0, 1).toUpperCase()}</span><span><strong>{review.userDisplayName}</strong><small>{dateLabel(review.visitedAt)}</small></span><span className="review-stars">{"★".repeat(Math.max(0, Math.min(5, review.rating)))}</span></div>{review.note ? <p>{review.note}</p> : null}</article>)}</div> : <div className="soft-empty"><strong>Todavía no hay reseñas.</strong><p>Sé la primera persona de la comunidad en registrar una visita y contar cómo estuvo.</p></div>}
      <button className="review-cta" onClick={() => openApp(`/place/${encodeURIComponent(id)}`)} type="button">Registrar mi visita y reseñar <Arrow /></button>
    </section>
  );
}

function ExplorePage() {
  const { session } = useAuth();
  const [intent, setIntent] = useState<string>(INTENTS[0][0]);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session?.user.cityGooglePlaceId) return;
    let active = true;
    setLoading(true);
    setError(null);
    void fetchNearby(session.accessToken, {
      cityGooglePlaceId: session.user.cityGooglePlaceId,
      intent,
      limit: 12,
      query: submittedQuery,
    })
      .then((next) => { if (active) setPlaces(next); })
      .catch(() => { if (active) setError("No pudimos cargar Explore ahora."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [intent, session, submittedQuery]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmittedQuery(query.trim());
    track("explore_search", { hasQuery: Boolean(query.trim()), intent });
  };

  return (
    <AppShell active="explore">
      <section className="explore-heading"><p className="eyebrow">Tu próxima salida</p><h1>Explorar <em>{session?.user.city}</em></h1><p className="app-lede">Filtrá por el momento que tenés en mente.</p></section>
      <div aria-label="Modo de explorar" className="explore-modes" role="tablist">
        <button aria-selected="false" className="explore-mode" onClick={() => openApp("explore")} role="tab" type="button">Actividad <span>en la app</span></button>
        <button aria-selected="true" className="explore-mode active" role="tab" type="button">Lugares</button>
      </div>
      <form className="search-bar" onSubmit={submit}><span aria-hidden="true" className="search-icon">⌕</span><input aria-label="Buscar lugares" onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nombre o zona" value={query} /><button type="submit">Buscar</button></form>
      <div className="intent-row" role="list" aria-label="Contextos de búsqueda">{INTENTS.map(([value, label]) => <button className={`intent-chip ${intent === value ? "selected" : ""}`} key={value} onClick={() => setIntent(value)} type="button">{label}</button>)}</div>
      <section className="explore-results"><div className="section-heading-row"><div><p className="eyebrow">Resultados FECA</p><h2>{submittedQuery ? `Para “${submittedQuery}”` : "Elegidos para vos"}</h2></div><span className="result-count">{places.length ? `${places.length} lugares` : ""}</span></div>{loading && <div className="place-grid-skeleton">{[0, 1, 2].map((item) => <div className="skeleton-card" key={item} />)}</div>}{!loading && error && <EmptyState message={error} />}{!loading && !error && places.length === 0 && <EmptyState message="No encontramos lugares para este contexto todavía." />}{!loading && !error && places.length > 0 && <div className="place-grid">{places.map((place, index) => <PlaceCard index={index} key={place.googlePlaceId} place={place} />)}</div>}</section>
      <AppBanner />
    </AppShell>
  );
}

function PlaceDetailPage({ id }: { id: string }) {
  const { session } = useAuth();
  const [place, setPlace] = useState<PlaceDetail | null>(null);
  const [saved, setSaved] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let active = true;
    void fetchPlaceDetail(session.accessToken, id)
      .then((next) => { if (active) { setPlace(next); track("place_detail_view", { placeId: id }); } })
      .catch(() => { if (active) setError("No pudimos abrir este lugar."); })
      .finally(() => { if (active) setLoading(false); });
    void fetchWebPlaceSaved(session.accessToken, id)
      .then((next) => { if (active) setSaved(next); })
      .catch(() => { if (active) setSaved(false); });
    return () => { active = false; };
  }, [id, session]);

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

  if (loading) return <AppShell active="explore"><div className="detail-loading" /></AppShell>;
  if (error || !place) return <AppShell active="explore"><EmptyState message={error || "Lugar no encontrado."} /></AppShell>;

  const hero = place.photos?.[0] || place.photoUrl || FALLBACK_IMAGES[0];
  return (
    <AppShell active="explore">
      <button className="back-link detail-back" onClick={() => navigate("/explore")} type="button">← Volver a explorar</button>
      <article className="place-detail">
        <div className="detail-hero"><img alt="" src={hero} onError={(event) => { event.currentTarget.src = FALLBACK_IMAGES[0]; }} /><div className="detail-hero-overlay" /><div className="detail-hero-copy"><p className="eyebrow eyebrow-light">{place.primaryType === "restaurant" ? "Restaurante" : "Café"}</p><h1>{place.name}</h1><p>{place.address}</p></div></div>
        <div className="detail-body"><div className="detail-facts">{place.openingChip && <span className="fact-pill">{place.openingChip}</span>}{place.rating && <span className="fact-pill">★ {place.rating.toFixed(1)}{place.userRatingCount ? ` · ${place.userRatingCount}` : ""}</span>}</div>{place.editorialSummary && <p className="detail-summary">{place.editorialSummary}</p>}<div className="detail-actions"><button className={`button ${saved ? "button-light" : "button-primary"}`} disabled={saveBusy} onClick={() => void toggleSaved()} type="button">{saved ? "Guardado" : "Guardar lugar"} <Arrow /></button><button className="button button-dark" onClick={() => openApp(`/place/${encodeURIComponent(id)}`)} type="button">Registrar visita en la app <Arrow /></button>{place.googleMapsUri && <a className="button button-light" href={place.googleMapsUri} rel="noreferrer" target="_blank">Abrir en Maps ↗</a>}</div><div className="detail-note"><span className="detail-note-seal">f</span><p>La web te deja descubrir, guardar y organizar. Para registrar la visita, tu nota y la reseña, continuá en FECA para iPhone.</p></div></div>
        <PlaceReviews id={id} place={place} />
      </article>
    </AppShell>
  );
}

function Footer() {
  return <footer className="site-footer"><Brand /><p>Tu diario de lugares.</p><div><LegalLink href={TERMS_URL} label="Términos" /><LegalLink href={PRIVACY_URL} label="Privacidad" /></div></footer>;
}

function AppRouter() {
  const pathname = usePathname();
  const route = useMemo(() => routeFor(pathname), [pathname]);
  const { isHydrating, session } = useAuth();

  if (isHydrating) return <LoadingScreen />;
  if (route.kind === "landing") return <LandingPage />;
  if (route.kind === "register" || route.kind === "login") return <AuthPage mode={route.kind} />;
  if (route.kind === "invite") return <InvitePage code={route.code} />;
  if (!session) return <AuthPage mode="register" />;
  if (route.kind === "city") return <CityGate />;
  if (!isCityReady(session.user)) return <CityGate />;
  if (route.kind === "home") return <HomePage />;
  if (route.kind === "explore") return <ExplorePage />;
  if (route.kind === "plans") return <PlansPage />;
  if (route.kind === "create-plan") return <CreatePlanPage />;
  if (route.kind === "plan") return <PlanDetailPage id={route.id} />;
  if (route.kind === "create-collection") return <CreateCollectionPage />;
  if (route.kind === "collection") return <CollectionDetailPage id={route.id} />;
  if (route.kind === "saved") return <SavedPage />;
  return <PlaceDetailPage id={route.id} />;
}

export default function App() {
  return <AuthProvider><AppRouter /></AuthProvider>;
}
