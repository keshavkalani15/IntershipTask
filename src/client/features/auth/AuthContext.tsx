import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { SafeUser } from "../../../shared/types";
import { normalizeEmail } from "../../../shared/validation";
import {
  fetchCurrentSession,
  HttpApiError,
  NetworkFailureError,
  SESSION_EXPIRED_EVENT,
} from "../../lib/api-client";
import { performSignOut, type SignOutOutcome } from "./auth-actions";
import { authClient } from "./auth-client";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export type SignInOutcome =
  | { ok: true; user: SafeUser }
  | { ok: false; kind: "credentials" | "rate_limit" | "network"; message: string };

export interface AuthContextValue {
  status: AuthStatus;
  user: SafeUser | null;
  signIn: (email: string, password: string) => Promise<SignInOutcome>;
  signOut: () => Promise<SignOutOutcome>;
  refreshSession: () => Promise<SafeUser | null>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<SafeUser | null>(null);

  const refreshSession = useCallback(async (): Promise<SafeUser | null> => {
    try {
      const sessionInfo = await fetchCurrentSession();
      if (sessionInfo?.user) {
        setUser(sessionInfo.user);
        setStatus("authenticated");
        return sessionInfo.user;
      }
      setUser(null);
      setStatus("unauthenticated");
      return null;
    } catch {
      setUser(null);
      setStatus("unauthenticated");
      return null;
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    const expire = () => { setUser(null); setStatus('unauthenticated'); };
    window.addEventListener(SESSION_EXPIRED_EVENT, expire);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, expire);
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<SignInOutcome> => {
    try {
      const result = await authClient.signIn.email({
        email: normalizeEmail(email),
        password,
      });

      if (result.error) {
        const errorStatus = result.error.status;
        if (errorStatus === 429) {
          return {
            ok: false,
            kind: "rate_limit",
            message: "Too many sign-in attempts. Please wait a moment and try again.",
          };
        }
        if (errorStatus && errorStatus >= 500) {
          return {
            ok: false,
            kind: "network",
            message: "The sign-in service is temporarily unavailable. Please try again shortly.",
          };
        }
        return {
          ok: false,
          kind: "credentials",
          message: "Invalid email or password.",
        };
      }

      const sessionInfo = await fetchCurrentSession();
      if (!sessionInfo?.user) {
        return {
          ok: false,
          kind: "network",
          message: "Sign-in could not be verified. Please try again.",
        };
      }

      setUser(sessionInfo.user);
      setStatus("authenticated");
      return { ok: true, user: sessionInfo.user };
    } catch (error) {
      if (error instanceof HttpApiError && error.status === 429) {
        return {
          ok: false,
          kind: "rate_limit",
          message: "Too many sign-in attempts. Please wait a moment and try again.",
        };
      }
      if (error instanceof NetworkFailureError || error instanceof HttpApiError || error instanceof Error) {
        return {
          ok: false,
          kind: "network",
          message: "Unable to reach the sign-in service. Check your connection and try again.",
        };
      }
      return {
        ok: false,
        kind: "network",
        message: "Unable to reach the sign-in service. Please try again.",
      };
    }
  }, []);

  const signOut = useCallback(async (): Promise<SignOutOutcome> => {
    return performSignOut(
      () => authClient.signOut(),
      () => {
        setUser(null);
        setStatus("unauthenticated");
      }
    );
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      signIn,
      signOut,
      refreshSession,
    }),
    [status, user, signIn, signOut, refreshSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
