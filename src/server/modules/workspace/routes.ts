import { Hono } from "hono";
import type { WorkspaceStatusResponse } from "../../../shared/types";
import { requireAuth, type AppContextEnv } from "../../middleware/require-auth";
import { requireRole } from "../../middleware/require-role";

export function createWorkspaceRoutes() {
  const routes = new Hono<AppContextEnv>();

  routes.get(
    "/secretary/status",
    requireAuth,
    requireRole("secretary"),
    (c) => {
      const user = c.get("authUser")!;
      const payload: WorkspaceStatusResponse = {
        status: "In progress",
        role: "secretary",
        user,
      };
      return c.json(payload, 200);
    }
  );

  routes.get(
    "/project-manager/status",
    requireAuth,
    requireRole("project_manager"),
    (c) => {
      const user = c.get("authUser")!;
      const payload: WorkspaceStatusResponse = {
        status: "In progress",
        role: "project_manager",
        user,
      };
      return c.json(payload, 200);
    }
  );

  return routes;
}
