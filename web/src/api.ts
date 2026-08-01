export const API_BASE_URL = import.meta.env.DEV
  ? ""
  : (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ||
    "https://api.feca.cc";

export const WEB_PLACES_ORIGIN = "web";

export type FecaUser = {
  id: string;
  email: string;
  displayName: string;
  username: string;
  avatarUrl?: string;
  city?: string;
  cityGooglePlaceId?: string;
  lat?: number;
  lng?: number;
};

export type WebSession = {
  accessToken: string;
  accessTokenExpiresAt: string;
  user: FecaUser;
};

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
};

export type PlaceDetail = NearbyPlace & {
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
};

export type WebUserSummary = {
  id: string;
  displayName: string;
  username?: string;
  avatarUrl?: string | null;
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
  visitedAt: string;
  createdAt?: string;
};

export type WebGroupEvent = {
  id: string;
  place: WebPlaceSummary;
  date: string;
  status: "proposed" | "confirmed" | "completed" | string;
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
  coverImageUrl?: string | null;
  places?: WebPlaceSummary[];
  orderedPlaces?: Array<{
    note?: string;
    place: WebPlaceSummary;
    position: number;
  }>;
  visibility?: "private" | "unlisted" | "public" | string | null;
  publishedAt?: string | null;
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
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);
  headers.set("X-FECA-Places-Origin", WEB_PLACES_ORIGIN);
  return fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: "include",
    headers,
  });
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

export async function createWebGroup(accessToken: string, name: string) {
  const payload = await authorizedJsonRequest<{ group?: WebGroup }>(
    accessToken,
    "/v1/groups",
    {
      body: JSON.stringify({ memberIds: [], name }),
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
    visibility?: "private" | "unlisted" | "public";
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
    visibility?: "private" | "unlisted" | "public";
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
  googlePlaceId: string,
) {
  const payload = await authorizedJsonRequest<{ diary?: WebDiary }>(
    accessToken,
    `/v1/diaries/${encodeURIComponent(diaryId)}/places`,
    {
      body: JSON.stringify({ googlePlaceId }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    },
  );
  if (!payload.diary) throw new Error("No pudimos sumar el lugar.");
  return payload.diary;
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
    city: string;
    cityGooglePlaceId: string;
    lat: number;
    lng: number;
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
