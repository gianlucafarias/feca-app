type ErrorPayload = {
  message?: string | string[];
  error?: string;
  code?: string;
  details?: unknown;
};

export const FECA_PLACES_ORIGIN_HEADER = "X-FECA-Places-Origin";

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
  }

  static is(e: unknown): e is ApiRequestError {
    return e instanceof ApiRequestError;
  }
}

/** Lee `{ message, code? }` del cuerpo de error (un solo `json()`). */
export async function parseApiErrorJson(
  response: Response,
): Promise<{ message: string; code?: string }> {
  try {
    const payload = (await response.json()) as ErrorPayload;
    const payloadMessage = Array.isArray(payload.message)
      ? payload.message.filter(Boolean).join("\n")
      : payload.message;
    const message =
      payloadMessage?.trim() ||
      payload.error?.trim() ||
      defaultApiErrorMessage(response.status);
    const code = typeof payload.code === "string" ? payload.code : undefined;
    return { message, code };
  } catch {
    return { message: defaultApiErrorMessage(response.status) };
  }
}

function defaultApiErrorMessage(status: number): string {
  if (status === 400 || status === 422) {
    return "Revisa los datos e inténtalo de nuevo.";
  }
  if (status === 401) {
    return "Tu sesión caducó. Vuelve a iniciar sesión.";
  }
  if (status === 403) {
    return "No tienes permiso para realizar esta acción.";
  }
  if (status === 404) {
    return "No encontramos lo que buscas.";
  }
  if (status === 409) {
    return "Ese cambio entra en conflicto con información existente.";
  }
  if (status === 429) {
    return "Has hecho demasiados intentos. Espera un momento y vuelve a probar.";
  }
  return status >= 500
    ? "El servicio no está disponible ahora. Vuelve a intentarlo en unos minutos."
    : "No pudimos completar la solicitud. Vuelve a intentarlo.";
}

export function getApiBaseUrl(): string {
  const baseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (!baseUrl) {
    throw new Error("EXPO_PUBLIC_API_BASE_URL is not configured");
  }
  return baseUrl.replace(/\/+$/, "");
}

const DEFAULT_API_TIMEOUT_MS = 15_000;

export async function apiFetch(
  input: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_API_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  let didTimeout = false;
  const abortFromCaller = () => controller.abort();

  if (init.signal?.aborted) {
    controller.abort();
  } else {
    init.signal?.addEventListener("abort", abortFromCaller, { once: true });
  }

  const timeout = setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (didTimeout) {
      throw new Error(
        "FECA está tardando más de lo esperado. Comprueba tu conexión y vuelve a intentarlo.",
      );
    }
    return rethrowWithNetworkHelp(error);
  } finally {
    clearTimeout(timeout);
    init.signal?.removeEventListener("abort", abortFromCaller);
  }
}

export async function parseError(response: Response): Promise<string> {
  const { message } = await parseApiErrorJson(response);
  return message;
}

/**
 * Convierte fallos de `fetch` (sin respuesta HTTP) en un mensaje accionable.
 * En RN suele aparecer como "Network request failed".
 */
export function rethrowWithNetworkHelp(error: unknown): never {
  const raw = error instanceof Error ? error.message : String(error);
  if (/network request failed|failed to fetch|load failed|network error/i.test(raw)) {
    throw new Error(
      "No pudimos conectar con FECA. Comprueba tu conexión y vuelve a intentarlo.",
    );
  }
  throw error instanceof Error ? error : new Error(raw);
}
