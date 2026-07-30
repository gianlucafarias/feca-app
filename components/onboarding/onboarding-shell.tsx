import Ionicons from "@expo/vector-icons/Ionicons";
import type { ReactNode } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { OnboardingProgressBar } from "@/components/ui/onboarding-progress-bar";
import { PageBackground } from "@/components/ui/page-background";
import { fecaTheme } from "@/theme/feca";

type OnboardingShellProps = {
  title?: string;
  subtitle?: string;
  kicker?: string;
  onBack?: () => void;
  children: ReactNode;
  footer?: ReactNode;
  showProgress?: boolean;
  /** Si el hijo ya trae su propio ScrollView (p. ej. wizard o lista larga). */
  scrollable?: boolean;
  /** Sin título grande del shell; solo progreso + contenido (wizard). */
  bare?: boolean;
};

export function OnboardingShell({
  title,
  subtitle,
  kicker,
  onBack,
  children,
  footer,
  showProgress = true,
  scrollable = true,
  bare = false,
}: OnboardingShellProps) {
  const insets = useSafeAreaInsets();

  const headerBlock =
    !bare && (kicker || title || subtitle) ? (
      <View style={styles.header}>
        {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
        {title ? <Text style={styles.title}>{title}</Text> : null}
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    ) : null;

  const footerBlock = footer ? <View style={styles.footerInScroll}>{footer}</View> : null;

  const scrollContent = (
    <>
      {showProgress ? <OnboardingProgressBar /> : null}
      {headerBlock}
      {children}
      {scrollable ? footerBlock : null}
    </>
  );

  const body = scrollable ? (
    <ScrollView
      alwaysBounceVertical={false}
      bounces={false}
      overScrollMode="never"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={[
        styles.scrollContent,
        { paddingBottom: Math.max(insets.bottom, fecaTheme.spacing.lg) },
      ]}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      style={styles.scroll}
    >
      {scrollContent}
    </ScrollView>
  ) : (
    <View style={styles.children}>{scrollContent}</View>
  );

  return (
    <PageBackground>
      <View style={styles.flex}>
        <View style={[styles.topBar, { paddingTop: insets.top + 6 }]}>
          {onBack ? (
            <Pressable
              accessibilityLabel="Volver"
              accessibilityRole="button"
              hitSlop={12}
              onPress={onBack}
              style={({ pressed }) => [styles.backBtn, pressed && styles.backPressed]}
            >
              <Ionicons color={fecaTheme.colors.onSurface} name="chevron-back" size={22} />
            </Pressable>
          ) : (
            <View style={styles.backPlaceholder} />
          )}
        </View>

        <View style={styles.body}>{body}</View>

        {!scrollable && footer ? (
          <View
            style={[
              styles.footerDocked,
              { paddingBottom: Math.max(insets.bottom, fecaTheme.spacing.md) },
            ]}
          >
            {footer}
          </View>
        ) : null}
      </View>
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  topBar: {
    paddingBottom: fecaTheme.spacing.xs,
    paddingHorizontal: fecaTheme.spacing.lg,
  },
  backBtn: {
    alignItems: "center",
    backgroundColor: fecaTheme.colors.surfaceBright,
    borderColor: "rgba(50, 51, 48, 0.1)",
    borderRadius: fecaTheme.radii.pill,
    borderWidth: 1,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  backPressed: {
    opacity: 0.75,
    transform: [{ scale: fecaTheme.interaction.pressScale }],
  },
  backPlaceholder: {
    height: 40,
    width: 40,
  },
  body: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: fecaTheme.spacing.xl,
    paddingTop: fecaTheme.spacing.xs,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    gap: fecaTheme.spacing.lg,
  },
  header: {
    gap: fecaTheme.spacing.sm,
  },
  kicker: {
    color: fecaTheme.colors.muted,
    fontFamily: "Newsreader_500Medium_Italic",
    fontSize: 15,
    letterSpacing: 0.2,
  },
  title: {
    color: fecaTheme.colors.onSurface,
    fontFamily: "Newsreader_700Bold",
    fontSize: 34,
    letterSpacing: -0.45,
    lineHeight: 38,
  },
  subtitle: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.onSurfaceVariant,
    fontSize: 17,
    lineHeight: 26,
    maxWidth: 400,
  },
  children: {
    flex: 1,
    gap: fecaTheme.spacing.lg,
    minHeight: 0,
  },
  footerInScroll: {
    gap: fecaTheme.spacing.sm,
    marginTop: fecaTheme.spacing.md,
    paddingTop: fecaTheme.spacing.lg,
    ...Platform.select({
      ios: {
        borderTopColor: "rgba(50, 51, 48, 0.12)",
        borderTopWidth: StyleSheet.hairlineWidth,
      },
      default: {},
    }),
  },
  footerDocked: {
    backgroundColor: fecaTheme.colors.background,
    borderTopColor: "rgba(50, 51, 48, 0.12)",
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: fecaTheme.spacing.sm,
    paddingHorizontal: fecaTheme.spacing.xl,
    paddingTop: fecaTheme.spacing.md,
  },
});
