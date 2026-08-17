import { describe, expect, it } from "vitest";

import { normalizeNotificationDeepLink } from "./notification-deep-link";

describe("normalizeNotificationDeepLink", () => {
  it("accepts supported FECA destinations", () => {
    expect(normalizeNotificationDeepLink("/notifications")).toBe(
      "/notifications",
    );
    expect(normalizeNotificationDeepLink("/user/user_123")).toBe(
      "/user/user_123",
    );
    expect(normalizeNotificationDeepLink(" /place/abc-123 ")).toBe(
      "/place/abc-123",
    );
    expect(normalizeNotificationDeepLink("/group/cuid123")).toBe(
      "/group/cuid123",
    );
    expect(normalizeNotificationDeepLink("/diary/entry%201")).toBe(
      "/diary/entry%201",
    );
    expect(normalizeNotificationDeepLink("/group/plan123/chat")).toBe(
      "/group/plan123/chat",
    );
  });

  it("rejects external, protocol-relative, malformed, and unknown routes", () => {
    expect(normalizeNotificationDeepLink("https://example.com")).toBeNull();
    expect(normalizeNotificationDeepLink("feca://group/123")).toBeNull();
    expect(normalizeNotificationDeepLink("//example.com")).toBeNull();
    expect(normalizeNotificationDeepLink("/group/a/b")).toBeNull();
    expect(normalizeNotificationDeepLink("/admin/curations")).toBeNull();
    expect(normalizeNotificationDeepLink("/group/abc?redirect=evil")).toBeNull();
    expect(normalizeNotificationDeepLink("/group\\evil")).toBeNull();
  });

  it("rejects empty values", () => {
    expect(normalizeNotificationDeepLink()).toBeNull();
    expect(normalizeNotificationDeepLink(null)).toBeNull();
    expect(normalizeNotificationDeepLink("   ")).toBeNull();
  });
});
