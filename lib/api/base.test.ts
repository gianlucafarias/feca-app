import { describe, expect, it } from "vitest";

import {
  ApiRequestError,
  parseApiErrorJson,
  rethrowWithNetworkHelp,
} from "./base";

describe("parseApiErrorJson", () => {
  it("preserves an actionable backend message and code", async () => {
    const response = new Response(
      JSON.stringify({
        message: "El nombre de usuario ya existe.",
        code: "USERNAME_TAKEN",
      }),
      { status: 409 },
    );

    await expect(parseApiErrorJson(response)).resolves.toEqual({
      message: "El nombre de usuario ya existe.",
      code: "USERNAME_TAKEN",
    });
  });

  it("joins validation messages without exposing arbitrary details", async () => {
    const response = new Response(
      JSON.stringify({
        message: ["El nombre es obligatorio.", "La ciudad no es válida."],
        details: { internalField: "must-not-leak" },
      }),
      { status: 400 },
    );

    await expect(parseApiErrorJson(response)).resolves.toEqual({
      message: "El nombre es obligatorio.\nLa ciudad no es válida.",
      code: undefined,
    });
  });

  it("uses a clear status-specific fallback for an invalid body", async () => {
    const response = new Response("<html>upstream unavailable</html>", {
      status: 503,
    });

    await expect(parseApiErrorJson(response)).resolves.toEqual({
      message:
        "El servicio no está disponible ahora. Vuelve a intentarlo en unos minutos.",
    });
  });
});

describe("network error normalization", () => {
  it("converts platform fetch failures into a user-facing message", () => {
    expect(() => rethrowWithNetworkHelp(new Error("Network request failed"))).toThrow(
      "No pudimos conectar con FECA. Comprueba tu conexión y vuelve a intentarlo.",
    );
  });

  it("keeps non-network errors intact", () => {
    const error = new ApiRequestError("No autorizado", 401, "UNAUTHORIZED");
    expect(() => rethrowWithNetworkHelp(error)).toThrow(error);
  });
});
