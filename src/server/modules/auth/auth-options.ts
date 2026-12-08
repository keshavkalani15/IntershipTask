import type { BetterAuthOptions } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { isValidRole } from "../../../shared/roles";

export interface AuthConfigInput {
  db: Parameters<typeof drizzleAdapter>[0];
  schema?: Record<string, unknown>;
  secret: string;
  baseURL: string;
  isProduction: boolean;
}

const EIGHT_HOURS_IN_SECONDS = 60 * 60 * 8;

export function buildAuthOptions({
  db,
  schema,
  secret,
  baseURL,
  isProduction,
}: AuthConfigInput): BetterAuthOptions {
  return {
    appName: "Road & Highway Project Monitor",
    basePath: "/api/auth",
    baseURL,
    secret,
    trustedOrigins: [baseURL],
    database: drizzleAdapter(db, {
      provider: "sqlite",
      ...(schema ? { schema } : {}),
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: false,
    },
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: true,
          defaultValue: "project_manager",
          input: false,
        },
      },
    },
    session: {
      expiresIn: EIGHT_HOURS_IN_SECONDS,
      disableSessionRefresh: true,
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 60,
      storage: "database",
      modelName: "rateLimit",
      customRules: {
        "/sign-in/email": {
          window: 60,
          max: 10,
        },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (!isValidRole(user.role)) {
              throw new APIError("BAD_REQUEST", {
                message: "Invalid user role.",
              });
            }
            return { data: user };
          },
        },
      },
    },
    advanced: {
      useSecureCookies: isProduction,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
      },
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip"],
      },
    },
  };
}
