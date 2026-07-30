export type OpeningHoursRow = {
  day: string;
  hours: string;
  isToday: boolean;
};

const WEEKDAYS = [
  ["domingo", "sunday"],
  ["lunes", "monday"],
  ["martes", "tuesday"],
  ["miércoles", "miercoles", "wednesday"],
  ["jueves", "thursday"],
  ["viernes", "friday"],
  ["sábado", "sabado", "saturday"],
] as const;

const SPANISH_WEEKDAYS = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
] as const;

function normalizeToken(value: string) {
  return value.trim().toLocaleLowerCase("es-ES");
}

function weekdayIndex(value: string) {
  const token = normalizeToken(value);
  return WEEKDAYS.findIndex((aliases) =>
    aliases.some((alias) => token.startsWith(alias)),
  );
}

function toTwentyFourHour(
  _match: string,
  hourRaw: string,
  minuteRaw: string | undefined,
  periodRaw: string,
) {
  const period = periodRaw.toUpperCase();
  const hour = Number(hourRaw);
  const minute = minuteRaw ?? "00";
  const normalizedHour =
    period === "P" && hour < 12
      ? hour + 12
      : period === "A" && hour === 12
        ? 0
        : hour;

  return `${String(normalizedHour).padStart(2, "0")}:${minute}`;
}

export function localizeOpeningHours(hours: string) {
  return hours
    .replace(/Open 24 hours/gi, "Abierto 24 horas")
    .replace(/Closed/gi, "Cerrado")
    .replace(
      /(\d{1,2})(?::(\d{2}))?[\s\u00a0\u202f]*([AP])\.?[\s\u00a0\u202f]*M\.?/gi,
      toTwentyFourHour,
    );
}

export function formatOpeningHours(
  lines: string[],
  now = new Date(),
): OpeningHoursRow[] {
  const today = now.getDay();

  return lines.map((line) => {
    const separator = line.indexOf(":");
    const rawDay = separator >= 0 ? line.slice(0, separator) : line;
    const rawHours = separator >= 0 ? line.slice(separator + 1) : "";
    const dayIndex = weekdayIndex(rawDay);
    const day =
      dayIndex >= 0
        ? SPANISH_WEEKDAYS[dayIndex]
        : rawDay.trim().replace(/^./, (letter) => letter.toUpperCase());

    return {
      day,
      hours: localizeOpeningHours(rawHours.trim() || "—"),
      isToday: dayIndex === today,
    };
  });
}
