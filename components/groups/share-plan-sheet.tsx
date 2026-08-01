import Ionicons from "@expo/vector-icons/Ionicons";
import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import { Modal, Pressable, Share, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { fecaTheme } from "@/theme/feca";

type SharePlanSheetProps = {
  visible: boolean;
  onClose: () => void;
  inviteCode: string | null;
  inviteLink: string | null;
};

/** Sheet con el código e invitación por link del plan. */
export function SharePlanSheet({
  visible,
  onClose,
  inviteCode,
  inviteLink,
}: SharePlanSheetProps) {
  const insets = useSafeAreaInsets();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!inviteLink) return;
    await Clipboard.setStringAsync(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    if (!inviteLink) return;
    try {
      await Share.share({
        message: `Sumate a mi plan en FECA: ${inviteLink}`,
        title: "Invitación a un plan de FECA",
        url: inviteLink,
      });
    } catch {
      // Cancelar la hoja del sistema no cambia el estado del plan.
    }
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
            { paddingBottom: Math.max(insets.bottom, fecaTheme.spacing.md) },
          ]}
        >
          <View style={styles.sheetHeader}>
            <Pressable onPress={onClose} style={styles.headerBtn}>
              <Ionicons color={fecaTheme.colors.muted} name="close" size={20} />
            </Pressable>
            <Text style={styles.sheetTitle}>Invitar al plan</Text>
            <View style={styles.headerBtn} />
          </View>

          <View style={styles.body}>
            {inviteCode && inviteLink ? (
              <>
                <Text style={styles.subtitle}>
                  Compartí este link o código para que se sumen al plan.
                </Text>

                <View style={styles.codeBlock}>
                  <Text style={styles.codeLabel}>CÓDIGO</Text>
                  <Text style={styles.codeValue}>{inviteCode}</Text>
                </View>

                <View style={styles.linkBlock}>
                  <Text style={styles.linkLabel}>LINK</Text>
                  <View style={styles.linkRow}>
                    <Text numberOfLines={1} style={styles.linkValue}>{inviteLink}</Text>
                    <Pressable onPress={() => void handleCopy()} style={styles.copyBtn}>
                      <Ionicons
                        color={copied ? fecaTheme.colors.primary : fecaTheme.colors.onSurface}
                        name={copied ? "checkmark" : "copy-outline"}
                        size={16}
                      />
                      <Text style={[styles.copyText, copied && { color: fecaTheme.colors.primary }]}>
                        {copied ? "Copiado" : "Copiar"}
                      </Text>
                    </Pressable>
                  </View>
                </View>

                <Pressable onPress={() => void handleShare()} style={styles.shareBtn}>
                  <Ionicons color={fecaTheme.colors.onPrimary} name="share-outline" size={18} />
                  <Text style={styles.shareText}>Compartir invitación</Text>
                </Pressable>
              </>
            ) : (
              <Text style={styles.subtitle}>
                Las invitaciones con código y enlace se habilitan cuando el servidor envía un{" "}
                <Text style={styles.subtitleEm}>inviteCode</Text>. No usamos el id del plan como
                código.
              </Text>
            )}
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
  body: {
    gap: fecaTheme.spacing.lg,
    paddingHorizontal: fecaTheme.spacing.xl,
    paddingTop: fecaTheme.spacing.md,
  },
  subtitle: {
    ...fecaTheme.typography.body,
    color: fecaTheme.colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  subtitleEm: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
  },
  codeBlock: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.sm,
    gap: fecaTheme.spacing.xs,
    paddingHorizontal: fecaTheme.spacing.lg,
    paddingVertical: fecaTheme.spacing.lg,
  },
  codeLabel: {
    ...fecaTheme.typography.label,
    color: fecaTheme.colors.muted,
  },
  codeValue: {
    ...fecaTheme.typography.numeric,
    color: fecaTheme.colors.onSurface,
    fontSize: 28,
    letterSpacing: 4,
    lineHeight: 34,
  },
  linkBlock: {
    gap: fecaTheme.spacing.xs,
  },
  linkLabel: {
    ...fecaTheme.typography.label,
    color: fecaTheme.colors.muted,
  },
  linkRow: {
    alignItems: "center",
    backgroundColor: fecaTheme.surfaces.low,
    borderRadius: fecaTheme.radii.sm,
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.sm,
  },
  linkValue: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.onSurface,
    flex: 1,
  },
  copyBtn: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: fecaTheme.spacing.sm,
    paddingVertical: fecaTheme.spacing.xs,
  },
  copyText: {
    ...fecaTheme.typography.label,
    color: fecaTheme.colors.onSurface,
    fontSize: 11,
  },
  shareBtn: {
    alignItems: "center",
    backgroundColor: fecaTheme.colors.primary,
    borderRadius: fecaTheme.radii.pill,
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: fecaTheme.spacing.lg,
  },
  shareText: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onPrimary,
    fontSize: 14,
  },
});
