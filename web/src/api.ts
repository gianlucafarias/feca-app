const configuredApiBaseUrl =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") || "";

export const API_BASE_URL =
  configuredApiBaseUrl || (import.meta.env.DEV ? "" : "https://api.feca.cc");

export const WEB_PLACES_ORIGIN = "web";

export type FecaUser = {
  id: string;
  email: string;
  displayName: string;
  username: string;
  bio?: string | null;
  avatarUrl?: string;
  city?: string;
  cityGooglePlaceId?: string;
  lat?: number;
  lng?: number;
  followersCount?: number;
  followingCount?: number;
  savedCount?: number;
  visitCount?: number;
  pushEnabled?: boolean;
  groupInvitePolicy?: "everyone" | "from_following_only";
};

export type WebSession = {
  accessToken: string;
  accessTokenExpiresAt: string;
  user: FecaUser;
};

let activeWebSession: WebSession | null = null;
let activeWebRefresh: Promise<WebSession | null> | null = null;

export function setActiveWebSession(session: WebSession | null) {
  activeWebSession = session;
}

export type CitySuggestion = {
  city: string;
  cityGooglePlaceId: string;
  displayName: string;
  lat: number;
  lng: number;
};

export type NearbyPlace = {
  googlePlaceId: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  googleMapsUri?: string;
  rating?: number;
  userRatingCount?: number;
  types?: string[];
  primaryType?: string;
  photoUrl?: string;
  openNow?: boolean;
  openingChip?: string;
  socialChips?: string[];
  fecaRecommendedBadge?: string;
  viewerVisitReminderChip?: string;
  friendSocialRows?: Array<{
    username: string;
    avatarUrl?: string | null;
    snippet: string;
  }>;
};

export type PlaceDetail = NearbyPlace & {
  hiddenFromApp?: boolean;
  photos?: string[];
  openingHours?: string[];
  editorialSummary?: string;
  reviews?: Array<{
    authorName: string;
    rating: number;
    text: string;
    relativeTime: string;
  }>;
  fecaReviews?: Array<{
    id: string;
    userDisplayName: string;
    rating: number;
    note: string;
    visitedAt: string;
    relativeTime?: string;
  }>;
  social?: {
    followersVisited: Array<{ userId: string; displayName: string }>;
    communityTags: string[];
    bestMoments: string[];
    userPhotoUris: string[];
    diaryAppearances: Array<{ diaryId: string; name: string }>;
  };
};

export type WebAutocompleteItem = {
  id: string;
  source: "google" | "manual" | string;
  sourcePlaceId?: string | null;
  placeId?: string | null;
  name: string;
  address: string;
  city?: string;
  coverPhotoUrl?: string | null;
  ratingExternal?: number | null;
  ratingCountExternal?: number | null;
  alreadyInFeca?: boolean;
};

export type WebUserSummary = {
  id: string;
  displayName: string;
  username?: string;
  avatarUrl?: string | null;
  city?: string | null;
  bio?: string | null;
  followersCount?: number;
  followingCount?: number;
  savedCount?: number;
  visitCount?: number;
  isFollowing?: boolean;
};

export type WebUserProfile = WebUserSummary & {
  email?: string;
};

export type WebPlaceSummary = {
  id?: string;
  googlePlaceId?: string | null;
  name: string;
  address?: string;
  photoUrl?: string | null;
};

export type WebVisit = {
  id: string;
  user?: WebUserSummary;
  place: WebPlaceSummary;
  rating: number;
  note?: string;
  tags?: string[];
  visitedAt: string;
  createdAt?: string;
  orderedItems?: string | null;
  wouldReturn?: "yes" | "maybe" | "no" | null;
  noiseLevel?: number | null;
  wifiQuality?: number | null;
  waitLevel?: number | null;
  priceTier?: number | null;
  photoUrls?: string[] | null;
  hasParking?: boolean | null;
  petFriendly?: boolean | null;
  placeDetailTags?: string[];
};

export type WebFeedItem = {
  id: string;
  visit: WebVisit;
  summary?: string;
  appearanceReason?: string | null;
};

