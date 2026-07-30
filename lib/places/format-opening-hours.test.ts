import { describe, expect, it } from "vitest";

import {
  formatOpeningHours,
  localizeOpeningHours,
} from "@/lib/places/format-opening-hours";

describe("formatOpeningHours", () => {
  it("localizes English weekdays and highlights today", () => {
    expect(
      formatOpeningHours(
        ["Monday: 8:30 AM – 6:00 PM", "Tuesday: Closed"],
        new Date("2026-07-27T12:00:00Z"),
      ),
    ).toEqual([
      { day: "Lunes", hours: "08:30 – 18:00", isToday: true },
      { day: "Martes", hours: "Cerrado", isToday: false },
    ]);
  });

  it("keeps Spanish weekdays and localizes special values", () => {
    expect(
      formatOpeningHours(
        ["miércoles: Open 24 hours"],
        new Date("2026-07-29T12:00:00Z"),
      ),
    ).toEqual([
      {
        day: "Miércoles",
        hours: "Abierto 24 horas",
        isToday: true,
      },
    ]);
  });
});

describe("localizeOpeningHours", () => {
  it("converts noon and midnight to 24-hour time", () => {
    expect(localizeOpeningHours("12:00 AM – 12:30 PM")).toBe(
      "00:00 – 12:30",
    );
  });
});
