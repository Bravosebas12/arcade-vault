import { describe, expect, it } from "vitest";
import { authModeHref, parseAuthMode, validateEmail, validateLogin, validateNewPassword, validateSignUp } from "@/features/auth/lib/auth-form";

const valid = { name: "px_kai", email: " kai@vault.gg ", password: "12345678" };

describe("auth mode", () => {
  it("reads ?modo= and treats anything unknown as login", () => {
    expect(parseAuthMode("registro")).toBe("registro");
    expect(parseAuthMode("recuperar")).toBe("recuperar");
    expect(parseAuthMode("otro")).toBe("login");
    expect(parseAuthMode(null)).toBe("login");
  });

  it("builds the URL of each mode", () => {
    expect(authModeHref("login")).toBe("/acceso");
    expect(authModeHref("registro")).toBe("/acceso?modo=registro");
  });
});

describe("validation", () => {
  it("accepts a valid sign-up", () => {
    expect(validateSignUp(valid)).toBeNull();
  });

  it("returns the first invalid field in form order", () => {
    expect(validateSignUp({ name: "", email: "", password: "" })?.field).toBe("name");
    expect(validateSignUp({ ...valid, name: "invitado" })?.field).toBe("name");
    expect(validateSignUp({ ...valid, email: "kai@vault" })?.field).toBe("email");
    expect(validateSignUp({ ...valid, password: "1234567" })?.field).toBe("password");
  });

  it("limits the email length", () => {
    expect(validateEmail("a".repeat(250) + "@b.co")?.field).toBe("email");
  });

  it("counts characters for the minimum and UTF-8 bytes for the maximum, without trimming", () => {
    expect(validateNewPassword("       x")).toBeNull();
    expect(validateNewPassword("a".repeat(72))).toBeNull();
    expect(validateNewPassword("a".repeat(73))?.field).toBe("password");
    expect(validateNewPassword("ñ".repeat(37))?.field).toBe("password");
  });

  it("only requires a non-empty password to sign in", () => {
    expect(validateLogin({ email: "kai@vault.gg", password: "x" })).toBeNull();
    expect(validateLogin({ email: "kai@vault.gg", password: "" })?.field).toBe("password");
  });
});
