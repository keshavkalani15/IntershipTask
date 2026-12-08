import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { seedProjectsIntoDb } from "../../scripts/seed-projects";
import type { AppEnv } from "../../src/server/config/env";
import { createDb } from "../../src/server/db";
import {
  roadCurrentProjects,
  roadDirectives,
  roadManagers,
  roadMeetings,
  roadProjects,
  roadProjectSnapshots,
  roadStates,
} from "../../src/server/db/road-schema";
import { sql } from "drizzle-orm";

const TEST_PERSIST_DIR = path.resolve(process.cwd(), ".wrangler", "test-road-d1-state");

interface SummaryJson {
  totals: {
    project_count: number;
    state_count: number;
    total_length_km: number;
    budget_cr: number;
    actual_spend_cr: number;
    forecast_final_cost_cr: number;
    planned_progress_pct: number;
    actual_progress_pct: number;
    completed_projects: number;
    overdue_projects: number;
    north_east_projects: number;
    projects_over_actual_budget: number;
  };
  health: {
    "On Track": number;
    "To Watch": number;
    "At Risk": number;
  };
}

let proxy: Awaited<ReturnType<typeof getPlatformProxy<AppEnv>>>;
let summary: SummaryJson;

async function applyAllMigrations(db: D1Database) {
  const migrationsDir = path.resolve(process.cwd(), "migrations");
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const content = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    const statements = content
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean);

    for (const stmt of statements) {
      await db.prepare(stmt).run();
    }
  }
}

