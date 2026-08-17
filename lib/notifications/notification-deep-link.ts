const STATIC_NOTIFICATION_ROUTES = new Set(["/notifications"]);
const ENTITY_ROUTE_PATTERN =
  /^\/(?:diary|place|user)\/[^/?#\\\s]+$|^\/group\/[^/?#\\\s]+(?:\/chat)?$/;

export function normalizeNotificationDeepLink(
  deepLink?: string | null,
): string | null {
  const normalized = deepLink?.trim();
  if (!normalized) {
    return null;
  }

  if (STATIC_NOTIFICATION_ROUTES.has(normalized)) {
    return normalized;
  }

  return ENTITY_ROUTE_PATTERN.test(normalized) ? normalized : null;
}
