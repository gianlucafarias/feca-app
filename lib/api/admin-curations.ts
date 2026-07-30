import type {
  ApiAdminCity,
  ApiPlaceCuration,
  CreatePlaceCurationInput,
  SetPlaceVisibilityInput,
  UpdatePlaceCurationInput,
} from "@/types/api";

import { apiFetch, getApiBaseUrl, parseError } from "./base";

type CurationsListResponse = ApiPlaceCuration[] | { curations?: ApiPlaceCuration[] };

function authHeaders(accessToken: string) {
  return {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
  };
}

type CurationsCityFilter = {
  cityId?: string | null;
  cityGooglePlaceId?: string | null;
};

export async function listAdminCities(accessToken: string): Promise<ApiAdminCity[]> {
  const response = await apiFetch(`${getApiBaseUrl()}/v1/admin/cities`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  const data = (await response.json()) as ApiAdminCity[] | { cities?: ApiAdminCity[] };
  return Array.isArray(data) ? data : data.cities ?? [];
}

export async function listCurations(
  accessToken: string,
  filter?: CurationsCityFilter | null,
): Promise<ApiPlaceCuration[]> {
  const url = new URL(`${getApiBaseUrl()}/v1/admin/curations`);
  if (filter?.cityId?.trim()) {
    url.searchParams.set("cityId", filter.cityId.trim());
  } else if (filter?.cityGooglePlaceId?.trim()) {
    url.searchParams.set("cityGooglePlaceId", filter.cityGooglePlaceId.trim());
  }

  const response = await apiFetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  const data = (await response.json()) as CurationsListResponse;
  return Array.isArray(data) ? data : data.curations ?? [];
}

export async function createCuration(
  accessToken: string,
  input: CreatePlaceCurationInput,
): Promise<ApiPlaceCuration> {
  const response = await apiFetch(`${getApiBaseUrl()}/v1/admin/curations`, {
    method: "POST",
    headers: authHeaders(accessToken),
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  const data = (await response.json()) as ApiPlaceCuration | { curation: ApiPlaceCuration };
  return "curation" in data ? data.curation : data;
}

export async function updateCuration(
  accessToken: string,
  curationId: string,
  input: UpdatePlaceCurationInput,
): Promise<ApiPlaceCuration> {
  const response = await apiFetch(
    `${getApiBaseUrl()}/v1/admin/curations/${encodeURIComponent(curationId)}`,
    {
      method: "PATCH",
      headers: authHeaders(accessToken),
      body: JSON.stringify(input),
    },
  );

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  const data = (await response.json()) as ApiPlaceCuration | { curation: ApiPlaceCuration };
  return "curation" in data ? data.curation : data;
}

export async function setPlaceVisibility(
  accessToken: string,
  input: SetPlaceVisibilityInput,
): Promise<void> {
  const response = await apiFetch(`${getApiBaseUrl()}/v1/admin/places/visibility`, {
    method: "PATCH",
    headers: authHeaders(accessToken),
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }
}

export async function deleteCuration(
  accessToken: string,
  curationId: string,
): Promise<void> {
  const response = await apiFetch(
    `${getApiBaseUrl()}/v1/admin/curations/${encodeURIComponent(curationId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!response.ok) {
    throw new Error(await parseError(response));
  }
}
