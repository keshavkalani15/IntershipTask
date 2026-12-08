export type SignOutOutcome =
  | { ok: true }
  | { ok: false; message: string };

export interface SignOutClientResult {
  error?: {
    status?: number;
    message?: string;
  } | null;
}

export async function performSignOut(
  signOutRequest: () => Promise<SignOutClientResult | void>,
  onSuccess: () => void
): Promise<SignOutOutcome> {
  try {
    const result = await signOutRequest();
    if (result && result.error) {
      return {
        ok: false,
        message: "Could not sign out cleanly. Please check your connection and try again.",
      };
    }

    onSuccess();
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: "Unable to reach the server to sign out. Please try again.",
    };
  }
}
