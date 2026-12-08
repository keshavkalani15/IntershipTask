import { betterAuth } from "better-auth";
import { drizzle } from "drizzle-orm/d1";
import { buildAuthOptions } from "./auth-options";

// Used exclusively by `@better-auth/cli generate` to produce Drizzle SQLite schema.
const cliDb = drizzle({} as D1Database);

export const auth = betterAuth(
  buildAuthOptions({
    db: cliDb,
    secret: "better-auth-cli-placeholder-secret-32-chars",
    baseURL: "http://localhost:5173",
    isProduction: false,
  })
);
