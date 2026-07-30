import type { ExpoConfig } from "expo/config";

/**
 * URL scheme que iOS usa para el redirect de OAuth (REVERSED_CLIENT_ID).
 * Debe ser `com.googleusercontent.apps.` + la parte del Client ID iOS antes de `.apps.googleusercontent.com`.
 * Si solo configurás `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, se deduce solo.
 */
function getGoogleIosUrlScheme(): string {
  const explicit = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME?.trim();
  if (explicit) {
    return explicit;
  }
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  if (iosClientId?.endsWith(".apps.googleusercontent.com")) {
    const prefix = iosClientId.replace(/\.apps\.googleusercontent\.com$/i, "");
    return `com.googleusercontent.apps.${prefix}`;
  }
  return "com.googleusercontent.apps.replace-me";
}

const googleIosUrlScheme = getGoogleIosUrlScheme();
const isEasBuild = process.env.EAS_BUILD === "true";
const isProductionBuild =
  isEasBuild && process.env.EAS_BUILD_PROFILE === "production";
const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim() ?? "";

if (
  isEasBuild &&
  googleIosUrlScheme === "com.googleusercontent.apps.replace-me"
) {
  throw new Error(
    "EAS Build: falta EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID (o EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME) " +
      "en el environment del perfil de build. Define las variables en " +
      "expo.dev → Project → Environment variables.",
  );
}

if (isProductionBuild) {
  const required = [
    "EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID",
    "EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID",
    "EXPO_PUBLIC_GOOGLE_PLACES_API_KEY",
    "EXPO_PUBLIC_TERMS_URL",
    "EXPO_PUBLIC_PRIVACY_URL",
  ].filter((name) => !process.env[name]?.trim());

  if (required.length > 0) {
    throw new Error(
      `EAS production: faltan variables obligatorias: ${required.join(", ")}.`,
    );
  }
  const securePublicUrls = [
    ["EXPO_PUBLIC_API_BASE_URL", apiBaseUrl],
    ["EXPO_PUBLIC_TERMS_URL", process.env.EXPO_PUBLIC_TERMS_URL?.trim() ?? ""],
    [
      "EXPO_PUBLIC_PRIVACY_URL",
      process.env.EXPO_PUBLIC_PRIVACY_URL?.trim() ?? "",
    ],
  ] as const;
  const invalidUrls = securePublicUrls
    .filter(([, value]) => !isSafeHttpsUrl(value))
    .map(([name]) => name);
  if (invalidUrls.length > 0) {
    throw new Error(
      `EAS production: deben ser URLs HTTPS válidas: ${invalidUrls.join(", ")}.`,
    );
  }
}

function isSafeHttpsUrl(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname.length > 0 &&
      url.username.length === 0 &&
      url.password.length === 0
    );
  } catch {
    return false;
  }
}

/** Para `getExpoPushTokenAsync` (EAS). Ver https://docs.expo.dev/push-notifications/push-notifications-setup/ */
const easProjectId =
  process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim() ||
  "152f026c-b9b0-4b21-8b59-4bc32a4f53b2";

const config: ExpoConfig = {
  name: "Feca",
  slug: "feca",
  owner: "gianlucafarias",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icons/ios-light.png",
  scheme: "feca",
  userInterfaceStyle: "automatic",
  newArchEnabled: true,
  ios: {
    bundleIdentifier: "com.feca.app",
    supportsTablet: false,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      LSApplicationQueriesSchemes: [
        "instagram",
        "instagram-stories",
      ],
    },
    icon: {
      dark: "./assets/icons/ios-dark.png",
      light: "./assets/icons/ios-light.png",
      tinted: "./assets/icons/ios-tinted.png",
    },
  },
  android: {
    package: "com.feca.app",
    /** `resize` reduce el área útil con el teclado abierto (evita tapar inputs/sugerencias). */
    softwareKeyboardLayoutMode: "resize",
    adaptiveIcon: {
      backgroundColor: "#FCF9F6",
      foregroundImage: "./assets/icons/adaptive-icon.png",
      monochromeImage: "./assets/icons/adaptive-icon.png",
    },
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: "static",
    favicon: "./assets/icons/favicon.png",
  },
  extra: {
    eas: {
      projectId: easProjectId,
    },
  },
  plugins: [
    "expo-router",
    "expo-font",
    "expo-web-browser",
    [
      "expo-build-properties",
      {
        ios: {
          extraPods: [
            { name: "GoogleUtilities", modular_headers: true },
            { name: "RecaptchaInterop", modular_headers: true },
          ],
        },
      },
    ],
    [
      "expo-splash-screen",
      {
        image: "./assets/icons/splash-icon-light.png",
        imageWidth: 200,
        resizeMode: "contain",
        backgroundColor: "#323330",
        dark: {
          image: "./assets/icons/splash-icon-dark.png",
          backgroundColor: "#27272a",
        },
      },
    ],
    [
      "@react-native-google-signin/google-signin",
      {
        iosUrlScheme: googleIosUrlScheme,
      },
    ],
    [
      "expo-location",
      {
        locationWhenInUsePermission:
          "FECA usa tu ubicación para sugerirte lugares y guardar tu ciudad.",
      },
    ],
    "expo-secure-store",
    [
      "expo-notifications",
      {
        defaultChannel: "feca-default",
        icon: "./assets/icons/notification-icon-monochrome.png",
        color: "#595F6A",
      },
    ],
    [
      "expo-image-picker",
      {
        photosPermission:
          "FECA necesita acceso a tu galería para adjuntar fotos a la reseña.",
      },
    ],
    "@react-native-community/datetimepicker",
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
};

export default config;
