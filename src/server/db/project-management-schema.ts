import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { user } from './auth-schema';
import { roadProjects } from './road-schema';

export const projectAssignments = sqliteTable('project_assignments', {
  projectId: text('project_id').primaryKey().references(() => roadProjects.projectId),
  userId: text('user_id').notNull().references(() => user.id),
  assignedAt: text('assigned_at').notNull(),
}, table => [index('project_assignment_user_idx').on(table.userId)]);

export const projectReportHistory = sqliteTable('project_report_history', {
  id: text('id').primaryKey(), projectId: text('project_id').notNull().references(() => roadProjects.projectId),
  reportingDate: text('reporting_date').notNull(), version: integer('version').notNull(),
  userId: text('user_id').notNull().references(() => user.id), submittedAt: text('submitted_at').notNull(),
  note: text('note').notNull(), beforeJson: text('before_json').notNull(), afterJson: text('after_json').notNull(),
}, table => [uniqueIndex('project_report_version_unique').on(table.projectId, table.reportingDate, table.version), index('project_report_history_project_idx').on(table.projectId, table.submittedAt)]);
