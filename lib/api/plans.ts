import type {
  ApiPlan,
  ApiPlanChatPage,
  ApiPlanDiscoveryWindow,
  ApiEventRsvp,
  ApiPlanRequest,
  ApiPlansDiscoveryResponse,
} from "@/types/api";
import type { CreatePlanInput } from "@/types/feca";

import {
  ApiRequestError,
  apiFetch,
  getApiBaseUrl,
  parseApiErrorJson,
} from "./base";
import {
  normalizeApiPlan,
  normalizeApiPlanChatPage,
  normalizeApiPlanRequest,
  normalizeApiPlansResponse,
} from "@/lib/plans/normalize";

function authHeaders(accessToken: string, json = false) {
  return {
    Authorization: `Bearer ${accessToken}`,
    ...(json ? { "Content-Type": "application/json" } : {}),
  };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new ApiRequestError("Respuesta inválida del servidor", response.status);
  }
}

async function throwApiError(response: Response): Promise<never> {
  const { message, code } = await parseApiErrorJson(response);
  throw new ApiRequestError(message, response.status, code);
}

export type FetchPlansDiscoveryParams = {
  cityGooglePlaceId?: string | null;
  window?: ApiPlanDiscoveryWindow;
  cursor?: string | null;
  limit?: number;
  from?: string;
  to?: string;
  minLat?: number;
  maxLat?: number;
  minLng?: number;
  maxLng?: number;
  signal?: AbortSignal;
};

export async function fetchPlansDiscovery(
  accessToken: string,
  params: FetchPlansDiscoveryParams = {},
): Promise<ApiPlansDiscoveryResponse> {
  const query = new URLSearchParams();
  if (params.cityGooglePlaceId?.trim()) query.set("cityGooglePlaceId", params.cityGooglePlaceId.trim());
  if (params.window) query.set("window", params.window);
  if (params.cursor?.trim()) query.set("cursor", params.cursor.trim());
  if (params.from?.trim()) query.set("from", params.from.trim());
  if (params.to?.trim()) query.set("to", params.to.trim());
  if (params.minLat != null) query.set("minLat", String(params.minLat));
  if (params.maxLat != null) query.set("maxLat", String(params.maxLat));
  if (params.minLng != null) query.set("minLng", String(params.minLng));
  if (params.maxLng != null) query.set("maxLng", String(params.maxLng));
  query.set("limit", String(Math.min(Math.max(params.limit ?? 30, 1), 100)));
  const response = await apiFetch(
    `${getApiBaseUrl()}/v1/plans/discover?${query.toString()}`,
    { headers: authHeaders(accessToken), signal: params.signal },
  );
  if (!response.ok) await throwApiError(response);
  return normalizeApiPlansResponse(await readJson(response));
}

export async function fetchPlan(planId: string, accessToken: string): Promise<ApiPlan> {
  const response = await apiFetch(
    `${getApiBaseUrl()}/v1/plans/${encodeURIComponent(planId)}`,
    { headers: authHeaders(accessToken) },
  );
  if (!response.ok) await throwApiError(response);
  const payload = await readJson(response);
  const record = payload !== null && typeof payload === "object" && !Array.isArray(payload)
    ? (payload as Record<string, unknown>)
    : null;
  return normalizeApiPlan(record?.plan ?? payload);
}

export async function createPlan(
  accessToken: string,
  input: CreatePlanInput,
): Promise<ApiPlan> {
  const response = await apiFetch(`${getApiBaseUrl()}/v1/plans`, {
    method: "POST",
    headers: authHeaders(accessToken, true),
    body: JSON.stringify({
      name: input.title,
      ...(input.placeId ? { placeId: input.placeId } : {}),
      ...(input.googlePlaceId ? { googlePlaceId: input.googlePlaceId } : {}),
      ...(input.dateTime ? { date: input.dateTime } : {}),
      visibility: input.visibility,
      joinPolicy: input.joinPolicy,
      ...(input.description ? { description: input.description } : {}),
      ...(input.inviteUserIds?.length ? { inviteUserIds: input.inviteUserIds } : {}),
    }),
  });
  if (!response.ok) await throwApiError(response);
  const payload = await readJson(response);
  const record = payload !== null && typeof payload === "object" && !Array.isArray(payload)
    ? (payload as Record<string, unknown>)
    : null;
  return normalizeApiPlan(record?.plan ?? payload);
}

async function planAction(
  planId: string,
  accessToken: string,
  action: string,
  body?: Record<string, unknown>,
): Promise<ApiPlan | null> {
  const response = await apiFetch(
    `${getApiBaseUrl()}/v1/plans/${encodeURIComponent(planId)}/${action}`,
    {
      method: "POST",
      headers: authHeaders(accessToken, Boolean(body)),
      ...(body ? { body: JSON.stringify(body) } : {}),
    },
  );
  if (response.status === 204) return null;
  if (!response.ok) await throwApiError(response);
  const payload = await readJson(response);
  const record = payload !== null && typeof payload === "object" && !Array.isArray(payload)
    ? (payload as Record<string, unknown>)
    : null;
  return normalizeApiPlan(record?.plan ?? payload);
}

