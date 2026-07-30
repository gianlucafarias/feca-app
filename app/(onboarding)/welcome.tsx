import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import LottieView from "lottie-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ImageSourcePropType } from "react-native";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Alert,
  Linking,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GradientButton } from "@/components/ui/gradient-button";
import { PageBackground } from "@/components/ui/page-background";
import { getOnboardingRouteForSession } from "@/lib/auth/onboarding-route";
import { useAuth } from "@/providers/auth-provider";
import { useOnboarding } from "@/providers/onboarding-provider";
import { fecaTheme } from "@/theme/feca";

/** Lienzo único del onboarding (sin gradientes): mismo tono que `PageBackground`. */
const ONBOARDING_CANVAS = fecaTheme.colors.background;

/**
 * Paleta del login, elegida en OKLCH y exportada a sRGB para React Native:
 * ink oklch(0.276 0.007 95.327), muted oklch(0.486 0.012 87.525),
 * accent oklch(0.569 0.204 284.297), accentSoft oklch(0.951 0.026 293.16).
 */
const AUTH_PALETTE = {
  accent: "#6F5BE8",
  accentSoft: "#EFECFF",
  ink: "#292824",
  muted: "#625F58",
} as const;

type SlideDef = {
  step: string;
  kicker: string;
  title: string;
  body: string;
  /** Fondo a pantalla completa por paso. */
  image: ImageSourcePropType;
};

const BLOOMINGO_LOTTIE = require("../../assets/animations/bloomingo.json");
const GOOGLE_MARK_SOURCE = {
  uri: "data:image/png;base64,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",
} as const;

/** Pausa entre el final de un ciclo y el reinicio (solo si no está “Reducir movimiento”). */
const BLOOMINGO_LOOP_PAUSE_MS = 1800;
const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL?.trim() ?? "";
const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL?.trim() ?? "";

async function openLegalDocument(url: string, label: string) {
  if (!url) {
    Alert.alert(label, "Este documento todavía no está configurado.");
    return;
  }
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(label, "No pudimos abrir el documento. Inténtalo de nuevo.");
  }
}

