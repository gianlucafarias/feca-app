import { describe, expect, it } from "vitest";

import { selectPlanCta } from "./state";

describe("plan CTA selection", () => {
  it("uses the open join CTA for a public plan", () => {
    expect(selectPlanCta("none", "open")).toEqual({
      label: "Unirme",
      action: "join",
      disabled: false,
    });
  });

  it("uses request approval without changing the wire vocabulary", () => {
    expect(selectPlanCta("none", "request_approval").label).toBe("Solicitar unirme");
  });

  it("normalizes approved and requested participation into stable UI states", () => {
    expect(selectPlanCta("approved", "open").action).toBe("open");
    expect(selectPlanCta("requested", "request_approval")).toMatchObject({
      action: "pending",
      disabled: true,
    });
  });
});
