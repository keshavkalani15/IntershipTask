export interface AppEnv extends Omit<Env, "BETTER_AUTH_URL" | "APP_ENV"> {
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  APP_ENV?: string;
  DEMO_LOGIN_ENABLED?: string;
}

export interface ValidatedEnv {
  DB: D1Database;
  ASSETS: Fetcher;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  APP_ENV: "development" | "production";
  isProduction: boolean;
}

export class EnvConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EnvConfigurationError";
  }
}

export function validateEnv(env: Partial<AppEnv>): ValidatedEnv {
  if (!env.DB) {
    throw new EnvConfigurationError("Missing required D1 binding: DB.");
  }

  const secret = typeof env.BETTER_AUTH_SECRET === "string" ? env.BETTER_AUTH_SECRET.trim() : "";
  if (secret.length < 32) {
    throw new EnvConfigurationError(
      "BETTER_AUTH_SECRET must be configured and at least 32 characters long."
    );
  }

  const rawUrl = typeof env.BETTER_AUTH_URL === "string" ? env.BETTER_AUTH_URL.trim() : "";
  if (!rawUrl) {
    throw new EnvConfigurationError("Missing required configuration: BETTER_AUTH_URL.");
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    throw new EnvConfigurationError("BETTER_AUTH_URL must be a valid URL.");
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new EnvConfigurationError("BETTER_AUTH_URL must use http or https.");
  }

  const appEnv = env.APP_ENV === "production" ? "production" : "development";
  const isProduction = appEnv === "production" || parsedUrl.protocol === "https:";

  return {
    DB: env.DB,
    ASSETS: env.ASSETS as Fetcher,
    BETTER_AUTH_SECRET: secret,
    BETTER_AUTH_URL: parsedUrl.origin,
    APP_ENV: appEnv,
    isProduction,
  };
}
