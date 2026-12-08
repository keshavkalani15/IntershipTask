import type { UserRole } from "./roles";

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface SessionInfo {
  user: SafeUser;
  session: {
    id: string;
    expiresAt: string;
  };
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
  };
}

export interface WorkspaceStatusResponse {
  status: string;
  role: UserRole;
  user: SafeUser;
}
