import type { AuthError, AuthField } from "@/features/auth/model/auth";

export const AUTH_MESSAGES = {
  connection: "NO SE PUDO CONECTAR. INTÉNTALO DE NUEVO",
  nameTaken: "ESE NOMBRE YA ESTÁ OCUPADO",
  nameInvalid: "ESE NOMBRE NO ES VÁLIDO",
  link: "EL ENLACE NO ES VÁLIDO O HA CADUCADO",
} as const;

const RATE_LIMITED = "DEMASIADOS INTENTOS. ESPERA UNOS MINUTOS";
const SIGNUP_CLOSED = "EL REGISTRO ESTÁ CERRADO";

const BY_CODE: Readonly<Record<string, Omit<AuthError, "status">>> = {
  invalid_credentials: { message: "CORREO O CONTRASEÑA INCORRECTOS" },
  email_not_confirmed: { message: "CONFIRMA TU CORREO PARA ENTRAR", canResend: true },
  email_address_invalid: { message: "ESE CORREO NO ES VÁLIDO", field: "email" },
  weak_password: { message: "LA CONTRASEÑA ES DEMASIADO DÉBIL", field: "password" },
  same_password: { message: "USA UNA CONTRASEÑA DISTINTA DE LA ANTERIOR", field: "password" },
  over_request_rate_limit: { message: RATE_LIMITED },
  over_email_send_rate_limit: { message: RATE_LIMITED },
  signup_disabled: { message: SIGNUP_CLOSED },
  email_provider_disabled: { message: SIGNUP_CLOSED },
};

export const authError = (message: string, field?: AuthField): AuthError => ({ status: "error", message, ...(field ? { field } : {}) });

/** Error `code` of Supabase Auth, or undefined (network errors have none). */
export function errorCode(error: unknown): string | undefined {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : undefined;
}

/** Translates a Supabase Auth error by its code, never by its text. Unknown or missing codes read as a connection problem. */
export function toAuthError(error: unknown): AuthError {
  const code = errorCode(error);
  const known = code !== undefined && Object.hasOwn(BY_CODE, code) ? BY_CODE[code] : undefined;
  return { status: "error", ...(known ?? { message: AUTH_MESSAGES.connection }) };
}
