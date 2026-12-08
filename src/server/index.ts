import { Hono } from "hono";
import { EnvConfigurationError, validateEnv } from "./config/env";
import type { AppContextEnv } from "./middleware/require-auth";
import { createAuth } from "./modules/auth/auth";
import { createAuthRoutes } from "./modules/auth/routes";
import { createWorkspaceRoutes } from "./modules/workspace/routes";
import { createSecretaryHomeRoutes, createProjectManagerReportingRoutes } from "./modules/secretary-home/routes";

export function createApp() {
  const app = new Hono<AppContextEnv>();

  app.use("/api/*", async (c, next) => {
    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Frame-Options", "DENY");
    c.header("Referrer-Policy", "strict-origin-when-cross-origin");
    c.header("Cache-Control", "no-store");

    try {
      const validatedEnv = validateEnv(c.env);
      c.set("validatedEnv", validatedEnv);
      c.set("auth", createAuth(validatedEnv));
    } catch (error) {
      if (error instanceof EnvConfigurationError) {
        console.error("Server environment configuration error:", error.message);
        return c.json(
          {
            error: {
              code: "SERVER_MISCONFIGURED",
              message: "The service is temporarily unavailable due to configuration.",
            },
          },
          500
        );
      }
      throw error;
    }

    await next();
  });

  const api = new Hono<AppContextEnv>();

  api.get("/health", (c) => {
    return c.json({ ok: true, service: "road-highway-project-monitor" }, 200);
  });

  api.route("/", createAuthRoutes());
  api.route("/", createWorkspaceRoutes());
  api.route("/", createSecretaryHomeRoutes());
  api.route("/", createProjectManagerReportingRoutes());

  api.all("*", (c) => {
    return c.json(
      {
        error: {
          code: "NOT_FOUND",
          message: "API endpoint not found.",
        },
      },
      404
    );
  });

  app.route("/api", api);

  app.all("*", (c) => {
    if (c.env.ASSETS) {
      return c.env.ASSETS.fetch(c.req.raw);
    }
    return c.text("Not Found", 404);
  });

  return app;
}

const app = createApp();

export default app;