export type WebNotification = {
  id: string;
  type: string;
  read: boolean;
  createdAt: string;
  title?: string | null;
  body?: string | null;
  deepLink?: string | null;
  actor?: WebUserSummary;
  entity?: { id: string; kind: string } | null;
};

export type WebGroupEvent = {
  id: string;
  place: WebPlaceSummary;
  date: string;
  status: "proposed" | "confirmed" | "completed" | string;
  proposedBy?: WebUserSummary;
  myRsvp?: "going" | "maybe" | "declined" | "none" | null;
  allowsRsvp?: boolean | null;
  allowsConfirm?: boolean | null;
  allowsCounterProposals?: boolean | null;
};

export type WebGroupMember = {
  user?: WebUserSummary;
  accepted?: boolean;
  role?: "owner" | "admin" | "member" | string | null;
  status?: "invited" | "active" | "declined" | "left" | string | null;
};

export type WebGroup = {
  id: string;
  name: string;
  inviteCode?: string | null;
  createdBy?: WebUserSummary;
  members?: WebGroupMember[];
  events?: WebGroupEvent[];
  visibility?: "private" | "public_followers" | string | null;
  placeProposalPolicy?: "all_members" | "owner_only" | string | null;
  memberProposalInteraction?: "collaborative" | "announcement_locked" | string | null;
  viewerMembership?: "active" | "invited" | "none" | string | null;
  memberCount?: number | null;
};

export type WebFriendPlan = {
  id: string;
  name: string;
  createdBy?: WebUserSummary;
  friendParticipant?: WebUserSummary;
  nextEvent?: {
    date: string;
    placeName: string;
    areaLabel?: string | null;
    status: string;
  } | null;
  memberCount?: number;
};

export type WebDiary = {
  id: string;
  name: string;
  description?: string | null;
  intro?: string | null;
  editorialReason?: string | null;
  coverImageUrl?: string | null;
  places?: WebPlaceSummary[];
  orderedPlaces?: Array<{
    note?: string;
    place: WebPlaceSummary;
    position: number;
  }>;
  visibility?: "private" | "unlisted" | "public" | string | null;
  publishedAt?: string | null;
  createdAt?: string;
  createdBy?: WebUserSummary;
};

type ApiErrorPayload = {
  message?: string | string[];
};

export async function readError(response: Response) {
  try {
    const payload = (await response.json()) as ApiErrorPayload;
    if (Array.isArray(payload.message)) {
      return payload.message.join(". ");
    }
    if (payload.message) {
      return payload.message;
    }
  } catch {
    // Keep the HTTP fallback below.
  }
  return `No pudimos completar la solicitud (${response.status}).`;
}

async function jsonRequest<T>(input: string, init: RequestInit = {}) {
  const response = await fetch(input, init);
  if (!response.ok) {
    throw new Error(await readError(response));
  }
  return (await response.json()) as T;
}

