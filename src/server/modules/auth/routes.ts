import { Hono } from "hono";
import type { SessionInfo } from "../../../shared/types";
import { requireAuth, type AppContextEnv } from "../../middleware/require-auth";
import { createDemoLoginRoutes } from './demo-login';

export function createAuthRoutes() {
  const routes = new Hono<AppContextEnv>();
  routes.route('/', createDemoLoginRoutes());

  // Explicitly block any public registration attempts at the router boundary.
  routes.all("/auth/sign-up", (c) => {
    return c.json(
      {
        error: {
          code: "REGISTRATION_DISABLED",
          message: "Public registration is disabled. Access is assigned to your account.",
        },
      },
      403
    );
  });

  routes.all("/auth/sign-up/*", (c) => {
    return c.json(
      {
        error: {
          code: "REGISTRATION_DISABLED",
          message: "Public registration is disabled. Access is assigned to your account.",
        },
      },
      403
    );
  });

  // Safe authenticated session inspection endpoint returning only non-sensitive fields.
  routes.get("/me", requireAuth, (c) => {
    const user = c.get("authUser")!;
    const session = c.get("authSession")!;
    const payload: SessionInfo = { user, session };
    return c.json(payload, 200);
  });

  // Delegate remaining Better Auth endpoints (/api/auth/*).
  routes.on(["GET", "POST"], "/auth/*", (c) => {
    const auth = c.get("auth");
    return auth.handler(c.req.raw);
  });

  return routes;
}
