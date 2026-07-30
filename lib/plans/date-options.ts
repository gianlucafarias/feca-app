export type PlanDateOption = { label: string; value: string };

const DAY_NAMES = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"] as const;
const MONTH_NAMES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
] as const;

/** Próximos 14 días (mañana + 13) como opciones para proponer una salida. */
export function buildPlanDateOptions(): PlanDateOption[] {
  const options: PlanDateOption[] = [];
  const today = new Date();
  for (let i = 1; i <= 14; i += 1) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const label =
      i === 1
        ? "Mañana"
        : `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;
    options.push({ label, value: iso });
  }
  return options;
}
