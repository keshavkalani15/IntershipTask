export const USER_ROLES = ["secretary", "project_manager"] as const;

export type UserRole = (typeof USER_ROLES)[number];

export interface RoleConfig {
  id: UserRole;
  label: string;
  homePath: string;
  apiPrefix: string;
}

export const ROLE_CONFIG: Record<UserRole, RoleConfig> = {
  secretary: {
    id: "secretary",
    label: "Secretary",
    homePath: "/secretary",
    apiPrefix: "/api/secretary",
  },
  project_manager: {
    id: "project_manager",
    label: "Project Manager",
    homePath: "/project-manager",
    apiPrefix: "/api/project-manager",
  },
};

export function isValidRole(value: unknown): value is UserRole {
  return typeof value === "string" && (USER_ROLES as readonly string[]).includes(value);
}

export function getHomePathForRole(role: UserRole): string {
  return ROLE_CONFIG[role].homePath;
}

export function getRoleLabel(role: UserRole): string {
  return ROLE_CONFIG[role].label;
}
