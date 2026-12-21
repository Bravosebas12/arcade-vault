import { AUTH_MESSAGES, authError } from "@/features/auth/lib/auth-errors";
import type { AuthError, AuthMode } from "@/features/auth/model/auth";
import { isValidAccountName, normalizeAccountName } from "@/features/session/lib/profile";

export const PASSWORD_MIN = 8;
/** Limit of bcrypt, which Supabase Auth uses to store passwords. */
export const PASSWORD_MAX_BYTES = 72;
export const EMAIL_MAX = 254;

// Something before "@", and a domain with at least one dot after it.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** ?modo= → mode; missing or unknown values are "login". */
export const parseAuthMode = (value: string | null): AuthMode => (value === "registro" || value === "recuperar" ? value : "login");

export const authModeHref = (mode: AuthMode): string => (mode === "login" ? "/acceso" : `/acceso?modo=${mode}`);

export function validateEmail(input: string): AuthError | null {
  const email = input.trim();
  if (email === "") return authError("ESCRIBE TU CORREO", "email");
  return email.length > EMAIL_MAX || !EMAIL_PATTERN.test(email) ? authError("ESE CORREO NO ES VÁLIDO", "email") : null;
}

/** Rules of a new password. Never trimmed: spaces are part of it. */
export function validateNewPassword(password: string): AuthError | null {
  if (Array.from(password).length < PASSWORD_MIN) return authError(`USA AL MENOS ${PASSWORD_MIN} CARACTERES`, "password");
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) return authError("LA CONTRASEÑA ES DEMASIADO LARGA", "password");
  return null;
}

export function validateName(input: string): AuthError | null {
  const name = normalizeAccountName(input);
  if (name === "") return authError("ESCRIBE TU NOMBRE DE JUGADOR", "name");
  return isValidAccountName(name) ? null : authError(AUTH_MESSAGES.nameInvalid, "name");
}

export function validateLogin(form: { email: string; password: string }): AuthError | null {
  return validateEmail(form.email) ?? (form.password === "" ? authError("ESCRIBE TU CONTRASEÑA", "password") : null);
}

/** First invalid field, in the order the form shows them, or null. */
export function validateSignUp(form: { name: string; email: string; password: string }): AuthError | null {
  return validateName(form.name) ?? validateEmail(form.email) ?? validateNewPassword(form.password);
}
