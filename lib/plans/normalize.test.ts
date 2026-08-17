import { describe, expect, it } from "vitest";

import { mapApiPlanToFecaPlan, normalizeApiPlan } from "./normalize";

describe("plan wire normalization", () => {
  it("accepts snake_case aliases while emitting the canonical contract", () => {
    const plan = normalizeApiPlan({
      id: "plan-1",
      name: "Café el sábado",
      join_policy: "request_approval",
      participation_state: "requested",
      next_event: {
        date: "2026-08-22T11:00:00Z",
        status: "confirmed",
        place: {
          id: "place-1",
          name: "La Esquina",
          area_label: "Centro",
          map_lat: -31.66,
          map_lng: -60.71,
        },
      },
      member_preview: [{ user: { id: "u1", displayName: "Gian" }, status: "active" }],
      member_count: 1,
    });

    expect(plan.name).toBe("Café el sábado");
    expect(plan.joinPolicy).toBe("request_approval");
    expect(plan.participationState).toBe("requested");
    expect(plan.nextEvent?.place.areaLabel).toBe("Centro");
    expect(mapApiPlanToFecaPlan(plan)).toMatchObject({
      title: "Café el sábado",
      zone: "Centro",
      viewerParticipation: "requested",
    });
  });

  it("redacts missing event data into a safe view model", () => {
    const plan = mapApiPlanToFecaPlan(normalizeApiPlan({ id: "empty", name: "Sin fecha" }));
    expect(plan.placeName).toBe("Lugar por confirmar");
    expect(plan.dateTime).toBeNull();
    expect(plan.zone).toBe("Tu ciudad");
  });
});