describe("Road dataset D1 schema, views, and idempotent seeding", () => {
  beforeAll(async () => {
    fs.rmSync(TEST_PERSIST_DIR, { recursive: true, force: true });
    process.env.XDG_CONFIG_HOME ??= path.resolve(process.cwd(), ".wrangler", "xdg");

    summary = JSON.parse(
      fs.readFileSync(
        path.resolve(process.cwd(), "data", "sample-road-projects", "summary.json"),
        "utf8"
      )
    ) as SummaryJson;

    proxy = await getPlatformProxy<AppEnv>({
      persist: { path: TEST_PERSIST_DIR },
    });

    await applyAllMigrations(proxy.env.DB);
  }, 30000);

  afterAll(async () => {
    if (proxy) {
      await Promise.race([
        proxy.dispose().catch(() => undefined),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]);
    }
    try {
      fs.rmSync(TEST_PERSIST_DIR, { recursive: true, force: true });
    } catch {
      // Ignore Windows file-handle release lag on temp test state.
    }
  });

  it("imports sample records idempotently across two seed runs and matches summary.json", async () => {
    const db = createDb(proxy.env.DB);

    // Run project seed twice to verify zero duplicates
    await seedProjectsIntoDb(db);
    await seedProjectsIntoDb(db);

    const [projectCountRow] = await db
      .select({ count: sql<number>`count(*)` })
      .from(roadProjects);
    const [stateCountRow] = await db
      .select({ count: sql<number>`count(*)` })
      .from(roadStates);
    const [snapshotCountRow] = await db
      .select({ count: sql<number>`count(*)` })
      .from(roadProjectSnapshots);
    const [directiveCountRow] = await db
      .select({ count: sql<number>`count(*)` })
      .from(roadDirectives);
    const [meetingCountRow] = await db
      .select({ count: sql<number>`count(*)` })
      .from(roadMeetings);

    expect(projectCountRow.count).toBe(40);
    expect(stateCountRow.count).toBe(16);
    expect(snapshotCountRow.count).toBe(80);
    expect(directiveCountRow.count).toBe(8);
    expect(meetingCountRow.count).toBe(4);

    // Verify calculated totals & health counts from road_current_projects view
    const [rollup] = await db
      .select({
        projectCount: sql<number>`count(*)`,
        stateCount: sql<number>`count(distinct ${roadCurrentProjects.stateCode})`,
        totalLengthKm: sql<number>`round(sum(${roadCurrentProjects.lengthKm}), 2)`,
        budgetCr: sql<number>`round(sum(${roadCurrentProjects.budgetCr}), 2)`,
        actualSpendCr: sql<number>`round(sum(${roadCurrentProjects.actualSpendCr}), 2)`,
        forecastFinalCostCr: sql<number>`round(sum(${roadCurrentProjects.forecastFinalCostCr}), 2)`,
        plannedProgressPct: sql<number>`round(sum(${roadCurrentProjects.lengthKm} * ${roadCurrentProjects.plannedProgressPct}) / sum(${roadCurrentProjects.lengthKm}), 2)`,
        actualProgressPct: sql<number>`round(sum(${roadCurrentProjects.lengthKm} * ${roadCurrentProjects.actualProgressPct}) / sum(${roadCurrentProjects.lengthKm}), 2)`,
        onTrack: sql<number>`sum(case when ${roadCurrentProjects.health} = 'On Track' then 1 else 0 end)`,
        toWatch: sql<number>`sum(case when ${roadCurrentProjects.health} = 'To Watch' then 1 else 0 end)`,
        atRisk: sql<number>`sum(case when ${roadCurrentProjects.health} = 'At Risk' then 1 else 0 end)`,
        completedProjects: sql<number>`sum(case when ${roadCurrentProjects.deliveryStatus} = 'Completed' then 1 else 0 end)`,
        overdueProjects: sql<number>`sum(case when ${roadCurrentProjects.overdueDays} > 0 then 1 else 0 end)`,
        northEastProjects: sql<number>`sum(${roadCurrentProjects.isNorthEast})`,
        overBudgetProjects: sql<number>`sum(case when ${roadCurrentProjects.actualSpendCr} > ${roadCurrentProjects.budgetCr} then 1 else 0 end)`,
      })
      .from(roadCurrentProjects);

    expect(rollup.projectCount).toBe(summary.totals.project_count);
    expect(rollup.stateCount).toBe(summary.totals.state_count);
    expect(rollup.totalLengthKm).toBe(summary.totals.total_length_km);
    expect(rollup.budgetCr).toBe(summary.totals.budget_cr);
    expect(rollup.actualSpendCr).toBe(summary.totals.actual_spend_cr);
    expect(rollup.forecastFinalCostCr).toBe(summary.totals.forecast_final_cost_cr);
    expect(rollup.plannedProgressPct).toBe(summary.totals.planned_progress_pct);
    expect(rollup.actualProgressPct).toBe(summary.totals.actual_progress_pct);
    expect(rollup.completedProjects).toBe(summary.totals.completed_projects);
    expect(rollup.overdueProjects).toBe(summary.totals.overdue_projects);
    expect(rollup.northEastProjects).toBe(summary.totals.north_east_projects);
    expect(rollup.overBudgetProjects).toBe(summary.totals.projects_over_actual_budget);

    expect(rollup.onTrack).toBe(summary.health["On Track"]);
    expect(rollup.toWatch).toBe(summary.health["To Watch"]);
    expect(rollup.atRisk).toBe(summary.health["At Risk"]);

    // Verify standardised office names match across managers, snapshots, and directives
    const managers = await db.select().from(roadManagers);
    const officeSet = new Set(managers.map((m) => m.officeName));
    expect(officeSet).toEqual(
      new Set([
        "North Delivery Office",
        "West Delivery Office",
        "South Delivery Office",
        "East Delivery Office",
        "Central Delivery Office",
        "North-East Delivery Office",
      ])
    );

    const directives = await db.select().from(roadDirectives);
    for (const d of directives) {
      expect(officeSet.has(d.ownerOffice)).toBe(true);
    }

    const snapshots = await db.select().from(roadProjectSnapshots);
    for (const s of snapshots) {
      if (s.actionOwner) {
        expect(officeSet.has(s.actionOwner)).toBe(true);
      }
    }
  });
});
