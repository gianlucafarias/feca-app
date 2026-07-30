import { describe, expect, it } from "vitest";

import { formatPrimaryType } from "./nearby-place-context-line";

describe("formatPrimaryType", () => {
  it("localizes common Google place types", () => {
    expect(formatPrimaryType("coffee_shop")).toBe("Cafetería");
    expect(formatPrimaryType("brunch_restaurant")).toBe("Restaurante de brunch");
    expect(formatPrimaryType("pastry_shop")).toBe("Pastelería");
    expect(formatPrimaryType("ice_cream_shop")).toBe("Heladería");
  });

  it("keeps unknown types readable", () => {
    expect(formatPrimaryType("tea_house")).toBe("tea house");
  });
});
