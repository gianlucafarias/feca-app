import { apiFetch, getApiBaseUrl, parseError } from "./base";

export type VisitPlaceTagsResponse = {
  userTags: string[];
  placeTags: string[];
  tags: string[];
};

export async function fetchMyVisitPlaceTags(
  accessToken: string,
  options?: { placeId?: string; googlePlaceId?: string },
): Promise<VisitPlaceTagsResponse> {
  const params = new URLSearchParams();
  if (options?.placeId?.trim()) {
    params.set("placeId", options.placeId.trim());
  }
  if (options?.googlePlaceId?.trim()) {
    params.set("googlePlaceId", options.googlePlaceId.trim());
  }

  const qs = params.toString();
  const response = await apiFetch(
    `${getApiBaseUrl()}/v1/me/visit-place-tags${qs ? `?${qs}` : ""}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return (await response.json()) as VisitPlaceTagsResponse;
}

export async function upsertMyVisitPlaceTag(
  accessToken: string,
  input: { label: string; placeId?: string; googlePlaceId?: string },
): Promise<VisitPlaceTagsResponse> {
  const response = await apiFetch(`${getApiBaseUrl()}/v1/me/visit-place-tags`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return (await response.json()) as VisitPlaceTagsResponse;
}
