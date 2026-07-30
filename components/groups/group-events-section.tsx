import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { EmptyState } from "@/components/ui/empty-state";
import { formatVisitDate } from "@/lib/format";
import { fecaTheme } from "@/theme/feca";
import type { EventRsvp, GroupEvent, GroupEventStatus } from "@/types/feca";

const EVENT_ICON: Record<GroupEventStatus, keyof typeof Ionicons.glyphMap> = {
  proposed: "help-circle-outline",
  confirmed: "calendar",
  completed: "checkmark-circle",
};

const EVENT_COLOR: Record<GroupEventStatus, string> = {
  proposed: fecaTheme.colors.muted,
  confirmed: fecaTheme.colors.primary,
  completed: fecaTheme.colors.secondary,
};

const EVENT_LABEL: Record<GroupEventStatus, string> = {
  proposed: "Propuesto",
  confirmed: "Confirmado",
  completed: "Fuimos",
};

const RSVP_OPTIONS = [
  { rsvp: "going", label: "Voy" },
  { rsvp: "maybe", label: "Tal vez" },
  { rsvp: "declined", label: "No puedo" },
] as const;

type GroupEventsSectionProps = {
  title: string;
  events: GroupEvent[];
  expandedId: string | null;
  currentUserId: string | undefined;
  /** Vista pública sin membresía: oculta RSVP. */
  isPublicPeek: boolean;
  onToggleExpand: (eventId: string) => void;
  onPressEventPlace: (event: GroupEvent) => void;
  onPressReview: () => void;
  onRsvp: (eventId: string, rsvp: EventRsvp) => void;
  /** Si se pasa, muestra el botón "+" para proponer una salida. */
  onPressPropose?: () => void;
  /** Estado vacío (lo usa la sección de próximos planes). */
  emptyState?: {
    icon: keyof typeof Ionicons.glyphMap;
    title: string;
    description: string;
  };
};