export async function signInWithGoogleIdToken(idToken: string) {
  const payload = await jsonRequest<{
    isNewUser: boolean;
    session: WebSession;
  }>(`${API_BASE_URL}/v1/auth/google/web`, {
    body: JSON.stringify({ idToken }),
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
  return payload;
}

export async function refreshWebSession(): Promise<WebSession | null> {
  const response = await fetch(`${API_BASE_URL}/v1/auth/refresh/web`, {
    credentials: "include",
    method: "POST",
  });
  if (response.status === 401) {
    return null;
  }
  if (!response.ok) {
    throw new Error(await readError(response));
  }
  const payload = (await response.json()) as { session: WebSession };
  return payload.session;
}

export async function logoutWebSession() {
  const response = await fetch(`${API_BASE_URL}/v1/auth/logout/web`, {
    credentials: "include",
    method: "POST",
  });
  if (!response.ok && response.status !== 401) {
    throw new Error(await readError(response));
  }
}

export async function authorizedRequest(
  accessToken: string,
  path: string,
  init: RequestInit = {},
) {
  const request = (token: string) => {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${token}`);
    headers.set("X-FECA-Places-Origin", WEB_PLACES_ORIGIN);
    return fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: "include",
      headers,
    });
  };

  const response = await request(activeWebSession?.accessToken || accessToken);
  if (response.status !== 401) {
    return response;
  }

  // All product surfaces use this helper, so a rotated web session repairs a
  // page without forcing the user back through Google in the middle of a plan
  // or guide flow.
  if (!activeWebRefresh) {
    activeWebRefresh = refreshWebSession().finally(() => {
      activeWebRefresh = null;
    });
  }
  const refreshed = await activeWebRefresh;
  if (!refreshed) {
    return response;
  }
  setActiveWebSession(refreshed);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("feca:web-session-refreshed", { detail: refreshed }));
  }
  return request(refreshed.accessToken);
}

async function authorizedJsonRequest<T>(
  accessToken: string,
  path: string,
  init: RequestInit = {},
) {
  const response = await authorizedRequest(accessToken, path, init);
  if (!response.ok) {
    throw new Error(await readError(response));
  }
  return (await response.json()) as T;
}

export async function fetchWebVisits(accessToken: string, limit = 12) {
  const payload = await authorizedJsonRequest<{ visits?: WebVisit[]; total?: number }>(
    accessToken,
    `/v1/me/visits?limit=${encodeURIComponent(String(limit))}`,
  );
  return { visits: payload.visits ?? [], total: payload.total ?? payload.visits?.length ?? 0 };
}

export async function fetchWebFeed(
  accessToken: string,
  options: {
    mode: "network" | "city" | "nearby" | "now";
    cityGooglePlaceId?: string;
    lat?: number;
    lng?: number;
    limit?: number;
  },
) {
  const params = new URLSearchParams({
    limit: String(options.limit ?? 20),
    mode: options.mode,
  });
  if (options.cityGooglePlaceId) params.set("cityGooglePlaceId", options.cityGooglePlaceId);
  if (options.lat != null && options.lng != null) {
    params.set("lat", String(options.lat));
    params.set("lng", String(options.lng));
  }
  const payload = await authorizedJsonRequest<{ items?: WebFeedItem[]; total?: number }>(
    accessToken,
    `/v1/feed?${params.toString()}`,
  );
  return { items: payload.items ?? [], total: payload.total ?? payload.items?.length ?? 0 };
}

export async function fetchWebEditorGuides(accessToken: string, limit = 20) {
  const payload = await authorizedJsonRequest<{ diaries?: WebDiary[]; total?: number }>(
    accessToken,
    `/v1/home/editor-guides?limit=${encodeURIComponent(String(limit))}`,
  );
  return { diaries: payload.diaries ?? [], total: payload.total ?? payload.diaries?.length ?? 0 };
}

export async function fetchWebExploreContext(
  accessToken: string,
  options: {
    intent: string;
    cityGooglePlaceId?: string;
    lat?: number;
    lng?: number;
    limit?: number;
  },
) {
  const params = new URLSearchParams({
    intent: options.intent,
    limit: String(options.limit ?? 12),
  });
  if (options.cityGooglePlaceId) params.set("cityGooglePlaceId", options.cityGooglePlaceId);
  if (options.lat != null && options.lng != null) {
    params.set("lat", String(options.lat));
    params.set("lng", String(options.lng));
  }
  const payload = await authorizedJsonRequest<{ places?: NearbyPlace[] }>(
    accessToken,
    `/v1/explore/context?${params.toString()}`,
  );
  return payload.places ?? [];
}

export async function fetchWebFollowing(accessToken: string, query = "") {
  const params = new URLSearchParams({ limit: "50" });
  // The backend currently exposes pagination, not server-side search. Keep the
  // optional query for callers and filter the returned following list locally.
  const payload = await authorizedJsonRequest<{ users?: WebUserSummary[]; following?: WebUserSummary[] }>(
    accessToken,
    `/v1/me/following?${params.toString()}`,
  );
  const users = (payload.users ?? payload.following ?? [])
    .map(normalizeWebUser)
    .filter((user): user is WebUserSummary => Boolean(user));
  const normalizedQuery = query.trim().toLowerCase();
  return normalizedQuery
    ? users.filter((user) => `${user.displayName} ${user.username ?? ""}`.toLowerCase().includes(normalizedQuery))
    : users;
}

function normalizeWebUser(raw: unknown): WebUserSummary | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const candidate = record.user && typeof record.user === "object" && !Array.isArray(record.user)
    ? record.user as Record<string, unknown>
    : record;
  const id = typeof candidate.id === "string" ? candidate.id : "";
  if (!id) return null;
  const displayName = typeof candidate.displayName === "string" ? candidate.displayName : id;
  const numberValue = (key: string) => typeof candidate[key] === "number" ? candidate[key] as number : undefined;
  return {
    avatarUrl: typeof candidate.avatarUrl === "string" ? candidate.avatarUrl : null,
    bio: candidate.bio === null ? null : typeof candidate.bio === "string" ? candidate.bio : undefined,
    city: typeof candidate.city === "string" ? candidate.city : null,
    displayName,
    followingCount: numberValue("followingCount"),
    followersCount: numberValue("followersCount"),
    id,
    isFollowing: typeof record.social === "object" && record.social !== null && !Array.isArray(record.social)
      ? Boolean((record.social as Record<string, unknown>).following)
      : typeof candidate.isFollowing === "boolean" ? candidate.isFollowing : undefined,
    savedCount: numberValue("savedCount"),
    username: typeof candidate.username === "string" ? candidate.username : undefined,
    visitCount: numberValue("visitCount"),
  };
}

export async function searchWebUsers(accessToken: string, query: string, limit = 25) {
  const params = new URLSearchParams({ q: query.trim(), limit: String(limit) });
  const payload = await authorizedJsonRequest<{ users?: unknown[] }>(
    accessToken,
    `/v1/users/search?${params.toString()}`,
  );
  return (payload.users ?? []).map(normalizeWebUser).filter((user): user is WebUserSummary => Boolean(user));
}

export async function searchWebDiaries(accessToken: string, query: string, limit = 25) {
  const params = new URLSearchParams({ q: query.trim(), limit: String(limit) });
  const payload = await authorizedJsonRequest<{ diaries?: WebDiary[] }>(
    accessToken,
    `/v1/diaries/search?${params.toString()}`,
  );
  return payload.diaries ?? [];
}

export async function followWebUser(accessToken: string, userId: string) {
  await authorizedJsonRequest(accessToken, `/v1/users/${encodeURIComponent(userId)}/follow`, {
    method: "POST",
  });
}

export async function unfollowWebUser(accessToken: string, userId: string) {
  await authorizedJsonRequest(accessToken, `/v1/users/${encodeURIComponent(userId)}/follow`, {
    method: "DELETE",
  });
}

export async function fetchWebUserProfile(accessToken: string, userId: string) {
  const payload = await authorizedJsonRequest<{
    user?: unknown;
    social?: { following?: boolean };
    stats?: Record<string, number>;
  }>(accessToken, `/v1/users/${encodeURIComponent(userId)}`);
  const user = normalizeWebUser({
    ...(payload.user && typeof payload.user === "object" && !Array.isArray(payload.user) ? payload.user : {}),
    social: payload.social,
  });
  if (!user) throw new Error("No pudimos abrir este perfil.");
  return {
    ...user,
    ...(payload.stats ?? {}),
  } as WebUserProfile;
}

export async function fetchWebUserVisits(accessToken: string, userId: string, limit = 12) {
  const payload = await authorizedJsonRequest<{ visits?: WebVisit[] }>(
    accessToken,
    `/v1/users/${encodeURIComponent(userId)}/visits?limit=${encodeURIComponent(String(limit))}`,
  );
  return payload.visits ?? [];
}

export async function fetchWebUserDiaries(accessToken: string, userId: string) {
  const payload = await authorizedJsonRequest<{ diaries?: WebDiary[] }>(
    accessToken,
    `/v1/users/${encodeURIComponent(userId)}/diaries`,
  );
  return payload.diaries ?? [];
}

export async function fetchWebMe(accessToken: string) {
  const payload = await authorizedJsonRequest<{ user?: WebUserSummary & Record<string, unknown>; stats?: Record<string, number> }>(
    accessToken,
    "/v1/me",
  );
  const user = payload.user;
  const userStats = user
    ? Object.fromEntries(
        ["followersCount", "followingCount", "savedCount", "visitCount"]
          .filter((key) => typeof user[key] === "number")
          .map((key) => [key, user[key] as number]),
      )
    : {};
  return { user, stats: { ...userStats, ...(payload.stats ?? {}) } };
}

export async function fetchWebNotifications(accessToken: string, limit = 30) {
  const payload = await authorizedJsonRequest<{ notifications?: WebNotification[]; total?: number }>(
    accessToken,
    `/v1/me/notifications?limit=${encodeURIComponent(String(limit))}`,
  );
  return { notifications: payload.notifications ?? [], total: payload.total ?? payload.notifications?.length ?? 0 };
}

export async function markWebNotificationRead(accessToken: string, notificationId: string) {
  await authorizedJsonRequest(accessToken, `/v1/me/notifications/${encodeURIComponent(notificationId)}/read`, { method: "POST" });
}

export async function markAllWebNotificationsRead(accessToken: string) {
  await authorizedJsonRequest(accessToken, "/v1/me/notifications/read-all", { method: "POST" });
}

export async function fetchWebSavedPlaces(accessToken: string, limit = 30) {
  const payload = await authorizedJsonRequest<{
    places?: Array<{ savedAt: string; place: WebPlaceSummary; reason?: string }>;
    total?: number;
  }>(
    accessToken,
    `/v1/me/saved?limit=${encodeURIComponent(String(limit))}`,
  );
  return { places: payload.places ?? [], total: payload.total ?? payload.places?.length ?? 0 };
}

export async function fetchWebGroups(accessToken: string) {
  const payload = await authorizedJsonRequest<{ groups?: WebGroup[] }>(
    accessToken,
    "/v1/me/groups",
  );
  return payload.groups ?? [];
}

export async function fetchWebGroup(accessToken: string, groupId: string) {
  const payload = await authorizedJsonRequest<{ group?: WebGroup }>(
    accessToken,
    `/v1/groups/${encodeURIComponent(groupId)}`,
  );
  if (!payload.group) throw new Error("No pudimos abrir este plan.");
  return payload.group;
}

export async function createWebGroup(
  accessToken: string,
  input: {
    name: string;
    memberIds?: string[];
    visibility?: "private" | "public_followers";
    placeProposalPolicy?: "all_members" | "owner_only";
    memberProposalInteraction?: "collaborative" | "announcement_locked";
  } | string,
) {
  const body = typeof input === "string" ? { memberIds: [], name: input } : { memberIds: [], ...input };
  const payload = await authorizedJsonRequest<{ group?: WebGroup }>(
    accessToken,
    "/v1/groups",
    {
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    },
  );
  if (!payload.group) throw new Error("No pudimos crear el plan.");
  return payload.group;
}

export async function joinWebGroupByCode(accessToken: string, code: string) {
  const payload = await authorizedJsonRequest<{ group?: WebGroup }>(
    accessToken,
    "/v1/groups/join",
    {
      body: JSON.stringify({ code }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    },
  );
  if (!payload.group) throw new Error("No pudimos aceptar la invitación.");
  return payload.group;
}

export async function fetchWebGroupInvite(code: string) {
  const response = await fetch(
    `${API_BASE_URL}/v1/group-invites/${encodeURIComponent(code)}`,
  );
  if (!response.ok) throw new Error(await readError(response));
  const payload = (await response.json()) as { group?: WebGroup };
  if (!payload.group) throw new Error("La invitación ya no está disponible.");
  return payload.group;
}

export async function updateWebGroup(
  accessToken: string,
  groupId: string,
  input: {
    name?: string;
    visibility?: "private" | "public_followers";
    placeProposalPolicy?: "all_members" | "owner_only";
    memberProposalInteraction?: "collaborative" | "announcement_locked";
  },
) {
  const payload = await authorizedJsonRequest<{ group?: WebGroup }>(
    accessToken,
    `/v1/groups/${encodeURIComponent(groupId)}`,
    {
      body: JSON.stringify(input),
      headers: { "Content-Type": "application/json" },
      method: "PATCH",
    },
  );
  if (!payload.group) throw new Error("No pudimos guardar los cambios.");
  return payload.group;
}

export async function addWebGroupMembers(
  accessToken: string,
  groupId: string,
  memberIds: string[],
) {
  const payload = await authorizedJsonRequest<{ group?: WebGroup }>(
    accessToken,
    `/v1/groups/${encodeURIComponent(groupId)}/members`,
    {
      body: JSON.stringify({ memberIds }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    },
  );
  if (!payload.group) throw new Error("No pudimos invitar a esas personas.");
  return payload.group;
}

export async function addWebGroupEvent(
  accessToken: string,
  groupId: string,
  input: { googlePlaceId: string; date: string },
) {
  const payload = await authorizedJsonRequest<{ event?: WebGroupEvent }>(
    accessToken,
    `/v1/groups/${encodeURIComponent(groupId)}/events`,
    {
      body: JSON.stringify(input),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    },
  );
  if (!payload.event) throw new Error("No pudimos sumar la salida.");
  return payload.event;
}

export async function setWebGroupEventRsvp(
  accessToken: string,
  groupId: string,
  eventId: string,
  rsvp: "going" | "maybe" | "declined" | "none",
) {
  const payload = await authorizedJsonRequest<{ group?: WebGroup }>(
    accessToken,
    `/v1/groups/${encodeURIComponent(groupId)}/events/${encodeURIComponent(eventId)}/rsvp`,
    {
      body: JSON.stringify({ rsvp }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    },
  );
  if (!payload.group) throw new Error("No pudimos actualizar tu respuesta.");
  return payload.group;
}

export async function leaveWebGroup(accessToken: string, groupId: string) {
  await authorizedJsonRequest<{ group?: WebGroup }>(
    accessToken,
    `/v1/groups/${encodeURIComponent(groupId)}/leave`,
    { method: "POST" },
  );
}

export async function fetchWebFriendPlans(accessToken: string, limit = 20) {
  const payload = await authorizedJsonRequest<{ plans?: WebFriendPlan[] }>(
    accessToken,
    `/v1/me/friends/public-group-plans?limit=${encodeURIComponent(String(limit))}`,
  );
  return payload.plans ?? [];
}

export async function fetchWebDiaries(accessToken: string) {
  const payload = await authorizedJsonRequest<{ diaries?: WebDiary[] }>(
    accessToken,
    "/v1/me/diaries",
  );
  return payload.diaries ?? [];
}

export async function fetchWebDiary(accessToken: string, diaryId: string) {
  const payload = await authorizedJsonRequest<{ diary?: WebDiary }>(
    accessToken,
    `/v1/diaries/${encodeURIComponent(diaryId)}`,
  );
  if (!payload.diary) throw new Error("No pudimos abrir la colección.");
  return payload.diary;
}

export async function createWebDiary(
  accessToken: string,
  input: {
    name: string;
    description?: string;
    intro?: string;
    editorialReason?: string;
    coverImageUrl?: string;
    visibility?: "private" | "unlisted" | "public";
    publishedAt?: string;
  },
) {
  const payload = await authorizedJsonRequest<{ diary?: WebDiary }>(
    accessToken,
    "/v1/diaries",
    {
      body: JSON.stringify(input),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    },
  );
  if (!payload.diary) throw new Error("No pudimos crear la colección.");
  return payload.diary;
}

export async function updateWebDiary(
  accessToken: string,
  diaryId: string,
  input: {
    name?: string;
    description?: string;
    intro?: string;
    editorialReason?: string;
    coverImageUrl?: string;
    visibility?: "private" | "unlisted" | "public";
    publishedAt?: string;
  },
) {
  const payload = await authorizedJsonRequest<{ diary?: WebDiary }>(
    accessToken,
    `/v1/diaries/${encodeURIComponent(diaryId)}`,
    {
      body: JSON.stringify(input),
      headers: { "Content-Type": "application/json" },
      method: "PATCH",
    },
  );
  if (!payload.diary) throw new Error("No pudimos guardar la colección.");
  return payload.diary;
}

export async function addPlaceToWebDiary(
  accessToken: string,
  diaryId: string,
  input: string | { googlePlaceId?: string; placeId?: string; sessionToken?: string },
) {
  const body = typeof input === "string" ? { googlePlaceId: input } : input;
  const payload = await authorizedJsonRequest<{ diary?: WebDiary }>(
    accessToken,
    `/v1/diaries/${encodeURIComponent(diaryId)}/places`,
    {
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    },
  );
  if (!payload.diary) throw new Error("No pudimos sumar el lugar.");
  return payload.diary;
}

export async function fetchWebPlaceAutocomplete(
  accessToken: string,
  options: { query: string; city?: string; lat?: number; lng?: number; limit?: number },
) {
  const params = new URLSearchParams({
    limit: String(options.limit ?? 10),
    q: options.query.trim(),
  });
  if (options.city?.trim()) params.set("city", options.city.trim());
  if (options.lat != null && options.lng != null) {
    params.set("lat", String(options.lat));
    params.set("lng", String(options.lng));
  }
  const payload = await authorizedJsonRequest<{
    items?: WebAutocompleteItem[];
    fallback?: { allowManual?: boolean; prefillName?: string };
    providerAvailable?: boolean;
  }>(
    accessToken,
    `/v1/places/autocomplete?${params.toString()}`,
  );
  return {
    fallback: payload.fallback ?? { allowManual: false, prefillName: options.query.trim() },
    items: payload.items ?? [],
    providerAvailable: payload.providerAvailable ?? true,
  };
}

export async function fetchWebPlaceSaved(accessToken: string, googlePlaceId: string) {
  const payload = await authorizedJsonRequest<{ saved?: boolean }>(
    accessToken,
    `/v1/places/${encodeURIComponent(googlePlaceId)}/saved`,
  );
  return Boolean(payload.saved);
}

export async function saveWebPlace(accessToken: string, googlePlaceId: string) {
  await authorizedJsonRequest<{ saved?: boolean }>(
    accessToken,
    `/v1/places/${encodeURIComponent(googlePlaceId)}/save`,
    { method: "POST" },
  );
}

export async function unsaveWebPlace(accessToken: string, googlePlaceId: string) {
  await authorizedJsonRequest<{ saved?: boolean }>(
    accessToken,
    `/v1/places/${encodeURIComponent(googlePlaceId)}/save`,
    { method: "DELETE" },
  );
}

export async function searchCities(accessToken: string, query: string) {
  const params = new URLSearchParams({ q: query, limit: "5" });
  const response = await authorizedRequest(
    accessToken,
    `/v1/cities/autocomplete?${params.toString()}`,
  );
  if (!response.ok) {
    throw new Error(await readError(response));
  }
  return (await response.json()) as CitySuggestion[];
}

export async function updateProfile(
  accessToken: string,
  input: {
    bio?: string | null;
    city?: string;
    cityGooglePlaceId?: string;
    displayName?: string;
    groupInvitePolicy?: "everyone" | "from_following_only";
    lat?: number;
    lng?: number;
    pushEnabled?: boolean;
    username?: string;
  },
) {
  const response = await authorizedRequest(accessToken, "/v1/me", {
    body: JSON.stringify(input),
    headers: { "Content-Type": "application/json" },
    method: "PATCH",
  });
  if (!response.ok) {
    throw new Error(await readError(response));
  }
  const payload = (await response.json()) as { user?: FecaUser };
  return payload.user ?? input;
}

export async function fetchNearby(
  accessToken: string,
  options: {
    cityGooglePlaceId?: string;
    intent?: string;
    limit?: number;
    query?: string;
    variant?: string;
  } = {},
) {
  const params = new URLSearchParams({
    limit: String(options.limit ?? 12),
  });
  if (options.cityGooglePlaceId) {
    params.set("cityGooglePlaceId", options.cityGooglePlaceId);
  }
  if (options.intent) {
    params.set("intent", options.intent);
  }
  if (options.query) {
    params.set("query", options.query);
  }
  if (options.variant) {
    params.set("variant", options.variant);
  }

  const response = await authorizedRequest(
    accessToken,
    `/v1/places/nearby?${params.toString()}`,
  );
  if (!response.ok) {
    throw new Error(await readError(response));
  }
  const payload = (await response.json()) as { places?: NearbyPlace[] };
  return payload.places ?? [];
}

export async function fetchPlaceDetail(accessToken: string, googlePlaceId: string) {
  const response = await authorizedRequest(
    accessToken,
    `/v1/places/${encodeURIComponent(googlePlaceId)}`,
  );
  if (!response.ok) {
    throw new Error(await readError(response));
  }
  const payload = (await response.json()) as { place: PlaceDetail };
  return payload.place;
}