const SLIDES: SlideDef[] = [
  {
    step: "1",
    kicker: "Qué hace FECA",
    title: "Registra cada salida\na un lugar",
    body: "Cafés, bares y restaurantes: anota la visita con nota y estrellas cuando vuelves.",
    image: require("../../assets/images/onboarding/onboarding-1.jpg"),
  },
  {
    step: "2",
    kicker: "Listas",
    title: "Guarda lo que\nquieres ir a probar",
    body: "Arma listas y recorridos para ti o para compartir.",
    image: require("../../assets/images/onboarding/onboarding-2.jpg"),
  },
  {
    step: "3",
    kicker: "Tu red",
    title: "Mira lo que visitan\ntus amigos",
    body: "Un feed con visitas y recomendaciones de la gente que sigues.",
    image: require("../../assets/images/onboarding/onboarding-3.jpg"),
  },
];

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const { width: slideWidth, height: windowHeight } = useWindowDimensions();
  const authHeroSize = Math.max(
    220,
    Math.min(260, slideWidth - fecaTheme.spacing.xxl * 2, windowHeight * 0.3),
  );

  const { clearError, errorMessage, isSigningIn, signInWithGoogle } = useAuth();
  const { resetDraft, updateDraft } = useOnboarding();

  const [stage, setStage] = useState<"slides" | "auth">("slides");
  const [slideIndex, setSlideIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  const scrollRef = useRef<ScrollView>(null);
  const lottieRef = useRef<InstanceType<typeof LottieView> | null>(null);
  const lottiePauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearLottiePauseTimer = useCallback(() => {
    if (lottiePauseTimerRef.current != null) {
      clearTimeout(lottiePauseTimerRef.current);
      lottiePauseTimerRef.current = null;
    }
  }, []);

  const handleBloomingoFinish = useCallback(
    (isCancelled: boolean) => {
      if (reduceMotion || isCancelled) {
        return;
      }
      clearLottiePauseTimer();
      lottiePauseTimerRef.current = setTimeout(() => {
        lottiePauseTimerRef.current = null;
        lottieRef.current?.reset();
        lottieRef.current?.play();
      }, BLOOMINGO_LOOP_PAUSE_MS);
    },
    [clearLottiePauseTimer, reduceMotion],
  );

  useEffect(() => {
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion,
    );
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    return () => {
      clearLottiePauseTimer();
    };
  }, [clearLottiePauseTimer]);

  useEffect(() => {
    if (stage !== "auth") {
      clearLottiePauseTimer();
    }
  }, [clearLottiePauseTimer, stage]);

  const onMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const i = Math.round(x / slideWidth);
    setSlideIndex(Math.min(Math.max(i, 0), SLIDES.length - 1));
  };

  const goNextSlide = () => {
    if (slideIndex < SLIDES.length - 1) {
      scrollRef.current?.scrollTo({
        x: slideWidth * (slideIndex + 1),
        animated: true,
      });
    } else {
      setStage("auth");
    }
  };

  const handleGoogleSignIn = async () => {
    clearError();
    resetDraft();

    try {
      const result = await signInWithGoogle();

      if (!result) {
        return;
      }

      const { isNewUser, session } = result;

      const fallbackUsername =
        session.user.username ||
        session.user.email.split("@")[0] ||
        session.user.displayName;

      updateDraft({
        city: session.user.city ?? "",
        displayName: session.user.displayName,
        lat: session.user.lat,
        lng: session.user.lng,
        username: fallbackUsername,
      });

      const nextRoute = isNewUser
        ? "/(onboarding)/username"
        : (getOnboardingRouteForSession(session) ?? "/(tabs)");

      if (isNewUser && nextRoute.includes("username")) {
        router.push(nextRoute);
      } else {
        router.replace(nextRoute);
      }
    } catch {
      // error state is already handled by the auth provider.
    }
  };

  const slideFooterReserve =
    insets.bottom + fecaTheme.spacing.xl * 2 + 54 + fecaTheme.spacing.lg + 12;

  return (
    <PageBackground>
      <View
        style={[
          styles.root,
          stage === "slides" ? styles.rootSlides : { paddingTop: insets.top + 6 },
        ]}
      >
        {stage === "slides" ? (
          <View style={[styles.slidesShell, { height: windowHeight }]}>
            <ScrollView
              alwaysBounceVertical={false}
              bounces={false}
              overScrollMode="never"
              ref={scrollRef}
              decelerationRate="fast"
              horizontal
              onMomentumScrollEnd={onMomentumScrollEnd}
              pagingEnabled
              scrollEventThrottle={16}
              showsHorizontalScrollIndicator={false}
              style={{ height: windowHeight }}
            >
              {SLIDES.map((slide) => (
                <View
                  key={slide.step}
                  style={[styles.slidePageBleed, { height: windowHeight, width: slideWidth }]}
                >
                  <Image
                    accessibilityIgnoresInvertColors
                    contentFit="cover"
                    source={slide.image}
                    style={[
                      StyleSheet.absoluteFillObject,
                      fecaTheme.outlines.photoOnLightUi,
                      { height: windowHeight, width: slideWidth },
                    ]}
                    transition={220}
                  />
                  <LinearGradient
                    colors={[
                      "transparent",
                      "rgba(0,0,0,0.18)",
                      "rgba(0,0,0,0.62)",
                    ]}
                    locations={[0, 0.42, 1]}
                    pointerEvents="none"
                    style={styles.slideBottomGradient}
                  />
                  <View
                    pointerEvents="box-none"
                    style={[styles.slideBottomAnchor, { paddingBottom: slideFooterReserve }]}
                  >
                    <Text style={styles.slideTitleOnImage}>{slide.title}</Text>
                    <Text style={styles.slideBodyOnImage}>{slide.body}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>

            <View
              pointerEvents="box-none"
              style={[styles.slidesTopChrome, { paddingTop: insets.top + 8 }]}
            >
              <View style={styles.topBar}>
                <Text style={styles.slideWordmark}>feca</Text>
                <Pressable
                  accessibilityHint="Pasa directo a iniciar sesión con Google"
                  accessibilityLabel="Ir al inicio de sesión"
                  accessibilityRole="button"
                  hitSlop={12}
                  onPress={() => setStage("auth")}
                  style={({ pressed }) => [
                    styles.skipHit,
                    pressed && styles.skipPressedLight,
                  ]}
                >
                  <Text style={styles.slideSkipLabel}>Saltar</Text>
                </Pressable>
              </View>
             
            </View>

            <View
              style={[
                styles.footerOnImage,
                { paddingBottom: Math.max(insets.bottom, 20) },
              ]}
            >
              <View style={styles.dots}>
                {SLIDES.map((_, i) => (
                  <View
                    key={String(i)}
                    style={[
                      styles.dot,
                      i === slideIndex ? styles.dotOnImageActive : styles.dotOnImageIdle,
                    ]}
                  />
                ))}
              </View>
              <Pressable
                accessibilityHint={
                  slideIndex === SLIDES.length - 1
                    ? "Abre la pantalla para entrar con Google"
                    : "Pasa a la siguiente pantalla del recorrido"
                }
                accessibilityLabel={
                  slideIndex === SLIDES.length - 1 ? "Comenzar" : "Siguiente pantalla"
                }
                accessibilityRole="button"
                onPress={goNextSlide}
                style={({ pressed }) => [
                  styles.ctaMain,
                  pressed ? styles.slideCtaPressed : styles.slideCtaFill,
                ]}
              >
                <View style={styles.ctaInner}>
                  <Text style={styles.slideCtaLabel}>
                    {slideIndex === SLIDES.length - 1 ? "Comenzar" : "Siguiente"}
                  </Text>
                  <Ionicons
                    color={fecaTheme.colors.primary}
                    name="arrow-forward"
                    size={18}
                    style={styles.slideCtaArrow}
                  />
                </View>
              </Pressable>
            </View>
          </View>
        ) : (
          <Animated.View
            entering={FadeIn.duration(380)}
            style={[styles.authOuter, { backgroundColor: ONBOARDING_CANVAS }]}
          >
            <View style={styles.authTopBar}>
              <Pressable
                accessibilityHint="Vuelve al recorrido de tres pantallas"
                accessibilityLabel="Volver al recorrido"
                accessibilityRole="button"
                onPress={() => setStage("slides")}
                style={({ pressed }) => [
                  styles.authBackButton,
                  pressed && styles.authBackButtonPressed,
                ]}
              >
                <Ionicons
                  color={AUTH_PALETTE.accent}
                  name="chevron-back"
                  size={20}
                  style={styles.authBackIcon}
                />
                <Text style={styles.authBackLabel}>Volver</Text>
              </Pressable>
            </View>

            <ScrollView
              alwaysBounceVertical={false}
              bounces={false}
              contentContainerStyle={[
                styles.authColumn,
                { paddingBottom: insets.bottom + fecaTheme.spacing.lg },
              ]}
              overScrollMode="never"
              showsVerticalScrollIndicator={false}
            >
              <Animated.View
                entering={FadeIn.duration(400).delay(20)}
                style={styles.authHeroLogoWrap}
              >
                <Text accessibilityRole="header" style={styles.authHeroWordmark}>
                  feca
                </Text>
              </Animated.View>

              <Animated.View
                entering={FadeInDown.duration(420).delay(40)}
                style={[
                  styles.authLottieWrap,
                  { height: authHeroSize, width: authHeroSize },
                ]}
              >
                <View pointerEvents="none" style={styles.authLottieHalo} />
                <LottieView
                  ref={lottieRef}
                  autoPlay={!reduceMotion}
                  loop={false}
                  onAnimationFinish={handleBloomingoFinish}
                  progress={reduceMotion ? 0 : undefined}
                  resizeMode="contain"
                  source={BLOOMINGO_LOTTIE}
                  style={styles.authLottie}
                />
              </Animated.View>

              <Animated.View
                entering={FadeIn.duration(360).delay(100)}
                style={styles.authCopyWrap}
              >
                <Text accessibilityRole="header" style={styles.authLoginTitle}>
                  Tu diario de lugares empieza aquí
                </Text>
                <Text style={styles.authLoginBody}>
                  Guarda dónde estuviste, qué te gustó y qué recomendarías.
                </Text>
              </Animated.View>

              <Animated.View
                entering={FadeIn.duration(360).delay(160)}
                style={styles.authActionsStack}
              >
                <GradientButton
                  accessibilityHint="Abre Google para iniciar sesión en FECA"
                  accessibilityLabel="Continuar con Google"
                  accessibilityRole="button"
                  disabled={isSigningIn}
                  label={isSigningIn ? "Conectando…" : "Continuar con Google"}
                  labelStyle={styles.googleAuthLabel}
                  leading={
                    isSigningIn ? (
                      <ActivityIndicator
                        color={fecaTheme.colors.onSurfaceVariant}
                        size="small"
                      />
                    ) : (
                      <Image
                        accessibilityIgnoresInvertColors
                        contentFit="contain"
                        source={GOOGLE_MARK_SOURCE}
                        style={styles.googleMarkImage}
                      />
                    )
                  }
                  onPress={() => {
                    void handleGoogleSignIn();
                  }}
                />

                {errorMessage ? (
                  <View accessibilityRole="alert" style={styles.errorBanner}>
                    <Text style={styles.errorText}>{errorMessage}</Text>
                  </View>
                ) : null}

                <Text style={styles.loginHint}>
                  Al continuar, aceptas nuestros{" "}
                  <Text
                    accessibilityRole="link"
                    onPress={() => void openLegalDocument(TERMS_URL, "Términos y condiciones")}
                    style={styles.loginHintLink}
                  >
                    Términos y condiciones
                  </Text>{" "}
                  y la{" "}
                  <Text
                    accessibilityRole="link"
                    onPress={() => void openLegalDocument(PRIVACY_URL, "Política de privacidad")}
                    style={styles.loginHintLink}
                  >
                    Política de privacidad
                  </Text>
                  .
                </Text>
              </Animated.View>
            </ScrollView>
          </Animated.View>
        )}
      </View>
    </PageBackground>
  );
}

const textShadowOnImage = {
  textShadowColor: "rgba(0,0,0,0.45)",
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 10,
} as const;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  rootSlides: {
    flex: 1,
    paddingTop: 0,
  },
  slidesShell: {
    flex: 1,
    position: "relative",
  },
  slidePageBleed: {
    backgroundColor: "#000",
    overflow: "hidden",
  },
  /** Oscurece suavemente la foto en la parte baja para legibilidad del copy. */
  slideBottomGradient: {
    bottom: 0,
    height: "52%",
    left: 0,
    position: "absolute",
    right: 0,
  },
  slideBottomAnchor: {
    bottom: 0,
    justifyContent: "flex-end",
    left: 0,
    paddingHorizontal: fecaTheme.spacing.lg,
    position: "absolute",
    right: 0,
  },
  slideTitleOnImage: {
    color: "#fff",
    fontFamily: "Newsreader_700Bold",
    fontSize: 34,
    letterSpacing: -0.55,
    lineHeight: 38,
    marginBottom: fecaTheme.spacing.sm,
    ...textShadowOnImage,
  },
  slideBodyOnImage: {
    color: "rgba(255,255,255,0.92)",
    fontFamily: "PlusJakartaSans_400Regular",
    fontSize: 17,
    lineHeight: 26,
    maxWidth: 400,
    ...textShadowOnImage,
  },
  slidesTopChrome: {
    left: 0,
    overflow: "visible",
    paddingHorizontal: fecaTheme.spacing.lg,
    position: "absolute",
    right: 0,
    top: 0,
    zIndex: 20,
  },
  slideWordmark: {
    ...fecaTheme.typography.logo,
    color: "#fff",
    fontSize: 26,
    includeFontPadding: false,
    lineHeight: 34,
    paddingLeft: fecaTheme.spacing.md,
    paddingRight: fecaTheme.spacing.xs,
    paddingVertical: 2,
    ...textShadowOnImage,
  },
  slideSkipLabel: {
    color: "#fff",
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 13,
    lineHeight: 18,
    ...textShadowOnImage,
  },
  slideKickerOnImage: {
    color: "#fff",
    fontFamily: "Newsreader_500Medium_Italic",
    fontSize: 15,
    letterSpacing: 0.2,
    marginTop: fecaTheme.spacing.sm,
    ...textShadowOnImage,
  },
  footerOnImage: {
    bottom: 0,
    gap: fecaTheme.spacing.lg,
    left: 0,
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingTop: fecaTheme.spacing.lg,
    position: "absolute",
    right: 0,
    zIndex: 20,
  },
  dotOnImageIdle: {
    backgroundColor: "rgba(255,255,255,0.35)",
    width: 6,
  },
  dotOnImageActive: {
    backgroundColor: "#fff",
    width: 28,
  },
  slideCtaFill: {
    backgroundColor: "#fff",
  },
  slideCtaPressed: {
    backgroundColor: "rgba(255,255,255,0.88)",
    transform: [{ scale: fecaTheme.interaction.pressScale }],
  },
  slideCtaLabel: {
    color: fecaTheme.colors.primary,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 16,
    includeFontPadding: false,
    lineHeight: 20,
  },
  /** Alineación óptica con el texto (Ionicons suele quedar ~1–2px alto). */
  slideCtaArrow: {
    marginTop: 2,
  },
  skipPressedLight: {
    opacity: 0.55,
  },
  topBar: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    overflow: "visible",
    paddingBottom: fecaTheme.spacing.sm,
  },
  /** Login: navegación convencional de iOS, alineada con el contenido. */
  authTopBar: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "flex-start",
    paddingHorizontal: fecaTheme.spacing.lg,
  },
  authBackButton: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.xxs,
    minHeight: 44,
    minWidth: 72,
  },
  authBackButtonPressed: {
    opacity: 0.72,
    transform: [{ scale: fecaTheme.interaction.pressScale }],
  },
  /** Ionicons reserva aire a la izquierda; compensa el punto visual del chevron. */
  authBackIcon: {
    marginLeft: -4,
  },
  authBackLabel: {
    ...fecaTheme.typography.bodyStrong,
    color: AUTH_PALETTE.accent,
    fontSize: 15,
    lineHeight: 20,
  },
  authHeroLogoWrap: {
    alignItems: "center",
    alignSelf: "stretch",
    marginBottom: fecaTheme.spacing.xs,
    overflow: "visible",
    paddingHorizontal: fecaTheme.spacing.xs,
  },
  /** Marca principal del login; padding extra evita que la «f» itálica quede recortada. */
  authHeroWordmark: {
    ...fecaTheme.typography.logo,
    color: AUTH_PALETTE.ink,
    fontSize: 40,
    includeFontPadding: false,
    lineHeight: 48,
    paddingLeft: fecaTheme.spacing.md,
    paddingRight: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.xxs,
    textAlign: "center",
  },
  skipHit: {
    paddingHorizontal: fecaTheme.spacing.xs,
    paddingVertical: fecaTheme.spacing.xs,
  },
  skipPressed: {
    opacity: 0.55,
  },
  skipLabel: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    fontFamily: "PlusJakartaSans_600SemiBold",
  },
  dots: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
  },
  dot: {
    borderRadius: fecaTheme.radii.pill,
    height: 5,
  },
  ctaMain: {
    borderRadius: fecaTheme.radii.pill,
    overflow: "hidden",
  },
  ctaMainFill: {
    backgroundColor: fecaTheme.colors.primary,
  },
  ctaMainPressedFill: {
    backgroundColor: fecaTheme.colors.primaryDim,
    transform: [{ scale: fecaTheme.interaction.pressScale }],
  },
  ctaInner: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    justifyContent: "center",
    minHeight: 54,
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  ctaMainLabel: {
    color: fecaTheme.colors.onPrimary,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 16,
  },
  authOuter: {
    flex: 1,
  },
  authColumn: {
    flexGrow: 1,
    minHeight: 0,
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingTop: 0,
  },
  /** La mascota es el único hero; el halo retoma su violeta sin teñir todo el lienzo. */
  authLottieWrap: {
    alignItems: "center",
    alignSelf: "center",
    justifyContent: "center",
    position: "relative",
  },
  authLottieHalo: {
    backgroundColor: AUTH_PALETTE.accentSoft,
    borderRadius: fecaTheme.radii.pill,
    height: "78%",
    left: "11%",
    position: "absolute",
    top: "11%",
    width: "78%",
  },
  authLottie: {
    height: "100%",
    width: "100%",
  },
  authCopyWrap: {
    alignItems: "center",
    gap: 10,
    marginBottom: fecaTheme.spacing.lg,
    marginTop: fecaTheme.spacing.xs,
  },
  authLoginTitle: {
    color: AUTH_PALETTE.ink,
    fontFamily: "Newsreader_700Bold",
    fontSize: 32,
    includeFontPadding: false,
    letterSpacing: -0.45,
    lineHeight: 36,
    maxWidth: 320,
    textAlign: "center",
  },
  authLoginBody: {
    color: AUTH_PALETTE.muted,
    fontFamily: "PlusJakartaSans_400Regular",
    fontSize: 16,
    lineHeight: 24,
    maxWidth: 328,
    textAlign: "center",
  },
  authActionsStack: {
    alignSelf: "stretch",
    gap: fecaTheme.spacing.sm,
  },
  googleMarkImage: {
    height: 20,
    width: 20,
  },
  googleAuthLabel: {
    fontFamily: "GoogleSans_500Medium",
    fontSize: 14,
    letterSpacing: 0,
    lineHeight: 20,
  },
  loginHint: {
    color: AUTH_PALETTE.muted,
    fontFamily: "PlusJakartaSans_500Medium",
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: fecaTheme.spacing.md,
    textAlign: "center",
  },
  loginHintLink: {
    color: AUTH_PALETTE.ink,
    fontFamily: "PlusJakartaSans_600SemiBold",
    textDecorationLine: "underline",
  },
  errorBanner: {
    alignSelf: "stretch",
    backgroundColor: fecaTheme.colors.overlay,
    borderRadius: fecaTheme.radii.md,
    marginTop: fecaTheme.spacing.xs,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  errorText: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.secondaryDim,
    textAlign: "left",
  },
});
