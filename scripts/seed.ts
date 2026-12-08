import { loadLocalEnvFiles } from "./local-env";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { and, eq } from "drizzle-orm";
import { getPlatformProxy } from "wrangler";
import { USER_ROLES, type UserRole } from "../src/shared/roles";
import { validateEnv } from "../src/server/config/env";
import { createDb } from "../src/server/db";
import { account, user } from "../src/server/db/schema";
import { createAuth } from "../src/server/modules/auth/auth";

export interface SeedAccountSpec {
  role: UserRole;
  name: string;
  email: string;
  password: string;
}

function getRequiredPassword(envVarName: string): string {
  const value = process.env[envVarName];
  if (!value || value.length < 8 || value.length > 128) {
    throw new Error(
      `Invalid ${envVarName}. Provide 8-128 characters via environment variable or .env/.dev.vars.`
    );
  }
  return value;
}

export function getSeedSpecs(): SeedAccountSpec[] {
  const secretaryPassword = getRequiredPassword("SEED_SECRETARY_PASSWORD");
  const pmPassword = getRequiredPassword("SEED_PROJECT_MANAGER_PASSWORD");

  return [
    {
      role: "secretary",
      name: process.env.SEED_SECRETARY_NAME?.trim() || "Ananya Deshmukh",
      email: (
        process.env.SEED_SECRETARY_EMAIL?.trim() ||
        "secretary@roadmonitor.example.test"
      ).toLowerCase(),
      password: secretaryPassword,
    },
    {
      role: "project_manager",
      name: process.env.SEED_PROJECT_MANAGER_NAME?.trim() || "Rajesh Kulkarni",
      email: (
        process.env.SEED_PROJECT_MANAGER_EMAIL?.trim() ||
        "pm.west@roadmonitor.example.test"
      ).toLowerCase(),
      password: pmPassword,
    },
  ];
}

function escapeSqlString(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

async function seedLocalD1(specs: SeedAccountSpec[]) {
  process.env.XDG_CONFIG_HOME ??= path.resolve(process.cwd(), ".wrangler", "xdg");

  const proxy = await getPlatformProxy<{
    DB: D1Database;
    ASSETS: Fetcher;
    BETTER_AUTH_SECRET: string;
    BETTER_AUTH_URL: string;
    APP_ENV?: string;
  }>({
    persist: true,
  });

  try {
    const validatedEnv = validateEnv({
      DB: proxy.env.DB,
      ASSETS: proxy.env.ASSETS,
      BETTER_AUTH_SECRET:
        proxy.env.BETTER_AUTH_SECRET ||
        process.env.BETTER_AUTH_SECRET ||
        "local-seed-fallback-secret-minimum-32-chars",
      BETTER_AUTH_URL:
        proxy.env.BETTER_AUTH_URL ||
        process.env.BETTER_AUTH_URL ||
        "http://localhost:5173",
      APP_ENV: proxy.env.APP_ENV ?? "development",
    });

    const db = createDb(validatedEnv.DB);
    const auth = createAuth(validatedEnv);
    const ctx = await auth.$context;

    for (const spec of specs) {
      if (!USER_ROLES.includes(spec.role)) {
        throw new Error(`Unsupported role: ${spec.role}`);
      }

      const passwordHash = await ctx.password.hash(spec.password);
      const existingUsers = await db
        .select()
        .from(user)
        .where(eq(user.email, spec.email))
        .limit(1);

      const now = new Date();

      if (existingUsers.length === 0) {
        const createdUser = await ctx.internalAdapter.createUser(
          {
            name: spec.name,
            email: spec.email,
            emailVerified: true,
            role: spec.role,
          },
          { method: "admin" }
        );

        await ctx.internalAdapter.linkAccount({
          userId: createdUser.id,
          providerId: "credential",
          accountId: createdUser.id,
          password: passwordHash,
        });

        console.log(`Provisioned ${spec.role} account: ${spec.email}`);
      } else {
        const existingUser = existingUsers[0];
        await db
          .update(user)
          .set({
            name: spec.name,
            role: spec.role,
            emailVerified: true,
            updatedAt: now,
          })
          .where(eq(user.id, existingUser.id));

        const existingAccounts = await db
          .select()
          .from(account)
          .where(
            and(
              eq(account.userId, existingUser.id),
              eq(account.providerId, "credential")
            )
          )
          .limit(1);

        if (existingAccounts.length === 0) {
          await ctx.internalAdapter.linkAccount({
            userId: existingUser.id,
            providerId: "credential",
            accountId: existingUser.id,
            password: passwordHash,
          });
        } else {
          await db
            .update(account)
            .set({
              accountId: existingUser.id,
              password: passwordHash,
              updatedAt: now,
            })
            .where(eq(account.id, existingAccounts[0].id));
        }

        console.log(`Updated ${spec.role} account: ${spec.email}`);
      }
    }
  } finally {
    await proxy.dispose();
  }
}

export async function createAccountSeedSql(specs: SeedAccountSpec[]) {
  const { hashPassword } = await import("better-auth/crypto");
  const lines: string[] = [
    "-- Temporary provisioning SQL generated locally. Delete immediately after applying.",
  ];
  const users: Array<{ id: string; email: string; role: UserRole }> = [];

  for (const spec of specs) {
    const userId = randomUUID();
    const accountRowId = randomUUID();
    const passwordHash = await hashPassword(spec.password);
    const nowMs = Date.now();
    users.push({ id: userId, email: spec.email, role: spec.role });

    lines.push(
      `INSERT INTO user (id, name, email, email_verified, role, created_at, updated_at) VALUES (${escapeSqlString(userId)}, ${escapeSqlString(spec.name)}, ${escapeSqlString(spec.email)}, 1, ${escapeSqlString(spec.role)}, ${nowMs}, ${nowMs}) ON CONFLICT(email) DO UPDATE SET name = excluded.name, role = excluded.role, email_verified = 1, updated_at = excluded.updated_at;`
    );
    lines.push(
      `DELETE FROM account WHERE provider_id = 'credential' AND user_id = (SELECT id FROM user WHERE email = ${escapeSqlString(spec.email)});`
    );
    lines.push(
      `INSERT INTO account (id, account_id, provider_id, user_id, password, created_at, updated_at) SELECT ${escapeSqlString(accountRowId)}, id, 'credential', id, ${escapeSqlString(passwordHash)}, ${nowMs}, ${nowMs} FROM user WHERE email = ${escapeSqlString(spec.email)};`
    );
  }

  return { sql: `${lines.join("\n")}\n`, users };
}

async function exportSqlFile(specs: SeedAccountSpec[], outputPath: string) {
  const { sql } = await createAccountSeedSql(specs);
  fs.writeFileSync(outputPath, sql, { encoding: "utf8", mode: 0o600 });
  console.log(`Wrote temporary provisioning SQL to ${outputPath}. Delete this file after running wrangler d1 execute.`);
}

async function main() {
  loadLocalEnvFiles();
  const specs = getSeedSpecs();

  const exportFlagIdx = process.argv.indexOf("--export-sql");
  if (exportFlagIdx !== -1) {
    const targetPath = process.argv[exportFlagIdx + 1];
    if (!targetPath) {
      throw new Error("Usage: tsx scripts/seed.ts --export-sql <path>");
    }
    await exportSqlFile(specs, path.resolve(process.cwd(), targetPath));
    return;
  }

  await seedLocalD1(specs);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main().catch((error) => {
  console.error("Provisioning failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
