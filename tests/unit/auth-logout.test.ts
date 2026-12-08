import { describe, expect, it, vi } from "vitest";
import { performSignOut } from "../../src/client/features/auth/auth-actions";

describe("logout failure handling", () => {
  it("preserves session state and returns an error when sign-out returns an API error", async () => {
    const clearSession = vi.fn();
    const outcome = await performSignOut(
      async () => ({ error: { status: 500, message: "Internal Server Error" } }),
      clearSession
    );

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.message).toContain("Could not sign out cleanly");
    }
    expect(clearSession).not.toHaveBeenCalled();
  });

  it("preserves session state and returns an error when sign-out fails with a network error", async () => {
    const clearSession = vi.fn();
    const outcome = await performSignOut(
      async () => {
        throw new Error("Network failure");
      },
      clearSession
    );

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.message).toContain("Unable to reach the server");
    }
    expect(clearSession).not.toHaveBeenCalled();
  });

  it("clears session state only when server sign-out succeeds", async () => {
    const clearSession = vi.fn();
    const outcome = await performSignOut(async () => ({ error: null }), clearSession);

    expect(outcome).toEqual({ ok: true });
    expect(clearSession).toHaveBeenCalledTimes(1);
  });
});
