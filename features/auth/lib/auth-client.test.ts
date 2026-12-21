import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { changePassword, requestPasswordReset, resendConfirmation, signInPlayer, signUpPlayer, verifyEmailLink } from "@/features/auth/lib/auth-client";
import { AUTH_MESSAGES } from "@/features/auth/lib/auth-errors";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  rpc: vi.fn(),
  auth: {
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    resend: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    verifyOtp: vi.fn(),
    updateUser: vi.fn(),
    signOut: vi.fn(),
  },
}));

vi.mock("@/shared/lib/supabase/client", () => ({ createClient: mocks.createClient }));

const PASSWORD = "s3creta-larga";
const EMAIL = "kai@vault.gg";
const form = { name: " px_kai ", email: ` ${EMAIL} `, password: PASSWORD };
const confirmUrl = `${window.location.origin}/auth/confirm`;
const fail = (code?: string) => ({ data: {}, error: { code, name: "AuthApiError", message: EMAIL } });

describe("auth-client", () => {
  let logError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetAllMocks();
    mocks.createClient.mockReturnValue({ rpc: mocks.rpc, auth: mocks.auth });
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    logError = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    const logged = JSON.stringify(logError.mock.calls);
    expect(logged).not.toContain(PASSWORD);
    expect(logged).not.toContain(EMAIL);
    logError.mockRestore();
  });

  it("signs up with the normalized name and asks to check the email", async () => {
    mocks.auth.signUp.mockResolvedValue({ data: { session: null }, error: null });

    await expect(signUpPlayer(form)).resolves.toEqual({ status: "check-email" });
    expect(mocks.rpc).toHaveBeenCalledWith("is_player_name_available", { p_player_name: "PX_KAI" });
    expect(mocks.auth.signUp).toHaveBeenCalledWith({ email: EMAIL, password: PASSWORD, options: { data: { player_name: "PX_KAI" }, emailRedirectTo: confirmUrl } });
  });

  it("makes no request with an invalid form", async () => {
    await expect(signUpPlayer({ ...form, password: "1234567" })).resolves.toMatchObject({ status: "error", field: "password" });
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("does not create the account when the name is taken", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    await expect(signUpPlayer(form)).resolves.toEqual({ status: "error", message: AUTH_MESSAGES.nameTaken, field: "name" });
    expect(mocks.auth.signUp).not.toHaveBeenCalled();
  });

  it.each(["email_exists", "user_already_exists"])("never reveals an existing email (%s)", async (code) => {
    mocks.auth.signUp.mockResolvedValue(fail(code));
    await expect(signUpPlayer(form)).resolves.toEqual({ status: "check-email" });
  });

  it("signs in, and translates wrong credentials and unconfirmed emails", async () => {
    mocks.auth.signInWithPassword.mockResolvedValueOnce({ data: {}, error: null });
    await expect(signInPlayer(form)).resolves.toEqual({ status: "ok" });
    mocks.auth.signInWithPassword.mockResolvedValueOnce(fail("invalid_credentials"));
    await expect(signInPlayer(form)).resolves.toEqual({ status: "error", message: "CORREO O CONTRASEÑA INCORRECTOS" });
    mocks.auth.signInWithPassword.mockResolvedValueOnce(fail("email_not_confirmed"));
    await expect(signInPlayer(form)).resolves.toMatchObject({ canResend: true });
  });

  it("resends the confirmation email", async () => {
    mocks.auth.resend.mockResolvedValue({ data: {}, error: null });
    await expect(resendConfirmation(EMAIL)).resolves.toEqual({ status: "check-email" });
    expect(mocks.auth.resend).toHaveBeenCalledWith({ type: "signup", email: EMAIL, options: { emailRedirectTo: confirmUrl } });
  });

  it("answers the same to a recovery whatever the per-email limit says", async () => {
    mocks.auth.resetPasswordForEmail.mockResolvedValueOnce({ data: {}, error: null });
    await expect(requestPasswordReset(EMAIL)).resolves.toEqual({ status: "check-email" });
    mocks.auth.resetPasswordForEmail.mockResolvedValueOnce(fail("over_email_send_rate_limit"));
    await expect(requestPasswordReset(EMAIL)).resolves.toEqual({ status: "check-email" });
  });

  it("tells a spent link from a connection problem", async () => {
    mocks.auth.verifyOtp.mockResolvedValueOnce(fail("otp_expired"));
    await expect(verifyEmailLink("t", "email")).resolves.toMatchObject({ message: AUTH_MESSAGES.link });
    mocks.auth.verifyOtp.mockResolvedValueOnce(fail(undefined));
    await expect(verifyEmailLink("t", "email")).resolves.toMatchObject({ message: AUTH_MESSAGES.connection });
  });

  it("closes the other sessions after changing the password", async () => {
    mocks.auth.updateUser.mockResolvedValue({ data: {}, error: null });
    mocks.auth.signOut.mockResolvedValue({ error: null });
    await expect(changePassword(PASSWORD)).resolves.toEqual({ status: "ok" });
    expect(mocks.auth.signOut).toHaveBeenCalledWith({ scope: "others" });
  });

  it("keeps the other sessions when the password was not changed", async () => {
    mocks.auth.updateUser.mockResolvedValue(fail("same_password"));
    await expect(changePassword(PASSWORD)).resolves.toMatchObject({ field: "password" });
    expect(mocks.auth.signOut).not.toHaveBeenCalled();
  });

  it("answers a connection error without Supabase or when a request throws", async () => {
    const connection = { status: "error", message: AUTH_MESSAGES.connection };
    mocks.createClient.mockReturnValueOnce(null);
    await expect(signInPlayer(form)).resolves.toEqual(connection);
    mocks.auth.signInWithPassword.mockRejectedValue(new TypeError("fetch failed"));
    await expect(signInPlayer(form)).resolves.toEqual(connection);
  });
});
