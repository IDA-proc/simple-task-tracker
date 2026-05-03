import { pgTable, text, jsonb, timestamp, serial } from "drizzle-orm/pg-core";

export const syrPrsTable = pgTable("syr_prs", {
  id:        text("id").primaryKey(),
  data:      jsonb("data").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const syrBudgetLinesTable = pgTable("syr_budget_lines", {
  id:    serial("id").primaryKey(),
  donor: text("donor").notNull(),
  code:  text("code").notNull(),
  data:  jsonb("data").notNull(),
});

export const syrSuppliersTable = pgTable("syr_suppliers", {
  id:   text("id").primaryKey(),
  data: jsonb("data").notNull(),
});

export const syrLocationsTable = pgTable("syr_locations", {
  id:        text("id").primaryKey(),
  data:      jsonb("data").notNull(),
});

export const syrChangelogTable = pgTable("syr_changelog", {
  id:        text("id").primaryKey(),
  data:      jsonb("data").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const syrUsersTable = pgTable("syr_users", {
  id:   text("id").primaryKey(),
  data: jsonb("data").notNull(),
});

export const syrSettingsTable = pgTable("syr_settings", {
  key:   text("key").primaryKey(),
  value: jsonb("value").notNull(),
});
