import { describe, expect, it } from "vitest";
import { AUTH_MESSAGES, toAuthError } from "@/features/auth/lib/auth-errors";

describe("toAuthError", () => {
  it.each([
    ["invalid_credentials", "CORREO O CONTRASEÑA INCORRECTOS", undefined],
    ["email_address_invalid", "ESE CORREO NO ES VÁLIDO", "email"],
    ["weak_password", "LA CONTRASEÑA ES DEMASIADO DÉBIL", "password"],
    ["same_password", "USA UNA CONTRASEÑA DISTINTA DE LA ANTERIOR", "password"],
    ["over_request_rate_limit", "DEMASIADOS INTENTOS. ESPERA UNOS MINUTOS", undefined],
    ["over_email_send_rate_limit", "DEMASIADOS INTENTOS. ESPERA UNOS MINUTOS", undefined],
    ["signup_disabled", "EL REGISTRO ESTÁ CERRADO", undefined],
  ])("translates %s", (code, message, field) => {
    const error = toAuthError({ code, message: "English text" });
    expect(error).toMatchObject({ status: "error", message });
    expect(error.field).toBe(field);
  });

  it("offers to resend the email when it is not confirmed", () => {
    expect(toAuthError({ code: "email_not_confirmed" }).canResend).toBe(true);
  });

  it("reads unknown or missing codes as a connection problem", () => {
    for (const error of [{ code: "whatever" }, { code: "toString" }, new TypeError("fetch failed"), null]) {
      expect(toAuthError(error)).toEqual({ status: "error", message: AUTH_MESSAGES.connection });
    }
  });
});
