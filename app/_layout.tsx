import { ThemeProvider } from "@react-navigation/native";
import { PlusJakartaSans_400Regular } from "@expo-google-fonts/plus-jakarta-sans/400Regular";
import { PlusJakartaSans_500Medium } from "@expo-google-fonts/plus-jakarta-sans/500Medium";
import { PlusJakartaSans_600SemiBold } from "@expo-google-fonts/plus-jakarta-sans/600SemiBold";
import { GoogleSans_500Medium } from "@expo-google-fonts/google-sans/500Medium";
import { Newsreader_400Regular_Italic } from "@expo-google-fonts/newsreader/400Regular_Italic";
import { Newsreader_500Medium_Italic } from "@expo-google-fonts/newsreader/500Medium_Italic";
import { Newsreader_700Bold } from "@expo-google-fonts/newsreader/700Bold";
import { Newsreader_700Bold_Italic } from "@expo-google-fonts/newsreader/700Bold_Italic";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { useExpoPushRegistration } from "@/hooks/use-expo-push-registration";
import { usePushNotificationRouting } from "@/hooks/use-push-notification-routing";
import "@/lib/push/expo-notifications-setup";
import { AuthProvider } from "@/providers/auth-provider";
import { OnboardingProvider } from "@/providers/onboarding-provider";
import { UnreadNotificationsProvider } from "@/providers/unread-notifications-provider";
import { fecaNavigationTheme, fecaTheme } from "@/theme/feca";

const LOCKED_SCROLL_DEFAULTS = {
  alwaysBounceVertical: false,
  bounces: false,
  overScrollMode: "never" as const,
};

function configureLockedScrollDefaults() {
  [ScrollView, FlatList, SectionList].forEach((Component) => {
    const scrollComponent = Component as typeof Component & {
      defaultProps?: Record<string, unknown>;
    };
    scrollComponent.defaultProps = {
      ...scrollComponent.defaultProps,
      ...LOCKED_SCROLL_DEFAULTS,
    };
  });
}

configureLockedScrollDefaults();

function PushNotificationsRuntime() {
  useExpoPushRegistration();
  usePushNotificationRouting();
  return null;
}

SplashScreen.preventAutoHideAsync().catch(() => {
  // noop: splash screen can already be hidden in fast refresh.
});

