/** Value of ?modo= in /acceso; anything else is "login". */
export type AuthMode = "login" | "registro" | "recuperar";
export type AuthField = "name" | "email" | "password";

export type AuthError = {
  status: "error";
  message: string;
  field?: AuthField;
  /** The email is not confirmed yet: offer to send the link again. */
  canResend?: boolean;
};

export type AuthResult =
  | { status: "ok" }
  /** A link was (maybe) sent: whether the email has an account is never revealed. */
  | { status: "check-email" }
  | AuthError;