export const joinPlan = (planId: string, accessToken: string) =>
  planAction(planId, accessToken, "join");

export const requestToJoinPlan = (planId: string, accessToken: string) =>
  planAction(planId, accessToken, "join");

export async function cancelPlanJoinRequest(planId: string, accessToken: string) {
  return planAction(planId, accessToken, "join-request/cancel", undefined);
}

export const leavePlan = (planId: string, accessToken: string) =>
  planAction(planId, accessToken, "leave");

export async function setPlanRsvp(
  planId: string,
  eventId: string,
  accessToken: string,
  rsvp: ApiEventRsvp,
): Promise<ApiPlan> {
  const response = await apiFetch(
    `${getApiBaseUrl()}/v1/plans/${encodeURIComponent(planId)}/events/${encodeURIComponent(eventId)}/rsvp`,
    {
      method: "POST",
      headers: authHeaders(accessToken, true),
      body: JSON.stringify({ rsvp }),
    },
  );
  if (!response.ok) await throwApiError(response);
  const payload = await readJson(response);
  const record = payload !== null && typeof payload === "object" && !Array.isArray(payload)
    ? (payload as Record<string, unknown>)
    : null;
  return normalizeApiPlan(record?.plan ?? payload);
}

export async function reportPlan(
  planId: string,
  accessToken: string,
  reason: string,
): Promise<void> {
  const response = await apiFetch(
    `${getApiBaseUrl()}/v1/plans/${encodeURIComponent(planId)}/report`,
    {
      method: "POST",
      headers: authHeaders(accessToken, true),
      body: JSON.stringify({ reason }),
    },
  );
  if (!response.ok) await throwApiError(response);
  await readJson(response);
}

export async function fetchPlanRequests(
  planId: string,
  accessToken: string,
): Promise<ApiPlanRequest[]> {
  const response = await apiFetch(
    `${getApiBaseUrl()}/v1/plans/${encodeURIComponent(planId)}/join-requests`,
    { headers: authHeaders(accessToken) },
  );
  if (!response.ok) await throwApiError(response);
  const payload = await readJson(response);
  const record = payload !== null && typeof payload === "object" && !Array.isArray(payload)
    ? (payload as Record<string, unknown>)
    : null;
  const rows = record?.requests ?? payload;
  return Array.isArray(rows) ? rows.map(normalizeApiPlanRequest) : [];
}

export async function resolvePlanRequest(
  planId: string,
  memberId: string,
  accessToken: string,
  decision: "approve" | "reject",
): Promise<ApiPlanRequest> {
  const response = await apiFetch(
    `${getApiBaseUrl()}/v1/plans/${encodeURIComponent(planId)}/join-requests/${encodeURIComponent(memberId)}/${decision}`,
    {
      method: "POST",
      headers: authHeaders(accessToken, true),
      body: JSON.stringify({}),
    },
  );
  if (!response.ok) await throwApiError(response);
  return normalizeApiPlanRequest(await readJson(response));
}

export async function fetchPlanChat(
  planId: string,
  accessToken: string,
  params: { cursor?: string | null; since?: string | null; limit?: number } = {},
): Promise<ApiPlanChatPage> {
  const query = new URLSearchParams();
  if (params.cursor?.trim()) query.set("cursor", params.cursor.trim());
  if (params.since?.trim()) query.set("since", params.since.trim());
  query.set("limit", String(Math.min(Math.max(params.limit ?? 30, 1), 100)));
  const response = await apiFetch(
    `${getApiBaseUrl()}/v1/plans/${encodeURIComponent(planId)}/messages?${query.toString()}`,
    { headers: authHeaders(accessToken) },
  );
  if (!response.ok) {
    await throwApiError(response);
  }
  return normalizeApiPlanChatPage(await readJson(response));
}

export async function sendPlanChatMessage(
  planId: string,
  accessToken: string,
  body: string,
): Promise<ApiPlanChatPage["messages"][number]> {
  const response = await apiFetch(
    `${getApiBaseUrl()}/v1/plans/${encodeURIComponent(planId)}/messages`,
    {
      method: "POST",
      headers: authHeaders(accessToken, true),
      body: JSON.stringify({ body }),
    },
  );
  if (!response.ok) await throwApiError(response);
  const payload = await readJson(response);
  const record = payload !== null && typeof payload === "object" && !Array.isArray(payload)
    ? (payload as Record<string, unknown>)
    : null;
  const page = normalizeApiPlanChatPage({ messages: [record?.message ?? payload] });
  if (!page.messages[0]?.id || !page.messages[0].body) {
    throw new ApiRequestError("Respuesta inválida del servidor", response.status);
  }
  return page.messages[0];
}
