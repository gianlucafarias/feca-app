import type { PlanJoinPolicy, PlanParticipation } from "@/types/feca";

export type PlanCta = {
  label: "Unirme" | "Solicitar unirme" | "Solicitud enviada" | "Ver plan";
  action: "join" | "request" | "pending" | "open";
  disabled: boolean;
};

export function selectPlanCta(
  participation: PlanParticipation,
  joinPolicy: PlanJoinPolicy,
): PlanCta {
  if (participation === "approved") {
    return { label: "Ver plan", action: "open", disabled: false };
  }
  if (participation === "requested") {
    return { label: "Solicitud enviada", action: "pending", disabled: true };
  }
  if (joinPolicy === "request_approval") {
    return { label: "Solicitar unirme", action: "request", disabled: false };
  }
  return { label: "Unirme", action: "join", disabled: false };
}

export function planDateFilterBounds(
  filter: "now" | "today" | "week",
  now = new Date(),
) {
  const start = new Date(now);
  start.setHours(filter === "now" ? now.getHours() : 0, filter === "now" ? now.getMinutes() : 0, 0, 0);
  const end = new Date(start);
  if (filter === "now") end.setHours(end.getHours() + 4);
  if (filter === "today") end.setDate(end.getDate() + 1);
  if (filter === "week") end.setDate(end.getDate() + 7);
  return { from: start.toISOString(), to: end.toISOString() };
}
