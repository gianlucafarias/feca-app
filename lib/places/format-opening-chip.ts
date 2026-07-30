/**
 * Normaliza `openingChip` del API (a veces mezcla ES + EN, p. ej. "Abre a las Open 24 hours").
 */
export function normalizeOpeningChip(raw: string): string {
  const t = raw
    .trim()
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ");
  if (!t) return t;

  // Prefijo ES + cola EN (Google / plantillas)
  if (/abre\s+a\s+las\s+open\s*24/i.test(t)) {
    return "Abierto 24 horas";
  }

  if (
    /\bopen\s*24\b/i.test(t) ||
    /\b24\s*hours?\b/i.test(t) ||
    /\b24h\b/i.test(t) ||
    /\b24\s*h\b/i.test(t)
  ) {
    return "Abierto 24 horas";
  }

  if (/^open\s+now$/i.test(t)) {
    return "Abierto ahora";
  }

  if (/^opens?\s+at\b/i.test(t)) {
    return t.replace(/^opens?\s+at\b/i, "Abre a las").trim();
  }

  return t;
}