export default function RootLayout() {
  const [fontsLoaded, fontsError] = useFonts({
    GoogleSans_500Medium,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    Newsreader_400Regular_Italic,
    Newsreader_500Medium_Italic,
    Newsreader_700Bold,
    Newsreader_700Bold_Italic,
  });

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(fecaTheme.colors.background).catch(() => {
      // noop on unsupported platforms.
    });
  }, []);

  useEffect(() => {
    if (fontsLoaded || fontsError) {
      SplashScreen.hideAsync().catch(() => {
        // noop
      });
    }
  }, [fontsError, fontsLoaded]);

  if (!fontsLoaded && !fontsError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider value={fecaNavigationTheme}>
          <AuthProvider>
            <OnboardingProvider>
              <UnreadNotificationsProvider>
                <PushNotificationsRuntime />
                <Stack
                  screenOptions={{
                    headerShown: false,
                    fullScreenGestureEnabled: false,
                    gestureEnabled: false,
                    contentStyle: {
                      backgroundColor: fecaTheme.colors.background,
                    },
                  }}
                >
                <Stack.Screen name="index" />
                <Stack.Screen name="(onboarding)" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen
                  name="visit/new"
                  options={{
                    animation: "slide_from_bottom",
                    gestureEnabled: false,
                    /** Sin “hoja” flotante: evita el hueco superior del sheet en iOS */
                    presentation: "fullScreenModal",
                  }}
                />
                <Stack.Screen
                  name="place/[id]"
                  options={{ animation: "slide_from_right" }}
                />
                <Stack.Screen
                  name="group/[id]"
                  options={{ animation: "slide_from_right" }}
                />
                <Stack.Screen
                  name="group/[id]/chat"
                  options={{ animation: "slide_from_right" }}
                />
                <Stack.Screen
                  name="group/new"
                  options={{
                    animation: "slide_from_bottom",
                    gestureEnabled: false,
                    presentation: "modal",
                  }}
                />
                <Stack.Screen
                  name="friends"
                  options={{ animation: "slide_from_right" }}
                />
                <Stack.Screen
                  name="search"
                  options={{
                    animation: "slide_from_bottom",
                    gestureEnabled: false,
                    presentation: "fullScreenModal",
                  }}
                />
                <Stack.Screen
                  name="notifications"
                  options={{ animation: "slide_from_right" }}
                />
                <Stack.Screen
                  name="diary/[id]"
                  options={{ animation: "slide_from_right" }}
                />
                <Stack.Screen
                  name="diary/new"
                  options={{
                    animation: "slide_from_bottom",
                    gestureEnabled: false,
                    presentation: "modal",
                  }}
                />
                <Stack.Screen
                  name="user/[id]"
                  options={{ animation: "slide_from_right" }}
                />
                <Stack.Screen
                  name="taste"
                  options={{ animation: "slide_from_right" }}
                />
                <Stack.Screen
                  name="outing-preferences"
                  options={{ animation: "slide_from_right" }}
                />
                <Stack.Screen
                  name="profile/edit"
                  options={{ animation: "slide_from_right" }}
                />
                <Stack.Screen
                  name="admin/curations"
                  options={{ animation: "slide_from_right" }}
                />
                <Stack.Screen
                  name="collection/[id]"
                  options={{ animation: "slide_from_right" }}
                />
                <Stack.Screen
                  name="saved"
                  options={{ animation: "slide_from_right" }}
                />
                <Stack.Screen
                  name="discover-swipe"
                  options={{
                    animation: "slide_from_right",
                    headerShown: true,
                    title: "Descubrir",
                    headerBackTitle: "Volver",
                    headerTintColor: fecaTheme.colors.onSurface,
                    headerStyle: { backgroundColor: fecaTheme.colors.background },
                  }}
                />
                </Stack>
                <StatusBar style="dark" />
              </UnreadNotificationsProvider>
            </OnboardingProvider>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={styles.errorScreen}>
      <View style={styles.errorMark}>
        <Text style={styles.errorMarkText}>!</Text>
      </View>
      <Text style={styles.errorTitle}>Algo salió mal</Text>
      <Text style={styles.errorDescription}>
        No pudimos mostrar esta pantalla. Tu información sigue guardada; vuelve a
        intentarlo.
      </Text>
      {__DEV__ ? (
        <Text numberOfLines={4} selectable style={styles.errorDetail}>
          {error.message}
        </Text>
      ) : null}
      <Pressable
        accessibilityHint="Vuelve a cargar la pantalla actual"
        accessibilityRole="button"
        onPress={retry}
        style={({ pressed }) => [
          styles.errorButton,
          pressed && styles.errorButtonPressed,
        ]}
      >
        <Text style={styles.errorButtonLabel}>Volver a intentar</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  errorScreen: {
    alignItems: "center",
    backgroundColor: fecaTheme.colors.background,
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  errorMark: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.pastelPeach,
    borderRadius: fecaTheme.radii.pill,
    height: 56,
    justifyContent: "center",
    marginBottom: fecaTheme.spacing.lg,
    width: 56,
  },
  errorMarkText: {
    color: fecaTheme.colors.danger,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 24,
  },
  errorTitle: {
    color: fecaTheme.colors.onSurface,
    fontFamily: "Newsreader_700Bold",
    fontSize: 32,
    textAlign: "center",
  },
  errorDescription: {
    color: fecaTheme.colors.onSurfaceVariant,
    fontFamily: "PlusJakartaSans_400Regular",
    fontSize: 15,
    lineHeight: 23,
    marginTop: fecaTheme.spacing.sm,
    maxWidth: 360,
    textAlign: "center",
  },
  errorDetail: {
    color: fecaTheme.colors.muted,
    fontFamily: "PlusJakartaSans_400Regular",
    fontSize: 12,
    lineHeight: 18,
    marginTop: fecaTheme.spacing.md,
    maxWidth: 360,
  },
  errorButton: {
    backgroundColor: fecaTheme.colors.primaryDim,
    borderRadius: fecaTheme.radii.pill,
    justifyContent: "center",
    marginTop: fecaTheme.spacing.xl,
    minHeight: 48,
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  errorButtonPressed: {
    opacity: 0.82,
  },
  errorButtonLabel: {
    color: fecaTheme.colors.onPrimary,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 15,
  },
});