export function GroupEventsSection({
  title,
  events,
  expandedId,
  currentUserId,
  isPublicPeek,
  onToggleExpand,
  onPressEventPlace,
  onPressReview,
  onRsvp,
  onPressPropose,
  emptyState,
}: GroupEventsSectionProps) {
  const renderEventCard = (event: GroupEvent) => {
    const isExpanded = expandedId === event.id;
    const isCompleted = event.status === "completed";

    return (
      <View key={event.id} style={styles.eventCardOuter}>
        <Pressable onPress={() => onToggleExpand(event.id)} style={styles.eventCard}>
          <View style={[styles.eventDot, { backgroundColor: event.place.accent }]} />
          <View style={styles.eventInfo}>
            <Text style={styles.eventPlace}>{event.place.name}</Text>
            <View style={styles.eventMetaRow}>
              <Ionicons
                color={EVENT_COLOR[event.status]}
                name={EVENT_ICON[event.status]}
                size={13}
              />
              <Text style={[styles.eventDate, { color: EVENT_COLOR[event.status] }]}>
                {formatVisitDate(event.date)}
              </Text>
              <Text style={styles.eventStatusLabel}>{EVENT_LABEL[event.status]}</Text>
            </View>
            <Text style={styles.eventProposedBy}>
              {event.proposedBy.id === currentUserId
                ? "Propuesto por vos"
                : `Por ${event.proposedBy.displayName}`}
            </Text>
          </View>
          <Ionicons
            color={fecaTheme.colors.iconSubtle}
            name={isExpanded ? "chevron-up" : "chevron-down"}
            size={16}
          />
        </Pressable>

        {isExpanded ? (
          <View style={styles.expandedActions}>
            <Pressable
              onPress={() => onPressEventPlace(event)}
              style={styles.actionRow}
            >
              <Ionicons color={fecaTheme.colors.onSurface} name="storefront-outline" size={16} />
              <Text style={styles.actionText}>Ver lugar</Text>
            </Pressable>

            {isCompleted ? (
              <Pressable
                onPress={onPressReview}
                style={styles.actionRow}
              >
                <Ionicons color={fecaTheme.colors.secondary} name="star-outline" size={16} />
                <Text style={[styles.actionText, { color: fecaTheme.colors.secondary }]}>
                  Reseñar
                </Text>
              </Pressable>
            ) : null}

            {!isPublicPeek &&
            !isCompleted &&
            event.status === "proposed" &&
            event.allowsRsvp ? (
              <View style={styles.rsvpBlock}>
                <Text style={styles.rsvpTitle}>¿Vas?</Text>
                <View style={styles.rsvpChips}>
                  {RSVP_OPTIONS.map(({ rsvp, label }) => {
                    const active = event.myRsvp === rsvp;
                    return (
                      <Pressable
                        key={rsvp}
                        onPress={() => onRsvp(event.id, rsvp)}
                        style={[styles.rsvpChip, active && styles.rsvpChipActive]}
                      >
                        <Text
                          style={[
                            styles.rsvpChipText,
                            active && styles.rsvpChipTextActive,
                          ]}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.section}>
      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {onPressPropose ? (
          <Pressable onPress={onPressPropose} style={styles.addBtnSmall}>
            <Ionicons color={fecaTheme.colors.onPrimary} name="add" size={18} />
          </Pressable>
        ) : null}
      </View>
      {events.length > 0 ? (
        <View style={styles.eventList}>{events.map(renderEventCard)}</View>
      ) : emptyState ? (
        <EmptyState
          description={emptyState.description}
          icon={emptyState.icon}
          title={emptyState.title}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: fecaTheme.spacing.sm,
    marginBottom: fecaTheme.spacing.xl,
  },
  sectionRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  sectionTitle: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    marginBottom: fecaTheme.spacing.xs,
  },
  addBtnSmall: {
    alignItems: "center",
    backgroundColor: fecaTheme.colors.primary,
    borderRadius: fecaTheme.radii.pill,
    height: 32,
    justifyContent: "center",
    width: 32,
  },
  eventList: {
    gap: fecaTheme.spacing.sm,
  },
  eventCardOuter: {
    backgroundColor: fecaTheme.surfaces.lowest,
    borderRadius: fecaTheme.radii.md,
    overflow: "hidden",
    ...fecaTheme.elevation.ambient,
  },
  eventCard: {
    alignItems: "center",
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    padding: fecaTheme.spacing.md,
  },
  eventDot: {
    borderRadius: fecaTheme.radii.pill,
    height: 16,
    width: 16,
  },
  eventInfo: {
    flex: 1,
    gap: 3,
  },
  eventPlace: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 15,
  },
  eventMetaRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 5,
  },
  eventDate: {
    ...fecaTheme.typography.meta,
    fontSize: 13,
  },
  eventStatusLabel: {
    ...fecaTheme.typography.label,
    color: fecaTheme.colors.muted,
    fontSize: 10,
    lineHeight: 14,
  },
  eventProposedBy: {
    ...fecaTheme.typography.meta,
    color: fecaTheme.colors.muted,
    fontSize: 12,
    lineHeight: 16,
  },
  expandedActions: {
    backgroundColor: fecaTheme.surfaces.low,
    paddingHorizontal: fecaTheme.spacing.sm,
    paddingVertical: fecaTheme.spacing.sm,
  },
  actionRow: {
    alignItems: "center",
    borderRadius: fecaTheme.radii.sm,
    flexDirection: "row",
    gap: fecaTheme.spacing.sm,
    minHeight: 44,
    paddingHorizontal: fecaTheme.spacing.sm,
  },
  actionText: {
    ...fecaTheme.typography.bodyStrong,
    color: fecaTheme.colors.onSurface,
    fontSize: 14,
  },
  rsvpBlock: {
    borderTopColor: fecaTheme.colors.outlineVariant,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: fecaTheme.spacing.sm,
    paddingTop: fecaTheme.spacing.md,
  },
  rsvpTitle: {
    ...fecaTheme.typography.label,
    color: fecaTheme.colors.muted,
    marginBottom: fecaTheme.spacing.sm,
  },
  rsvpChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: fecaTheme.spacing.sm,
  },
  rsvpChip: {
    backgroundColor: fecaTheme.surfaces.high,
    borderRadius: fecaTheme.radii.pill,
    paddingHorizontal: fecaTheme.spacing.md,
    paddingVertical: fecaTheme.spacing.xs,
  },
  rsvpChipActive: {
    backgroundColor: fecaTheme.colors.primaryFixed,
  },
  rsvpChipText: {
    ...fecaTheme.typography.label,
    color: fecaTheme.colors.onSurface,
  },
  rsvpChipTextActive: {
    color: fecaTheme.colors.onPrimaryFixed,
  },
});
