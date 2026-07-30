import Ionicons from "@expo/vector-icons/Ionicons";
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { FriendRow } from "@/components/cards/friend-row";
import { FormField } from "@/components/ui/form-field";
import { GradientButton } from "@/components/ui/gradient-button";
import { TextLinkButton } from "@/components/ui/text-link-button";
import { useKeyboardBottomInset } from "@/hooks/use-keyboard-bottom-inset";
import { fetchMyFriends } from "@/lib/api/friends";
import { mapApiUserPublicToUser } from "@/lib/feca/map-api-user";
import { filterUsersBySearchQuery } from "@/lib/feca/user-search-query";
import { fecaTheme } from "@/theme/feca";
import type { User } from "@/types/feca";

type InviteFriendsSheetProps = {
  visible: boolean;
  onClose: () => void;
  accessToken: string | undefined;
  /** Ids de usuarios que ya están en el plan (para excluirlos del listado). */
  existingMemberIds: string[];
  busy: boolean;
  onConfirm: (memberIds: string[]) => void;
};

/** Sheet para invitar amigos al plan, con búsqueda y selección múltiple. */
export function InviteFriendsSheet({
  visible,
  onClose,
  accessToken,
  existingMemberIds,
  busy,
  onConfirm,
}: InviteFriendsSheetProps) {
  const { height: winH } = useWindowDimensions();
  const keyboardInset = useKeyboardBottomInset();
  const windowHeight = Math.max(
    winH,
    Dimensions.get("window").height,
    Dimensions.get("screen").height * 0.4,
    480,
  );

  const [friends, setFriends] = useState<User[]>([]);
  const [search, setSearch] = useState("");
  const [selection, setSelection] = useState<string[]>([]);

  useEffect(() => {
    if (visible) return;
    setSearch("");
    setSelection([]);
  }, [visible]);

  const loadFriends = useCallback(
    async (serverQuery?: string) => {
      if (!accessToken) {
        setFriends([]);
        return;
      }
      try {
        const res = await fetchMyFriends(accessToken, {
          limit: 50,
          ...(serverQuery && serverQuery.length >= 2
            ? { q: serverQuery }
            : {}),
        });
        setFriends(res.friends.map(mapApiUserPublicToUser));
      } catch {
        setFriends([]);
      }
    },
    [accessToken],
  );

  useEffect(() => {
    if (!accessToken || !visible) {
      return;
    }
    const raw = search.trim();
    if (raw.length >= 2) {
      const t = setTimeout(() => {
        void loadFriends(raw);
      }, 300);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      void loadFriends(undefined);
    }, 0);
    return () => clearTimeout(t);
  }, [accessToken, visible, search, loadFriends]);

  const memberIdSet = useMemo(
    () => new Set(existingMemberIds.map((memberId) => memberId.trim())),
    [existingMemberIds],
  );

  const friendsNotInGroup = useMemo(
    () => friends.filter((f) => !memberIdSet.has(String(f.id).trim())),
    [friends, memberIdSet],
  );

  const deferredSearch = useDeferredValue(search);
  const filteredFriends = useMemo(() => {
    const raw = deferredSearch.trim();
    if (raw.length >= 2) {
      return friendsNotInGroup;
    }
    return filterUsersBySearchQuery(friendsNotInGroup, raw);
  }, [deferredSearch, friendsNotInGroup]);

  const toggleFriend = (userId: string) => {
    setSelection((prev) =>
      prev.includes(userId)
        ? prev.filter((x) => x !== userId)
        : [...prev, userId],
    );
  };

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable onPress={onClose} style={styles.backdrop} />
        <View
          style={[
            styles.sheet,
            keyboardInset > 0
              ? {
                  marginBottom: keyboardInset,
                  maxHeight: Math.min(
                    windowHeight * 0.88,
                    windowHeight - keyboardInset - fecaTheme.spacing.lg,
                  ),
                }
              : null,
          ]}
        >
          <View style={styles.sheetHeader}>
            <Pressable onPress={onClose} style={styles.headerBtn}>
              <Ionicons color={fecaTheme.colors.onSurface} name="close" size={20} />
            </Pressable>
            <Text style={styles.sheetTitle}>Invitar amigos</Text>
            <View style={styles.headerBtn} />
          </View>
          <Text style={styles.subtitle}>
            Elige a quiénes quieres sumar a este plan. También puedes compartir el
            código desde el botón compartir. Algunas personas solo aceptan
            invitaciones de usuarios que siguen: en ese caso la invitación puede
            fallar si no te siguen.
          </Text>
          <View style={styles.formPad}>
            <FormField
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setSearch}
              placeholder="Buscar amigo..."
              value={search}
            />
          </View>
          <ScrollView
            alwaysBounceVertical={false}
            bounces={false}
            overScrollMode="never"
            contentContainerStyle={
              keyboardInset > 0
                ? {
                    paddingBottom: keyboardInset + fecaTheme.spacing.md,
                  }
                : undefined
            }
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={[
              styles.list,
              keyboardInset > 0
                ? {
                    maxHeight: Math.max(
                      160,
                      Math.min(
                        340,
                        windowHeight - keyboardInset - 220,
                      ),
                    ),
                  }
                : null,
            ]}
          >
            {filteredFriends.length === 0 ? (
              <Text style={styles.empty}>
                {friendsNotInGroup.length === 0
                  ? friends.length === 0
                    ? "No tienes amigos para invitar todavía. Encuentra gente en la pestaña Explorar o invita con el código del plan."
                    : "Todos tus amigos ya están en este plan."
                  : "No hay coincidencias con la búsqueda."}
              </Text>
            ) : (
              filteredFriends.map((friend) => (
                <FriendRow
                  key={friend.id}
                  mode="picker"
                  onPress={() => toggleFriend(friend.id)}
                  selected={selection.includes(friend.id)}
                  user={friend}
                />
              ))
            )}
          </ScrollView>
          <View style={styles.actions}>
            <GradientButton
              disabled={selection.length === 0 || busy}
              label={
                busy
                  ? "Enviando…"
                  : selection.length === 0
                    ? "Elige al menos una persona"
                    : `Invitar (${selection.length})`
              }
              onPress={() => onConfirm(selection)}
            />
            <TextLinkButton label="Cerrar" onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: fecaTheme.colors.scrim,
  },
  sheet: {
    backgroundColor: fecaTheme.surfaces.lowest,
    borderTopLeftRadius: fecaTheme.radii.xl,
    borderTopRightRadius: fecaTheme.radii.xl,
    maxHeight: "88%",
    paddingBottom: fecaTheme.spacing.xl,
    paddingTop: fecaTheme.spacing.lg,
    ...fecaTheme.elevation.floating,
  },
  sheetHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  sheetTitle: {
    ...fecaTheme.typography.title,
    color: fecaTheme.colors.onSurface,
  },
  headerBtn: {
    alignItems: "center",
    height: 32,
    justifyContent: "center",
    width: 32,
  },
  subtitle: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: fecaTheme.spacing.sm,
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  formPad: {
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  list: {
    flexGrow: 0,
    maxHeight: 340,
    paddingHorizontal: fecaTheme.spacing.xl,
  },
  empty: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    fontSize: 14,
    lineHeight: 20,
    paddingVertical: fecaTheme.spacing.lg,
  },
  actions: {
    gap: fecaTheme.spacing.md,
    marginTop: fecaTheme.spacing.lg,
    paddingHorizontal: fecaTheme.spacing.xl,
  },
});
