# Workspace

## Overview

pnpm workspace monorepo using TypeScript. SYR Procurement Tracker — Arabic RTL humanitarian procurement management system for Syria operations.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5 (`artifacts/api-server`)
- **Database**: PostgreSQL + Drizzle ORM (`lib/db`)
- **Frontend**: React + Vite + Tailwind + shadcn/ui (`artifacts/syr-tracker`)
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Architecture

### Frontend (`artifacts/syr-tracker`)
- Pure React+Vite SPA, served at `/`
- All state managed via `src/data/store.ts` (singleton + listeners pattern)
- Store loads from API on init, updates optimistically, polls every 30s
- Auth via `sessionStorage` (client-side only, no server session)
- Settings (stage rules, categories, etc.) use `localStorage` as write-through cache from the API

### API Server (`artifacts/api-server`)
- Express 5 server at `/api`, port 8080
- Routes in `src/routes/syr.ts` — all CRUD for PRs, users, budget, suppliers, locations, changelog, settings
- On first load: frontend detects `seeded: false` and calls `POST /api/syr/seed` with initial data

### Database (`lib/db`)
- Drizzle ORM with PostgreSQL
- Schema: `syr_prs`, `syr_users`, `syr_budget_lines`, `syr_suppliers`, `syr_locations`, `syr_changelog`, `syr_settings`
- All complex objects stored as JSONB for simplicity

## DB Tables

| Table | Purpose |
|-------|---------|
| `syr_prs` | Procurement Requests (includes embedded history JSONB) |
| `syr_users` | App users with roles and permissions |
| `syr_budget_lines` | Budget lines per donor/code |
| `syr_suppliers` | Supplier registry |
| `syr_locations` | Field locations/centers |
| `syr_changelog` | Global activity log |
| `syr_settings` | Key/value settings (stageRules, categories, statuses, etc.) |

## Storage Keys Reference

Settings persisted in `syr_settings` table (also cached in localStorage):
- `stageRules` — stage workflow configuration
- `supplierCategories` — supplier category list
- `procStatuses` — procurement status options
- `finStatuses` — finance status options
- `deptStaff` — staff per department
- `procThresholds` — procurement threshold bands

## Roles & Permissions

- **Admin**: full access
- **Management**: read-only all
- **Programs**: create/edit requests
- **Procurement**: edit procurement fields
- **Logistics**: edit logistics/delivery fields
- **Finance**: edit finance/payment fields

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
