import { betterAuth } from "better-auth";
import { isValidRole } from "../../../shared/roles";
import type { SafeUser } from "../../../shared/types";
import type { ValidatedEnv } from "../../config/env";
import { createDb } from "../../db";
import * as schema from "../../db/schema";
import { buildAuthOptions } from "./auth-options";

export function createAuth(env: ValidatedEnv) {
  const db = createDb(env.DB);
  return betterAuth(
    buildAuthOptions({
      db,
      schema,
      secret: env.BETTER_AUTH_SECRET,
      baseURL: env.BETTER_AUTH_URL,
      isProduction: env.isProduction,
    })
  );
}

export type AppAuth = ReturnType<typeof createAuth>;

function toIsoString(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === "number" || typeof value === "string") {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  return new Date(0).toISOString();
}

export function toSafeUser(rawUser: Record<string, unknown>): SafeUser | null {
  const { id, name, email, role, createdAt, updatedAt } = rawUser;
  if (
    typeof id !== "string" ||
    typeof name !== "string" ||
    typeof email !== "string" ||
    !isValidRole(role)
  ) {
    return null;
  }

  return {
    id,
    name,
    email,
    role,
    createdAt: toIsoString(createdAt),
    updatedAt: toIsoString(updatedAt),
  };
}
