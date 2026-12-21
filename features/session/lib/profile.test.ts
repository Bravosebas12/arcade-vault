import { describe, expect, it, vi } from "vitest";
import { claimPlayerName, isValidAccountName, normalizeAccountName, requestedName, resolveSession } from "@/features/session/lib/profile";

type Reply = { data?: unknown; error?: { code: string } | null };

/** Fake of the two profile queries; each list is consumed in order. */
function fakeClient(reads: (Reply | Error)[], inserts: (Reply | Error)[] = []) {
  const insert = vi.fn(async () => next(inserts));
  const next = (list: (Reply | Error)[]) => {
    const reply = list.shift();
    if (!reply) throw new Error("unexpected query");
    if (reply instanceof Error) throw reply;
    return { data: null, error: null, ...reply };
  };
  const from = vi.fn(() => ({ insert, select: () => ({ eq: () => ({ maybeSingle: async () => next(reads) }) }) }));
  return { client: { from } as never, insert };
}

const user = (metadata: Record<string, unknown> = {}) => ({ id: "u1", email: "kai@vault.gg", user_metadata: metadata });
const signedIn = (name: string) => ({ status: "authenticated", user: { id: "u1", name, email: "kai@vault.gg" } });

describe("account names", () => {
  it("normalizes to trimmed uppercase", () => {
    expect(normalizeAccountName("  px_kai ")).toBe("PX_KAI");
  });

  it("accepts 1 to 10 characters and rejects the guests' default name", () => {
    expect(isValidAccountName("A")).toBe(true);
    expect(isValidAccountName("ÑANDÚ_KAI1")).toBe(true);
    expect(isValidAccountName("")).toBe(false);
    expect(isValidAccountName("ABCDEFGHIJK")).toBe(false);
    expect(isValidAccountName("INVITADO")).toBe(false);
  });

  it("only takes a valid requested name", () => {
    expect(requestedName({ player_name: "kai" })).toBe("KAI");
    expect(requestedName({ player_name: "invitado" })).toBeNull();
    expect(requestedName({ player_name: 42 })).toBeNull();
    expect(requestedName(undefined)).toBeNull();
  });

});

describe("claimPlayerName", () => {
  it("inserts the normalized name", async () => {
    const { client, insert } = fakeClient([], [{}]);
    await expect(claimPlayerName(client, "u1", " kai ")).resolves.toEqual({ status: "claimed", name: "KAI" });
    expect(insert).toHaveBeenCalledWith({ id: "u1", player_name: "KAI" });
  });

  it("does not query with an invalid name", async () => {
    const { client, insert } = fakeClient([]);
    await expect(claimPlayerName(client, "u1", "INVITADO")).resolves.toEqual({ status: "invalid" });
    expect(insert).not.toHaveBeenCalled();
  });

  it("answers taken when the name belongs to another account", async () => {
    const { client } = fakeClient([{ data: null }], [{ error: { code: "23505" } }]);
    await expect(claimPlayerName(client, "u1", "KAI")).resolves.toEqual({ status: "taken" });
  });

  it("keeps the name another tab already created", async () => {
    const { client } = fakeClient([{ data: { player_name: "NOVA" } }], [{ error: { code: "23505" } }]);
    await expect(claimPlayerName(client, "u1", "KAI")).resolves.toEqual({ status: "claimed", name: "NOVA" });
  });

  it("answers unavailable on any other failure", async () => {
    await expect(claimPlayerName(fakeClient([], [{ error: { code: "42501" } }]).client, "u1", "KAI")).resolves.toEqual({ status: "unavailable" });
    await expect(claimPlayerName(fakeClient([], [new TypeError("fetch failed")]).client, "u1", "KAI")).resolves.toEqual({ status: "unavailable" });
  });
});

describe("resolveSession", () => {
  it("uses the name of the profile, not the editable metadata", async () => {
    const { client } = fakeClient([{ data: { player_name: "KAI" } }]);
    await expect(resolveSession(client, user({ player_name: "OTRO" }))).resolves.toEqual({ state: signedIn("KAI"), settled: true });
  });

  it("creates the profile on the first sign-in with the requested name", async () => {
    const { client } = fakeClient([{ data: null }], [{}]);
    await expect(resolveSession(client, user({ player_name: "KAI" }))).resolves.toEqual({ state: signedIn("KAI"), settled: true });
  });

  it("asks for a name when the requested one was taken meanwhile", async () => {
    const { client } = fakeClient([{ data: null }, { data: null }], [{ error: { code: "23505" } }]);
    const { state } = await resolveSession(client, user({ player_name: "KAI" }));
    expect(state).toEqual({ status: "needs-name", id: "u1", email: "kai@vault.gg", takenName: "KAI" });
  });

  it("asks for a name when the account never requested one", async () => {
    const { client, insert } = fakeClient([{ data: null }]);
    const { state } = await resolveSession(client, user());
    expect(state).toMatchObject({ status: "needs-name", takenName: null });
    expect(insert).not.toHaveBeenCalled();
  });

  it("never asks for a name because of a network failure, and is not settled", async () => {
    await expect(resolveSession(fakeClient([new TypeError("x")]).client, user({ player_name: "KAI" }))).resolves.toEqual({ state: signedIn("KAI"), settled: false });
    await expect(resolveSession(fakeClient([new TypeError("x")]).client, user())).resolves.toEqual({ state: { status: "guest" }, settled: false });
  });
});
