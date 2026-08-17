import type {
  ApiPlan,
  ApiPlanChatMessage,
  ApiPlanChatPage,
  ApiPlanMember,
  ApiPlanRequest,
  ApiPlansDiscoveryResponse,
  ApiUserPublic,
} from "@/types/api";
import type { FecaPlan, FecaPlanMember } from "@/types/feca";

import { normalizeApiUserPublic } from "@/lib/api/normalize-groups-payload";

type RecordLike = Record<string, unknown>;

function isRecord(value: unknown): value is RecordLike {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function numberValue(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return undefined;
}

function firstString(record: RecordLike, ...keys: string[]) {
  for (const key of keys) {
    const value = stringValue(record[key]);
    if (value) return value;
  }
  return undefined;
}

function normalizePlanMember(raw: unknown): ApiPlanMember {
  if (!isRecord(raw)) {
    return { user: normalizeApiUserPublic({}), status: "active" };
  }
  const status = stringValue(raw.status ?? raw.membershipStatus ?? raw.membership_status);
  return {
    user: normalizeApiUserPublic(raw.user ?? raw.member ?? raw),
    status:
      status === "active" ||
      status === "pending" ||
      status === "invited" ||
      status === "declined" ||
      status === "left"
        ? status
        : null,
    role: (raw.role as ApiPlanMember["role"]) ?? null,
  };
}

function normalizeParticipation(value: unknown): ApiPlan["participationState"] {
  const raw = stringValue(value);
  if (
    raw === "none" ||
    raw === "requested" ||
    raw === "approved" ||
    raw === "rejected" ||
    raw === "left"
  ) {
    return raw;
  }
  if (raw === "pending") return "requested";
  if (raw === "active" || raw === "member" || raw === "owner") return "approved";
  return "none";
}

function normalizeNextEvent(raw: unknown): ApiPlan["nextEvent"] {
  if (!isRecord(raw)) return null;
  const placeRaw = isRecord(raw.place) ? raw.place : raw;
  const date = firstString(raw, "date", "dateTime", "date_time");
  const placeName = firstString(placeRaw, "name", "placeName", "place_name");
  if (!date || !placeName) return null;
  const statusRaw = firstString(raw, "status") ?? "confirmed";
  const status =
    statusRaw === "proposed" ||
    statusRaw === "announcement" ||
    statusRaw === "completed" ||
    statusRaw === "cancelled"
      ? statusRaw
      : "confirmed";
  const myRsvpRaw = firstString(raw, "myRsvp", "my_rsvp");
  return {
    date,
    id: firstString(raw, "id") ?? "",
    allowsRsvp: raw.allowsRsvp === true || raw.allows_rsvp === true,
    myRsvp:
      myRsvpRaw === "going" || myRsvpRaw === "maybe" || myRsvpRaw === "declined"
        ? myRsvpRaw
        : "none",
    status,
    place: {
      id: firstString(placeRaw, "id", "placeId", "place_id", "googlePlaceId") ?? "",
      name: placeName,
      photoUrl: (placeRaw.photoUrl ?? placeRaw.photo_url ?? null) as string | null,
      areaLabel: (placeRaw.areaLabel ?? placeRaw.area_label ?? placeRaw.neighborhood ?? null) as
        | string
        | null,
      mapLat: numberValue(placeRaw.mapLat ?? placeRaw.map_lat ?? placeRaw.lat ?? placeRaw.latitude) ?? null,
      mapLng: numberValue(placeRaw.mapLng ?? placeRaw.map_lng ?? placeRaw.lng ?? placeRaw.longitude) ?? null,
      address: (placeRaw.address ?? null) as string | null,
    },
  };
}

export function normalizeApiPlan(raw: unknown): ApiPlan {
  if (!isRecord(raw)) throw new Error("Invalid plan payload");
  const joinPolicyRaw = firstString(raw, "joinPolicy", "join_policy") ?? "open";
  const membersRaw = raw.memberPreview ?? raw.member_preview ?? raw.members ?? raw.participants;
  const memberPreview = Array.isArray(membersRaw)
    ? membersRaw.map(normalizePlanMember)
    : [];
  const viewerRaw = raw.participationState ?? raw.participation_state ?? raw.viewerParticipation;
  const ownerId = firstString(raw, "ownerId", "owner_id", "createdById", "created_by_id");
  const viewerId = firstString(raw, "viewerId", "viewer_id");
  const nextEvent = normalizeNextEvent(raw.nextEvent ?? raw.next_event ?? raw.event);
  const visibilityRaw = firstString(raw, "visibility") ?? "public";
  const createdBy = raw.createdBy || raw.created_by
    ? normalizeApiUserPublic(raw.createdBy ?? raw.created_by)
    : null;

  return {
    id: firstString(raw, "id") ?? "",
    name: firstString(raw, "name", "title") ?? "Plan sin título",
    description: (raw.description ?? null) as string | null,
    createdBy,
    visibility:
      visibilityRaw === "private"
        ? "private"
        : visibilityRaw === "public_followers"
          ? "public_followers"
          : "public",
    joinPolicy:
      joinPolicyRaw === "request_approval" || joinPolicyRaw === "approval"
        ? "request_approval"
        : joinPolicyRaw === "invite_only"
          ? "invite_only"
          : "open",
    nextEvent,
    memberPreview,
    memberCount:
      numberValue(raw.memberCount ?? raw.member_count) ?? memberPreview.length,
    participationState: normalizeParticipation(viewerRaw),
    isOwner:
      raw.isOwner === true ||
      raw.is_owner === true ||
      Boolean(ownerId && viewerId && ownerId === viewerId),
    isAdmin: raw.isAdmin === true || raw.is_admin === true,
    friendParticipant: raw.friendParticipant || raw.friend_participant
      ? normalizeApiUserPublic(raw.friendParticipant ?? raw.friend_participant)
      : null,
    followContext: firstString(raw, "followContext", "follow_context", "socialContext"),
  };
}

export function normalizeApiPlansResponse(raw: unknown): ApiPlansDiscoveryResponse {
  const record = isRecord(raw) ? raw : {};
  const rows = record.plans ?? record.items ?? raw;
  const plans = Array.isArray(rows)
    ? rows.flatMap((row) => {
        try {
          return [normalizeApiPlan(row)];
        } catch {
          return [];
        }
      })
    : [];
  return {
    plans,
    nextCursor: (record.nextCursor ?? record.next_cursor ?? record.cursor ?? null) as
      | string
      | null,
    total: numberValue(record.total),
  };
}

export function mapApiPlanToFecaPlan(api: ApiPlan): FecaPlan {
  const nextEvent = api.nextEvent;
  const place = nextEvent?.place;
  const address = place?.address?.trim() ?? "";
  const zone = place?.areaLabel?.trim() || address.split(",")[0]?.trim() || "Tu ciudad";
  const members = api.memberPreview ?? [];
  return {
    id: api.id,
    title: api.name,
    allowsRsvp: Boolean(nextEvent?.allowsRsvp),
    createdBy: api.createdBy ? mapUserToPlanMember(api.createdBy) : undefined,
    description: api.description?.trim() || undefined,
    visibility: api.visibility,
    joinPolicy: api.joinPolicy,
    myRsvp: nextEvent?.myRsvp ?? "none",
    nextEventId: nextEvent?.id,
    placeName: place?.name?.trim() || "Lugar por confirmar",
    placeAddress: address || undefined,
    placePhotoUrl: place?.photoUrl ?? null,
    zone,
    dateTime: nextEvent?.date ?? null,
    latitude: place?.mapLat ?? null,
    longitude: place?.mapLng ?? null,
    memberCount: Math.max(0, api.memberCount ?? members.length),
    members: members.map((member) => ({
      id: member.user.id,
      displayName: member.user.displayName,
      avatarUrl: member.user.avatarUrl ?? null,
      status: member.status ?? undefined,
    })),
    viewerParticipation: api.participationState,
    isOwner: Boolean(api.isOwner),
    isAdmin: Boolean(api.isAdmin),
    followContext:
      api.followContext?.trim() ||
      (api.friendParticipant?.displayName
        ? `${api.friendParticipant.displayName} participa`
        : undefined),
    followedBy: api.friendParticipant ? [mapUserToPlanMember(api.friendParticipant)] : [],
    approvalRequired: api.joinPolicy === "request_approval",
  };
}

function mapUserToPlanMember(user: ApiUserPublic): FecaPlanMember {
  return {
    id: user.id,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl ?? null,
  };
}

export function normalizeApiPlanRequest(raw: unknown): ApiPlanRequest {
  const record = isRecord(raw) ? raw : {};
  const status = firstString(record, "status") ?? "pending";
  return {
    id: firstString(record, "id") ?? "",
    planId: firstString(record, "planId", "plan_id") ?? "",
    user: normalizeApiUserPublic(record.user ?? record.requester),
    status:
      status === "approved" || status === "rejected" || status === "cancelled"
        ? status
        : "pending",
    createdAt: firstString(record, "createdAt", "created_at") ?? null,
  };
}

export function normalizeApiPlanChatMessage(raw: unknown): ApiPlanChatMessage {
  const record = isRecord(raw) ? raw : {};
  return {
    id: firstString(record, "id") ?? "",
    planId: firstString(record, "planId", "plan_id") ?? "",
    author: normalizeApiUserPublic(record.author ?? record.user),
    body: firstString(record, "body", "message", "text") ?? "",
    createdAt:
      firstString(record, "createdAt", "created_at") ?? new Date(0).toISOString(),
  };
}

export function normalizeApiPlanChatPage(raw: unknown): ApiPlanChatPage {
  const record = isRecord(raw) ? raw : {};
  const rows = record.messages ?? record.items ?? raw;
  return {
    messages: Array.isArray(rows) ? rows.map(normalizeApiPlanChatMessage) : [],
    nextCursor: (record.nextCursor ?? record.next_cursor ?? null) as string | null,
  };
}
