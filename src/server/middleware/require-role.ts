import type { MiddlewareHandler } from "hono";
import type { UserRole } from "../../shared/roles";
import type { AppContextEnv } from "./require-auth";

export function requireRole(...allowedRoles: UserRole[]): MiddlewareHandler<AppContextEnv> {
  return async (c, next) => {
    const authUser = c.get("authUser");
    if (!authUser) {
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

    if (!allowedRoles.includes(authUser.role)) {
      return c.json(
        {
          error: {
            code: "FORBIDDEN",
            message: "You do not have access to this workspace.",
          },
        },
        403
      );
    }

    await next();
  };
}
