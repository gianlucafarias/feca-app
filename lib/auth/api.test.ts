import { describe, expect, it } from "vitest";

import {
  mergeAuthenticatedUserAfterProfilePatch,
  normalizeAuthenticatedUser,
  pickDefinedRecord,
} from "./api";
import type { AuthenticatedUser } from "@/types/auth";

const baseUser: AuthenticatedUser = {
  id: "user-1",
  email: "gian@example.com",
  username: "gian",
  displayName: "Gian",
  city: "Madrid",
  cityGooglePlaceId: "madrid-id",
  lat: 40.4168,
  lng: -3.7038,
};

describe("auth payload normalization", () => {
  it("accepts backend snake_case aliases and numeric coordinates", () => {
    const normalized = normalizeAuthenticatedUser({
      ...baseUser,
      city: undefined,
      cityGooglePlaceId: undefined,
      lat: undefined,
      lng: undefined,
      city_google_place_id: "barcelona-id",
      latitude: "41.3874",
      longitude: "2.1686",
      is_admin: true,
    } as AuthenticatedUser & Record<string, unknown>);

    expect(normalized).toMatchObject({
      cityGooglePlaceId: "barcelona-id",
      lat: 41.3874,
      lng: 2.1686,
      isAdmin: true,
    });
  });

  it("keeps the submitted profile patch ahead of a stale partial response", () => {
    const merged = mergeAuthenticatedUserAfterProfilePatch(
      baseUser,
      { city: "Madrid", displayName: "Old name" },
      {
        city: "Barcelona",
        cityGooglePlaceId: "barcelona-id",
        displayName: "Nuevo nombre",
      },
    );

    expect(merged).toMatchObject({
      city: "Barcelona",
      cityGooglePlaceId: "barcelona-id",
      displayName: "Nuevo nombre",
    });
  });

  it("drops null and undefined fields before profile merging", () => {
    expect(
      pickDefinedRecord({ keep: false, zero: 0, empty: "", nil: null, missing: undefined }),
    ).toEqual({ keep: false, zero: 0, empty: "" });
  });
});
