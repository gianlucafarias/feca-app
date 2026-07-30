import type { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";

type IconName = ComponentProps<typeof Ionicons>["name"];

const ICONS: Record<string, IconName> = {
  weekday_morning: "sunny-outline",
  weekday_afternoon: "partly-sunny-outline",
  weekday_evening: "moon-outline",
  weekend_day: "cafe-outline",
  weekend_night: "wine-outline",
  flexible_schedule: "infinite-outline",
  solo: "person-outline",
  couple: "heart-outline",
  small_group: "people-outline",
  large_group: "people-circle-outline",
  atmosphere: "sparkles-outline",
  food_drink: "restaurant-outline",
  price: "pricetag-outline",
  distance: "location-outline",
  quiet: "volume-mute-outline",
  service: "hand-left-outline",
  small_bar: "beer-outline",
  specialty_over_brunch: "cafe-outline",
  reading_spots: "book-outline",
  wifi_outlets: "wifi-outline",
  terrace: "sunny-outline",
  indoor_table: "home-outline",
  bright_light: "bulb-outline",
};

export function iconForOnboardingOption(id: string): IconName {
  return ICONS[id] ?? "ellipse-outline";
}
