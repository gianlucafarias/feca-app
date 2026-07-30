import { Redirect, router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { UserFollowRow } from "@/components/cards/user-follow-row";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { GradientButton } from "@/components/ui/gradient-button";
import { TextLinkButton } from "@/components/ui/text-link-button";
import { useOnboardingBack } from "@/hooks/use-onboarding-back";
import { fetchOnboardingSuggestedUsers } from "@/lib/api/onboarding";
import { followUser, unfollowUser } from "@/lib/api/follow";
import { fetchMyFollowing } from "@/lib/api/friends";
import { mapApiUserPublicToUser } from "@/lib/feca/map-api-user";
import { useAuth } from "@/providers/auth-provider";
import { fecaTheme } from "@/theme/feca";
import type { ApiUserPublic } from "@/types/api";

const SEPARATOR_H = fecaTheme.spacing.lg;

export default function OnboardingFollowSuggestionsScreen() {
  const { session, finishExtendedOnboarding, syncMeFromServer } = useAuth();
  const goBack = useOnboardingBack();
  const [users, setUsers] = useState<ApiUserPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const followingIdsRef = useRef(followingIds);
  followingIdsRef.current = followingIds;
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!session?.accessToken) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    void fetchOnboardingSuggestedUsers(session.accessToken, {
      limit: 6,
      cityGooglePlaceId: session.user.cityGooglePlaceId ?? undefined,
    })
      .then((res) => {
        if (!cancelled) {
          const filtered = res.users.filter((u) => u.id !== session.user.id);
          setUsers(filtered);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setLoadError(e instanceof Error ? e.message : "No se pudo cargar la lista");
          setUsers([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [session?.accessToken, session?.user.cityGooglePlaceId, session?.user.id]);

  useEffect(() => {
    const token = session?.accessToken;
    if (!token) {
      setFollowingIds(new Set());
      return;
    }
    let cancelled = false;
    void fetchMyFollowing(token, { limit: 200 })
      .then((res) => {
        if (!cancelled) {
          setFollowingIds(new Set(res.users.map((u) => u.id)));
        }
      })
      .catch(() => {
        // Mantener estado local si falla la red.
      });
    return () => {
      cancelled = true;
    };
  }, [session?.accessToken]);

  const handleToggleFollow = useCallback(
    async (apiUser: ApiUserPublic) => {
      if (!session?.accessToken) {
        return;
      }
      const userId = apiUser.id;
      const currentlyFollowing = followingIdsRef.current.has(userId);
      setBusyUserId(userId);
      try {
        if (currentlyFollowing) {
          const ok = await unfollowUser(userId, session.accessToken);
          if (ok) {
            setFollowingIds((prev) => {
              const next = new Set(prev);
              next.delete(userId);
              return next;
            });
          }
        } else {
          const ok = await followUser(userId, session.accessToken);
          if (ok) {
            setFollowingIds((prev) => new Set(prev).add(userId));
          }
        }
      } catch {
        // Reintentable desde la fila
      } finally {
        setBusyUserId(null);
      }
    },
    [session?.accessToken],
  );

  const exitToApp = useCallback(async () => {
    await finishExtendedOnboarding();
    await syncMeFromServer();
    router.replace("/(tabs)");
  }, [finishExtendedOnboarding, syncMeFromServer]);

  if (!session?.accessToken) {
    return <Redirect href="/(onboarding)/welcome" />;
  }

  return (
    <OnboardingShell
      onBack={goBack}
      scrollable={false}
      subtitle="Es opcional. Toca la fila para ver el perfil o el botón para seguir o dejar de seguir."
      title="Sigue a quien quieras"
      footer={
        <>
          <TextLinkButton label="Saltar por ahora" onPress={() => void exitToApp()} />
          <GradientButton label="Listo" onPress={() => void exitToApp()} />
        </>
      }
    >
      <View style={styles.listWrap}>
        {loading ? (
          <ActivityIndicator color={fecaTheme.colors.primary} style={styles.loader} />
        ) : null}
        {loadError ? (
          <Text style={styles.warn}>
            No pudimos cargar sugerencias. Puedes saltar y buscar gente después en Buscar.
          </Text>
        ) : null}
        <FlatList<ApiUserPublic>
          alwaysBounceVertical={false}
          bounces={false}
          overScrollMode="never"
          contentContainerStyle={styles.listContent}
          data={users}
          ItemSeparatorComponent={() => <View style={{ height: SEPARATOR_H }} />}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const user = mapApiUserPublicToUser(item);
            const isFollowing = followingIds.has(item.id);
            return (
              <UserFollowRow
                busy={busyUserId === item.id}
                isFollowing={isFollowing}
                onPressUser={() => router.push(`/user/${item.id}`)}
                onToggleFollow={() => void handleToggleFollow(item)}
                user={user}
              />
            );
          }}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  listWrap: {
    flex: 1,
    minHeight: 0,
  },
  listContent: {
    flexGrow: 1,
    paddingBottom: fecaTheme.spacing.md,
  },
  loader: {
    marginBottom: fecaTheme.spacing.sm,
  },
  warn: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.secondary,
    marginBottom: fecaTheme.spacing.md,
  },
});
