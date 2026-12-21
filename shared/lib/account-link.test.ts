import { describe, expect, it } from "vitest";
import { accountLink } from "@/shared/lib/account-link";

describe("accountLink", () => {
  it("reserves the button while loading", () => {
    expect(accountLink({ status: "loading" })).toMatchObject({ hidden: true, menuLabel: "Iniciar Sesión" });
  });

  it("changes with the session", () => {
    expect(accountLink({ status: "guest" })).toMatchObject({ label: "Iniciar Sesión", hidden: false });
    expect(accountLink({ status: "needs-name", id: "1", email: "", takenName: null })).toMatchObject({ label: "Elegir nombre", menuLabel: "Elegir nombre" });
    expect(accountLink({ status: "authenticated", user: { id: "1", name: "KAI", email: "" } })).toEqual({ label: "KAI", ariaLabel: "Cuenta de KAI", hidden: false, menuLabel: "Cuenta" });
  });
});
