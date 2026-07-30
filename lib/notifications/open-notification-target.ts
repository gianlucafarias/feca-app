import { router, type Href } from "expo-router";

import type { ApiNotification } from "@/types/api";
import { normalizeNotificationDeepLink } from "./notification-deep-link";

export function openNotificationDeepLink(deepLink?: string | null) {
  const normalized = normalizeNotificationDeepLink(deepLink);
  if (!normalized) {
    return false;
  }

  router.push(normalized as Href);
  return true;
}

export function openApiNotification(notification: ApiNotification) {
  if (openNotificationDeepLink(notification.deepLink)) {
    return;
  }

  if (notification.type === "follow" && notification.actor) {
    router.push(`/user/${notification.actor.id}` as Href);
  }
}
