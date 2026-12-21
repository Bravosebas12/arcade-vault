import type { SupabaseClient } from "@supabase/supabase-js";
import { AUTH_MESSAGES, authError, errorCode, toAuthError } from "@/features/auth/lib/auth-errors";
import { validateEmail, validateLogin, validateNewPassword, validateSignUp } from "@/features/auth/lib/auth-form";
import type { AuthResult } from "@/features/auth/model/auth";
import { normalizeAccountName } from "@/features/session/lib/profile";
import type { Database } from "@/shared/lib/supabase/database.types";

// Auth operations of the browser. They run here and not in Server Actions because Supabase limits
// attempts per IP, and from the server every player would share the same one (SPEC 17).
// None of them throws, and none logs emails, passwords or tokens.

type Client = SupabaseClient<Database>;

// Loaded on demand so supabase-js stays out of the initial JS.
async function getClient(): Promise<Client | null> {
  const { createClient } = await import("@/shared/lib/supabase/client");
  return createClient();
}

async function run(operation: (client: Client) => Promise<AuthResult>): Promise<AuthResult> {
  try {
    const client = await getClient();
    return client ? await operation(client) : authError(AUTH_MESSAGES.connection);
  } catch {
    return authError(AUTH_MESSAGES.connection);
  }
}

const confirmUrl = () => `${window.location.origin}/auth/confirm`;

export async function signUpPlayer(form: { name: string; email: string; password: string }): Promise<AuthResult> {
  const invalid = validateSignUp(form);
  if (invalid) return invalid;
  const name = normalizeAccountName(form.name);

  return run(async (client) => {
    const { data: available, error: nameError } = await client.rpc("is_player_name_available", { p_player_name: name });
    if (nameError) return authError(AUTH_MESSAGES.connection);
    if (!available) return authError(AUTH_MESSAGES.nameTaken, "name");

    const { data, error } = await client.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: { data: { player_name: name }, emailRedirectTo: confirmUrl() },
    });
    if (error) {
      // Same screen as a new email, so the form never reveals who has an account.
      const code = errorCode(error);
      return code === "email_exists" || code === "user_already_exists" ? { status: "check-email" } : toAuthError(error);
    }
    return data.session ? { status: "ok" } : { status: "check-email" };
  });
}

export async function signInPlayer(form: { email: string; password: string }): Promise<AuthResult> {
  const invalid = validateLogin(form);
  if (invalid) return invalid;

  return run(async (client) => {
    const { error } = await client.auth.signInWithPassword({ email: form.email.trim(), password: form.password });
    return error ? toAuthError(error) : { status: "ok" };
  });
}

export async function resendConfirmation(email: string): Promise<AuthResult> {
  const invalid = validateEmail(email);
  if (invalid) return invalid;

  return run(async (client) => {
    const { error } = await client.auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: confirmUrl() } });
    return error ? toAuthError(error) : { status: "check-email" };
  });
}

export async function requestPasswordReset(email: string): Promise<AuthResult> {
  const invalid = validateEmail(email);
  if (invalid) return invalid;

  return run(async (client) => {
    const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: confirmUrl() });
    // Supabase only applies the per-email limit to emails with an account: showing it would reveal them.
    if (error && errorCode(error) !== "over_email_send_rate_limit") return toAuthError(error);
    return { status: "check-email" };
  });
}

export type EmailLinkType = "email" | "recovery";

export const parseEmailLinkType = (value: string | null): EmailLinkType | null => (value === "email" || value === "recovery" ? value : null);

/** Spends the one-time token of an email link and signs in. Works on any device. */
export async function verifyEmailLink(tokenHash: string, type: EmailLinkType): Promise<AuthResult> {
  return run(async (client) => {
    const { error } = await client.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return { status: "ok" };
    // Without a code the request never got an answer: the link may still be good.
    const code = errorCode(error);
    return code === undefined || code === "over_request_rate_limit" ? toAuthError(error) : authError(AUTH_MESSAGES.link);
  });
}

/** Sets the new password after a recovery link and closes the account's other sessions. */
export async function changePassword(password: string): Promise<AuthResult> {
  const invalid = validateNewPassword(password);
  if (invalid) return invalid;

  return run(async (client) => {
    const { error } = await client.auth.updateUser({ password });
    if (error) return toAuthError(error);
    // The password is already changed: a failure here must not read as one.
    const { error: signOutError } = await client.auth.signOut({ scope: "others" });
    if (signOutError) console.error("[auth] Other sessions not closed:", signOutError.code ?? signOutError.name);
    return { status: "ok" };
  });
}
