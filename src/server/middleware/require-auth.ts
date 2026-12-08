import type { MiddlewareHandler } from "hono";
import type { SafeUser } from "../../shared/types";
import type { AppEnv, ValidatedEnv } from "../config/env";
import type { AppAuth } from "../modules/auth/auth";
import { toSafeUser } from "../modules/auth/auth";

export interface AppVariables {
  validatedEnv: ValidatedEnv;
  auth: AppAuth;
  authUser?: SafeUser;
  authSession?: {
    id: string;
    expiresAt: string;
  };
}

export type AppContextEnv = {
  Bindings: AppEnv;
  Variables: AppVariables;
};

export const requireAuth: MiddlewareHandler<AppContextEnv> = async (c, next) => {
  const auth = c.get("auth");
  const sessionResult = await auth.api.getSession({
    headers: c.req.raw.headers,
  });

  if (!sessionResult || !sessionResult.user || !sessionResult.session) {
    return c.json(
      {
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication is required.",
        },
      },
      401
    );
  }

  const safeUser = toSafeUser(sessionResult.user as unknown as Record<string, unknown>);
  if (!safeUser) {
    return c.json(
      {
        error: {
          code: "UNAUTHORIZED",
          message: "Invalid account configuration.",
        },
      },
      401
    );
  }

  c.set("authUser", safeUser);
  c.set("authSession", {
    id: sessionResult.session.id,
    expiresAt: new Date(sessionResult.session.expiresAt).toISOString(),
  });

  await next();
};
