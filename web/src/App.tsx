import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import {
  fetchNearby,
  fetchPlaceDetail,
  fetchWebDiaries,
  fetchWebFriendPlans,
  fetchWebGroups,
  fetchWebSavedPlaces,
  fetchWebVisits,
  searchCities,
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

function isCityReady(user: { city?: string; cityGooglePlaceId?: string }) {
  return Boolean(user.city?.trim() && user.cityGooglePlaceId?.trim());
}

function routeFor(pathname: string) {
  if (pathname.startsWith("/place/")) {
    return { kind: "place" as const, id: decodeURIComponent(pathname.slice("/place/".length)) };
  }
  if (pathname === "/registro") return { kind: "register" as const };
  if (pathname === "/entrar") return { kind: "login" as const };
  if (pathname === "/app" || pathname === "/app/") return { kind: "home" as const };
  if (pathname === "/explore" || pathname === "/explore/") return { kind: "explore" as const };
  if (pathname === "/planes" || pathname === "/planes/") return { kind: "plans" as const };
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
    <main className="landing-page">
      <section className="landing-hero">
        <div className="landing-hero-image" aria-hidden="true" />
        <div className="landing-hero-scrim" aria-hidden="true" />
        <LandingHeader />
        <div className="landing-hero-copy">
          <p className="eyebrow eyebrow-light">Tu diario de lugares</p>
          <h1>Salí, descubrí,<br />volvé a tus lugares.</h1>
          <p className="hero-description">
            Guarda dónde estuviste, qué te gustó y qué recomendarías. Tus próximos lugares empiezan después de registrarte.
          </p>
          <PrimaryButton className="hero-cta" onClick={goRegister}>
            Registrarme para ver lugares <Arrow />
          </PrimaryButton>
        </div>
        <div className="hero-scroll-note">Cafés · bares · restaurantes</div>
      </section>

      <section className="landing-intro section-pad">
        <div className="section-kicker">Un diario para salir</div>
        <div className="intro-grid">
          <h2>Cada salida queda en tu diario.</h2>
          <div className="intro-copy">
            <p>
              Guarda dónde estuviste, vuelve a tus notas y descubre tu próxima parada con contexto. La web te abre la puerta; la app guarda la historia.
            </p>
            <button className="text-arrow-link" onClick={goRegister} type="button">
              Registrarme para ver lugares <Arrow />
            </button>
          </div>
        </div>
      </section>

      <section className="landing-steps section-pad">
        <div className="section-kicker">Así se siente FECA</div>
        <div className="steps-grid">
          <FeatureStep index="01" title="Registra cada salida a un lugar" copy="Cafés, bares y restaurantes: anota la visita con nota y estrellas cuando vuelves." image={FALLBACK_IMAGES[0]} />
          <FeatureStep index="02" title="Guarda lo que quieres ir a probar" copy="Arma listas y recorridos para ti o para compartir." image={FALLBACK_IMAGES[1]} />
          <FeatureStep index="03" title="Mira lo que visitan tus amigos" copy="Un feed con visitas y recomendaciones de la gente que sigues." image={FALLBACK_IMAGES[2]} />
        </div>
      </section>

      <section className="landing-app-bridge section-pad">
        <div className="bridge-grid">
          <div className="bridge-content">
            <p className="eyebrow">La experiencia completa</p>
            <h2>Primero registrate.<br />Después, descubrí.</h2>
            <p>
              Elegí tu ciudad para empezar a ver lugares. Cuando salgas, continuá en la app para guardar la visita.
            </p>
            <PrimaryButton className="bridge-cta" onClick={goRegister}>
              Ver lugares con FECA <Arrow />
            </PrimaryButton>
          </div>
          <div className="bridge-image">
            <img alt="Una salida guardada en FECA" src={FALLBACK_IMAGES[2]} />
            <span className="bridge-image-caption">Tu red · tus lugares · tus notas</span>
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

  useEffect(() => {
    if (!session) return;
    navigate(isCityReady(session.user) ? "/app" : "/registro/ciudad");
  }, [session]);

  const handleToken = async (idToken: string) => {
    setLocalError(null);
    clearError();
    try {
      const next = await signInWithGoogle(idToken);
      track("places_unlock_attempt", { isNewUser: !isCityReady(next.user) });
      navigate(isCityReady(next.user) ? "/app" : "/registro/ciudad");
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
      navigate("/app");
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
    <button className="plan-card" onClick={() => openApp(`/group/${encodeURIComponent(group.id)}`)} type="button">
      <div className="plan-card-image"><img alt="" src={image} /><span className="plan-card-symbol">+</span></div>
      <div className="plan-card-body">
        <span className="eyebrow">Plan compartido</span>
        <strong>{group.name}</strong>
        <p>{subtitle}</p>
        <span className="plan-card-link">Abrir en la app <Arrow /></span>
      </div>
    </button>
  );
}

function FriendPlanCard({ plan }: { plan: WebFriendPlan }) {
  const image = FALLBACK_IMAGES[2];
  const next = plan.nextEvent;
  return (
    <button className="plan-card friend-plan-card" onClick={() => openApp(`/group/${encodeURIComponent(plan.id)}`)} type="button">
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
        <button className="button button-primary" onClick={() => openApp("group/new")} type="button">Crear un plan <Arrow /></button>
      </section>
      <section className="plan-intro-card">
        <span className="plan-intro-mark">+</span>
        <div><p className="eyebrow">Organizar una salida</p><h2>Del “algún día” a una fecha concreta.</h2><p>Elegí un lugar, proponé cuándo y sumá a las personas con las que querés compartirlo.</p></div>
        <AppLink onClick={() => openApp("group/new")}>Armarlo en la app <Arrow /></AppLink>
      </section>
      {error ? <EmptyState message={error} /> : null}
      {!error && (
        <>
          <section className="plans-section">
            <div className="section-heading-row"><div><p className="eyebrow">Lo que organizaste</p><h2>Mis planes</h2></div><span className="result-count">{groups.length ? `${groups.length} ${groups.length === 1 ? "plan" : "planes"}` : ""}</span></div>
            {loading ? <div className="plan-grid"><div className="plan-skeleton" /><div className="plan-skeleton" /></div> : groups.length > 0 ? <div className="plan-grid">{groups.map((group) => <PlanCard group={group} key={group.id} />)}</div> : <div className="soft-empty"><strong>Todavía no tenés planes.</strong><p>Creá uno en la app, elegí el lugar y dejá que la salida empiece a tomar forma.</p><AppLink onClick={() => openApp("group/new")}>Crear el primero <Arrow /></AppLink></div>}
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
        <button className="button button-primary" onClick={() => openApp("saved")} type="button">Abrir mis colecciones <Arrow /></button>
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
              <button className="collection-row collection-row-primary" onClick={() => openApp("saved")} type="button"><span className="collection-symbol">◎</span><span><strong>Quiero ir</strong><small>{savedPlaces.length} lugares guardados para una próxima salida.</small></span><span className="collection-arrow">→</span></button>
              {diaries.map((diary) => <CollectionRow diary={diary} key={diary.id} onClick={() => openApp(`/diary/${encodeURIComponent(diary.id)}`)} />)}
              <button className="collection-row collection-row-create" onClick={() => openApp("saved")} type="button"><span className="collection-symbol">+</span><span><strong>Crear una colección</strong><small>Armá una lista con nombre, lugares y un plan para compartir.</small></span><span className="collection-arrow">→</span></button>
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let active = true;
    void fetchPlaceDetail(session.accessToken, id)
      .then((next) => { if (active) { setPlace(next); track("place_detail_view", { placeId: id }); } })
      .catch(() => { if (active) setError("No pudimos abrir este lugar."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, session]);

  if (loading) return <AppShell active="explore"><div className="detail-loading" /></AppShell>;
  if (error || !place) return <AppShell active="explore"><EmptyState message={error || "Lugar no encontrado."} /></AppShell>;

  const hero = place.photos?.[0] || place.photoUrl || FALLBACK_IMAGES[0];
  return (
    <AppShell active="explore">
      <button className="back-link detail-back" onClick={() => navigate("/explore")} type="button">← Volver a explorar</button>
      <article className="place-detail">
        <div className="detail-hero"><img alt="" src={hero} onError={(event) => { event.currentTarget.src = FALLBACK_IMAGES[0]; }} /><div className="detail-hero-overlay" /><div className="detail-hero-copy"><p className="eyebrow eyebrow-light">{place.primaryType === "restaurant" ? "Restaurante" : "Café"}</p><h1>{place.name}</h1><p>{place.address}</p></div></div>
        <div className="detail-body"><div className="detail-facts">{place.openingChip && <span className="fact-pill">{place.openingChip}</span>}{place.rating && <span className="fact-pill">★ {place.rating.toFixed(1)}{place.userRatingCount ? ` · ${place.userRatingCount}` : ""}</span>}</div>{place.editorialSummary && <p className="detail-summary">{place.editorialSummary}</p>}<div className="detail-actions"><button className="button button-dark" onClick={() => openApp(`/place/${encodeURIComponent(id)}`)} type="button">Registrar visita en la app <Arrow /></button>{place.googleMapsUri && <a className="button button-light" href={place.googleMapsUri} rel="noreferrer" target="_blank">Abrir en Maps ↗</a>}</div><div className="detail-note"><span className="detail-note-seal">f</span><p>La web te deja descubrir. Para registrar la visita, guardar una nota o compartirla, continuá en FECA para iPhone.</p></div></div>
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
  if (!session) return <AuthPage mode="register" />;
  if (route.kind === "city") return <CityGate />;
  if (!isCityReady(session.user)) return <CityGate />;
  if (route.kind === "home") return <HomePage />;
  if (route.kind === "explore") return <ExplorePage />;
  if (route.kind === "plans") return <PlansPage />;
  if (route.kind === "saved") return <SavedPage />;
  return <PlaceDetailPage id={route.id} />;
}

export default function App() {
  return <AuthProvider><AppRouter /></AuthProvider>;
}
